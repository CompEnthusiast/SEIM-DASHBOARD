from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_current_user
from app import db
from app.models import Organisation, User, Role, UserRole, RoleName, AccountStatus
from app.decorators import (
    require_super_admin, require_org_admin, require_same_organisation,
    log_audit, tenant_isolation, get_current_organisation_id
)
from sqlalchemy import func


bp = Blueprint('organisations', __name__, url_prefix='/api/organisations')


@bp.route('/current', methods=['GET'])
@jwt_required
def get_current_organisation():
    user = get_current_user()
    if not user or not user.organisation:
        return jsonify({'error': 'Organisation not found'}), 404

    org = user.organisation
    stats = get_organisation_stats(org.id)

    return jsonify({
        'organisation': org.to_dict(),
        'stats': stats
    }), 200


@bp.route('', methods=['GET'])
@jwt_required
@require_super_admin
def list_organisations():
    page = request.args.get('page', 1, type=int)
    per_page = min(request.args.get('per_page', 20, type=int), 100)
    status = request.args.get('status')
    search = request.args.get('search', '').strip()

    query = Organisation.query

    if status:
        query = query.filter(Organisation.status == AccountStatus(status))

    if search:
        query = query.filter(Organisation.name.ilike(f'%{search}%'))

    query = query.order_by(Organisation.created_at.desc())

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return jsonify({
        'organisations': [org.to_dict() for org in pagination.items],
        'pagination': {
            'page': page,
            'per_page': per_page,
            'total': pagination.total,
            'pages': pagination.pages
        }
    }), 200


@bp.route('', methods=['POST'])
@jwt_required
@require_super_admin
def create_organisation():
    data = request.get_json()

    if not data:
        return jsonify({'error': 'Request body required'}), 400

    name = data.get('name', '').strip()
    logo_url = data.get('logo_url', '').strip() if data.get('logo_url') else None
    admin_email = data.get('admin_email', '').strip().lower()
    admin_name = data.get('admin_name', '').strip()
    admin_password = data.get('admin_password', '')

    if not name:
        return jsonify({'error': 'Organisation name is required'}), 400

    if len(name) > 255:
        return jsonify({'error': 'Organisation name too long'}), 400

    if Organisation.query.filter_by(name=name).first():
        return jsonify({'error': 'Organisation name already exists'}), 409

    if not admin_email or not admin_name or not admin_password:
        return jsonify({'error': 'Admin email, name and password are required'}), 400

    if User.query.filter_by(email=admin_email).first():
        return jsonify({'error': 'Admin email already exists'}), 409

    org = Organisation(name=name, logo_url=logo_url, status=AccountStatus.ACTIVE)
    db.session.add(org)
    db.session.flush()

    admin_user = User(
        email=admin_email,
        full_name=admin_name,
        organisation_id=org.id,
        status=AccountStatus.ACTIVE
    )
    admin_user.set_password(admin_password)
    db.session.add(admin_user)
    db.session.flush()

    org_admin_role = Role.query.filter_by(name=RoleName.ORG_ADMIN).first()
    if org_admin_role:
        user_role = UserRole(user_id=admin_user.id, role_id=org_admin_role.id)
        db.session.add(user_role)

    db.session.commit()

    log_audit('organisation_created', 'organisation', org.id, {
        'name': name,
        'admin_email': admin_email
    }, user=admin_user)

    return jsonify({
        'organisation': org.to_dict(),
        'admin': admin_user.to_dict(),
        'message': 'Organisation created successfully'
    }), 201


@bp.route('/<int:org_id>', methods=['PATCH'])
@jwt_required
@require_super_admin
def update_organisation(org_id):
    org = Organisation.query.get_or_404(org_id)
    data = request.get_json()

    if not data:
        return jsonify({'error': 'Request body required'}), 400

    updated_fields = []

    if 'name' in data:
        name = data['name'].strip()
        if not name:
            return jsonify({'error': 'Organisation name cannot be empty'}), 400
        if len(name) > 255:
            return jsonify({'error': 'Organisation name too long'}), 400
        if name != org.name and Organisation.query.filter_by(name=name).first():
            return jsonify({'error': 'Organisation name already exists'}), 409
        org.name = name
        updated_fields.append('name')

    if 'logo_url' in data:
        logo_url = data['logo_url'].strip() if data['logo_url'] else None
        org.logo_url = logo_url
        updated_fields.append('logo_url')

    if updated_fields:
        org.updated_at = db.func.now()
        db.session.commit()
        log_audit('organisation_updated', 'organisation', org.id, {'fields': updated_fields})

    return jsonify({'organisation': org.to_dict(), 'message': 'Organisation updated successfully'}), 200


@bp.route('/<int:org_id>/status', methods=['PATCH'])
@jwt_required
@require_super_admin
def update_organisation_status(org_id):
    org = Organisation.query.get_or_404(org_id)
    data = request.get_json()

    if not data or 'status' not in data:
        return jsonify({'error': 'Status is required'}), 400

    try:
        new_status = AccountStatus(data['status'])
    except ValueError:
        return jsonify({'error': 'Invalid status'}), 400

    old_status = org.status
    org.status = new_status
    org.updated_at = db.func.now()
    db.session.commit()

    log_audit('organisation_status_changed', 'organisation', org.id, {
        'old_status': old_status.value,
        'new_status': new_status.value
    })

    return jsonify({'organisation': org.to_dict(), 'message': 'Organisation status updated'}), 200


@bp.route('/<int:org_id>/users', methods=['GET'])
@jwt_required
def get_organisation_users(org_id):
    user = get_current_user()

    if not user.has_role(RoleName.SUPER_ADMIN) and user.organisation_id != org_id:
        return jsonify({'error': 'Access denied'}), 403

    org = Organisation.query.get_or_404(org_id)

    page = request.args.get('page', 1, type=int)
    per_page = min(request.args.get('per_page', 20, type=int), 100)
    role = request.args.get('role')
    status = request.args.get('status')
    search = request.args.get('search', '').strip()

    query = User.query.filter_by(organisation_id=org_id)

    if role:
        query = query.join(UserRole).join(Role).filter(Role.name == RoleName(role))

    if status:
        query = query.filter(User.status == AccountStatus(status))

    if search:
        query = query.filter(
            db.or_(
                User.email.ilike(f'%{search}%'),
                User.full_name.ilike(f'%{search}%')
            )
        )

    query = query.order_by(User.created_at.desc())

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return jsonify({
        'users': [u.to_dict() for u in pagination.items],
        'pagination': {
            'page': page,
            'per_page': per_page,
            'total': pagination.total,
            'pages': pagination.pages
        },
        'organisation': org.to_dict()
    }), 200


def get_organisation_stats(org_id):
    user_count = User.query.filter_by(organisation_id=org_id).count()
    active_users = User.query.filter_by(organisation_id=org_id, status=AccountStatus.ACTIVE).count()

    role_counts = db.session.query(
        Role.name, func.count(UserRole.id)
    ).join(UserRole).join(User).filter(
        User.organisation_id == org_id
    ).group_by(Role.name).all()

    return {
        'total_users': user_count,
        'active_users': active_users,
        'role_distribution': {r.name.value: c for r, c in role_counts}
    }