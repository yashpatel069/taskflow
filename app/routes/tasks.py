from flask import Blueprint, render_template, abort
from flask_login import login_required, current_user
from app.models.task import Task

tasks_bp = Blueprint("tasks", __name__)

@tasks_bp.route("/")
@login_required
def dashboard():
    return render_template("dashboard.html")

@tasks_bp.route("/board")
@login_required
def board():
    return render_template("board.html")

@tasks_bp.route("/analytics")
@login_required
def analytics():
    return render_template("analytics.html")

@tasks_bp.route("/<int:task_id>")
@login_required
def detail(task_id):
    task = Task.query.get_or_404(task_id)
    if task.user_id != current_user.id and not current_user.is_admin:
        abort(403)
    return render_template("task_detail.html", task=task)
