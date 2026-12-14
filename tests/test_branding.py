import os
import pytest


REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))


def test_legal_notice_and_license_present():
    license_path = os.path.join(REPO_ROOT, 'LICENSE')
    notice_path = os.path.join(REPO_ROOT, 'NOTICE')
    assert os.path.isfile(license_path)
    assert os.path.isfile(notice_path)

    with open(license_path, 'r', encoding='utf-8') as f:
        lic_text = f.read()
    with open(notice_path, 'r', encoding='utf-8') as f:
        notice_text = f.read()

    assert 'Vansh S Bhandari' in lic_text
    assert 'Vansh S Bhandari' in notice_text
    assert 'vanshsbhandari06@gmail.com' in notice_text


def test_branding_sha256_integrity_and_tamper_detection(monkeypatch):
    from app import branding

    verified = branding.verify_branding_integrity()
    assert verified['author'] == 'Vansh S Bhandari'
    assert verified['signature'] == branding.CANONICAL_SHA256

    monkeypatch.setattr(branding, 'AUTHOR_NAME', 'Someone Else')
    with pytest.raises(RuntimeError, match='integrity check failed'):
        branding.verify_branding_integrity()


def test_health_headers_and_report_provenance(client, org_admin_user):
    headers = org_admin_user['headers']
    res = client.get('/api/health')
    assert res.status_code == 200
    assert res.headers.get('X-AI-SIEM-Author') == 'Vansh S Bhandari'
    assert len(res.headers.get('X-AI-SIEM-Signature', '')) == 16

    data = res.get_json()
    assert data['attribution']['author'] == 'Vansh S Bhandari'
    assert data['attribution']['email'] == 'vanshsbhandari06@gmail.com'

    rep = client.post('/api/reports', headers=headers, json={'report_type': 'executive_summary'})
    assert rep.status_code == 201
    rep_id = rep.get_json()['report']['id']

    json_exp = client.get(f'/api/reports/{rep_id}/export?format=json', headers=headers)
    assert json_exp.status_code == 200
    assert json_exp.get_json()['provenance']['author'] == 'Vansh S Bhandari'

    csv_exp = client.get(f'/api/reports/{rep_id}/export?format=csv', headers=headers)
    assert csv_exp.status_code == 200
    assert b'Vansh S Bhandari' in csv_exp.data

