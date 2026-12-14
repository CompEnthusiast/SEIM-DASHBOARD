import csv
import io
import json
from collections import Counter
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_current_user
from app import db, mongo_client
from app.models import SecurityAlert, RoleName, utcnow
from app.decorators import require_role, get_current_organisation_id, log_audit
from app.siem_helpers import build_org_analyzer, analyze_batch, get_classifier, train_classifier, store_mongo_event
from app.mongo_sync import sync_record


bp = Blueprint('ai', __name__, url_prefix='/api/ai')

ALLOWED_LOG_EXTENSIONS = {'log', 'txt', 'json', 'jsonl', 'ndjson', 'csv'}
MAX_UPLOAD_LINES = 500

SAMPLE_LOGS = [
    {
        'label': 'SSH Brute Force',
        'source': 'auth.log',
        'log': 'Dec 14 02:41:12 prod-web-01 sshd[4821]: Failed password for invalid user admin from 185.220.101.44 port 51922 ssh2',
    },
    {
        'label': 'SQL Injection',
        'source': 'nginx-waf',
        'log': '198.51.100.77 - - [14/Dec/2026:02:44:03 +0000] "GET /api/users?id=1%20UNION%20SELECT%20username,password%20FROM%20users-- HTTP/1.1" 403 512',
    },
    {
        'label': 'Encoded PowerShell RCE',
        'source': 'endpoint-edr',
        'log': '{"source":"endpoint-edr","src_ip":"10.20.4.18","host":"win-fin-04","message":"powershell.exe -NoP -NonI -W Hidden -EncodedCommand SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoAZQBjAHQAIABOAGUAdAAuAFcAZQBiAEMAbABpAGUAbgB0ACk="}',
    },
    {
        'label': 'Ransomware Shadow Copy Delete',
        'source': 'sysmon',
        'log': 'Host=filesrv-02 src_ip=10.20.9.51 cmd="vssadmin delete shadows /all /quiet" suspicious mass file rename .locked detected',
    },
    {
        'label': 'Normal Health Check',
        'source': 'nginx-access',
        'log': '10.0.1.15 - - [14/Dec/2026:02:45:00 +0000] "GET /api/health HTTP/1.1" 200 42',
    },
]


def _extract_lines_from_uploaded_file(filename: str, raw_bytes: bytes) -> list[str]:
    """Parse log lines from .log, .txt, .json, .jsonl/.ndjson, or .csv files."""
    text = raw_bytes.decode('utf-8', errors='replace').strip()
    if not text:
        return []

    ext = filename.rsplit('.', 1)[-1].lower() if '.' in filename else 'log'
    lines: list[str] = []

    if ext == 'json':
        try:
            parsed = json.loads(text)
            if isinstance(parsed, list):
                lines = [json.dumps(item) if isinstance(item, dict) else str(item) for item in parsed]
            elif isinstance(parsed, dict):
                if isinstance(parsed.get('logs'), list):
                    lines = [json.dumps(item) if isinstance(item, dict) else str(item) for item in parsed['logs']]
                else:
                    lines = [json.dumps(parsed)]
        except json.JSONDecodeError:
            lines = text.splitlines()
    elif ext == 'csv':
        reader = csv.DictReader(io.StringIO(text))
        if reader.fieldnames:
            for row in reader:
                msg = row.get('raw_log') or row.get('log') or row.get('message') or row.get('msg')
                if msg and msg.strip():
                    lines.append(msg.strip())
                else:
                    joined = ' '.join(f'{k}={v}' for k, v in row.items() if v)
                    if joined.strip():
                        lines.append(joined.strip())
        if not lines:
            lines = text.splitlines()
    else:
        lines = text.splitlines()

    return [ln.strip() for ln in lines if ln and ln.strip()][:MAX_UPLOAD_LINES]


def _run_log_analysis(lines: list[str], source: str, create_alerts: bool, user, org_id: int) -> dict:
    analyzer, setting = build_org_analyzer(org_id)

    if len(lines) == 1:
        analysis = analyzer.analyze_log(lines[0], source=source)
        analysis['raw_log'] = lines[0]
        batch_summary = {
            'total_logs': 1,
            'threats_detected': 1 if analysis['is_threat'] else 0,
            'average_risk_score': float(analysis['risk_score']),
            'max_risk_score': analysis['risk_score'],
            'top_source_ips': [{'ip': analysis['source_ip'], 'count': 1}] if analysis.get('source_ip') else [],
            'results': [analysis],
        }
    else:
        batch_summary = analyze_batch(lines[:MAX_UPLOAD_LINES], source=source)
        if batch_summary['results']:
            top_item = max(batch_summary['results'], key=lambda r: r['risk_score'])
            if top_item['risk_score'] >= setting.anomaly_threshold:
                enriched = analyzer.analyze_log(top_item['raw_log'], source=source)
                top_item.update({k: v for k, v in enriched.items() if k != 'features'})

    category_counts = Counter(r.get('category', 'anomaly') for r in batch_summary['results'])
    severity_counts = Counter(r.get('severity', 'info') for r in batch_summary['results'])
    batch_summary['category_counts'] = dict(category_counts)
    batch_summary['severity_counts'] = dict(severity_counts)

    for item in batch_summary['results']:
        store_mongo_event({
            'organisation_id': org_id,
            'user_id': user.id,
            'source': item.get('source') or source,
            'raw_log': item['raw_log'],
            'rule_name': item['rule_name'],
            'category': item.get('category'),
            'severity': item['severity'],
            'risk_score': item['risk_score'],
            'analysis_mode': item.get('analysis_mode', 'local_ml'),
            'created_at': utcnow(),
        })

    created_alerts = []
    if create_alerts:
        for item in batch_summary['results']:
            if item['risk_score'] >= setting.anomaly_threshold or item['is_threat']:
                alert = SecurityAlert(
                    organisation_id=org_id,
                    created_by=user.id,
                    rule_name=item['rule_name'],
                    category=item['category'],
                    severity=item['severity'],
                    risk_score=item['risk_score'],
                    confidence=item['confidence'],
                    status='open',
                    source=item.get('source') or source,
                    source_ip=item.get('source_ip'),
                    target=item.get('target'),
                    mitre_tactic=item.get('mitre_tactic'),
                    mitre_technique=item.get('mitre_technique'),
                    raw_log=item['raw_log'],
                    ai_summary=item.get('summary'),
                    remediation=item.get('remediation'),
                    analysis_mode=item.get('analysis_mode', 'local_ml'),
                    iocs=item.get('iocs') or {},
                )
                db.session.add(alert)
                created_alerts.append(alert)

        if created_alerts:
            db.session.commit()
            for alert in created_alerts:
                sync_record('security_alerts', alert)
            log_audit('ai_alerts_generated', 'alert', None, {'count': len(created_alerts), 'source': source})

    batch_summary['created_alert_ids'] = [a.id for a in created_alerts]
    return batch_summary


@bp.route('/samples', methods=['GET'])
@jwt_required()
def get_sample_logs():
    return jsonify({'samples': SAMPLE_LOGS}), 200


@bp.route('/model-status', methods=['GET'])
@jwt_required()
def get_model_status():
    org_id = get_current_organisation_id()
    analyzer, setting = build_org_analyzer(org_id)

    mongo_info = {'connected': False, 'database': None, 'events_count': 0}
    if not current_app.config.get('TESTING') and mongo_client is not None:
        try:
            mongo_client.admin.command('ping')
            mongo_info['connected'] = True
            mongo_info['database'] = current_app.mongo.name
            mongo_info['events_count'] = current_app.mongo.security_events.count_documents({'organisation_id': org_id})
        except Exception as exc:
            mongo_info['error'] = str(exc)

    return jsonify({
        'model': get_classifier().status(),
        'providers': {
            'configured_mode': setting.ai_provider,
            'has_freellm_key': bool(analyzer.freellm_api_key),
            'freellm_base_url': analyzer.freellm_base_url,
            'has_gemini_key': bool(analyzer.gemini_api_key),
            'has_openai_key': bool(analyzer.openai_api_key),
        },
        'mongodb': mongo_info,
    }), 200


@bp.route('/train', methods=['POST'])
@jwt_required()
@require_role(RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def train_model():
    org_id = get_current_organisation_id()
    data = request.get_json() or {}
    from_alerts = bool(data.get('from_alerts', False))
    reset = bool(data.get('reset', False))
    raw_samples = data.get('samples') or []

    training_pairs = []
    for item in raw_samples:
        if isinstance(item, dict) and item.get('log'):
            training_pairs.append((str(item['log']), str(item.get('label', 'threat'))))
        elif isinstance(item, (list, tuple)) and len(item) >= 2:
            training_pairs.append((str(item[0]), str(item[1])))

    if from_alerts:
        alerts = SecurityAlert.query.filter_by(organisation_id=org_id).all()
        for a in alerts:
            label = 'benign' if a.status == 'false_positive' else 'threat'
            training_pairs.append((a.raw_log, label))

    if not training_pairs:
        return jsonify({'error': 'Provide labeled samples or enable training from existing alerts'}), 400

    status = train_classifier(training_pairs, reset=reset)
    log_audit('ai_model_trained', 'ml_model', None, {'samples': len(training_pairs), 'reset': reset})
    return jsonify({'model': status, 'message': f'Trained ML classifier on {status.get("samples_added", 0)} sample(s)'}), 200


@bp.route('/analyze', methods=['POST'])
@jwt_required()
def analyze_logs():
    user = get_current_user()
    org_id = get_current_organisation_id()
    data = request.get_json() or {}

    raw_logs = data.get('logs')
    single_log = data.get('log', '')
    source = (data.get('source') or 'manual_analyzer').strip()
    create_alerts = bool(data.get('create_alerts', False))

    if create_alerts and not user.has_role(RoleName.SECURITY_ANALYST) and not user.has_role(RoleName.ORG_ADMIN) and not user.has_role(RoleName.SUPER_ADMIN):
        return jsonify({'error': 'Insufficient permissions to create alerts'}), 403

    lines = []
    if isinstance(raw_logs, list):
        lines = [str(x).strip() for x in raw_logs if str(x).strip()]
    elif isinstance(raw_logs, str) and raw_logs.strip():
        lines = [l.strip() for l in raw_logs.splitlines() if l.strip()]
    elif isinstance(single_log, str) and single_log.strip():
        lines = [l.strip() for l in single_log.splitlines() if l.strip()]

    if not lines:
        return jsonify({'error': 'Provide log text or logs array to analyze'}), 400

    batch_summary = _run_log_analysis(lines, source, create_alerts, user, org_id)
    return jsonify(batch_summary), 200


@bp.route('/upload-logs', methods=['POST'])
@jwt_required()
def upload_log_file():
    """Upload a .log, .txt, .json, .jsonl, or .csv file for AI/ML threat scanning."""
    user = get_current_user()
    org_id = get_current_organisation_id()

    if 'file' not in request.files:
        return jsonify({'error': 'No log file uploaded'}), 400

    uploaded = request.files['file']
    filename = (uploaded.filename or '').strip()
    if not filename:
        return jsonify({'error': 'No file selected'}), 400

    ext = filename.rsplit('.', 1)[-1].lower() if '.' in filename else ''
    if ext not in ALLOWED_LOG_EXTENSIONS:
        return jsonify({'error': f'Unsupported file type. Allowed: {", ".join(sorted(ALLOWED_LOG_EXTENSIONS))}'}), 400

    raw_bytes = uploaded.read(5 * 1024 * 1024 + 1)
    if len(raw_bytes) > 5 * 1024 * 1024:
        return jsonify({'error': 'File exceeds 5MB limit'}), 400

    create_alerts = str(request.form.get('create_alerts', 'true')).lower() in ('1', 'true', 'yes', 'on')
    if create_alerts and not user.has_role(RoleName.SECURITY_ANALYST) and not user.has_role(RoleName.ORG_ADMIN) and not user.has_role(RoleName.SUPER_ADMIN):
        create_alerts = False

    source = (request.form.get('source') or f'file:{filename}').strip()
    lines = _extract_lines_from_uploaded_file(filename, raw_bytes)
    if not lines:
        return jsonify({'error': 'Uploaded log file contains no readable log entries'}), 400

    summary = _run_log_analysis(lines, source, create_alerts, user, org_id)
    summary['filename'] = filename
    summary['source'] = source
    log_audit('log_file_uploaded', 'alert', None, {
        'filename': filename,
        'lines': summary['total_logs'],
        'threats': summary['threats_detected'],
    })
    return jsonify(summary), 200
