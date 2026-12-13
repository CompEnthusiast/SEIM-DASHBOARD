from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    create_access_token, create_refresh_token,
    jwt_required, get_current_user, get_jwt_identity,
    set_access_cookies, set_refresh_cookies, unset_jwt_cookies
)
from app import db, bcrypt
from app.models import User, Role, UserRole, RoleName, AccountStatus, AuditLog
from app.decorators import log_audit
from datetime import datetime
import re


bp = Blueprint('auth', __name__, url_prefix='/api/auth')


@bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()

    if not data:
        return jsonify({'error': 'Request body required'}), 400

    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    remember_me = data.get('remember_me', False)

    if not email or not password:
        return jsonify({'error': 'Email and password are required'}), 400

    if not re.match(r'^[^@]+@[^@]+\.[^@]+$', email):
        return jsonify({'error': 'Invalid email format'}), 400

    user = User.query.filter_by(email=email).first()

    if not user or not user.check_password(password):
        log_audit('login_failed', 'user', None, {'email': email, 'reason': 'invalid_credentials'})
        return jsonify({'error': 'Invalid email or password'}), 401

    if user.status != AccountStatus.ACTIVE:
        log_audit('login_failed', 'user', user.id, {'email': email, 'reason': 'account_not_active', 'status': user.status.value})
        return jsonify({'error': 'Account is not active'}), 403

    user.last_login = datetime.utcnow()
    db.session.commit()

    access_token = create_access_token(identity=user.id)
    refresh_token = create_refresh_token(identity=user.id)

    response = jsonify({
        'user': user.to_dict(),
        'access_token': access_token,
        'refresh_token': refresh_token
    })

    log_audit('login_success', 'user', user.id, {'email': email, 'remember_me': remember_me})

    return response, 200


@bp.route('/logout', methods=['POST'])
@jwt_required
def logout():
    user = get_current_user()
    log_audit('logout', 'user', user.id if user else None)

    response = jsonify({'message': 'Logged out successfully'})
    unset_jwt_cookies(response)
    return response, 200


@bp.route('/me', methods=['GET'])
@jwt_required
def me():
    user = get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404

    return jsonify({'user': user.to_dict()}), 200


@bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    current_user_id = get_jwt_identity()
    user = User.query.get(current_user_id)

    if not user or user.status != AccountStatus.ACTIVE:
        return jsonify({'error': 'User not found or inactive'}), 401

    access_token = create_access_token(identity=current_user_id)
    return jsonify({'access_token': access_token}), 200


@bp.route('/change-password', methods=['POST'])
@jwt_required
def change_password():
    user = get_current_user()
    data = request.get_json()

    if not data:
        return jsonify({'error': 'Request body required'}), 400

    current_password = data.get('current_password', '')
    new_password = data.get('new_password', '')
    confirm_password = data.get('confirm_password', '')

    if not current_password or not new_password or not confirm_password:
        return jsonify({'error': 'All password fields are required'}), 400

    if not user.check_password(current_password):
        log_audit('password_change_failed', 'user', user.id, {'reason': 'incorrect_current_password'})
        return jsonify({'error': 'Current password is incorrect'}), 401

    if new_password != confirm_password:
        return jsonify({'error': 'New passwords do not match'}), 400

    if len(new_password) < 8:
        return jsonify({'error': 'Password must be at least 8 characters'}), 400

    if not re.search(r'[A-Z]', new_password):
        return jsonify({'error': 'Password must contain at least one uppercase letter'}), 400

    if not re.search(r'[a-z]', new_password):
        return jsonify({'error': 'Password must contain at least one lowercase letter'}), 400

    if not re.search(r'\d', new_password):
        return jsonify({'error': 'Password must contain at least one number'}), 400

    if not re.search(r'[!@#$%^&*(),.?":{}|<>]', new_password):
        return jsonify({'error': 'Password must contain at least one special character'}), 400

    user.set_password(new_password)
    user.updated_at = datetime.utcnow()
    db.session.commit()

    log_audit('password_changed', 'user', user.id)

    return jsonify({'message': 'Password changed successfully'}), 200


def create_initial_super_admin(email, password, full_name, organisation_name):
    from app import db
    from app.models import Organisation, Role, UserRole, RoleName, AccountStatus

    org = Organisation.query.filter_by(name=organisation_name).first()
    if not org:
        org = Organisation(name=organisation_name, status=AccountStatus.ACTIVE)
        db.session.add(org)
        db.session.flush()

    if User.query.filter_by(email=email).first():
        return None, 'Email already exists'

    user = User(
        email=email,
        full_name=full_name,
        organisation_id=org.id,
        status=AccountStatus.ACTIVE
    )
    user.set_password(password)
    db.session.add(user)
    db.session.flush()

    super_admin_role = Role.query.filter_by(name=RoleName.SUPER_ADMIN).first()
    if super_admin_role:
        user_role = UserRole(user_id=user.id, role_id=super_admin_role.id)
        db.session.add(user_role)

    db.session.commit()
    return user, None