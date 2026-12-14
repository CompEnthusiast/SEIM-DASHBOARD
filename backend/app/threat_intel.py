from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app import db
from app.models import ThreatIndicator, SecurityAlert, RoleName
from app.decorators import require_role, get_current_organisation_id, log_audit
from app.mongo_sync import sync_record, delete_record


bp = Blueprint('threat_intel', __name__, url_prefix='/api/threat-intel')

VALID_TYPES = {'ip', 'domain', 'hash', 'url', 'cve'}
VALID_SEVERITIES = {'critical', 'high', 'medium', 'low'}


@bp.route('', methods=['GET'])
@jwt_required()
def list_indicators():
    org_id = get_current_organisation_id()
    ioc_type = request.args.get('ioc_type', '').strip().lower()
    severity = request.args.get('severity', '').strip().lower()
    search = request.args.get('search', '').strip()

    query = ThreatIndicator.query.filter_by(organisation_id=org_id)
    if ioc_type:
        if ioc_type not in VALID_TYPES:
            return jsonify({'error': 'Invalid IOC type'}), 400
        query = query.filter(ThreatIndicator.ioc_type == ioc_type)
    if severity:
        if severity not in VALID_SEVERITIES:
            return jsonify({'error': 'Invalid severity'}), 400
        query = query.filter(ThreatIndicator.severity == severity)
    if search:
        query = query.filter(
            db.or_(
                ThreatIndicator.value.ilike(f'%{search}%'),
                ThreatIndicator.threat_type.ilike(f'%{search}%'),
                ThreatIndicator.source.ilike(f'%{search}%'),
            )
        )

    indicators = query.order_by(ThreatIndicator.created_at.desc()).all()
    return jsonify({'indicators': [i.to_dict() for i in indicators]}), 200


@bp.route('', methods=['POST'])
@jwt_required()
@require_role(RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def create_indicator():
    org_id = get_current_organisation_id()
    data = request.get_json() or {}

    ioc_type = (data.get('ioc_type') or 'ip').strip().lower()
    value = (data.get('value') or '').strip()
    threat_type = (data.get('threat_type') or 'Malicious Indicator').strip()
    severity = (data.get('severity') or 'high').strip().lower()
    confidence = int(data.get('confidence', 85))
    source = (data.get('source') or 'SOC Analyst').strip()
    description = (data.get('description') or '').strip()
    is_blocked = bool(data.get('is_blocked', True))

    if ioc_type not in VALID_TYPES:
        return jsonify({'error': 'Invalid IOC type'}), 400
    if not value:
        return jsonify({'error': 'Indicator value is required'}), 400
    if severity not in VALID_SEVERITIES:
        return jsonify({'error': 'Invalid severity'}), 400

    indicator = ThreatIndicator(
        organisation_id=org_id,
        ioc_type=ioc_type,
        value=value,
        threat_type=threat_type,
        severity=severity,
        confidence=max(1, min(100, confidence)),
        source=source,
        description=description,
        is_blocked=is_blocked,
    )
    db.session.add(indicator)
    db.session.commit()
    sync_record('threat_indicators', indicator)

    log_audit('ioc_created', 'threat_indicator', indicator.id, {'ioc_type': ioc_type, 'value': value})
    return jsonify({'indicator': indicator.to_dict(), 'message': 'Indicator added'}), 201


@bp.route('/<int:ioc_id>', methods=['PATCH'])
@jwt_required()
@require_role(RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def update_indicator(ioc_id):
    org_id = get_current_organisation_id()
    indicator = ThreatIndicator.query.filter_by(id=ioc_id, organisation_id=org_id).first_or_404()
    data = request.get_json() or {}

    if 'is_blocked' in data:
        indicator.is_blocked = bool(data['is_blocked'])
    if 'severity' in data and str(data['severity']).lower() in VALID_SEVERITIES:
        indicator.severity = str(data['severity']).lower()
    if 'description' in data:
        indicator.description = str(data['description']).strip()

    db.session.commit()
    sync_record('threat_indicators', indicator)
    log_audit('ioc_updated', 'threat_indicator', indicator.id, {'is_blocked': indicator.is_blocked})
    return jsonify({'indicator': indicator.to_dict(), 'message': 'Indicator updated'}), 200


@bp.route('/<int:ioc_id>', methods=['DELETE'])
@jwt_required()
@require_role(RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def delete_indicator(ioc_id):
    org_id = get_current_organisation_id()
    indicator = ThreatIndicator.query.filter_by(id=ioc_id, organisation_id=org_id).first_or_404()
    db.session.delete(indicator)
    db.session.commit()
    delete_record('threat_indicators', ioc_id)
    log_audit('ioc_deleted', 'threat_indicator', ioc_id)
    return jsonify({'message': 'Indicator deleted'}), 200


@bp.route('/lookup', methods=['POST'])
@jwt_required()
def lookup_ioc():
    org_id = get_current_organisation_id()
    data = request.get_json() or {}
    query_val = (data.get('value') or '').strip()
    if not query_val:
        return jsonify({'error': 'Lookup value is required'}), 400

    matched_iocs = ThreatIndicator.query.filter(
        ThreatIndicator.organisation_id == org_id,
        ThreatIndicator.value.ilike(f'%{query_val}%')
    ).all()

    matched_alerts = SecurityAlert.query.filter(
        SecurityAlert.organisation_id == org_id,
        db.or_(
            SecurityAlert.source_ip.ilike(f'%{query_val}%'),
            SecurityAlert.raw_log.ilike(f'%{query_val}%'),
        )
    ).order_by(SecurityAlert.created_at.desc()).limit(10).all()

    return jsonify({
        'query': query_val,
        'matches': [i.to_dict() for i in matched_iocs],
        'related_alerts': [a.to_dict() for a in matched_alerts],
        'is_known_malicious': len(matched_iocs) > 0,
    }), 200

