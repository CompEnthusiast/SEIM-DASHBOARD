from datetime import datetime
from enum import Enum
from app import db, bcrypt
from sqlalchemy import Enum as SQLEnum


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
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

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
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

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
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    last_login = db.Column(db.DateTime)

    user_roles = db.relationship('UserRole', backref='user', lazy=True, cascade='all, delete-orphan')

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
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    __table_args__ = (db.UniqueConstraint('user_id', 'role_id', name='unique_user_role'),)


class AuditLog(db.Model):
    __tablename__ = 'audit_logs'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    organisation_id = db.Column(db.Integer, db.ForeignKey('organisations.id'), nullable=False, index=True)
    action = db.Column(db.String(100), nullable=False)
    resource_type = db.Column(db.String(50))
    resource_id = db.Column(db.Integer)
    details = db.Column(db.JSON)
    ip_address = db.Column(db.String(45))
    user_agent = db.Column(db.String(500))
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False, index=True)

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