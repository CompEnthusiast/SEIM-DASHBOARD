from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_current_user
from app import db
from app.models import SecurityIncident, SecurityAlert, RoleName
from app.decorators import require_role, get_current_organisation_id, log_audit
from app.siem_helpers import build_org_analyzer
from app.mongo_sync import sync_record, delete_record


bp = Blueprint('incidents', __name__, url_prefix='/api/incidents')

VALID_STATUSES = {'open', 'investigating', 'contained', 'resolved'}
VALID_SEVERITIES = {'critical', 'high', 'medium', 'low'}


@bp.route('', methods=['GET'])
@jwt_required()
def list_incidents():
    org_id = get_current_organisation_id()
    status = request.args.get('status', '').strip().lower()
    severity = request.args.get('severity', '').strip().lower()
    search = request.args.get('search', '').strip()

    query = SecurityIncident.query.filter_by(organisation_id=org_id)
    if status:
        if status not in VALID_STATUSES:
            return jsonify({'error': 'Invalid status filter'}), 400
        query = query.filter(SecurityIncident.status == status)
    if severity:
        if severity not in VALID_SEVERITIES:
            return jsonify({'error': 'Invalid severity filter'}), 400
        query = query.filter(SecurityIncident.severity == severity)
    if search:
        query = query.filter(
            db.or_(
                SecurityIncident.title.ilike(f'%{search}%'),
                SecurityIncident.description.ilike(f'%{search}%'),
            )
        )

    incidents = query.order_by(SecurityIncident.created_at.desc()).all()
    return jsonify({'incidents': [i.to_dict() for i in incidents]}), 200


@bp.route('', methods=['POST'])
@jwt_required()
@require_role(RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def create_incident():
    user = get_current_user()
    org_id = get_current_organisation_id()
    data = request.get_json() or {}

    title = (data.get('title') or '').strip()
    description = (data.get('description') or '').strip()
    severity = (data.get('severity') or 'high').strip().lower()

    if not title:
        return jsonify({'error': 'Incident title is required'}), 400
    if severity not in VALID_SEVERITIES:
        return jsonify({'error': 'Invalid severity'}), 400

    analyzer, _ = build_org_analyzer(org_id)
    playbook = analyzer.generate_playbook(title, description or title, severity)

    incident = SecurityIncident(
        organisation_id=org_id,
        created_by=user.id,
        assigned_to=data.get('assigned_to') or user.id,
        title=title,
        description=description,
        severity=severity,
        status='open',
        ai_playbook=playbook,
    )
    db.session.add(incident)
    db.session.commit()
    sync_record('security_incidents', incident)

    log_audit('incident_created', 'incident', incident.id, {'severity': severity})
    return jsonify({'incident': incident.to_dict(), 'message': 'Incident created with AI playbook'}), 201


@bp.route('/<int:incident_id>', methods=['PATCH'])
@jwt_required()
@require_role(RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def update_incident(incident_id):
    org_id = get_current_organisation_id()
    incident = SecurityIncident.query.filter_by(id=incident_id, organisation_id=org_id).first_or_404()
    data = request.get_json() or {}

    if 'status' in data:
        new_status = str(data['status']).lower()
        if new_status not in VALID_STATUSES:
            return jsonify({'error': 'Invalid status'}), 400
        incident.status = new_status
        if new_status == 'resolved':
            SecurityAlert.query.filter_by(incident_id=incident.id).update({'status': 'resolved'})

    if 'severity' in data:
        new_sev = str(data['severity']).lower()
        if new_sev not in VALID_SEVERITIES:
            return jsonify({'error': 'Invalid severity'}), 400
        incident.severity = new_sev

    if 'title' in data and str(data['title']).strip():
        incident.title = str(data['title']).strip()
    if 'description' in data:
        incident.description = str(data['description']).strip()

    db.session.commit()
    sync_record('security_incidents', incident)
    log_audit('incident_updated', 'incident', incident.id, {'status': incident.status})
    return jsonify({'incident': incident.to_dict(), 'message': 'Incident updated'}), 200


@bp.route('/<int:incident_id>/playbook', methods=['POST'])
@jwt_required()
@require_role(RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def regenerate_playbook(incident_id):
    org_id = get_current_organisation_id()
    incident = SecurityIncident.query.filter_by(id=incident_id, organisation_id=org_id).first_or_404()
    analyzer, _ = build_org_analyzer(org_id)
    incident.ai_playbook = analyzer.generate_playbook(
        incident.title,
        incident.description or incident.title,
        incident.severity,
    )
    db.session.commit()
    sync_record('security_incidents', incident)
    log_audit('incident_playbook_generated', 'incident', incident.id)
    return jsonify({'incident': incident.to_dict(), 'message': 'AI playbook regenerated'}), 200


@bp.route('/<int:incident_id>', methods=['DELETE'])
@jwt_required()
@require_role(RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)
def delete_incident(incident_id):
    org_id = get_current_organisation_id()
    incident = SecurityIncident.query.filter_by(id=incident_id, organisation_id=org_id).first_or_404()
    SecurityAlert.query.filter_by(incident_id=incident.id).update({'incident_id': None})
    db.session.delete(incident)
    db.session.commit()
    delete_record('security_incidents', incident_id)
    log_audit('incident_deleted', 'incident', incident_id)
    return jsonify({'message': 'Incident deleted'}), 200

