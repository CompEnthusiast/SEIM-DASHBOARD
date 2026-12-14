"""Seed script: creates role rows and an initial SUPER_ADMIN account.

Usage:
    venv/Scripts/python seed.py [email] [password] [full_name]

Defaults: admin@ai-siem.local / Admin@123! / Platform Admin
Run once after the database is created.
"""
import sys
from app import create_app, db
from app.models import Organisation, User, Role, UserRole, RoleName, AccountStatus, init_roles


def seed(email, password, full_name):
    app = create_app('development')
    with app.app_context():
        db.create_all()
        init_roles()

        if User.query.filter_by(email=email).first():
            print(f'User {email} already exists - nothing to do.')
            return

        org = Organisation.query.filter_by(name='Platform').first()
        if not org:
            org = Organisation(name='Platform', status=AccountStatus.ACTIVE)
            db.session.add(org)
            db.session.flush()

        user = User(
            email=email,
            full_name=full_name,
            organisation_id=org.id,
            status=AccountStatus.ACTIVE
        )
        user.set_password(password)
        db.session.add(user)
        db.session.flush()

        role = Role.query.filter_by(name=RoleName.SUPER_ADMIN).first()
        db.session.add(UserRole(user_id=user.id, role_id=role.id))
        db.session.commit()

        print(f'Seeded SUPER_ADMIN: {email} (organisation: {org.name})')


if __name__ == '__main__':
    email = sys.argv[1] if len(sys.argv) > 1 else 'admin@ai-siem.local'
    password = sys.argv[2] if len(sys.argv) > 2 else 'Admin@123!'
    full_name = sys.argv[3] if len(sys.argv) > 3 else 'Platform Admin'
    seed(email, password, full_name)