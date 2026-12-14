from collections import defaultdict
from functools import wraps
import time
from flask import jsonify, request, current_app
from flask_jwt_extended import verify_jwt_in_request, get_current_user
from app.models import RoleName

_RATE_BUCKETS = defaultdict(list)


def rate_limit(max_requests=30, window_seconds=60):
    """Lightweight sliding-window rate limiter (disabled in TESTING mode)."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            if current_app.config.get('TESTING'):
                return fn(*args, **kwargs)
            key = f"{request.remote_addr or 'local'}:{request.endpoint}"
            now = time.time()
            bucket = [ts for ts in _RATE_BUCKETS[key] if now - ts < window_seconds]
            if len(bucket) >= max_requests:
                _RATE_BUCKETS[key] = bucket
                return jsonify({'error': 'Too many requests. Please try again shortly.'}), 429
            bucket.append(now)
            _RATE_BUCKETS[key] = bucket
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def jwt_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        return fn(*args, **kwargs)
    return wrapper


def get_current_user_id():
    user = get_current_user()
    return user.id if user else None


def get_current_organisation_id():
    user = get_current_user()
    return user.organisation_id if user else None


def get_current_user_roles():
    user = get_current_user()
    return [ur.role.name for ur in user.user_roles] if user else []


def has_role(*role_names):
    user_roles = get_current_user_roles()
    role_values = [r.value if isinstance(r, RoleName) else r for r in role_names]
    return any(ur.value in role_values for ur in user_roles)


def is_super_admin():
    return has_role(RoleName.SUPER_ADMIN)


def is_org_admin():
    return has_role(RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)


def is_security_analyst():
    return has_role(RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)


def is_soc_viewer():
    return has_role(RoleName.SOC_VIEWER, RoleName.SECURITY_ANALYST, RoleName.ORG_ADMIN, RoleName.SUPER_ADMIN)


def require_role(*role_names):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            if not has_role(*role_names):
                return jsonify({'error': 'Insufficient permissions'}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def require_super_admin(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        if not is_super_admin():
            return jsonify({'error': 'Super admin access required'}), 403
        return fn(*args, **kwargs)
    return wrapper


def require_org_admin(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        if not is_org_admin():
            return jsonify({'error': 'Organisation admin access required'}), 403
        return fn(*args, **kwargs)
    return wrapper


def require_same_organisation(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        user = get_current_user()
        target_org_id = kwargs.get('organisation_id') or request.args.get('organisation_id')

        if target_org_id and int(target_org_id) != user.organisation_id:
            if not is_super_admin():
                return jsonify({'error': 'Access denied: different organisation'}), 403
        return fn(*args, **kwargs)
    return wrapper


def require_user_access(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        user = get_current_user()
        target_user_id = kwargs.get('user_id') or request.args.get('user_id')

        if target_user_id and int(target_user_id) != user.id:
            if not is_org_admin():
                return jsonify({'error': 'Access denied: cannot manage other users'}), 403

            from app.models import User
            target_user = User.query.get(int(target_user_id))
            if target_user and target_user.organisation_id != user.organisation_id:
                if not is_super_admin():
                    return jsonify({'error': 'Access denied: user belongs to different organisation'}), 403
        return fn(*args, **kwargs)
    return wrapper


def tenant_isolation(query, model):
    user = get_current_user()
    if not user:
        return query.filter(model.id == -1)

    if is_super_admin():
        return query

    if hasattr(model, 'organisation_id'):
        return query.filter(model.organisation_id == user.organisation_id)

    if model.__name__ == 'User':
        return query.filter(model.organisation_id == user.organisation_id)

    return query


def log_audit(action, resource_type=None, resource_id=None, details=None):
    from app import db
    from app.models import AuditLog
    from flask import request

    user = get_current_user()
    if not user:
        return

    log = AuditLog(
        user_id=user.id,
        organisation_id=user.organisation_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        details=details,
        ip_address=request.remote_addr if request else None,
        user_agent=request.headers.get('User-Agent') if request else None
    )
    db.session.add(log)
    db.session.commit()
    from app.mongo_sync import sync_audit_log
    sync_audit_log(log, user_email=user.email)