import os
import sys
from flask import current_app
from app import db
from app.models import SiemSetting

# Ensure project root (containing ml/) is importable regardless of CWD
_PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)

from ml.llm_analyzer import AIAnalyzer  # noqa: E402
from ml.detector import analyze_batch  # noqa: E402
from ml.trainer import get_classifier, train_classifier  # noqa: E402


def store_mongo_event(payload: dict) -> bool:
    """Persist security telemetry to MongoDB when available without failing SQLite writes."""
    if current_app.config.get('TESTING'):
        return False
    mongo_db = getattr(current_app, 'mongo', None)
    if mongo_db is None:
        return False
    try:
        doc = dict(payload)
        mongo_db.security_events.insert_one(doc)
        return True
    except Exception:
        return False


def get_or_create_org_settings(org_id: int) -> SiemSetting:
    setting = SiemSetting.query.filter_by(organisation_id=org_id).first()
    if not setting:
        setting = SiemSetting(
            organisation_id=org_id,
            ai_provider=current_app.config.get('AI_PROVIDER', 'freellm') or 'freellm',
            freellm_base_url=current_app.config.get('FREELLM_BASE_URL', 'http://localhost:3001/v1'),
            anomaly_threshold=60,
            retention_days=90,
            auto_triage=True,
        )
        db.session.add(setting)
        db.session.commit()
    return setting


def build_org_analyzer(org_id: int) -> tuple[AIAnalyzer, SiemSetting]:
    setting = get_or_create_org_settings(org_id)
    freellm_key = (setting.freellm_api_key or current_app.config.get('FREELLM_API_KEY') or '').strip()
    freellm_url = (setting.freellm_base_url or current_app.config.get('FREELLM_BASE_URL') or 'http://localhost:3001/v1').strip()
    gemini_key = (setting.gemini_api_key or current_app.config.get('GEMINI_API_KEY') or '').strip()
    openai_key = (setting.openai_api_key or current_app.config.get('OPENAI_API_KEY') or '').strip()
    analyzer = AIAnalyzer(
        provider=setting.ai_provider or 'freellm',
        freellm_api_key=freellm_key,
        freellm_base_url=freellm_url,
        gemini_api_key=gemini_key,
        openai_api_key=openai_key,
    )
    return analyzer, setting
