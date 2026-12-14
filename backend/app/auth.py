from datetime import timedelta
import re
import secrets
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import (
    create_access_token, create_refresh_token,
    jwt_required, get_current_user, get_jwt_identity,
    unset_jwt_cookies
)
from app import db
from app.models import (
    User, Organisation, Role, UserRole, RoleName,
    AccountStatus, AuditLog, PasswordResetToken, utcnow
)
from app.decorators import log_audit, rate_limit
from app.mongo_sync import sync_user, sync_organisation, sync_audit_log


bp = Blueprint('auth', __name__, url_prefix='/api/auth')


def _audit_no_auth(user_id, organisation_id, action, resource_type=None, resource_id=None, details=None):
    """Record an audit log entry without requiring a JWT context (login / failed login)."""
    log = AuditLog(
        user_id=user_id,
        organisation_id=organisation_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        details=details,
        ip_address=request.remote_addr if request else None,
        user_agent=request.headers.get('User-Agent') if request else None
    )
    db.session.add(log)
    db.session.commit()
    sync_audit_log(log)


def _validate_password_strength(password):
    if len(password) < 8:
        return 'Password must be at least 8 characters'
    if not re.search(r'[A-Z]', password):
        return 'Password must contain at least one uppercase letter'
    if not re.search(r'[a-z]', password):
        return 'Password must contain at least one lowercase letter'
    if not re.search(r'\d', password):
        return 'Password must contain at least one number'
    if not re.search(r'[!@#$%^&*(),.?":{}|<>]', password):
        return 'Password must contain at least one special character'
    return None


@bp.route('/register', methods=['POST'])
@rate_limit(max_requests=10, window_seconds=60)
def register():
    """Register a new organisation and its initial ORG_ADMIN user."""
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Request body required'}), 400

    email = data.get('email', '').strip().lower()
    full_name = data.get('full_name', '').strip()
    organisation_name = data.get('organisation_name', '').strip()
    password = data.get('password', '')
    confirm_password = data.get('confirm_password', '')

    if not email or not full_name or not organisation_name or not password:
        return jsonify({'error': 'Email, full name, organisation name, and password are required'}), 400

    if not re.match(r'^[^@]+@[^@]+\.[^@]+$', email):
        return jsonify({'error': 'Invalid email format'}), 400

    if confirm_password and password != confirm_password:
        return jsonify({'error': 'Passwords do not match'}), 400

    pw_err = _validate_password_strength(password)
    if pw_err:
        return jsonify({'error': pw_err}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'Email already exists'}), 409

    if Organisation.query.filter_by(name=organisation_name).first():
        return jsonify({'error': 'Organisation name already exists'}), 409

    org = Organisation(name=organisation_name, status=AccountStatus.ACTIVE)
    db.session.add(org)
    db.session.flush()

    user = User(
        email=email,
        full_name=full_name,
        organisation_id=org.id,
        status=AccountStatus.ACTIVE,
        last_login=utcnow()
    )
    user.set_password(password)
    db.session.add(user)
    db.session.flush()

    org_admin_role = Role.query.filter_by(name=RoleName.ORG_ADMIN).first()
    if org_admin_role:
        db.session.add(UserRole(user_id=user.id, role_id=org_admin_role.id))

    db.session.commit()
    sync_organisation(org)
    sync_user(user)

    access_token = create_access_token(identity=user.id)
    refresh_token = create_refresh_token(identity=user.id)

    _audit_no_auth(user.id, org.id, 'user_registered', 'user', user.id, {'email': email})

    return jsonify({
        'message': 'Account created successfully',
        'user': user.to_dict(),
        'access_token': access_token,
        'refresh_token': refresh_token
    }), 201


@bp.route('/login', methods=['POST'])
@rate_limit(max_requests=20, window_seconds=60)
def login():
    data = request.get_json()

    if not data:
        return jsonify({'error': 'Request body required'}), 400

    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    remember_me = bool(data.get('remember_me', False))

    if not email or not password:
        return jsonify({'error': 'Email and password are required'}), 400

    if not re.match(r'^[^@]+@[^@]+\.[^@]+$', email):
        return jsonify({'error': 'Invalid email format'}), 400

    user = User.query.filter_by(email=email).first()

    if not user or not user.check_password(password):
        _audit_no_auth(
            user.id if user else None,
            user.organisation_id if user else None,
            'login_failed', 'user', user.id if user else None,
            {'email': email, 'reason': 'invalid_credentials'}
        )
        return jsonify({'error': 'Invalid email or password'}), 401

    if user.status != AccountStatus.ACTIVE:
        _audit_no_auth(user.id, user.organisation_id, 'login_failed', 'user', user.id,
                       {'email': email, 'reason': 'account_not_active', 'status': user.status.value})
        return jsonify({'error': 'Account is not active'}), 403

    if user.organisation and user.organisation.status != AccountStatus.ACTIVE:
        _audit_no_auth(user.id, user.organisation_id, 'login_failed', 'user', user.id,
                       {'email': email, 'reason': 'organisation_not_active'})
        return jsonify({'error': 'Your organisation is currently suspended'}), 403

    user.last_login = utcnow()
    db.session.commit()
    sync_user(user)

    refresh_delta = timedelta(days=30) if remember_me else timedelta(days=1)
    access_token = create_access_token(identity=user.id)
    refresh_token = create_refresh_token(identity=user.id, expires_delta=refresh_delta)

    response = jsonify({
        'user': user.to_dict(),
        'access_token': access_token,
        'refresh_token': refresh_token
    })

    _audit_no_auth(user.id, user.organisation_id, 'login_success', 'user', user.id,
                   {'email': email, 'remember_me': remember_me})

    return response, 200


@bp.route('/logout', methods=['POST'])
@jwt_required()
def logout():
    user = get_current_user()
    if user:
        _audit_no_auth(user.id, user.organisation_id, 'logout', 'user', user.id)

    response = jsonify({'message': 'Logged out successfully'})
    unset_jwt_cookies(response)
    return response, 200


@bp.route('/me', methods=['GET'])
@jwt_required()
def me():
    user = get_current_user()
    if not user:
        return jsonify({'error': 'User not found'}), 404

    return jsonify({'user': user.to_dict()}), 200


@bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    current_user_id = get_jwt_identity()
    try:
        uid = int(current_user_id)
    except (TypeError, ValueError):
        return jsonify({'error': 'Invalid token identity'}), 401

    user = db.session.get(User, uid)

    if not user or user.status != AccountStatus.ACTIVE:
        return jsonify({'error': 'User not found or inactive'}), 401

    if user.organisation and user.organisation.status != AccountStatus.ACTIVE:
        return jsonify({'error': 'Organisation is suspended'}), 403

    access_token = create_access_token(identity=user.id)
    return jsonify({'access_token': access_token}), 200


@bp.route('/forgot-password', methods=['POST'])
@rate_limit(max_requests=10, window_seconds=60)
def forgot_password():
    data = request.get_json()
    if not data or not data.get('email'):
        return jsonify({'error': 'Email is required'}), 400

    email = data['email'].strip().lower()
    user = User.query.filter_by(email=email).first()

    resp = {'message': 'If an account with that email exists, a reset token has been generated.'}
    if user and user.status == AccountStatus.ACTIVE:
        token = secrets.token_urlsafe(32)
        reset_entry = PasswordResetToken(
            user_id=user.id,
            token=token,
            expires_at=utcnow() + timedelta(minutes=30)
        )
        db.session.add(reset_entry)
        db.session.commit()
        _audit_no_auth(user.id, user.organisation_id, 'password_reset_requested', 'user', user.id)
        if current_app.debug or current_app.config.get('TESTING'):
            resp['reset_token'] = token

    return jsonify(resp), 200


@bp.route('/reset-password', methods=['POST'])
@rate_limit(max_requests=10, window_seconds=60)
def reset_password():
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Request body required'}), 400

    token = (data.get('token') or '').strip()
    new_password = data.get('new_password', '')
    confirm_password = data.get('confirm_password', '')

    if not token or not new_password or not confirm_password:
        return jsonify({'error': 'Token and new password are required'}), 400

    if new_password != confirm_password:
        return jsonify({'error': 'Passwords do not match'}), 400

    pw_err = _validate_password_strength(new_password)
    if pw_err:
        return jsonify({'error': pw_err}), 400

    reset_entry = PasswordResetToken.query.filter_by(token=token, used=False).first()
    if not reset_entry or reset_entry.expires_at < utcnow():
        return jsonify({'error': 'Invalid or expired reset token'}), 400

    user = db.session.get(User, reset_entry.user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404

    user.set_password(new_password)
    user.updated_at = utcnow()
    reset_entry.used = True
    db.session.commit()

    _audit_no_auth(user.id, user.organisation_id, 'password_reset_completed', 'user', user.id)
    return jsonify({'message': 'Password reset successfully. You can now sign in.'}), 200


@bp.route('/change-password', methods=['POST'])
@jwt_required()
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

    pw_err = _validate_password_strength(new_password)
    if pw_err:
        return jsonify({'error': pw_err}), 400

    user.set_password(new_password)
    user.updated_at = utcnow()
    db.session.commit()

    log_audit('password_changed', 'user', user.id)

    return jsonify({'message': 'Password changed successfully'}), 200


def create_initial_super_admin(email, password, full_name, organisation_name):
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
