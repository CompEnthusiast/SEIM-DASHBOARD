from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_current_user
from app import db
from app.models import SecurityAlert, SecurityIncident, ThreatIndicator, RoleName
from app.decorators import require_role, get_current_organisation_id, log_audit
from app.siem_helpers import build_org_analyzer, store_mongo_event
from app.mongo_sync import sync_record, delete_record


bp = Blueprint('alerts', __name__, url_prefix='/api/alerts')

VALID_STATUSES = {'open', 'investigating', 'resolved', 'false_positive'}
VALID_SEVERITIES = {'critical', 'high', 'medium', 'low', 'info'}


@bp.route('', methods=['GET'])
@jwt_required()
def list_alerts():
    org_id = get_current_organisation_id()
    page = request.args.get('page', 1, type=int)
    per_page = min(request.args.get('per_page', 20, type=int), 100)
    severity = request.args.get('severity', '').strip().lower()
    status = request.args.get('status', '').strip().lower()
    category = request.args.get('category', '').strip().lower()
    source = request.args.get('source', '').strip()
    min_risk = request.args.get('min_risk', type=int)
    search = request.args.get('search', '').strip()

    base_query = SecurityAlert.query.filter_by(organisation_id=org_id)
    query = base_query

    if severity:
        if severity not in VALID_SEVERITIES:
            return jsonify({'error': 'Invalid severity filter'}), 400
        query = query.filter(SecurityAlert.severity == severity)

    if status:
        if status not in VALID_STATUSES:
            return jsonify({'error': 'Invalid status filter'}), 400
        query = query.filter(SecurityAlert.status == status)

    if category:
        query = query.filter(SecurityAlert.category == category)

    if source:
        query = query.filter(SecurityAlert.source.ilike(f'%{source}%'))

    if min_risk is not None:
        query = query.filter(SecurityAlert.risk_score >= min_risk)

    if search:
        query = query.filter(
            db.or_(
                SecurityAlert.rule_name.ilike(f'%{search}%'),
                SecurityAlert.raw_log.ilike(f'%{search}%'),
                SecurityAlert.source_ip.ilike(f'%{search}%'),
                SecurityAlert.target.ilike(f'%{search}%'),
                SecurityAlert.category.ilike(f'%{search}%'),
                SecurityAlert.mitre_tactic.ilike(f'%{search}%'),
                SecurityAlert.mitre_technique.ilike(f'%{search}%'),
            )
        )

    pagination = query.order_by(SecurityAlert.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)

    # Facets across all org alerts so UI filter controls stay populated
    all_org_alerts = base_query.with_entities(
        SecurityAlert.severity,
        SecurityAlert.status,
        SecurityAlert.category,
        SecurityAlert.source,
    ).all()
    severity_counts = {}
    status_counts = {}
    category_counts = {}
    sources_set = set()
    for sev, st, cat, src in all_org_alerts:
        severity_counts[sev] = severity_counts.get(sev, 0) + 1
        status_counts[st] = status_counts.get(st, 0) + 1
        if cat:
            category_counts[cat] = category_counts.get(cat, 0) + 1
        if src:
            sources_set.add(src)

    return jsonify({
        'alerts': [a.to_dict() for a in pagination.items],
        'facets': {
            'severity_counts': severity_counts,
            'status_counts': status_counts,
            'category_counts': category_counts,
            'categories': sorted(category_counts.keys()),
            'sources': sorted(sources_set),
        },
        'pagination': {
            'page': page,
            'per_page': per_page,
            'total': pagination.total,
            'pages': pagination.pages,
        }
    }), 200


@bp.route('', methods=['POST'])
@jwt_required()
@require_role(RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def create_alert():
    user = get_current_user()
    org_id = get_current_organisation_id()
    data = request.get_json() or {}

    raw_log = (data.get('raw_log') or '').strip()
    source = (data.get('source') or 'manual_ingest').strip()
    if not raw_log:
        return jsonify({'error': 'raw_log is required'}), 400

    analyzer, _ = build_org_analyzer(org_id)
    result = analyzer.analyze_log(raw_log, source=source)

    alert = SecurityAlert(
        organisation_id=org_id,
        created_by=user.id,
        rule_name=data.get('rule_name') or result['rule_name'],
        category=result['category'],
        severity=data.get('severity') if data.get('severity') in VALID_SEVERITIES else result['severity'],
        risk_score=result['risk_score'],
        confidence=result['confidence'],
        status='open',
        source=source,
        source_ip=data.get('source_ip') or result.get('source_ip'),
        target=data.get('target') or result.get('target'),
        mitre_tactic=result['mitre_tactic'],
        mitre_technique=result['mitre_technique'],
        raw_log=raw_log,
        ai_summary=result['summary'],
        remediation=result['remediation'],
        analysis_mode=result['analysis_mode'],
        iocs=result['iocs'],
    )
    db.session.add(alert)
    db.session.commit()
    sync_record('security_alerts', alert)
    store_mongo_event({**alert.to_dict(), 'event_type': 'alert_ingested'})

    log_audit('alert_created', 'alert', alert.id, {'severity': alert.severity, 'risk_score': alert.risk_score})
    return jsonify({'alert': alert.to_dict(), 'message': 'Alert analyzed and created'}), 201


@bp.route('/<int:alert_id>', methods=['PATCH'])
@jwt_required()
@require_role(RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def update_alert(alert_id):
    org_id = get_current_organisation_id()
    alert = SecurityAlert.query.filter_by(id=alert_id, organisation_id=org_id).first_or_404()
    data = request.get_json() or {}

    if 'status' in data:
        new_status = str(data['status']).lower()
        if new_status not in VALID_STATUSES:
            return jsonify({'error': 'Invalid status'}), 400
        alert.status = new_status

    if 'severity' in data:
        new_sev = str(data['severity']).lower()
        if new_sev not in VALID_SEVERITIES:
            return jsonify({'error': 'Invalid severity'}), 400
        alert.severity = new_sev

    db.session.commit()
    sync_record('security_alerts', alert)
    log_audit('alert_updated', 'alert', alert.id, {'status': alert.status, 'severity': alert.severity})
    return jsonify({'alert': alert.to_dict(), 'message': 'Alert updated'}), 200


@bp.route('/<int:alert_id>/triage', methods=['POST'])
@jwt_required()
@require_role(RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def triage_alert(alert_id):
    org_id = get_current_organisation_id()
    alert = SecurityAlert.query.filter_by(id=alert_id, organisation_id=org_id).first_or_404()

    analyzer, _ = build_org_analyzer(org_id)
    result = analyzer.analyze_log(alert.raw_log, source=alert.source)
    alert.rule_name = result['rule_name']
    alert.severity = result['severity']
    alert.risk_score = result['risk_score']
    alert.confidence = result['confidence']
    alert.mitre_tactic = result['mitre_tactic']
    alert.mitre_technique = result['mitre_technique']
    alert.ai_summary = result['summary']
    alert.remediation = result['remediation']
    alert.analysis_mode = result['analysis_mode']
    alert.iocs = result['iocs']
    db.session.commit()
    sync_record('security_alerts', alert)

    log_audit('alert_ai_triaged', 'alert', alert.id, {'mode': alert.analysis_mode})
    return jsonify({'alert': alert.to_dict(), 'message': 'AI triage completed'}), 200


@bp.route('/<int:alert_id>/escalate', methods=['POST'])
@jwt_required()
@require_role(RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def escalate_alert(alert_id):
    user = get_current_user()
    org_id = get_current_organisation_id()
    alert = SecurityAlert.query.filter_by(id=alert_id, organisation_id=org_id).first_or_404()

    if alert.incident_id:
        existing = db.session.get(SecurityIncident, alert.incident_id)
        if existing:
            return jsonify({'incident': existing.to_dict(), 'message': 'Alert already escalated'}), 200

    analyzer, _ = build_org_analyzer(org_id)
    title = f"[{alert.severity.upper()}] {alert.rule_name}"
    desc = f"Escalated from Alert #{alert.id} ({alert.source}).\nSource IP: {alert.source_ip or 'N/A'}\n\n{alert.ai_summary or alert.raw_log}"
    playbook = analyzer.generate_playbook(title, desc, alert.severity)

    incident = SecurityIncident(
        organisation_id=org_id,
        created_by=user.id,
        assigned_to=user.id,
        title=title,
        description=desc,
        severity=alert.severity if alert.severity in ('critical', 'high', 'medium', 'low') else 'medium',
        status='open',
        ai_playbook=playbook,
    )
    db.session.add(incident)
    db.session.flush()

    alert.incident_id = incident.id
    alert.status = 'investigating'
    db.session.commit()
    sync_record('security_incidents', incident)
    sync_record('security_alerts', alert)

    log_audit('alert_escalated', 'incident', incident.id, {'alert_id': alert.id})
    return jsonify({'incident': incident.to_dict(), 'alert': alert.to_dict(), 'message': 'Escalated to incident'}), 201


@bp.route('/<int:alert_id>', methods=['DELETE'])
@jwt_required()
@require_role(RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def delete_alert(alert_id):
    org_id = get_current_organisation_id()
    alert = SecurityAlert.query.filter_by(id=alert_id, organisation_id=org_id).first_or_404()
    db.session.delete(alert)
    db.session.commit()
    delete_record('security_alerts', alert_id)
    log_audit('alert_deleted', 'alert', alert_id)
    return jsonify({'message': 'Alert deleted'}), 200


@bp.route('/seed-demo', methods=['POST'])
@jwt_required()
@require_role(RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def seed_demo_alerts():
    user = get_current_user()
    org_id = get_current_organisation_id()
    analyzer, _ = build_org_analyzer(org_id)

    samples = [
        ('auth.log', 'Dec 14 02:41:12 prod-web-01 sshd[4821]: Failed password for invalid user admin from 185.220.101.44 port 51922 ssh2'),
        ('nginx-waf', '198.51.100.77 - - "GET /api/users?id=1 UNION SELECT username,password FROM users--" 403 512'),
        ('endpoint-edr', '{"source":"endpoint-edr","src_ip":"10.20.4.18","host":"win-fin-04","message":"powershell.exe -NoP -NonI -W Hidden -EncodedCommand SQBFAFgAIAA="}'),
        ('sysmon', 'Host=filesrv-02 src_ip=10.20.9.51 cmd="vssadmin delete shadows /all /quiet" .locked ransom note detected'),
        ('ids-perimeter', 'nmap syn flood scan detected from 45.155.205.91 targeting ports 22,80,443,3389 on 10.0.0.12'),
    ]

    created = []
    for src, log_line in samples:
        res = analyzer.analyze_log(log_line, source=src)
        alert = SecurityAlert(
            organisation_id=org_id,
            created_by=user.id,
            rule_name=res['rule_name'],
            category=res['category'],
            severity=res['severity'],
            risk_score=res['risk_score'],
            confidence=res['confidence'],
            status='open',
            source=src,
            source_ip=res.get('source_ip'),
            target=res.get('target'),
            mitre_tactic=res['mitre_tactic'],
            mitre_technique=res['mitre_technique'],
            raw_log=log_line,
            ai_summary=res['summary'],
            remediation=res['remediation'],
            analysis_mode=res['analysis_mode'],
            iocs=res['iocs'],
        )
        db.session.add(alert)
        created.append(alert)

    # Also seed sample IOCs if org has none
    if ThreatIndicator.query.filter_by(organisation_id=org_id).count() == 0:
        demo_iocs = [
            ('ip', '185.220.101.44', 'SSH Brute Force / Tor Exit', 'high', 92, 'AbuseIPDB'),
            ('ip', '45.155.205.91', 'Automated Vulnerability Scanner', 'medium', 84, 'AlienVault OTX'),
            ('domain', 'c2-update-telemetry.xyz', 'Command & Control Domain', 'critical', 96, 'AI-SIEM Threat Feed'),
            ('cve', 'CVE-2024-3094', 'XZ Utils Backdoor', 'critical', 98, 'NVD'),
        ]
        for ioc_type, val, ttype, sev, conf, src in demo_iocs:
            db.session.add(ThreatIndicator(
                organisation_id=org_id,
                ioc_type=ioc_type,
                value=val,
                threat_type=ttype,
                severity=sev,
                confidence=conf,
                source=src,
                is_blocked=sev in ('critical', 'high'),
            ))

    db.session.commit()
    for alert in created:
        sync_record('security_alerts', alert)
        store_mongo_event({**alert.to_dict(), 'event_type': 'demo_alert'})
    for ioc in ThreatIndicator.query.filter_by(organisation_id=org_id).all():
        sync_record('threat_indicators', ioc)
    log_audit('demo_alerts_seeded', 'alert', None, {'count': len(created)})
    return jsonify({'alerts': [a.to_dict() for a in created], 'message': f'Simulated {len(created)} threat alerts'}), 201

