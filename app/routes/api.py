from datetime import datetime, date
from flask import Blueprint, request, jsonify, abort
from flask_login import login_required, current_user
from sqlalchemy import or_
from app import db, socketio
from app.models.task import Task

api_bp = Blueprint("api", __name__)

def parse_date(s):
    if not s: return None
    try: return datetime.strptime(s, "%Y-%m-%d").date()
    except ValueError: return None

def emit_change(event, payload):
    socketio.emit(event, payload, to=f"user_{payload['user_id']}")

@api_bp.route("/tasks", methods=["GET"])
@login_required
def list_tasks():
    q = Task.query.filter_by(user_id=current_user.id) if not current_user.is_admin else Task.query
    search = request.args.get("q")
    status = request.args.get("status")
    priority = request.args.get("priority")
    category = request.args.get("category")
    sort = request.args.get("sort", "created")
    if search:
        like = f"%{search}%"
        q = q.filter(or_(Task.title.ilike(like), Task.description.ilike(like)))
    if status: q = q.filter_by(status=status)
    if priority: q = q.filter_by(priority=priority)
    if category: q = q.filter_by(category=category)
    if sort == "due":
        q = q.order_by(Task.due_date.is_(None), Task.due_date.asc())
    elif sort == "priority":
        q = q.order_by(db.case({"high":0,"medium":1,"low":2}, value=Task.priority))
    else:
        q = q.order_by(Task.position.asc(), Task.created_at.desc())
    return jsonify([t.to_dict() for t in q.all()])

@api_bp.route("/tasks", methods=["POST"])
@login_required
def create_task():
    data = request.get_json(force=True, silent=True) or {}
    title = (data.get("title") or "").strip()
    if not title: return jsonify({"error":"Title required"}), 400
    t = Task(
        title=title[:200],
        description=(data.get("description") or "")[:5000],
        due_date=parse_date(data.get("due_date")),
        priority=data.get("priority","medium"),
        category=(data.get("category") or "general")[:60],
        status=data.get("status","todo"),
        user_id=current_user.id,
    )
    db.session.add(t); db.session.commit()
    payload = t.to_dict()
    emit_change("task:created", payload)
    return jsonify(payload), 201

@api_bp.route("/tasks/<int:tid>", methods=["PATCH"])
@login_required
def update_task(tid):
    t = Task.query.get_or_404(tid)
    if t.user_id != current_user.id and not current_user.is_admin: abort(403)
    data = request.get_json(force=True, silent=True) or {}
    for f in ("title","description","priority","category","status"):
        if f in data and data[f] is not None:
            setattr(t, f, str(data[f])[:5000])
    if "due_date" in data:
        t.due_date = parse_date(data["due_date"])
    if "position" in data:
        try: t.position = int(data["position"])
        except (TypeError, ValueError): pass
    db.session.commit()
    payload = t.to_dict()
    emit_change("task:updated", payload)
    return jsonify(payload)

@api_bp.route("/tasks/<int:tid>", methods=["DELETE"])
@login_required
def delete_task(tid):
    t = Task.query.get_or_404(tid)
    if t.user_id != current_user.id and not current_user.is_admin: abort(403)
    uid = t.user_id
    db.session.delete(t); db.session.commit()
    emit_change("task:deleted", {"id": tid, "user_id": uid})
    return jsonify({"ok": True})

@api_bp.route("/stats")
@login_required
def stats():
    base = Task.query.filter_by(user_id=current_user.id) if not current_user.is_admin else Task.query
    total = base.count()
    by_status = {s: base.filter_by(status=s).count() for s in ("todo","in_progress","done")}
    by_priority = {p: base.filter_by(priority=p).count() for p in ("low","medium","high")}
    overdue = base.filter(Task.due_date != None, Task.due_date < date.today(), Task.status != "done").count()
    return jsonify({"total": total, "by_status": by_status, "by_priority": by_priority, "overdue": overdue})


# --- Socket.IO rooms ---
from flask_socketio import join_room
from flask_login import current_user as _cu

@socketio.on("connect")
def on_connect():
    if _cu.is_authenticated:
        join_room(f"user_{_cu.id}")
