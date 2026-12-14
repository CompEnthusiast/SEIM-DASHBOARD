"""Synchronize relational SQLAlchemy records into MongoDB Atlas collections."""

from __future__ import annotations

from flask import current_app


def _get_mongo():
    if current_app.config.get('TESTING'):
        return None
    return getattr(current_app, 'mongo', None)


def _user_doc(user) -> dict:
    doc = user.to_dict()
    doc['role_descriptions'] = [
        {'name': ur.role.name.value, 'description': ur.role.description}
        for ur in user.user_roles if ur.role
    ]
    return doc


def sync_user(user) -> None:
    mdb = _get_mongo()
    if mdb is None or user is None:
        return
    try:
        mdb.users.update_one({'id': user.id}, {'$set': _user_doc(user)}, upsert=True)
    except Exception:
        pass


def delete_user_doc(user_id: int) -> None:
    mdb = _get_mongo()
    if mdb is None:
        return
    try:
        mdb.users.delete_one({'id': user_id})
    except Exception:
        pass


def sync_organisation(org) -> None:
    mdb = _get_mongo()
    if mdb is None or org is None:
        return
    try:
        from app.models import User, AccountStatus
        doc = org.to_dict()
        doc['total_users'] = User.query.filter_by(organisation_id=org.id).count()
        doc['active_users'] = User.query.filter_by(organisation_id=org.id, status=AccountStatus.ACTIVE).count()
        mdb.organisations.update_one({'id': org.id}, {'$set': doc}, upsert=True)
    except Exception:
        pass


def delete_organisation_doc(org_id: int) -> None:
    mdb = _get_mongo()
    if mdb is None:
        return
    try:
        mdb.organisations.delete_one({'id': org_id})
    except Exception:
        pass


def sync_audit_log(log_entry, user_email: str | None = None) -> None:
    mdb = _get_mongo()
    if mdb is None or log_entry is None:
        return
    try:
        doc = log_entry.to_dict()
        if user_email:
            doc['user_email'] = user_email
        elif log_entry.user:
            doc['user_email'] = log_entry.user.email
        mdb.audit_logs.update_one({'id': log_entry.id}, {'$set': doc}, upsert=True)
    except Exception:
        pass


def sync_record(collection_name: str, obj) -> None:
    mdb = _get_mongo()
    if mdb is None or obj is None:
        return
    try:
        mdb[collection_name].update_one({'id': obj.id}, {'$set': obj.to_dict()}, upsert=True)
    except Exception:
        pass


def delete_record(collection_name: str, obj_id: int) -> None:
    mdb = _get_mongo()
    if mdb is None:
        return
    try:
        mdb[collection_name].delete_one({'id': obj_id})
    except Exception:
        pass


def sync_all_to_mongo() -> dict:
    """Create helpful indexes and upsert all existing SQL records to MongoDB Atlas."""
    mdb = _get_mongo()
    if mdb is None:
        return {'synced': False, 'reason': 'mongodb_unavailable'}

    try:
        mdb.client.admin.command('ping')
    except Exception as exc:
        return {'synced': False, 'reason': str(exc)}

    from app.models import (
        Role, Organisation, User, AuditLog,
        SecurityAlert, SecurityIncident, ThreatIndicator, SecurityReport, SiemSetting
    )

    try:
        mdb.users.create_index('id', unique=True)
        mdb.users.create_index('email', unique=True)
        mdb.roles.create_index('id', unique=True)
        mdb.organisations.create_index('id', unique=True)
        mdb.audit_logs.create_index('id', unique=True)
        mdb.security_alerts.create_index('id', unique=True)
        mdb.security_incidents.create_index('id', unique=True)
        mdb.threat_indicators.create_index('id', unique=True)
        mdb.security_reports.create_index('id', unique=True)
        mdb.siem_settings.create_index('organisation_id', unique=True)
    except Exception:
        pass

    counts = {}
    for r in Role.query.all():
        sync_record('roles', r)
    counts['roles'] = Role.query.count()

    for org in Organisation.query.all():
        sync_organisation(org)
    counts['organisations'] = Organisation.query.count()

    for u in User.query.all():
        sync_user(u)
    counts['users'] = User.query.count()

    for log in AuditLog.query.all():
        sync_audit_log(log)
    counts['audit_logs'] = AuditLog.query.count()

    for a in SecurityAlert.query.all():
        sync_record('security_alerts', a)
    counts['security_alerts'] = SecurityAlert.query.count()

    for inc in SecurityIncident.query.all():
        sync_record('security_incidents', inc)
    counts['security_incidents'] = SecurityIncident.query.count()

    for ioc in ThreatIndicator.query.all():
        sync_record('threat_indicators', ioc)
    counts['threat_indicators'] = ThreatIndicator.query.count()

    for rep in SecurityReport.query.all():
        sync_record('security_reports', rep)
    counts['security_reports'] = SecurityReport.query.count()

    for st in SiemSetting.query.all():
        mdb.siem_settings.update_one(
            {'organisation_id': st.organisation_id},
            {'$set': st.to_dict(mask_keys=True)},
            upsert=True,
        )
    counts['siem_settings'] = SiemSetting.query.count()

    return {'synced': True, 'counts': counts}

