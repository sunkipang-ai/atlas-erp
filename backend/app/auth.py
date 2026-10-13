"""교육용 로컬 인증: PBKDF2 비밀번호 해시 + SQLite 세션 쿠키."""

import hashlib
import hmac
import secrets
import sqlite3
from datetime import datetime, timedelta

from fastapi import Depends, HTTPException, Request

from .db import get_db

SESSION_COOKIE = "atlas_session"
SESSION_HOURS = 8


def hash_password(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 120_000).hex()


def verify_password(password: str, salt: str, expected: str) -> bool:
    return hmac.compare_digest(hash_password(password, salt), expected)


def create_session(conn: sqlite3.Connection, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    now = datetime.now()
    conn.execute(
        "INSERT INTO sessions VALUES (?,?,?,?)",
        (token, user_id, now.isoformat(timespec="seconds"),
         (now + timedelta(hours=SESSION_HOURS)).isoformat(timespec="seconds")),
    )
    conn.commit()
    return token


def delete_session(conn: sqlite3.Connection, token: str) -> None:
    conn.execute("DELETE FROM sessions WHERE token=?", (token,))
    conn.commit()


def current_user(request: Request, conn: sqlite3.Connection = Depends(get_db)) -> dict:
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(401, "로그인이 필요합니다.")
    row = conn.execute(
        "SELECT u.id, u.username, u.display_name, u.department, u.role, s.expires_at"
        " FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token=?",
        (token,),
    ).fetchone()
    if not row or row["expires_at"] < datetime.now().isoformat(timespec="seconds"):
        raise HTTPException(401, "세션이 만료되었습니다. 다시 로그인해 주세요.")
    return {k: row[k] for k in ("id", "username", "display_name", "department", "role")}


def require_admin(user: dict = Depends(current_user)) -> dict:
    if user["role"] != "admin":
        raise HTTPException(403, "관리자 권한이 필요합니다.")
    return user
