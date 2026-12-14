from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_current_user
from app.models import (
    User, RoleName, AccountStatus, Organisation,
    SecurityAlert, SecurityIncident, ThreatIndicator
)
from app.decorators import is_super_admin, get_current_organisation_id


bp = Blueprint('dashboard', __name__, url_prefix='/api/dashboard')


@bp.route('/stats', methods=['GET'])
@jwt_required()
def get_dashboard_stats():
    user = get_current_user()
    org_id = get_current_organisation_id()

    if not org_id:
        return jsonify({'error': 'Organisation not found'}), 404

    open_alert_statuses = ('open', 'investigating')
    active_alerts_q = SecurityAlert.query.filter(
        SecurityAlert.organisation_id == org_id,
        SecurityAlert.status.in_(open_alert_statuses)
    )
    active_alerts = active_alerts_q.count()
    critical_alerts = active_alerts_q.filter_by(severity='critical').count()
    high_alerts = active_alerts_q.filter_by(severity='high').count()

    open_incidents = SecurityIncident.query.filter(
        SecurityIncident.organisation_id == org_id,
        SecurityIncident.status.in_(('open', 'investigating', 'contained'))
    ).count()

    total_users = User.query.filter_by(organisation_id=org_id).count()
    active_users = User.query.filter_by(organisation_id=org_id, status=AccountStatus.ACTIVE).count()
    ioc_count = ThreatIndicator.query.filter_by(organisation_id=org_id).count()

    # Compute security posture score (100 minus weighted open threats/incidents)
    penalty = critical_alerts * 15 + high_alerts * 8 + max(0, active_alerts - critical_alerts - high_alerts) * 3 + open_incidents * 10
    security_score = max(15, 100 - min(85, penalty))

    recent_alerts = [
        a.to_dict()
        for a in SecurityAlert.query.filter_by(organisation_id=org_id)
        .order_by(SecurityAlert.created_at.desc())
        .limit(5)
        .all()
    ]

    stats = {
        'user': {
            'id': user.id,
            'name': user.full_name,
            'role': user.get_highest_role().value if user.get_highest_role() else None,
            'organisation_id': org_id
        },
        'metrics': {
            'active_alerts': active_alerts,
            'critical_alerts': critical_alerts,
            'high_alerts': high_alerts,
            'open_incidents': open_incidents,
            'security_score': security_score,
            'total_users': total_users,
            'active_users': active_users,
            'ioc_count': ioc_count
        },
        'recent_alerts': recent_alerts
    }

    if is_super_admin():
        stats['platform'] = {
            'total_organisations': Organisation.query.count(),
            'active_organisations': Organisation.query.filter_by(status=AccountStatus.ACTIVE).count(),
            'total_alerts': SecurityAlert.query.count(),
            'total_incidents': SecurityIncident.query.count()
        }

    return jsonify(stats), 200


@bp.route('/alerts', methods=['GET'])
@jwt_required()
def get_alerts():
    user = get_current_user()
    if not user.has_role(RoleName.SOC_VIEWER) and not user.has_role(RoleName.SECURITY_ANALYST) and not user.has_role(RoleName.ORG_ADMIN) and not user.has_role(RoleName.SUPER_ADMIN):
        return jsonify({'error': 'Insufficient permissions'}), 403

    org_id = get_current_organisation_id()
    alerts = SecurityAlert.query.filter_by(organisation_id=org_id).order_by(SecurityAlert.created_at.desc()).limit(50).all()
    return jsonify({'alerts': [a.to_dict() for a in alerts]}), 200


@bp.route('/incidents', methods=['GET'])
@jwt_required()
def get_incidents():
    user = get_current_user()
    if not user.has_role(RoleName.SOC_VIEWER) and not user.has_role(RoleName.SECURITY_ANALYST) and not user.has_role(RoleName.ORG_ADMIN) and not user.has_role(RoleName.SUPER_ADMIN):
        return jsonify({'error': 'Insufficient permissions'}), 403

    org_id = get_current_organisation_id()
    incidents = SecurityIncident.query.filter_by(organisation_id=org_id).order_by(SecurityIncident.created_at.desc()).limit(50).all()
    return jsonify({'incidents': [i.to_dict() for i in incidents]}), 200
