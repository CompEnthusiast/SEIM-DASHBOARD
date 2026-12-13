# AI-SIEM - AI-Powered Security Information and Event Management

A multi-tenant, role-based SIEM platform with AI-powered threat detection.

## Architecture

```
AI-SIEM/
├── frontend/          # React + Vite + Tailwind CSS
├── backend/           # Flask REST API
├── ml/                # AI/ML detection models
├── docs/              # Documentation
├── tests/             # Test suites
├── .gitignore
├── .env.example
└── README.md
```

## Technology Stack

**Frontend:**
- React 18 + Vite
- Tailwind CSS
- React Router DOM
- Axios
- Lucide React

**Backend:**
- Flask + Flask-SQLAlchemy
- PostgreSQL (primary)
- MongoDB (events/logs)
- Flask-JWT-Extended
- Flask-Bcrypt

## Branches

- `main` - Stable, production-ready code
- `frontend` - Frontend development
- `backend` - Backend development

## Setup

### Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your configuration
flask db upgrade
flask run
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

## API Documentation

See [docs/api_documentation.md](docs/api_documentation.md)

## Roles

- **SUPER_ADMIN** - Platform-wide administration
- **ORG_ADMIN** - Organisation administration
- **SECURITY_ANALYST** - Security operations
- **SOC_VIEWER** - Read-only access

## License

Proprietary - Internal Use Only