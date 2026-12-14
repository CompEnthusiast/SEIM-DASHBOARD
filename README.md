# AI-SIEM — AI-Powered Security Information & Event Management

A multi-tenant, role-based SIEM platform with hybrid **FreeLLM + Trainable Local ML** threat detection, MITRE ATT&CK mapping, incident playbooks, threat intelligence, and MongoDB Atlas telemetry sync.

## Project Structure

```text
SEIM AI POWERED/
├── backend/                 # Flask REST API, RBAC auth, SQLite/PostgreSQL + MongoDB sync
│   ├── app/
│   │   ├── __init__.py      # App factory, JWT & MongoDB initialization
│   │   ├── models.py        # Users, Roles, Organisations, Alerts, Incidents, IOCs, Reports, Settings
│   │   ├── auth.py          # Login, Register, Refresh, Forgot/Reset/Change Password
│   │   ├── ai_routes.py     # /api/ai/analyze, /api/ai/upload-logs, /api/ai/train, /api/ai/model-status
│   │   ├── alerts.py        # Alert CRUD, multi-facet filtering, AI triage & incident escalation
│   │   ├── incidents.py     # Incident lifecycle & AI containment playbooks
│   │   ├── threat_intel.py  # IOC feed & reputation lookup
│   │   ├── reports.py       # SOC posture reports & CSV/JSON export
│   │   ├── settings.py      # Per-org AI provider, threshold & integration settings
│   │   ├── dashboard.py     # Live metrics & recent threat feed
│   │   ├── users.py         # Organisation-scoped user administration
│   │   ├── organisations.py # Multi-tenant organisation management (SUPER_ADMIN)
│   │   ├── profile.py       # Profile & avatar management
│   │   ├── mongo_sync.py    # Real-time sync of relational & SIEM records to MongoDB Atlas
│   │   ├── siem_helpers.py  # Org AI analyzer & MongoDB event helper
│   │   └── decorators.py    # RBAC, tenant isolation, audit logging & rate limiting
│   ├── migrations/          # Alembic database migrations
│   ├── config.py            # Environment configuration
│   ├── requirements.txt     # Python dependencies
│   ├── seed.py              # Initial SUPER_ADMIN & role seeding
│   └── wsgi.py              # Application entrypoint & schema sync
├── ml/                      # AI/ML Threat Detection Engine
│   ├── detector.py          # Hybrid signature, entropy, IOC, MITRE ATT&CK & batch burst detector
│   ├── trainer.py           # Trainable Multinomial Naive Bayes log classifier
│   ├── llm_analyzer.py      # FreeLLM / Gemini / OpenAI integration with local ML fallback
│   └── trained_model.json   # Persisted ML classifier weights
├── frontend/                # React 18 + Vite + Tailwind CSS (Quantra Crimson-Obsidian UI)
│   ├── public/              # Static SVG assets
│   └── src/
│       ├── components/      # Reusable UI components & RBAC route guards
│       ├── context/         # AuthContext & Axios token-refresh client
│       └── pages/           # Dashboard, AI Analyzer, Alerts, Incidents, Threat Intel, Reports, Settings, Admin
├── tests/                   # Pytest backend & AI pipeline test suites
└── docs/                    # API documentation
```

## Quick Start

### 1. Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env       # Configure MONGO_URI and FREELLM_API_KEY
python seed.py               # Optional: creates admin@ai-siem.local / Admin@123!
python wsgi.py               # Runs API on http://localhost:5000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev                  # Runs UI on http://localhost:5173
```

## Testing & Linting
```bash
# Backend tests (from repo root)
python -B -m pytest -p no:cacheprovider tests/ -v

# Frontend lint & build
cd frontend
npm run lint
npm run build
```

## Roles
- **SUPER_ADMIN** — Platform-wide administration across all organisations
- **ORG_ADMIN** — Organisation user management and SIEM/AI configuration
- **SECURITY_ANALYST** — Log analysis, alert triage, incident escalation, IOC & report management
- **SOC_VIEWER** — Read-only access to dashboards, alerts, incidents, and reports

## Author & Attribution
- **Creator & Lead Architect:** **Vansh S Bhandari** (`vanshsbhandari06@gmail.com`)
- **Attribution Fingerprint (SHA-256):** `68c3dc1c3dd6860d90ac616fc7dd11b5e35303ab4a7aa36577f1d51024663c48`
- **License & Notice Preservation:** Distributed under the [Apache License 2.0](LICENSE). Under Section 4(c)–(d), all redistributions, forks, and derivative works must preserve the copyright attribution and [NOTICE](NOTICE) file.
