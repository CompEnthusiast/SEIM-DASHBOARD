from datetime import datetime, timezone
from enum import Enum
from app import db, bcrypt
from sqlalchemy import Enum as SQLEnum


def utcnow():
    """Return naive UTC timestamp without triggering Python 3.12+ utcnow() deprecation."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class AccountStatus(Enum):
    ACTIVE = 'active'
    SUSPENDED = 'suspended'
    PENDING = 'pending'


class RoleName(Enum):
    SUPER_ADMIN = 'super_admin'
    ORG_ADMIN = 'org_admin'
    SECURITY_ANALYST = 'security_analyst'
    SOC_VIEWER = 'soc_viewer'


class Organisation(db.Model):
    __tablename__ = 'organisations'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(255), nullable=False)
    logo_url = db.Column(db.String(500))
    status = db.Column(SQLEnum(AccountStatus), default=AccountStatus.ACTIVE, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    users = db.relationship('User', backref='organisation', lazy=True, cascade='all, delete-orphan')

    def to_dict(self, include_users=False):
        data = {
            'id': self.id,
            'name': self.name,
            'logo_url': self.logo_url,
            'status': self.status.value,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }
        if include_users:
            data['users'] = [u.to_dict() for u in self.users]
        return data


class Role(db.Model):
    __tablename__ = 'roles'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(SQLEnum(RoleName), unique=True, nullable=False)
    description = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    user_roles = db.relationship('UserRole', backref='role', lazy=True)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name.value,
            'description': self.description,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class User(db.Model):
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    full_name = db.Column(db.String(255), nullable=False)
    phone = db.Column(db.String(50))
    profile_image_url = db.Column(db.String(500))
    status = db.Column(SQLEnum(AccountStatus), default=AccountStatus.ACTIVE, nullable=False)
    organisation_id = db.Column(db.Integer, db.ForeignKey('organisations.id'), nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)
    last_login = db.Column(db.DateTime)

    user_roles = db.relationship(
        'UserRole',
        foreign_keys='UserRole.user_id',
        backref='user',
        lazy=True,
        cascade='all, delete-orphan'
    )

    def set_password(self, password):
        self.password_hash = bcrypt.generate_password_hash(password).decode('utf-8')

    def check_password(self, password):
        return bcrypt.check_password_hash(self.password_hash, password)

    def get_roles(self):
        return [ur.role.name for ur in self.user_roles]

    def has_role(self, role_name):
        if isinstance(role_name, RoleName):
            role_name = role_name.value
        return any(ur.role.name.value == role_name for ur in self.user_roles)

    def get_highest_role(self):
        role_hierarchy = {
            RoleName.SUPER_ADMIN: 4,
            RoleName.ORG_ADMIN: 3,
            RoleName.SECURITY_ANALYST: 2,
            RoleName.SOC_VIEWER: 1
        }
        highest = None
        highest_value = 0
        for ur in self.user_roles:
            value = role_hierarchy.get(ur.role.name, 0)
            if value > highest_value:
                highest_value = value
                highest = ur.role.name
        return highest

    def to_dict(self, include_sensitive=False):
        data = {
            'id': self.id,
            'email': self.email,
            'full_name': self.full_name,
            'phone': self.phone,
            'profile_image_url': self.profile_image_url,
            'status': self.status.value,
            'organisation_id': self.organisation_id,
            'organisation_name': self.organisation.name if self.organisation else None,
            'organisation_logo': self.organisation.logo_url if self.organisation else None,
            'roles': [ur.role.name.value for ur in self.user_roles],
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'last_login': self.last_login.isoformat() if self.last_login else None
        }
        if include_sensitive:
            data['password_hash'] = self.password_hash
        return data


class UserRole(db.Model):
    __tablename__ = 'user_roles'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    role_id = db.Column(db.Integer, db.ForeignKey('roles.id'), nullable=False, index=True)
    assigned_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    __table_args__ = (db.UniqueConstraint('user_id', 'role_id', name='unique_user_role'),)


class AuditLog(db.Model):
    __tablename__ = 'audit_logs'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True, index=True)
    organisation_id = db.Column(db.Integer, db.ForeignKey('organisations.id'), nullable=True, index=True)
    action = db.Column(db.String(100), nullable=False)
    resource_type = db.Column(db.String(50))
    resource_id = db.Column(db.Integer)
    details = db.Column(db.JSON)
    ip_address = db.Column(db.String(45))
    user_agent = db.Column(db.String(500))
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False, index=True)

    user = db.relationship('User', backref='audit_logs')
    organisation = db.relationship('Organisation', backref='audit_logs')

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'organisation_id': self.organisation_id,
            'action': self.action,
            'resource_type': self.resource_type,
            'resource_id': self.resource_id,
            'details': self.details,
            'ip_address': self.ip_address,
            'user_agent': self.user_agent,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class PasswordResetToken(db.Model):
    __tablename__ = 'password_reset_tokens'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    token = db.Column(db.String(128), unique=True, nullable=False, index=True)
    expires_at = db.Column(db.DateTime, nullable=False)
    used = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)

    user = db.relationship('User', backref='reset_tokens')


class SecurityAlert(db.Model):
    __tablename__ = 'security_alerts'

    id = db.Column(db.Integer, primary_key=True)
    organisation_id = db.Column(db.Integer, db.ForeignKey('organisations.id'), nullable=False, index=True)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    rule_name = db.Column(db.String(255), nullable=False)
    category = db.Column(db.String(100), default='anomaly', nullable=False)
    severity = db.Column(db.String(32), default='medium', nullable=False, index=True)
    risk_score = db.Column(db.Integer, default=50, nullable=False)
    confidence = db.Column(db.Float, default=0.75, nullable=False)
    status = db.Column(db.String(32), default='open', nullable=False, index=True)
    source = db.Column(db.String(120), default='log_stream')
    source_ip = db.Column(db.String(64))
    target = db.Column(db.String(255))
    mitre_tactic = db.Column(db.String(120))
    mitre_technique = db.Column(db.String(255))
    raw_log = db.Column(db.Text, nullable=False)
    ai_summary = db.Column(db.Text)
    remediation = db.Column(db.Text)
    analysis_mode = db.Column(db.String(32), default='local_ml')
    iocs = db.Column(db.JSON)
    incident_id = db.Column(db.Integer, db.ForeignKey('security_incidents.id'), nullable=True)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False, index=True)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'organisation_id': self.organisation_id,
            'created_by': self.created_by,
            'rule_name': self.rule_name,
            'category': self.category,
            'severity': self.severity,
            'risk_score': self.risk_score,
            'confidence': self.confidence,
            'status': self.status,
            'source': self.source,
            'source_ip': self.source_ip,
            'target': self.target,
            'mitre_tactic': self.mitre_tactic,
            'mitre_technique': self.mitre_technique,
            'raw_log': self.raw_log,
            'ai_summary': self.ai_summary,
            'remediation': self.remediation,
            'analysis_mode': self.analysis_mode,
            'iocs': self.iocs or {},
            'incident_id': self.incident_id,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class SecurityIncident(db.Model):
    __tablename__ = 'security_incidents'

    id = db.Column(db.Integer, primary_key=True)
    organisation_id = db.Column(db.Integer, db.ForeignKey('organisations.id'), nullable=False, index=True)
    created_by = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    assigned_to = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    title = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text)
    severity = db.Column(db.String(32), default='high', nullable=False, index=True)
    status = db.Column(db.String(32), default='open', nullable=False, index=True)
    ai_playbook = db.Column(db.JSON)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False, index=True)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    alerts = db.relationship('SecurityAlert', backref='incident', lazy=True)

    def to_dict(self):
        return {
            'id': self.id,
            'organisation_id': self.organisation_id,
            'created_by': self.created_by,
            'assigned_to': self.assigned_to,
            'title': self.title,
            'description': self.description,
            'severity': self.severity,
            'status': self.status,
            'ai_playbook': self.ai_playbook,
            'alert_count': len(self.alerts),
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class ThreatIndicator(db.Model):
    __tablename__ = 'threat_indicators'

    id = db.Column(db.Integer, primary_key=True)
    organisation_id = db.Column(db.Integer, db.ForeignKey('organisations.id'), nullable=False, index=True)
    ioc_type = db.Column(db.String(32), nullable=False)  # ip, domain, hash, url, cve
    value = db.Column(db.String(500), nullable=False, index=True)
    threat_type = db.Column(db.String(120), default='Malicious Infrastructure')
    severity = db.Column(db.String(32), default='high', nullable=False)
    confidence = db.Column(db.Integer, default=85, nullable=False)
    source = db.Column(db.String(120), default='SOC Analyst')
    description = db.Column(db.Text)
    is_blocked = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'organisation_id': self.organisation_id,
            'ioc_type': self.ioc_type,
            'value': self.value,
            'threat_type': self.threat_type,
            'severity': self.severity,
            'confidence': self.confidence,
            'source': self.source,
            'description': self.description,
            'is_blocked': self.is_blocked,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class SiemSetting(db.Model):
    __tablename__ = 'siem_settings'

    id = db.Column(db.Integer, primary_key=True)
    organisation_id = db.Column(db.Integer, db.ForeignKey('organisations.id'), unique=True, nullable=False, index=True)
    ai_provider = db.Column(db.String(32), default='freellm', nullable=False)
    freellm_api_key = db.Column(db.String(255), default='')
    freellm_base_url = db.Column(db.String(500), default='http://localhost:3001/v1')
    gemini_api_key = db.Column(db.String(255), default='')
    openai_api_key = db.Column(db.String(255), default='')
    auto_triage = db.Column(db.Boolean, default=True, nullable=False)
    anomaly_threshold = db.Column(db.Integer, default=60, nullable=False)
    retention_days = db.Column(db.Integer, default=90, nullable=False)
    alert_email = db.Column(db.String(255), default='')
    wazuh_enabled = db.Column(db.Boolean, default=False, nullable=False)
    wazuh_url = db.Column(db.String(500), default='')
    webhook_url = db.Column(db.String(500), default='')
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self, mask_keys=True):
        def _mask(k):
            if not k:
                return ''
            return f"{k[:6]}...{k[-4:]}" if len(k) > 10 else '****'

        return {
            'id': self.id,
            'organisation_id': self.organisation_id,
            'ai_provider': self.ai_provider,
            'has_freellm_key': bool(self.freellm_api_key),
            'freellm_api_key_masked': _mask(self.freellm_api_key) if mask_keys else self.freellm_api_key,
            'freellm_base_url': self.freellm_base_url or '',
            'has_gemini_key': bool(self.gemini_api_key),
            'has_openai_key': bool(self.openai_api_key),
            'gemini_api_key_masked': _mask(self.gemini_api_key) if mask_keys else self.gemini_api_key,
            'openai_api_key_masked': _mask(self.openai_api_key) if mask_keys else self.openai_api_key,
            'auto_triage': self.auto_triage,
            'anomaly_threshold': self.anomaly_threshold,
            'retention_days': self.retention_days,
            'alert_email': self.alert_email,
            'wazuh_enabled': self.wazuh_enabled,
            'wazuh_url': self.wazuh_url,
            'webhook_url': self.webhook_url,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class SecurityReport(db.Model):
    __tablename__ = 'security_reports'

    id = db.Column(db.Integer, primary_key=True)
    organisation_id = db.Column(db.Integer, db.ForeignKey('organisations.id'), nullable=False, index=True)
    generated_by = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    title = db.Column(db.String(255), nullable=False)
    report_type = db.Column(db.String(64), default='executive_summary', nullable=False)
    summary = db.Column(db.JSON, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow, nullable=False, index=True)

    def to_dict(self):
        return {
            'id': self.id,
            'organisation_id': self.organisation_id,
            'generated_by': self.generated_by,
            'title': self.title,
            'report_type': self.report_type,
            'summary': self.summary,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


def init_roles():
    roles_data = [
        (RoleName.SUPER_ADMIN, 'Platform-wide administrator with full access to all organisations'),
        (RoleName.ORG_ADMIN, 'Organisation administrator managing users and settings within their organisation'),
        (RoleName.SECURITY_ANALYST, 'Security analyst investigating alerts and managing incidents'),
        (RoleName.SOC_VIEWER, 'Read-only access to dashboards, alerts and reports')
    ]

    for role_name, description in roles_data:
        if not Role.query.filter_by(name=role_name).first():
            role = Role(name=role_name, description=description)
            db.session.add(role)

    db.session.commit()
