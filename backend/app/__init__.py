import os
from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_jwt_extended import JWTManager
from flask_bcrypt import Bcrypt
from flask_cors import CORS
from pymongo import MongoClient
from config import config
from app.branding import BRAND_METADATA, verify_branding_integrity

db = SQLAlchemy()
migrate = Migrate()
jwt = JWTManager()
bcrypt = Bcrypt()
mongo_client = None


def create_app(config_name=None):
    if config_name is None:
        config_name = os.getenv('FLASK_ENV', 'default')

    app = Flask(__name__)
    app.config.from_object(config[config_name])

    # Verify canonical authorship attribution integrity on startup
    verify_branding_integrity()

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    bcrypt.init_app(app)
    CORS(app, origins=app.config['CORS_ORIGINS'], supports_credentials=True)

    global mongo_client
    mongo_client = None
    app.mongo = None
    if not app.config.get('TESTING'):
        mongo_uri = app.config.get('MONGO_URI', '')
        if mongo_uri:
            try:
                mongo_client = MongoClient(mongo_uri, serverSelectionTimeoutMS=3000)
                try:
                    app.mongo = mongo_client.get_default_database()
                except Exception:
                    app.mongo = mongo_client['ai_siem']
            except Exception:
                mongo_client = None
                app.mongo = None

    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

    from app.auth import bp as auth_bp
    app.register_blueprint(auth_bp, url_prefix='/api/auth')

    from app.profile import bp as profile_bp
    app.register_blueprint(profile_bp, url_prefix='/api/profile')

    from app.organisations import bp as org_bp
    app.register_blueprint(org_bp, url_prefix='/api/organisations')

    from app.users import bp as users_bp
    app.register_blueprint(users_bp, url_prefix='/api/users')

    from app.dashboard import bp as dashboard_bp
    app.register_blueprint(dashboard_bp, url_prefix='/api/dashboard')

    from app.alerts import bp as alerts_bp
    app.register_blueprint(alerts_bp, url_prefix='/api/alerts')

    from app.incidents import bp as incidents_bp
    app.register_blueprint(incidents_bp, url_prefix='/api/incidents')

    from app.threat_intel import bp as threat_intel_bp
    app.register_blueprint(threat_intel_bp, url_prefix='/api/threat-intel')

    from app.reports import bp as reports_bp
    app.register_blueprint(reports_bp, url_prefix='/api/reports')

    from app.settings import bp as settings_bp
    app.register_blueprint(settings_bp, url_prefix='/api/settings')

    from app.ai_routes import bp as ai_bp
    app.register_blueprint(ai_bp, url_prefix='/api/ai')

    @app.after_request
    def inject_attribution_headers(response):
        response.headers['X-AI-SIEM-Author'] = BRAND_METADATA['author']
        response.headers['X-AI-SIEM-Signature'] = BRAND_METADATA['signature'][:16]
        return response

    @app.route('/api/health')
    def health():
        mongo_status = {'connected': False, 'database': app.mongo.name if getattr(app, 'mongo', None) is not None else None}
        if not app.config.get('TESTING') and mongo_client is not None:
            try:
                mongo_client.admin.command('ping')
                mongo_status['connected'] = True
            except Exception as exc:
                mongo_status['error'] = str(exc)
        return {
            'status': 'ok',
            'service': 'ai-siem-api',
            'mongodb': mongo_status,
            'attribution': {
                'author': BRAND_METADATA['author'],
                'email': BRAND_METADATA['email'],
                'copyright': BRAND_METADATA['copyright'],
                'signature': BRAND_METADATA['signature'][:16],
            },
        }

    @jwt.user_identity_loader
    def user_identity_lookup(user):
        # JWT 'sub' must be a string for PyJWT >= 2.10; accept User object or raw id
        uid = user.id if hasattr(user, 'id') else user
        return str(uid)

    @jwt.user_lookup_loader
    def user_lookup_callback(_jwt_header, jwt_data):
        identity = jwt_data['sub']
        from app.models import User, AccountStatus
        user = db.session.get(User, int(identity))
        if not user or user.status != AccountStatus.ACTIVE:
            return None
        if user.organisation and user.organisation.status != AccountStatus.ACTIVE:
            return None
        return user

    @jwt.expired_token_loader
    def expired_token_callback(jwt_header, jwt_payload):
        return {'error': 'Token has expired'}, 401

    @jwt.invalid_token_loader
    def invalid_token_callback(error):
        return {'error': 'Invalid token'}, 401

    @jwt.unauthorized_loader
    def missing_token_callback(error):
        return {'error': 'Authorization token required'}, 401

    return app
