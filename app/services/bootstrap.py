from app import db
from app.models.user import User

def ensure_admin():
    if not User.query.filter_by(role="admin").first():
        admin = User(name="Admin", email="admin@taskflow.app", role="admin")
        admin.set_password("admin1234")
        db.session.add(admin)
        db.session.commit()
