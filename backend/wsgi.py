import os
from app import create_app, db
from app.models import init_roles

app = create_app(os.getenv('FLASK_ENV', 'development'))

with app.app_context():
    db.create_all()
    init_roles()

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)