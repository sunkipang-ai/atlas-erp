"""SQLite 연결 및 스키마."""

import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
EXPORT_DIR = BASE_DIR / "exports"
DB_PATH = DATA_DIR / "atlas.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    department TEXT NOT NULL,
    role TEXT NOT NULL,
    salt TEXT NOT NULL,
    password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS divisions (code TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS product_groups (
    code TEXT PRIMARY KEY, name TEXT NOT NULL, division_code TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
    code TEXT PRIMARY KEY, model_name TEXT NOT NULL, group_code TEXT NOT NULL,
    list_price INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS branches (
    code TEXT PRIMARY KEY, name TEXT NOT NULL, region TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sales (
    tx_id TEXT PRIMARY KEY,
    tx_date TEXT NOT NULL,
    division_code TEXT NOT NULL,
    branch_code TEXT NOT NULL,
    product_code TEXT NOT NULL,
    group_code TEXT NOT NULL,
    qty INTEGER NOT NULL,
    unit_price INTEGER NOT NULL,
    discount INTEGER NOT NULL,
    net_amount INTEGER NOT NULL,
    status TEXT NOT NULL,
    orig_tx_id TEXT
);
CREATE INDEX IF NOT EXISTS ix_sales_date ON sales(tx_date);
CREATE TABLE IF NOT EXISTS activity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts TEXT NOT NULL,
    username TEXT,
    action TEXT NOT NULL,
    detail TEXT
);
CREATE TABLE IF NOT EXISTS export_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts TEXT NOT NULL,
    username TEXT NOT NULL,
    filename TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    filters TEXT NOT NULL,
    filter_label TEXT NOT NULL,
    row_count INTEGER NOT NULL,
    total_net INTEGER NOT NULL,
    query_id TEXT NOT NULL,
    size_bytes INTEGER NOT NULL
);
"""


def connect() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    # 요청마다 새 연결을 만들고, FastAPI가 의존성과 핸들러를 다른 스레드에서 실행하므로 스레드 검사를 끈다
    conn = sqlite3.connect(DB_PATH, timeout=10, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def get_db():
    conn = connect()
    try:
        yield conn
    finally:
        conn.close()
