# TaskFlow — Modern Task Management (Flask + MySQL)

A premium dark-themed full-stack task manager with kanban, realtime sync, analytics, and an admin panel. Built with **Flask, Flask-SocketIO, SQLAlchemy, MySQL, vanilla JS, and Chart.js**.

## ✨ Features
- Email/password auth with hashed passwords (Werkzeug) + secure sessions (Flask-Login)
- Role-based access (`admin` / `user`) with admin panel
- Tasks: create, read, update, delete; title, description, due date, priority, category, status
- Search, filter, and sort
- **Kanban board with drag-and-drop**
- **Realtime updates via Socket.IO** (per-user rooms)
- Analytics dashboard with Chart.js (doughnut + bar)
- Glassmorphism dark UI, gradient accents, smooth animations
- Responsive mobile/tablet/desktop with collapsible sidebar
- Toast notifications, empty states, form validation
- REST API under `/api`

## 🗂 Project structure
```
taskflow/
├── run.py                  # entrypoint (socketio.run)
├── config.py
├── requirements.txt
├── schema.sql              # optional manual schema
├── .env.example
└── app/
    ├── __init__.py         # app factory + extensions
    ├── models/
    │   ├── user.py
    │   └── task.py
    ├── routes/
    │   ├── main.py         # landing
    │   ├── auth.py         # register/login/logout/profile
    │   ├── tasks.py        # dashboard, board, analytics, detail pages
    │   ├── admin.py        # admin panel
    │   └── api.py          # REST + Socket.IO events
    ├── services/bootstrap.py
    ├── templates/          # Jinja templates
    └── static/
        ├── css/styles.css
        └── js/app.js
```

## 🚀 Setup

### 1. Prerequisites
- Python 3.10+
- MySQL 5.7+ (or MariaDB)

### 2. Create the database
```sql
CREATE DATABASE taskflow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'taskflow'@'localhost' IDENTIFIED BY 'taskflow';
GRANT ALL PRIVILEGES ON taskflow.* TO 'taskflow'@'localhost';
FLUSH PRIVILEGES;
```
(Or run `schema.sql` directly — though tables are auto-created by SQLAlchemy on first run.)

### 3. Install & configure
```bash
cd taskflow
python -m venv .venv && source .venv/bin/activate    # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env: set SECRET_KEY and DATABASE_URL
```

### 4. Run
```bash
python run.py
# Open http://localhost:5000
```

### Default admin
On first launch a default admin is seeded:
- **Email:** `admin@taskflow.app`
- **Password:** `admin1234`

Change this immediately in production (Profile page or via the database).

## 🔌 REST API
All endpoints require an authenticated session cookie.

| Method | Path                | Description                       |
|--------|---------------------|-----------------------------------|
| GET    | `/api/tasks`        | List tasks (`q`,`status`,`priority`,`category`,`sort`) |
| POST   | `/api/tasks`        | Create task                       |
| PATCH  | `/api/tasks/<id>`   | Update task                       |
| DELETE | `/api/tasks/<id>`   | Delete task                       |
| GET    | `/api/stats`        | Stats for analytics               |

### Socket.IO events (server → client)
- `task:created`, `task:updated`, `task:deleted` — emitted to the owning user's room.

## 🔒 Security notes
- Passwords hashed with Werkzeug (PBKDF2-SHA256).
- Session cookies are HttpOnly + SameSite=Lax.
- Authorization checked on every API route; admins can manage all tasks.
- Inputs validated and length-clamped server-side.
- For production: set a strong `SECRET_KEY`, run behind HTTPS (`SESSION_COOKIE_SECURE=True`), and use a real WSGI/ASGI server (`gunicorn -k eventlet -w 1 run:app`).

## 📦 Production
```bash
pip install gunicorn eventlet
gunicorn -k eventlet -w 1 -b 0.0.0.0:8000 run:app
```

Enjoy 🚀
