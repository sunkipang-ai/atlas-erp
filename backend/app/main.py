"""ATLAS ERP API 서버.

    uvicorn app.main:app --port 8000
frontend/dist 가 있으면 같은 포트에서 화면도 함께 서빙한다.
"""

import json
import sqlite3
from contextlib import asynccontextmanager
from datetime import datetime
from urllib.parse import quote

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

from . import catalog as C
from . import seed
from .auth import (
    SESSION_COOKIE, SESSION_HOURS, create_session, current_user, delete_session,
    require_admin, verify_password,
)
from .db import BASE_DIR, EXPORT_DIR, get_db
from .export import build_filenames, build_workbook
from .query import PAGE_SIZES, SalesFilters, fetch_all, fetch_page, sales_filters, summarize

APP_VERSION = "1.0.0"
MAX_EXPORT_ROWS = 20_000
DIST_DIR = BASE_DIR.parent / "frontend" / "dist"



@asynccontextmanager
async def lifespan(_: FastAPI):
    seed.ensure()
    EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    yield


app = FastAPI(title="ATLAS ERP API", version=APP_VERSION, lifespan=lifespan)


def log_activity(conn: sqlite3.Connection, username: str | None, action: str, detail: dict) -> int:
    cur = conn.execute(
        "INSERT INTO activity_log (ts, username, action, detail) VALUES (?,?,?,?)",
        (datetime.now().isoformat(timespec="seconds"), username, action,
         json.dumps(detail, ensure_ascii=False)),
    )
    conn.commit()
    return cur.lastrowid


def _label(f: SalesFilters) -> str:
    """'조회 기간 2026-07-01 ~ 2026-09-30 · 제품군 노트북' (전체 조건은 생략)"""
    return " · ".join(f"{k} {v}" for k, v in f.label_parts() if v != "전체")


def _filters_dict(f: SalesFilters) -> dict:
    return {
        "from": f.date_from, "to": f.date_to, "division": f.division, "branch": f.branch,
        "productGroup": f.product_group, "status": f.status, "sort": f.sort,
    }


# ── 인증 ──────────────────────────────────────────────────────────────────────

class LoginBody(BaseModel):
    username: str
    password: str


@app.post("/api/auth/login")
def login(body: LoginBody, response: Response, conn: sqlite3.Connection = Depends(get_db)):
    row = conn.execute("SELECT * FROM users WHERE username=?", (body.username.strip(),)).fetchone()
    if not row or not verify_password(body.password, row["salt"], row["password_hash"]):
        log_activity(conn, body.username.strip() or None, "LOGIN_FAILED", {})
        raise HTTPException(401, "아이디 또는 비밀번호가 올바르지 않습니다.")
    token = create_session(conn, row["id"])
    response.set_cookie(
        SESSION_COOKIE, token, httponly=True, samesite="lax", max_age=SESSION_HOURS * 3600, path="/"
    )
    log_activity(conn, row["username"], "LOGIN", {})
    return {
        "username": row["username"], "displayName": row["display_name"],
        "department": row["department"], "role": row["role"],
    }


@app.post("/api/auth/logout")
def logout(request: Request, response: Response, conn: sqlite3.Connection = Depends(get_db)):
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        delete_session(conn, token)
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"ok": True}


@app.get("/api/auth/me")
def me(user: dict = Depends(current_user)):
    return {
        "username": user["username"], "displayName": user["display_name"],
        "department": user["department"], "role": user["role"],
    }


# ── 기준 정보 ─────────────────────────────────────────────────────────────────

@app.get("/api/meta/filters")
def filter_meta(_: dict = Depends(current_user)):
    return {
        "dataRange": {"min": C.DATA_START.isoformat(), "max": C.DATA_END.isoformat()},
        "defaultRange": {"from": "2026-09-01", "to": C.DATA_END.isoformat()},
        "divisions": [{"code": c, "name": n} for c, n in C.DIVISIONS],
        "branches": [{"code": b[0], "name": b[1], "region": b[2]} for b in C.BRANCHES],
        "productGroups": [
            {"code": g[0], "name": g[1], "divisionCode": g[2]} for g in C.PRODUCT_GROUPS
        ],
        "statuses": [{"code": c, "name": n} for c, n in C.STATUSES],
        "pageSizes": list(PAGE_SIZES),
    }


# ── 매출 실적 조회 ────────────────────────────────────────────────────────────

@app.get("/api/sales")
def search_sales(
    f: SalesFilters = Depends(sales_filters),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, alias="pageSize"),
    source: str = "search",
    user: dict = Depends(current_user),
    conn: sqlite3.Connection = Depends(get_db),
):
    if page_size not in PAGE_SIZES:
        raise HTTPException(422, f"페이지 크기는 {PAGE_SIZES} 중 하나여야 합니다.")
    summary = summarize(conn, f)
    pages = max(1, -(-summary["count"] // page_size))
    page = min(page, pages)
    rows = fetch_page(conn, f, page, page_size)
    if source == "search":
        log_activity(conn, user["username"], "SEARCH", {
            **_filters_dict(f), "conditions": _label(f), "queryId": f.query_id, "count": summary["count"],
            "netAmount": summary["netAmount"],
        })
    return {
        "queryId": f.query_id,
        "filters": _filters_dict(f),
        "page": page,
        "pageSize": page_size,
        "pageCount": pages,
        "summary": summary,
        "rows": rows,
        "executedAt": datetime.now().isoformat(timespec="seconds"),
    }


def _content_disposition(ko_name: str, ascii_name: str) -> str:
    return f"attachment; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(ko_name)}"


@app.get("/api/sales/export")
def export_sales(
    f: SalesFilters = Depends(sales_filters),
    user: dict = Depends(current_user),
    conn: sqlite3.Connection = Depends(get_db),
):
    summary = summarize(conn, f)
    if summary["count"] == 0:
        raise HTTPException(409, "내보낼 조회 결과가 없습니다.")
    if summary["count"] > MAX_EXPORT_ROWS:
        raise HTTPException(413, f"내보내기는 최대 {MAX_EXPORT_ROWS:,}건까지 가능합니다.")

    created = datetime.now().replace(microsecond=0)
    ko_name, ascii_name = build_filenames(f, created)
    try:
        content = build_workbook(fetch_all(conn, f), summary, f, created, user)
    except Exception as e:  # pragma: no cover - 예외 경로
        log_activity(conn, user["username"], "EXPORT_FAILED", {**_filters_dict(f), "error": str(e)})
        raise HTTPException(500, "Excel 파일 생성 중 오류가 발생했습니다.")

    label = _label(f)
    cur = conn.execute(
        "INSERT INTO export_log (ts, username, filename, stored_name, filters, filter_label,"
        " row_count, total_net, query_id, size_bytes) VALUES (?,?,?,?,?,?,?,?,?,?)",
        (created.isoformat(timespec="seconds"), user["username"], ko_name, "", json.dumps(
            _filters_dict(f), ensure_ascii=False), label, summary["count"],
         summary["netAmount"], f.query_id, len(content)),
    )
    export_id = cur.lastrowid
    stored = f"{export_id:05d}_{ascii_name}"
    (EXPORT_DIR / stored).write_bytes(content)
    conn.execute("UPDATE export_log SET stored_name=? WHERE id=?", (stored, export_id))
    conn.commit()
    log_activity(conn, user["username"], "EXPORT", {
        **_filters_dict(f), "conditions": label, "queryId": f.query_id, "exportId": export_id, "filename": ko_name,
        "count": summary["count"], "netAmount": summary["netAmount"],
    })
    return Response(
        content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": _content_disposition(ko_name, ascii_name),
            "X-Export-Id": str(export_id),
            "X-Row-Count": str(summary["count"]),
            "X-Query-Id": f.query_id,
            "Access-Control-Expose-Headers": "Content-Disposition, X-Export-Id, X-Row-Count, X-Query-Id",
        },
    )


# ── 다운로드·실행 이력 ────────────────────────────────────────────────────────

@app.get("/api/exports")
def list_exports(_: dict = Depends(current_user), conn: sqlite3.Connection = Depends(get_db)):
    rows = conn.execute("SELECT * FROM export_log ORDER BY id DESC LIMIT 200").fetchall()
    return [
        {
            "id": r["id"], "createdAt": r["ts"], "username": r["username"],
            "filename": r["filename"], "filters": json.loads(r["filters"]),
            "filterLabel": r["filter_label"], "rowCount": r["row_count"],
            "totalNet": r["total_net"], "queryId": r["query_id"], "sizeBytes": r["size_bytes"],
            "available": (EXPORT_DIR / r["stored_name"]).exists(),
        }
        for r in rows
    ]


@app.get("/api/exports/{export_id}/file")
def download_export(
    export_id: int, user: dict = Depends(current_user), conn: sqlite3.Connection = Depends(get_db)
):
    r = conn.execute("SELECT * FROM export_log WHERE id=?", (export_id,)).fetchone()
    if not r or not (EXPORT_DIR / r["stored_name"]).exists():
        raise HTTPException(404, "파일을 찾을 수 없습니다.")
    log_activity(conn, user["username"], "REDOWNLOAD", {"exportId": export_id})
    ascii_name = r["stored_name"].split("_", 1)[1]
    return FileResponse(
        EXPORT_DIR / r["stored_name"],
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": _content_disposition(r["filename"], ascii_name)},
    )


@app.get("/api/activity")
def list_activity(_: dict = Depends(current_user), conn: sqlite3.Connection = Depends(get_db)):
    rows = conn.execute("SELECT * FROM activity_log ORDER BY id DESC LIMIT 300").fetchall()
    return [
        {"id": r["id"], "ts": r["ts"], "username": r["username"], "action": r["action"],
         "detail": json.loads(r["detail"] or "{}")}
        for r in rows
    ]


@app.post("/api/admin/reset")
def admin_reset(_: dict = Depends(require_admin)):
    stats = seed.reset(keep_sessions=True)
    return {"ok": True, **stats}


@app.get("/api/health")
def health():
    return {"status": "ok", "version": APP_VERSION}


@app.exception_handler(HTTPException)
def _http_error(_: Request, exc: HTTPException):
    return JSONResponse({"detail": exc.detail, "status": exc.status_code}, status_code=exc.status_code)


# ── 프론트엔드 (빌드 결과물) ──────────────────────────────────────────────────

if DIST_DIR.exists():
    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.startswith("api/"):
            raise HTTPException(404, "Not Found")
        candidate = (DIST_DIR / path).resolve()
        if path and candidate.is_file() and DIST_DIR.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(DIST_DIR / "index.html", headers={"Cache-Control": "no-store"})
