"""Local ML and heuristic anomaly/threat detection engine for AI-SIEM.

Combines lexical signature scoring, Shannon-entropy / payload anomaly scoring,
IOC extraction, MITRE ATT&CK mapping, and batch statistical burst detection.
"""

from __future__ import annotations

import json
import math
import re
from collections import Counter
from dataclasses import dataclass, asdict
from typing import Any, Dict, List, Optional

from ml.trainer import get_classifier


@dataclass(frozen=True)
class ThreatSignature:
    name: str
    category: str
    mitre_tactic: str
    mitre_technique: str
    base_score: int
    patterns: tuple[str, ...]
    remediation: str


SIGNATURES: tuple[ThreatSignature, ...] = (
    ThreatSignature(
        name="SQL Injection Attempt",
        category="injection",
        mitre_tactic="Initial Access",
        mitre_technique="T1190 - Exploit Public-Facing Application",
        base_score=82,
        patterns=(
            r"(?i)(\bunion\b\s+\bselect\b|\bor\b\s+1\s*=\s*1|\bdrop\b\s+\btable\b|sleep\(\d+\)|benchmark\(|information_schema)",
            r"(?i)('%20or%20|'\s*or\s*'1'\s*=\s*'1|--\s*$|;\s*select\s+)",
        ),
        remediation="Block offending IP at WAF/edge, audit parameterized queries on target endpoint, and inspect DB access logs.",
    ),
    ThreatSignature(
        name="Remote Code Execution / Reverse Shell",
        category="execution",
        mitre_tactic="Execution",
        mitre_technique="T1059 - Command and Scripting Interpreter",
        base_score=95,
        patterns=(
            r"(?i)(bash\s+-i\s+>&|/dev/tcp/|nc\s+-e\s+|ncat\s+.*-e|powershell\s+.*-enc|encodedcommand|invoke-expression|\biex\b\s*\()",
            r"(?i)(curl\s+.*\|\s*(sh|bash)|wget\s+.*\|\s*(sh|bash)|python\s+-c\s+['\"]import\s+socket)",
        ),
        remediation="Isolate affected host immediately, terminate suspicious shell processes, rotate credentials, and inspect persistence mechanisms.",
    ),
    ThreatSignature(
        name="Credential Brute Force / Auth Failure",
        category="credential_access",
        mitre_tactic="Credential Access",
        mitre_technique="T1110 - Brute Force",
        base_score=68,
        patterns=(
            r"(?i)(failed password|authentication failure|invalid user|too many authentication failures|invalid credentials|account locked)",
            r"(?i)(sshd.*failed|pam_unix.*authentication failure|401 unauthorized.*login)",
        ),
        remediation="Enable rate limiting / fail2ban on auth endpoints, enforce MFA, and temporarily block repeated source IPs.",
    ),
    ThreatSignature(
        name="Cross-Site Scripting (XSS)",
        category="injection",
        mitre_tactic="Execution",
        mitre_technique="T1059.007 - JavaScript",
        base_score=72,
        patterns=(
            r"(?i)(<script[^>]*>|javascript:|onerror\s*=|onload\s*=|<svg[^>]*onload)",
        ),
        remediation="Sanitize and output-encode user inputs, verify Content-Security-Policy headers, and block source IP if automated.",
    ),
    ThreatSignature(
        name="Path Traversal / Local File Inclusion",
        category="discovery",
        mitre_tactic="Collection",
        mitre_technique="T1005 - Data from Local System",
        base_score=78,
        patterns=(
            r"(?i)(\.\./\.\./|\.\.\\\.\.\\|/etc/passwd|/etc/shadow|win\.ini|boot\.ini|%2e%2e%2f)",
        ),
        remediation="Normalize and validate file paths server-side, restrict filesystem permissions, and review web server error logs.",
    ),
    ThreatSignature(
        name="Privilege Escalation Attempt",
        category="privilege_escalation",
        mitre_tactic="Privilege Escalation",
        mitre_technique="T1548 - Abuse Elevation Control Mechanism",
        base_score=86,
        patterns=(
            r"(?i)(sudo:\s+.*user not in sudoers|su:\s+authentication failure|chmod\s+[+0-7]*s|setuid|privilege escalation|nt authority\\system)",
        ),
        remediation="Audit sudoers/IAM role assignments, review process ancestry on host, and verify integrity of system binaries.",
    ),
    ThreatSignature(
        name="Ransomware / Suspicious File Encryption",
        category="impact",
        mitre_tactic="Impact",
        mitre_technique="T1486 - Data Encrypted for Impact",
        base_score=96,
        patterns=(
            r"(?i)(vssadmin\s+delete\s+shadows|wbadmin\s+delete\s+catalog|bcdedit\s+.*recoveryenabled\s+no|ransom|mass\s+file\s+rename|\.locked\b)",
        ),
        remediation="Quarantine endpoint from network immediately, preserve memory/disk artifacts, and validate offline backup integrity.",
    ),
    ThreatSignature(
        name="Port Scan / Network Reconnaissance",
        category="reconnaissance",
        mitre_tactic="Discovery",
        mitre_technique="T1046 - Network Service Discovery",
        base_score=62,
        patterns=(
            r"(?i)(nmap|masscan|port scan|syn flood|connection refused.*multiple ports|nikto|sqlmap|dirbuster|gobuster)",
        ),
        remediation="Block scanning IP at perimeter firewall, verify exposed ports/services, and review IDS/IPS signatures.",
    ),
    ThreatSignature(
        name="Potential Data Exfiltration",
        category="exfiltration",
        mitre_tactic="Exfiltration",
        mitre_technique="T1041 - Exfiltration Over C2 Channel",
        base_score=84,
        patterns=(
            r"(?i)(outbound transfer.*(gb|mb)|scp\s+.*@|rclone\s+copy|base64\s+-d.*curl|dns\s+tunnel|exfiltrat)",
        ),
        remediation="Inspect outbound firewall/proxy logs, block destination domain/IP, and assess sensitivity of accessed data.",
    ),
)

IPV4_RE = re.compile(r"\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b")
DOMAIN_RE = re.compile(r"\b(?:[a-zA-Z0-9-]+\.)+(?:com|net|org|io|ru|cn|xyz|top|info|biz|local|internal)\b")
HASH_RE = re.compile(r"\b(?:[a-fA-F0-9]{64}|[a-fA-F0-9]{40}|[a-fA-F0-9]{32})\b")
CVE_RE = re.compile(r"\bCVE-\d{4}-\d{4,7}\b", re.I)

SENSITIVE_KEYWORDS = (
    "failed", "denied", "blocked", "unauthorized", "forbidden", "error",
    "critical", "alert", "exploit", "malware", "trojan", "suspicious",
    "root", "admin", "drop", "exec", "shell", "payload", "timeout",
)


def shannon_entropy(text: str) -> float:
    """Compute Shannon entropy of a string to detect obfuscated/encoded payloads."""
    if not text:
        return 0.0
    counts = Counter(text)
    length = len(text)
    return -sum((c / length) * math.log2(c / length) for c in counts.values())


def score_to_severity(score: int) -> str:
    if score >= 85:
        return "critical"
    if score >= 70:
        return "high"
    if score >= 45:
        return "medium"
    if score >= 20:
        return "low"
    return "info"


def extract_iocs(text: str) -> Dict[str, List[str]]:
    ips = sorted(set(IPV4_RE.findall(text)))
    domains = sorted(set(d.lower() for d in DOMAIN_RE.findall(text)))
    hashes = sorted(set(HASH_RE.findall(text)))
    cves = sorted(set(c.upper() for c in CVE_RE.findall(text)))
    return {
        "ips": ips[:10],
        "domains": domains[:10],
        "hashes": hashes[:10],
        "cves": cves[:10],
    }


def parse_log_entry(raw_log: str) -> Dict[str, Any]:
    """Parse JSON or raw syslog/HTTP log text into normalized fields."""
    raw_log = (raw_log or "").strip()
    parsed: Dict[str, Any] = {
        "raw": raw_log,
        "source": "log_stream",
        "source_ip": None,
        "target": None,
        "message": raw_log,
    }
    if raw_log.startswith("{") and raw_log.endswith("}"):
        try:
            obj = json.loads(raw_log)
            if isinstance(obj, dict):
                parsed["source"] = str(obj.get("source") or obj.get("agent", {}).get("name") or "json_event")
                parsed["source_ip"] = obj.get("src_ip") or obj.get("source_ip") or obj.get("ip")
                parsed["target"] = obj.get("dest_ip") or obj.get("target") or obj.get("host") or obj.get("endpoint")
                parsed["message"] = str(obj.get("message") or obj.get("msg") or obj.get("rule", {}).get("description") or raw_log)
                return parsed
        except (json.JSONDecodeError, TypeError, AttributeError):
            pass

    ips = IPV4_RE.findall(raw_log)
    if ips:
        parsed["source_ip"] = ips[0]
        if len(ips) > 1:
            parsed["target"] = ips[1]
    return parsed


class ThreatDetector:
    """Hybrid ML/statistical and signature-based threat detector."""

    def analyze(self, raw_log: str, source: Optional[str] = None, context_burst: int = 1) -> Dict[str, Any]:
        parsed = parse_log_entry(raw_log)
        text = parsed["raw"]
        log_source = source or parsed["source"]

        matched: List[ThreatSignature] = []
        for sig in SIGNATURES:
            if any(re.search(pat, text) for pat in sig.patterns):
                matched.append(sig)

        entropy = shannon_entropy(text)
        lower_text = text.lower()
        keyword_hits = sum(1 for kw in SENSITIVE_KEYWORDS if kw in lower_text)
        special_ratio = sum(1 for ch in text if not ch.isalnum() and not ch.isspace()) / max(len(text), 1)

        # Anomaly score from lexical/statistical features + trained ML classifier (0-100)
        ml_threat_prob = get_classifier().predict_threat_probability(text)
        feature_score = 0.0
        if entropy > 4.6 and len(text) > 40:
            feature_score += min(18.0, (entropy - 4.6) * 14.0)
        feature_score += min(28.0, keyword_hits * 6.5)
        if special_ratio > 0.25:
            feature_score += min(15.0, (special_ratio - 0.25) * 45.0)
        if context_burst > 1:
            feature_score += min(22.0, math.log2(context_burst) * 8.0)

        # Blend trained Naive Bayes probability into feature score
        ml_boost = (ml_threat_prob - 0.5) * 35.0
        feature_score = max(0.0, feature_score + ml_boost)

        if matched:
            primary = max(matched, key=lambda s: s.base_score)
            risk_score = min(100, int(round(primary.base_score + min(14.0, feature_score * 0.2))))
            rule_name = primary.name
            category = primary.category
            mitre_tactic = primary.mitre_tactic
            mitre_technique = primary.mitre_technique
            remediation = primary.remediation
            confidence = round(min(0.99, 0.72 + 0.08 * len(matched) + (0.05 if context_burst > 2 else 0.0)), 2)
        else:
            risk_score = min(100, int(round(feature_score)))
            if risk_score >= 45:
                rule_name = "ML Detected Anomaly" if ml_threat_prob >= 0.75 else "Statistical Log Anomaly"
                category = "anomaly"
                mitre_tactic = "Discovery"
                mitre_technique = "T1082 - System Information Discovery"
                remediation = "Review surrounding logs from this host/IP for unusual activity or encoded commands."
                confidence = round(min(0.9, max(0.45, ml_threat_prob)), 2)
            else:
                rule_name = "Benign / Normal Activity"
                category = "normal"
                mitre_tactic = "None"
                mitre_technique = "None"
                remediation = "No immediate action required."
                confidence = round(max(0.65, 1.0 - ml_threat_prob * 0.5), 2)

        severity = score_to_severity(risk_score)
        iocs = extract_iocs(text)

        return {
            "rule_name": rule_name,
            "category": category,
            "severity": severity,
            "risk_score": risk_score,
            "ml_threat_probability": ml_threat_prob,
            "confidence": confidence,
            "is_threat": risk_score >= 45 or bool(matched),
            "source": log_source,
            "source_ip": parsed["source_ip"] or (iocs["ips"][0] if iocs["ips"] else None),
            "target": parsed["target"],
            "mitre_tactic": mitre_tactic,
            "mitre_technique": mitre_technique,
            "matched_signatures": [m.name for m in matched],
            "iocs": iocs,
            "features": {
                "entropy": round(entropy, 2),
                "keyword_hits": keyword_hits,
                "special_char_ratio": round(special_ratio, 3),
                "burst_count": context_burst,
            },
            "summary": (
                f"Detected {rule_name} (risk {risk_score}/100, {severity.upper()}) "
                f"with {len(iocs['ips'])} IP(s) and {keyword_hits} risk indicator(s)."
            ),
            "remediation": remediation,
            "analysis_mode": "local_ml",
        }


_DETECTOR = ThreatDetector()


def analyze_log(raw_log: str, source: Optional[str] = None) -> Dict[str, Any]:
    return _DETECTOR.analyze(raw_log, source=source)


def analyze_batch(log_lines: List[str], source: Optional[str] = None) -> Dict[str, Any]:
    """Analyze multiple log lines with IP frequency / burst correlation."""
    cleaned = [line.strip() for line in log_lines if line and line.strip()]
    ip_counts: Counter[str] = Counter()
    for line in cleaned:
        for ip in set(IPV4_RE.findall(line)):
            ip_counts[ip] += 1

    results = []
    for line in cleaned:
        ips = IPV4_RE.findall(line)
        burst = max((ip_counts[ip] for ip in ips), default=1)
        res = _DETECTOR.analyze(line, source=source, context_burst=burst)
        res["raw_log"] = line
        results.append(res)

    threats = [r for r in results if r["is_threat"]]
    avg_risk = round(sum(r["risk_score"] for r in results) / len(results), 1) if results else 0.0
    max_risk = max((r["risk_score"] for r in results), default=0)

    return {
        "total_logs": len(results),
        "threats_detected": len(threats),
        "average_risk_score": avg_risk,
        "max_risk_score": max_risk,
        "top_source_ips": [{"ip": ip, "count": cnt} for ip, cnt in ip_counts.most_common(5)],
        "results": results,
    }

