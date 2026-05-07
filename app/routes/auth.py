from flask import Blueprint, render_template, request, redirect, url_for, flash
from flask_login import login_user, logout_user, login_required, current_user
from email_validator import validate_email, EmailNotValidError
from app import db
from app.models.user import User

auth_bp = Blueprint("auth", __name__)

@auth_bp.route("/register", methods=["GET", "POST"])
def register():
    if current_user.is_authenticated:
        return redirect(url_for("tasks.dashboard"))
    if request.method == "POST":
        name = (request.form.get("name") or "").strip()
        email = (request.form.get("email") or "").strip().lower()
        password = request.form.get("password") or ""
        if not name or len(name) < 2:
            flash("Please enter your name.", "error"); return render_template("register.html")
        try:
            validate_email(email)
        except EmailNotValidError:
            flash("Invalid email.", "error"); return render_template("register.html")
        if len(password) < 6:
            flash("Password must be at least 6 characters.", "error"); return render_template("register.html")
        if User.query.filter_by(email=email).first():
            flash("Email already in use.", "error"); return render_template("register.html")
        user = User(name=name, email=email, role="user")
        user.set_password(password)
        db.session.add(user); db.session.commit()
        login_user(user)
        return redirect(url_for("tasks.dashboard"))
    return render_template("register.html")

@auth_bp.route("/login", methods=["GET", "POST"])
def login():
    if current_user.is_authenticated:
        return redirect(url_for("tasks.dashboard"))
    if request.method == "POST":
        email = (request.form.get("email") or "").strip().lower()
        password = request.form.get("password") or ""
        user = User.query.filter_by(email=email).first()
        if not user or not user.check_password(password):
            flash("Invalid credentials.", "error"); return render_template("login.html")
        login_user(user, remember=True)
        return redirect(url_for("tasks.dashboard"))
    return render_template("login.html")

@auth_bp.route("/logout")
@login_required
def logout():
    logout_user()
    return redirect(url_for("main.landing"))

@auth_bp.route("/profile", methods=["GET", "POST"])
@login_required
def profile():
    if request.method == "POST":
        name = (request.form.get("name") or "").strip()
        color = request.form.get("avatar_color") or current_user.avatar_color
        new_pw = request.form.get("new_password") or ""
        if name: current_user.name = name
        current_user.avatar_color = color
        if new_pw:
            if len(new_pw) < 6:
                flash("Password too short.", "error"); return redirect(url_for("auth.profile"))
            current_user.set_password(new_pw)
        db.session.commit()
        flash("Profile updated.", "success")
        return redirect(url_for("auth.profile"))
    return render_template("profile.html")
