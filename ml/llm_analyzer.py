"""LLM-assisted security analysis (FreeLLM / Gemini / OpenAI) with local ML fallback."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from typing import Any, Dict, Optional

from ml.detector import analyze_log


def _post_json(url: str, payload: Dict[str, Any], headers: Optional[Dict[str, str]] = None, timeout: int = 12) -> Dict[str, Any]:
    req_headers = {
        "Content-Type": "application/json",
        "User-Agent": "AI-SIEM/2.0",
        "Accept": "application/json",
    }
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers=req_headers,
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _extract_json_block(text: str) -> Optional[Dict[str, Any]]:
    text = text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if len(lines) >= 3:
            text = "\n".join(lines[1:-1]).strip()
    try:
        data = json.loads(text)
        return data if isinstance(data, dict) else None
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end > start:
            try:
                data = json.loads(text[start : end + 1])
                return data if isinstance(data, dict) else None
            except json.JSONDecodeError:
                return None
    return None


def _call_freellm(prompt: str, api_key: str, base_url: Optional[str] = None, model: Optional[str] = None) -> Optional[Dict[str, Any]]:
    base = (base_url or os.getenv("FREELLM_BASE_URL", "http://localhost:3001/v1")).strip().rstrip("/")
    chosen_model = (model or os.getenv("FREELLM_MODEL", "auto")).strip() or "auto"
    url = base if base.endswith("/chat/completions") else f"{base}/chat/completions"
    payload = {
        "model": chosen_model,
        "temperature": 0.2,
        "messages": [
            {"role": "system", "content": "You are a senior SOC analyst. Return strictly valid JSON with no markdown."},
            {"role": "user", "content": prompt},
        ],
    }
    resp = _post_json(url, payload, headers={"Authorization": f"Bearer {api_key}"})
    choices = resp.get("choices") or []
    if not choices:
        return None
    content = choices[0].get("message", {}).get("content", "")
    return _extract_json_block(content)


def _call_gemini(prompt: str, api_key: str) -> Optional[Dict[str, Any]]:
    env_model = os.getenv("GEMINI_MODEL", "").strip()
    candidate_models = [env_model] if env_model else ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-flash-latest"]
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
    }
    last_err = None
    for model in candidate_models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        try:
            resp = _post_json(url, payload, timeout=10)
            candidates = resp.get("candidates") or []
            if not candidates:
                continue
            parts = candidates[0].get("content", {}).get("parts") or []
            text = "".join(p.get("text", "") for p in parts)
            parsed = _extract_json_block(text)
            if parsed:
                return parsed
        except urllib.error.HTTPError as exc:
            last_err = exc
            if exc.code in (404, 429, 503):
                continue
            raise
        except TimeoutError as exc:
            last_err = exc
            continue
    if last_err:
        raise last_err
    return None


def _call_openai(prompt: str, api_key: str) -> Optional[Dict[str, Any]]:
    model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    url = "https://api.openai.com/v1/chat/completions"
    payload = {
        "model": model,
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": "You are a senior SOC analyst. Return strictly valid JSON."},
            {"role": "user", "content": prompt},
        ],
    }
    resp = _post_json(url, payload, headers={"Authorization": f"Bearer {api_key}"})
    choices = resp.get("choices") or []
    if not choices:
        return None
    content = choices[0].get("message", {}).get("content", "")
    return _extract_json_block(content)


class AIAnalyzer:
    """Routes log & incident analysis to FreeLLM/Gemini/OpenAI when configured, else local ML."""

    def __init__(
        self,
        provider: Optional[str] = None,
        freellm_api_key: Optional[str] = None,
        freellm_base_url: Optional[str] = None,
        gemini_api_key: Optional[str] = None,
        openai_api_key: Optional[str] = None,
    ):
        self.provider = (provider or os.getenv("AI_PROVIDER", "auto")).lower()
        self.freellm_api_key = (freellm_api_key if freellm_api_key is not None else os.getenv("FREELLM_API_KEY", "")).strip()
        self.freellm_base_url = (freellm_base_url if freellm_base_url is not None else os.getenv("FREELLM_BASE_URL", "http://localhost:3001/v1")).strip()
        self.gemini_api_key = (gemini_api_key if gemini_api_key is not None else os.getenv("GEMINI_API_KEY", "")).strip()
        self.openai_api_key = (openai_api_key if openai_api_key is not None else os.getenv("OPENAI_API_KEY", "")).strip()

    def _run_llm_json(self, prompt: str) -> tuple[Optional[Dict[str, Any]], str]:
        if self.provider == "local":
            return None, "local_ml"

        providers = []
        if self.provider == "freellm":
            providers = ["freellm"]
        elif self.provider == "gemini":
            providers = ["gemini"]
        elif self.provider == "openai":
            providers = ["openai"]
        else:
            if self.freellm_api_key:
                providers.append("freellm")
            if self.gemini_api_key:
                providers.append("gemini")
            if self.openai_api_key:
                providers.append("openai")

        for name in providers:
            try:
                if name == "freellm" and self.freellm_api_key:
                    res = _call_freellm(prompt, self.freellm_api_key, base_url=self.freellm_base_url)
                    if res:
                        return res, "freellm"
                elif name == "gemini" and self.gemini_api_key:
                    res = _call_gemini(prompt, self.gemini_api_key)
                    if res:
                        return res, "gemini"
                elif name == "openai" and self.openai_api_key:
                    res = _call_openai(prompt, self.openai_api_key)
                    if res:
                        return res, "openai"
            except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, ValueError, OSError):
                continue

        return None, "local_ml"

    def analyze_log(self, raw_log: str, source: Optional[str] = None) -> Dict[str, Any]:
        baseline = analyze_log(raw_log, source=source)

        prompt = (
            "Analyze the following security log entry and return JSON with keys: "
            "rule_name (string), severity (critical|high|medium|low|info), "
            "risk_score (integer 0-100), mitre_tactic (string), mitre_technique (string), "
            "summary (string), remediation (string).\n\n"
            f"Local ML baseline: {json.dumps(baseline)}\n\n"
            f"Raw log:\n{raw_log[:2500]}"
        )
        llm_data, mode = self._run_llm_json(prompt)
        if llm_data:
            for key in ("rule_name", "severity", "mitre_tactic", "mitre_technique", "summary", "remediation"):
                if isinstance(llm_data.get(key), str) and llm_data[key].strip():
                    baseline[key] = llm_data[key].strip()
            if isinstance(llm_data.get("risk_score"), (int, float)):
                baseline["risk_score"] = max(0, min(100, int(llm_data["risk_score"])))
            baseline["analysis_mode"] = mode
        return baseline

    def generate_playbook(self, title: str, description: str, severity: str) -> Dict[str, Any]:
        prompt = (
            "Create a concise SOC incident containment and remediation playbook as JSON with keys: "
            "summary (string), containment_steps (array of strings), investigation_steps (array of strings), "
            "recovery_steps (array of strings).\n\n"
            f"Incident: {title}\nSeverity: {severity}\nDetails: {description[:2000]}"
        )
        llm_data, mode = self._run_llm_json(prompt)
        if llm_data and isinstance(llm_data.get("containment_steps"), list):
            llm_data["analysis_mode"] = mode
            return llm_data

        return {
            "summary": f"Automated SOC response playbook for {severity.upper()} incident: {title}",
            "containment_steps": [
                "Isolate affected host/account or block malicious source IP at perimeter firewall.",
                "Revoke active user sessions and rotate compromised credentials or API keys.",
                "Preserve volatile memory and relevant system/application logs for forensics.",
            ],
            "investigation_steps": [
                "Correlate source IP, user identity, and host timeline across SIEM alerts.",
                "Check for lateral movement, scheduled tasks, or unauthorized privilege changes.",
                "Validate extracted IOCs (IPs, domains, file hashes) against Threat Intel feeds.",
            ],
            "recovery_steps": [
                "Apply security patches or configuration hardening for the exploited vector.",
                "Restore verified clean state and monitor host telemetry for 72 hours.",
                "Document root cause and update detection thresholds.",
            ],
            "analysis_mode": "local_ml",
        }


def analyze_with_ai(
    raw_log: str,
    source: Optional[str] = None,
    provider: Optional[str] = None,
    freellm_api_key: Optional[str] = None,
    freellm_base_url: Optional[str] = None,
    gemini_api_key: Optional[str] = None,
    openai_api_key: Optional[str] = None,
) -> Dict[str, Any]:
    analyzer = AIAnalyzer(
        provider=provider,
        freellm_api_key=freellm_api_key,
        freellm_base_url=freellm_base_url,
        gemini_api_key=gemini_api_key,
        openai_api_key=openai_api_key,
    )
    return analyzer.analyze_log(raw_log, source=source)


def generate_incident_playbook(
    title: str,
    description: str,
    severity: str,
    provider: Optional[str] = None,
    freellm_api_key: Optional[str] = None,
    freellm_base_url: Optional[str] = None,
    gemini_api_key: Optional[str] = None,
    openai_api_key: Optional[str] = None,
) -> Dict[str, Any]:
    analyzer = AIAnalyzer(
        provider=provider,
        freellm_api_key=freellm_api_key,
        freellm_base_url=freellm_base_url,
        gemini_api_key=gemini_api_key,
        openai_api_key=openai_api_key,
    )
    return analyzer.generate_playbook(title, description, severity)
