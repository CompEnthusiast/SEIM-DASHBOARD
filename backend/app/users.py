from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_current_user
from app import db
from app.models import User, Role, UserRole, RoleName, AccountStatus
from app.decorators import (
    require_org_admin, require_user_access, log_audit,
    get_current_organisation_id, is_super_admin
)
from app.mongo_sync import sync_user, delete_user_doc
import secrets
import string


bp = Blueprint('users', __name__, url_prefix='/api/users')


def generate_temp_password(length=12):
    alphabet = string.ascii_letters + string.digits + '!@#$%^&*'
    return ''.join(secrets.choice(alphabet) for _ in range(length))


def get_permitted_roles(current_user):
    if current_user.has_role(RoleName.SUPER_ADMIN):
        return [RoleName.SUPER_ADMIN, RoleName.ORG_ADMIN, RoleName.SECURITY_ANALYST, RoleName.SOC_VIEWER]
    elif current_user.has_role(RoleName.ORG_ADMIN):
        return [RoleName.ORG_ADMIN, RoleName.SECURITY_ANALYST, RoleName.SOC_VIEWER]
    return []


@bp.route('', methods=['GET'])
@jwt_required()
@require_org_admin
def list_users():
    user = get_current_user()
    org_id = get_current_organisation_id()

    page = request.args.get('page', 1, type=int)
    per_page = min(request.args.get('per_page', 20, type=int), 100)
    role = request.args.get('role')
    status = request.args.get('status')
    search = request.args.get('search', '').strip()

    query = User.query.filter_by(organisation_id=org_id)

    if role:
        try:
            role_enum = RoleName(role)
        except ValueError:
            return jsonify({'error': 'Invalid role filter'}), 400
        query = query.join(UserRole).join(Role).filter(Role.name == role_enum)

    if status:
        try:
            status_enum = AccountStatus(status)
        except ValueError:
            return jsonify({'error': 'Invalid status filter'}), 400
        query = query.filter(User.status == status_enum)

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
        }
    }), 200


@bp.route('', methods=['POST'])
@jwt_required()
@require_org_admin
def create_user():
    user = get_current_user()
    org_id = get_current_organisation_id()
    data = request.get_json()

    if not data:
        return jsonify({'error': 'Request body required'}), 400

    email = data.get('email', '').strip().lower()
    full_name = data.get('full_name', '').strip()
    phone = data.get('phone', '').strip() if data.get('phone') else None
    role_name = data.get('role')
    send_invite = data.get('send_invite', False)

    if not email or not full_name or not role_name:
        return jsonify({'error': 'Email, full name and role are required'}), 400

    try:
        role_enum = RoleName(role_name)
    except ValueError:
        return jsonify({'error': 'Invalid role'}), 400

    permitted_roles = get_permitted_roles(user)
    if role_enum not in permitted_roles:
        return jsonify({'error': 'Cannot assign this role'}), 403

    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'Email already exists'}), 409

    temp_password = generate_temp_password()

    new_user = User(
        email=email,
        full_name=full_name,
        phone=phone,
        organisation_id=org_id,
        status=AccountStatus.PENDING if send_invite else AccountStatus.ACTIVE
    )
    new_user.set_password(temp_password)
    db.session.add(new_user)
    db.session.flush()

    role = Role.query.filter_by(name=role_enum).first()
    if role:
        user_role = UserRole(user_id=new_user.id, role_id=role.id, assigned_by=user.id)
        db.session.add(user_role)

    db.session.commit()
    sync_user(new_user)

    log_audit('user_created', 'user', new_user.id, {
        'email': email,
        'role': role_name,
        'send_invite': send_invite
    })

    response_data = {
        'user': new_user.to_dict(),
        'message': 'User created successfully'
    }

    if send_invite:
        response_data['temp_password'] = temp_password
        response_data['message'] += '. Invitation sent with temporary password.'

    return jsonify(response_data), 201


@bp.route('/<int:user_id>', methods=['GET'])
@jwt_required()
@require_user_access
def get_user(user_id):
    target_user = User.query.get_or_404(user_id)
    return jsonify({'user': target_user.to_dict()}), 200


@bp.route('/<int:user_id>', methods=['PATCH'])
@jwt_required()
@require_user_access
def update_user(user_id):
    current_user = get_current_user()
    target_user = User.query.get_or_404(user_id)
    data = request.get_json()

    if not data:
        return jsonify({'error': 'Request body required'}), 400

    updated_fields = []
    permitted_roles = get_permitted_roles(current_user)

    if 'full_name' in data:
        name = data['full_name'].strip()
        if not name:
            return jsonify({'error': 'Full name cannot be empty'}), 400
        target_user.full_name = name
        updated_fields.append('full_name')

    if 'phone' in data:
        phone = data['phone'].strip() if data['phone'] else None
        if phone and len(phone) > 50:
            return jsonify({'error': 'Phone number too long'}), 400
        target_user.phone = phone
        updated_fields.append('phone')

    if 'role' in data:
        if current_user.id == target_user.id:
            return jsonify({'error': 'Cannot change your own role'}), 403

        try:
            new_role = RoleName(data['role'])
        except ValueError:
            return jsonify({'error': 'Invalid role'}), 400

        if new_role not in permitted_roles:
            return jsonify({'error': 'Cannot assign this role'}), 403

        if new_role == RoleName.SUPER_ADMIN and not is_super_admin():
            return jsonify({'error': 'Only super admins can assign super admin role'}), 403

        UserRole.query.filter_by(user_id=target_user.id).delete()

        role = Role.query.filter_by(name=new_role).first()
        if role:
            user_role = UserRole(user_id=target_user.id, role_id=role.id, assigned_by=current_user.id)
            db.session.add(user_role)

        updated_fields.append('role')

    if 'status' in data:
        if current_user.id == target_user.id:
            return jsonify({'error': 'Cannot change your own status'}), 403

        try:
            new_status = AccountStatus(data['status'])
        except ValueError:
            return jsonify({'error': 'Invalid status'}), 400

        target_user.status = new_status
        updated_fields.append('status')

    if updated_fields:
        target_user.updated_at = db.func.now()
        db.session.commit()
        sync_user(target_user)

        log_audit('user_updated', 'user', target_user.id, {'fields': updated_fields})

    return jsonify({'user': target_user.to_dict(), 'message': 'User updated successfully'}), 200


@bp.route('/<int:user_id>/status', methods=['PATCH'])
@jwt_required()
@require_user_access
def update_user_status(user_id):
    current_user = get_current_user()
    target_user = User.query.get_or_404(user_id)
    data = request.get_json()

    if not data or 'status' not in data:
        return jsonify({'error': 'Status is required'}), 400

    if current_user.id == target_user.id:
        return jsonify({'error': 'Cannot change your own status'}), 403

    try:
        new_status = AccountStatus(data['status'])
    except ValueError:
        return jsonify({'error': 'Invalid status'}), 400

    old_status = target_user.status
    target_user.status = new_status
    target_user.updated_at = db.func.now()
    db.session.commit()
    sync_user(target_user)

    log_audit('user_status_changed', 'user', target_user.id, {
        'old_status': old_status.value,
        'new_status': new_status.value
    })

    return jsonify({'user': target_user.to_dict(), 'message': 'User status updated'}), 200


@bp.route('/<int:user_id>/reset-password', methods=['POST'])
@jwt_required()
@require_user_access
def reset_user_password(user_id):
    current_user = get_current_user()
    target_user = User.query.get_or_404(user_id)

    if current_user.id == target_user.id:
        return jsonify({'error': 'Use change-password endpoint for your own password'}), 400

    temp_password = generate_temp_password()
    target_user.set_password(temp_password)
    target_user.updated_at = db.func.now()
    db.session.commit()

    log_audit('user_password_reset', 'user', target_user.id, {'by': current_user.id})

    return jsonify({
        'message': 'Password reset successfully',
        'temp_password': temp_password
    }), 200


@bp.route('/<int:user_id>', methods=['DELETE'])
@jwt_required()
@require_org_admin
@require_user_access
def delete_user(user_id):
    current_user = get_current_user()
    target_user = User.query.get_or_404(user_id)

    if current_user.id == target_user.id:
        return jsonify({'error': 'Cannot delete your own account'}), 403

    if target_user.has_role(RoleName.SUPER_ADMIN) and not is_super_admin():
        return jsonify({'error': 'Only super admins can delete a super admin'}), 403

    from app.models import AuditLog
    AuditLog.query.filter_by(user_id=target_user.id).update({'user_id': None})
    target_email = target_user.email
    db.session.delete(target_user)
    db.session.commit()
    delete_user_doc(user_id)

    log_audit('user_deleted', 'user', user_id, {'email': target_email})
    return jsonify({'message': 'User deleted successfully'}), 200


@bp.route('/roles', methods=['GET'])
@jwt_required()
def get_available_roles():
    user = get_current_user()
    permitted_roles = get_permitted_roles(user)

    roles = Role.query.filter(Role.name.in_(permitted_roles)).all()

    return jsonify({'roles': [r.to_dict() for r in roles]}), 200