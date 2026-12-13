from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_current_user
from app.models import User, RoleName
from app.decorators import is_super_admin, get_current_organisation_id


bp = Blueprint('dashboard', __name__, url_prefix='/api/dashboard')


@bp.route('/stats', methods=['GET'])
@jwt_required
def get_dashboard_stats():
    user = get_current_user()
    org_id = get_current_organisation_id()

    if not org_id:
        return jsonify({'error': 'Organisation not found'}), 404

    stats = {
        'user': {
            'id': user.id,
            'name': user.full_name,
            'role': user.get_highest_role().value if user.get_highest_role() else None,
            'organisation_id': org_id
        }
    }

    if is_super_admin():
        from app.models import Organisation
        stats['platform'] = {
            'total_organisations': Organisation.query.count(),
            'active_organisations': Organisation.query.filter_by(status='active').count()
        }

    return jsonify(stats), 200


@bp.route('/alerts', methods=['GET'])
@jwt_required
def get_alerts():
    user = get_current_user()

    if not user.has_role(RoleName.SOC_VIEWER, RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN):
        return jsonify({'error': 'Insufficient permissions'}), 403

    return jsonify({'alerts': [], 'message': 'Alerts endpoint - to be implemented with MongoDB'}), 200


@bp.route('/incidents', methods=['GET'])
@jwt_required
def get_incidents():
    user = get_current_user()

    if not user.has_role(RoleName.SOC_VIEWER, RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN):
        return jsonify({'error': 'Insufficient permissions'}), 403

    return jsonify({'incidents': [], 'message': 'Incidents endpoint - to be implemented with MongoDB'}), 200