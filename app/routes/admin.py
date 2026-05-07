from functools import wraps
from flask import Blueprint, render_template, abort, request, redirect, url_for, flash
from flask_login import login_required, current_user
from app import db
from app.models.user import User
from app.models.task import Task

admin_bp = Blueprint("admin", __name__)

def admin_required(f):
    @wraps(f)
    @login_required
    def wrapper(*a, **kw):
        if not current_user.is_admin:
            abort(403)
        return f(*a, **kw)
    return wrapper

@admin_bp.route("/")
@admin_required
def panel():
    users = User.query.order_by(User.created_at.desc()).all()
    tasks = Task.query.order_by(Task.created_at.desc()).limit(50).all()
    return render_template("admin.html", users=users, tasks=tasks)

@admin_bp.route("/users/<int:uid>/role", methods=["POST"])
@admin_required
def change_role(uid):
    u = User.query.get_or_404(uid)
    role = request.form.get("role")
    if role in ("user", "admin"):
        u.role = role; db.session.commit()
        flash("Role updated.", "success")
    return redirect(url_for("admin.panel"))

@admin_bp.route("/users/<int:uid>/delete", methods=["POST"])
@admin_required
def delete_user(uid):
    if uid == current_user.id:
        flash("You cannot delete yourself.", "error")
        return redirect(url_for("admin.panel"))
    u = User.query.get_or_404(uid)
    db.session.delete(u); db.session.commit()
    flash("User deleted.", "success")
    return redirect(url_for("admin.panel"))

@admin_bp.route("/tasks/<int:tid>/delete", methods=["POST"])
@admin_required
def delete_task(tid):
    t = Task.query.get_or_404(tid)
    db.session.delete(t); db.session.commit()
    flash("Task deleted.", "success")
    return redirect(url_for("admin.panel"))
