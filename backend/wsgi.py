import os
from sqlalchemy import text
from app import create_app, db
from app.models import init_roles

app = create_app(os.getenv('FLASK_ENV', 'development'))

with app.app_context():
    if db.engine.dialect.name == 'sqlite':
        tables = {r[0] for r in db.session.execute(text("SELECT name FROM sqlite_master WHERE type='table'")).fetchall()}
        if 'audit_logs' in tables and 'audit_logs_old' not in tables:
            cols = db.session.execute(text("PRAGMA table_info(audit_logs)")).fetchall()
            notnull_cols = {c[1]: c[3] for c in cols}
            if notnull_cols.get('user_id') == 1 or notnull_cols.get('organisation_id') == 1:
                db.session.execute(text("ALTER TABLE audit_logs RENAME TO audit_logs_old"))
                db.session.commit()
                tables.add('audit_logs_old')
                tables.discard('audit_logs')

        if 'audit_logs_old' in tables:
            for idx in ('ix_audit_logs_user_id', 'ix_audit_logs_organisation_id', 'ix_audit_logs_created_at'):
                db.session.execute(text(f"DROP INDEX IF EXISTS {idx}"))
            db.session.commit()
            db.create_all()
            db.session.execute(text(
                "INSERT INTO audit_logs (id, user_id, organisation_id, action, resource_type, resource_id, details, ip_address, user_agent, created_at) "
                "SELECT id, user_id, organisation_id, action, resource_type, resource_id, details, ip_address, user_agent, created_at FROM audit_logs_old"
            ))
            db.session.execute(text("DROP TABLE audit_logs_old"))
            db.session.commit()
        else:
            db.create_all()

        # Ensure new siem_settings FreeLLM columns exist on existing SQLite DB
        ss_cols = {c[1] for c in db.session.execute(text("PRAGMA table_info(siem_settings)")).fetchall()}
        if 'freellm_api_key' not in ss_cols:
            db.session.execute(text("ALTER TABLE siem_settings ADD COLUMN freellm_api_key VARCHAR(255) DEFAULT ''"))
        if 'freellm_base_url' not in ss_cols:
            db.session.execute(text("ALTER TABLE siem_settings ADD COLUMN freellm_base_url VARCHAR(500) DEFAULT 'http://localhost:3001/v1'"))
        db.session.commit()
    else:
        db.create_all()

    init_roles()
    from app.mongo_sync import sync_all_to_mongo
    sync_all_to_mongo()

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
