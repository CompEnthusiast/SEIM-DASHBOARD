import pytest
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))


@pytest.fixture(scope='session')
def app():
    os.environ['FLASK_ENV'] = 'testing'
    os.environ['DATABASE_URL'] = 'sqlite:///:memory:'
    os.environ['JWT_SECRET_KEY'] = 'test-secret'
    os.environ['MONGO_URI'] = 'mongodb://localhost:27017/test'

    from app import create_app, db
    from app.models import Role, RoleName

    app = create_app('testing')

    with app.app_context():
        db.create_all()

        roles_data = [
            (RoleName.SUPER_ADMIN, 'Super admin'),
            (RoleName.ORG_ADMIN, 'Org admin'),
            (RoleName.SECURITY_ANALYST, 'Security analyst'),
            (RoleName.SOC_VIEWER, 'SOC viewer')
        ]
        for role_name, desc in roles_data:
            if not Role.query.filter_by(name=role_name).first():
                role = Role(name=role_name, description=desc)
                db.session.add(role)
        db.session.commit()

        yield app

        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def db_session(app):
    from app import db
    with app.app_context():
        yield db.session


@pytest.fixture
def auth_user(client, db_session):
    from app.models import Organisation, User, Role, UserRole, RoleName, AccountStatus

    org = Organisation(name='Test Org', status=AccountStatus.ACTIVE)
    db_session.add(org)
    db_session.commit()

    user = User(email='test@example.com', full_name='Test User', organisation_id=org.id, status=AccountStatus.ACTIVE)
    user.set_password('SecurePass123!')
    db_session.add(user)
    db_session.commit()

    super_admin_role = Role.query.filter_by(name=RoleName.SUPER_ADMIN).first()
    user_role = UserRole(user_id=user.id, role_id=super_admin_role.id)
    db_session.add(user_role)
    db_session.commit()

    response = client.post('/api/auth/login', json={
        'email': 'test@example.com',
        'password': 'SecurePass123!'
    })

    access_token = response.get_json()['access_token']

    return {
        'user': user,
        'org': org,
        'token': access_token,
        'headers': {'Authorization': f'Bearer {access_token}'}
    }


@pytest.fixture
def org_admin_user(client, db_session):
    from app.models import Organisation, User, Role, UserRole, RoleName, AccountStatus

    org = Organisation(name='Test Org', status=AccountStatus.ACTIVE)
    db_session.add(org)
    db_session.commit()

    user = User(email='orgadmin@example.com', full_name='Org Admin', organisation_id=org.id, status=AccountStatus.ACTIVE)
    user.set_password('SecurePass123!')
    db_session.add(user)
    db_session.commit()

    org_admin_role = Role.query.filter_by(name=RoleName.ORG_ADMIN).first()
    user_role = UserRole(user_id=user.id, role_id=org_admin_role.id)
    db_session.add(user_role)
    db_session.commit()

    response = client.post('/api/auth/login', json={
        'email': 'orgadmin@example.com',
        'password': 'SecurePass123!'
    })

    access_token = response.get_json()['access_token']

    return {
        'user': user,
        'org': org,
        'token': access_token,
        'headers': {'Authorization': f'Bearer {access_token}'}
    }