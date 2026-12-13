import pytest
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from app import create_app, db
from app.models import User, Organisation, Role, UserRole, RoleName, AccountStatus


@pytest.fixture
def app():
    os.environ['FLASK_ENV'] = 'testing'
    os.environ['DATABASE_URL'] = 'sqlite:///:memory:'
    os.environ['JWT_SECRET_KEY'] = 'test-secret'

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
            role = Role(name=role_name, description=desc)
            db.session.add(role)
        db.session.commit()

        yield app

        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def auth_headers(client):
    org = Organisation(name='Test Org', status=AccountStatus.ACTIVE)
    db.session.add(org)
    db.session.commit()

    user = User(email='test@example.com', full_name='Test User', organisation_id=org.id, status=AccountStatus.ACTIVE)
    user.set_password('SecurePass123!')
    db.session.add(user)
    db.session.commit()

    super_admin_role = Role.query.filter_by(name=RoleName.SUPER_ADMIN).first()
    user_role = UserRole(user_id=user.id, role_id=super_admin_role.id)
    db.session.add(user_role)
    db.session.commit()

    response = client.post('/api/auth/login', json={
        'email': 'test@example.com',
        'password': 'SecurePass123!'
    })

    assert response.status_code == 200
    data = response.get_json()
    access_token = data['access_token']

    return {'Authorization': f'Bearer {access_token}'}


def test_login_success(client):
    org = Organisation(name='Test Org', status=AccountStatus.ACTIVE)
    db.session.add(org)
    db.session.commit()

    user = User(email='test@example.com', full_name='Test User', organisation_id=org.id, status=AccountStatus.ACTIVE)
    user.set_password('SecurePass123!')
    db.session.add(user)
    db.session.commit()

    response = client.post('/api/auth/login', json={
        'email': 'test@example.com',
        'password': 'SecurePass123!'
    })

    assert response.status_code == 200
    data = response.get_json()
    assert 'access_token' in data
    assert 'refresh_token' in data
    assert data['user']['email'] == 'test@example.com'


def test_login_invalid_password(client):
    org = Organisation(name='Test Org', status=AccountStatus.ACTIVE)
    db.session.add(org)
    db.session.commit()

    user = User(email='test@example.com', full_name='Test User', organisation_id=org.id, status=AccountStatus.ACTIVE)
    user.set_password('SecurePass123!')
    db.session.add(user)
    db.session.commit()

    response = client.post('/api/auth/login', json={
        'email': 'test@example.com',
        'password': 'WrongPassword123!'
    })

    assert response.status_code == 401
    data = response.get_json()
    assert 'error' in data


def test_login_inactive_user(client):
    org = Organisation(name='Test Org', status=AccountStatus.ACTIVE)
    db.session.add(org)
    db.session.commit()

    user = User(email='test@example.com', full_name='Test User', organisation_id=org.id, status=AccountStatus.SUSPENDED)
    user.set_password('SecurePass123!')
    db.session.add(user)
    db.session.commit()

    response = client.post('/api/auth/login', json={
        'email': 'test@example.com',
        'password': 'SecurePass123!'
    })

    assert response.status_code == 403
    data = response.get_json()
    assert 'error' in data


def test_get_profile(client, auth_headers):
    response = client.get('/api/profile', headers=auth_headers)

    assert response.status_code == 200
    data = response.get_json()
    assert 'user' in data
    assert data['user']['email'] == 'test@example.com'


def test_update_profile(client, auth_headers):
    response = client.patch('/api/profile', headers=auth_headers, json={
        'full_name': 'Updated Name',
        'phone': '+15551234567'
    })

    assert response.status_code == 200
    data = response.get_json()
    assert data['user']['full_name'] == 'Updated Name'
    assert data['user']['phone'] == '+15551234567'


def test_change_password(client, auth_headers):
    response = client.post('/api/auth/change-password', headers=auth_headers, json={
        'current_password': 'SecurePass123!',
        'new_password': 'NewSecurePass123!',
        'confirm_password': 'NewSecurePass123!'
    })

    assert response.status_code == 200
    data = response.get_json()
    assert 'message' in data


def test_change_password_wrong_current(client, auth_headers):
    response = client.post('/api/auth/change-password', headers=auth_headers, json={
        'current_password': 'WrongPassword123!',
        'new_password': 'NewSecurePass123!',
        'confirm_password': 'NewSecurePass123!'
    })

    assert response.status_code == 401
    data = response.get_json()
    assert 'error' in data


def test_org_isolation(client):
    org1 = Organisation(name='Org 1', status=AccountStatus.ACTIVE)
    org2 = Organisation(name='Org 2', status=AccountStatus.ACTIVE)
    db.session.add_all([org1, org2])
    db.session.commit()

    user1 = User(email='user1@example.com', full_name='User 1', organisation_id=org1.id, status=AccountStatus.ACTIVE)
    user1.set_password('SecurePass123!')
    user2 = User(email='user2@example.com', full_name='User 2', organisation_id=org2.id, status=AccountStatus.ACTIVE)
    user2.set_password('SecurePass123!')
    db.session.add_all([user1, user2])
    db.session.commit()

    org_admin_role = Role.query.filter_by(name=RoleName.ORG_ADMIN).first()
    user_role1 = UserRole(user_id=user1.id, role_id=org_admin_role.id)
    user_role2 = UserRole(user_id=user2.id, role_id=org_admin_role.id)
    db.session.add_all([user_role1, user_role2])
    db.session.commit()

    response1 = client.post('/api/auth/login', json={
        'email': 'user1@example.com',
        'password': 'SecurePass123!'
    })
    token1 = response1.get_json()['access_token']

    response2 = client.get('/api/users', headers={'Authorization': f'Bearer {token1}'})

    assert response2.status_code == 200
    data = response2.get_json()
    assert len(data['users']) == 1
    assert data['users'][0]['email'] == 'user1@example.com'


def test_super_admin_can_see_all_orgs(client):
    org1 = Organisation(name='Org 1', status=AccountStatus.ACTIVE)
    org2 = Organisation(name='Org 2', status=AccountStatus.ACTIVE)
    db.session.add_all([org1, org2])
    db.session.commit()

    user1 = User(email='admin@example.com', full_name='Super Admin', organisation_id=org1.id, status=AccountStatus.ACTIVE)
    user1.set_password('SecurePass123!')
    db.session.add(user1)
    db.session.commit()

    super_admin_role = Role.query.filter_by(name=RoleName.SUPER_ADMIN).first()
    user_role = UserRole(user_id=user1.id, role_id=super_admin_role.id)
    db.session.add(user_role)
    db.session.commit()

    response = client.post('/api/auth/login', json={
        'email': 'admin@example.com',
        'password': 'SecurePass123!'
    })
    token = response.get_json()['access_token']

    orgs_response = client.get('/api/organisations', headers={'Authorization': f'Bearer {token}'})

    assert orgs_response.status_code == 200
    data = orgs_response.get_json()
    assert len(data['organisations']) == 2


if __name__ == '__main__':
    pytest.main([__file__, '-v'])