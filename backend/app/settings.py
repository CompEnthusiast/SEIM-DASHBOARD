from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required
from app import db, mongo_client
from app.models import RoleName
from app.decorators import require_org_admin, get_current_organisation_id, log_audit
from app.siem_helpers import get_or_create_org_settings, build_org_analyzer


bp = Blueprint('settings', __name__, url_prefix='/api/settings')

VALID_PROVIDERS = {'freellm', 'auto', 'local', 'gemini', 'openai'}


@bp.route('', methods=['GET'])
@jwt_required()
@require_org_admin
def get_settings():
    org_id = get_current_organisation_id()
    setting = get_or_create_org_settings(org_id)
    analyzer, _ = build_org_analyzer(org_id)

    mongo_info = {'connected': False, 'database': None}
    if not current_app.config.get('TESTING') and mongo_client is not None:
        try:
            mongo_client.admin.command('ping')
            mongo_info['connected'] = True
            mongo_info['database'] = current_app.mongo.name
        except Exception as exc:
            mongo_info['error'] = str(exc)

    payload = setting.to_dict(mask_keys=True)
    payload['env_has_freellm_key'] = bool(analyzer.freellm_api_key)
    payload['freellm_base_url'] = analyzer.freellm_base_url
    payload['env_has_gemini_key'] = bool(analyzer.gemini_api_key)
    payload['env_has_openai_key'] = bool(analyzer.openai_api_key)
    payload['mongodb'] = mongo_info
    return jsonify({'settings': payload}), 200


@bp.route('', methods=['PATCH'])
@jwt_required()
@require_org_admin
def update_settings():
    org_id = get_current_organisation_id()
    setting = get_or_create_org_settings(org_id)
    data = request.get_json() or {}

    if 'ai_provider' in data:
        provider = str(data['ai_provider']).strip().lower()
        if provider not in VALID_PROVIDERS:
            return jsonify({'error': 'Invalid AI provider'}), 400
        setting.ai_provider = provider

    if 'freellm_api_key' in data and data['freellm_api_key'] is not None:
        setting.freellm_api_key = str(data['freellm_api_key']).strip()

    if 'freellm_base_url' in data and data['freellm_base_url'] is not None:
        setting.freellm_base_url = str(data['freellm_base_url']).strip()

    if 'gemini_api_key' in data and data['gemini_api_key'] is not None:
        setting.gemini_api_key = str(data['gemini_api_key']).strip()

    if 'openai_api_key' in data and data['openai_api_key'] is not None:
        setting.openai_api_key = str(data['openai_api_key']).strip()

    if 'auto_triage' in data:
        setting.auto_triage = bool(data['auto_triage'])

    if 'anomaly_threshold' in data:
        val = int(data['anomaly_threshold'])
        setting.anomaly_threshold = max(10, min(95, val))

    if 'retention_days' in data:
        val = int(data['retention_days'])
        setting.retention_days = max(7, min(3650, val))

    if 'alert_email' in data:
        setting.alert_email = str(data['alert_email'] or '').strip()

    if 'wazuh_enabled' in data:
        setting.wazuh_enabled = bool(data['wazuh_enabled'])

    if 'wazuh_url' in data:
        setting.wazuh_url = str(data['wazuh_url'] or '').strip()

    if 'webhook_url' in data:
        setting.webhook_url = str(data['webhook_url'] or '').strip()

    db.session.commit()
    log_audit('siem_settings_updated', 'siem_setting', setting.id, {'ai_provider': setting.ai_provider})
    return jsonify({'settings': setting.to_dict(mask_keys=True), 'message': 'Settings saved successfully'}), 200


@bp.route('/test-ai', methods=['POST'])
@jwt_required()
@require_org_admin
def test_ai_engine():
    org_id = get_current_organisation_id()
    analyzer, _ = build_org_analyzer(org_id)
    sample = 'Failed password for root from 185.220.101.44 port 55120 ssh2'
    result = analyzer.analyze_log(sample, source='settings_test')
    return jsonify({
        'status': 'ok',
        'active_mode': result.get('analysis_mode', 'local_ml'),
        'sample_result': result,
    }), 200

