"""가상 매출 데이터 생성기.

고정 시드로 매번 같은 데이터를 만든다.
    python -m app.seed --reset     # DB·다운로드 이력·생성 파일 전부 초기화 후 재생성
"""

import argparse
import hashlib
import random
import shutil
import sqlite3
import sys
from datetime import date, timedelta

from . import catalog as C
from .auth import hash_password
from .db import DB_PATH, EXPORT_DIR, SCHEMA, connect

SEED = 20260401

GROUP_SHARE = {"NB": 20, "MN": 18, "PR": 22, "AC": 10, "AP": 10, "KS": 8, "PS": 12}

# 월별 계절 가중치 (4~9월)
SEASONALITY = {
    "NB": {4: 1.0, 5: 0.9, 6: 0.9, 7: 1.1, 8: 1.5, 9: 1.4},  # 2학기 개강 수요
    "MN": {4: 1.0, 5: 1.0, 6: 1.0, 7: 1.0, 8: 1.2, 9: 1.1},
    "PR": {4: 1.0, 5: 1.0, 6: 1.0, 7: 1.0, 8: 1.1, 9: 1.0},
    "AC": {4: 0.4, 5: 0.9, 6: 2.2, 7: 3.0, 8: 2.6, 9: 0.8},  # 여름 성수기
    "AP": {4: 2.0, 5: 1.8, 6: 0.9, 7: 0.6, 8: 0.6, 9: 0.9},  # 봄철 미세먼지
    "KS": {4: 0.8, 5: 0.8, 6: 1.6, 7: 0.8, 8: 0.8, 9: 1.6},  # 분기말 집중
    "PS": {4: 1.0, 5: 1.0, 6: 1.3, 7: 1.0, 8: 1.0, 9: 1.3},
}

# 지점·사업부 친화도 (판교=IT, 부산·대구=가전 여름 수요, 서울본점=B2B 솔루션)
BRANCH_AFFINITY = {
    ("PGY", "IT"): 1.5,
    ("GNM", "IT"): 1.2,
    ("BSN", "HA"): 1.4,
    ("DGU", "HA"): 1.5,
    ("SEL", "IS"): 1.6,
    ("JJU", "IS"): 0.5,
}

# (로그정규 mu, sigma, 최대 수량)
QTY_PROFILE = {
    "NB": (1.1, 0.75, 20),
    "MN": (1.2, 0.75, 20),
    "PR": (2.0, 0.85, 50),
    "AC": (0.6, 0.6, 10),
    "AP": (0.9, 0.65, 15),
    "KS": (0.3, 0.5, 5),
    "PS": (1.0, 0.7, 12),
}

CANCEL_RATE = 0.05
RETURN_RATE = {"NB": 0.06, "MN": 0.045, "PR": 0.02, "AC": 0.03, "AP": 0.025, "KS": 0.015, "PS": 0.02}

USERS = [
    ("demo", "Demo!2026", "데모 사용자", "영업관리팀", "user"),
    ("admin", "Admin!2026", "시스템 관리자", "IT운영팀", "admin"),
]


def _daterange(start: date, end: date):
    d = start
    while d <= end:
        yield d
        d += timedelta(days=1)


def _list_price(product, d: date) -> int:
    _, _, _, price, new_price, _ = product
    if new_price and d >= C.PRICE_CHANGE_DATE:
        return new_price
    return price


def _round_price(v: float) -> int:
    unit = 1000 if v >= 100_000 else 100
    return int(round(v / unit) * unit)


def _discount_rate(rng: random.Random, group: str, branch: str, qty: int, d: date) -> float:
    rate = 0.0
    if qty >= 30:
        rate += 0.07
    elif qty >= 10:
        rate += 0.03
    # 분기말 프로모션 (6월·9월 하순)
    if d.month in (6, 9) and d.day >= 20 and group in ("NB", "KS", "PS"):
        rate += 0.02
    # 대형 지점 특가
    if branch in ("SEL", "GNM") and qty >= 5:
        rate += 0.01
    # 개별 협상 할인
    if rng.random() < 0.18:
        rate += rng.choice([0.01, 0.02, 0.03])
    return rate


def generate(rng: random.Random):
    products_by_group: dict[str, list] = {}
    for p in C.PRODUCTS:
        products_by_group.setdefault(p[2], []).append(p)

    branches = [b[0] for b in C.BRANCHES]
    branch_w = [b[3] for b in C.BRANCHES]
    groups = list(GROUP_SHARE)

    sales = []  # 정상/취소 거래 (tx_id는 나중에 부여)
    for d in _daterange(C.DATA_START, C.DATA_END):
        wd = d.weekday()
        if wd == 6:  # 일요일 휴무
            continue
        n = max(4, int(rng.gauss(18, 3.5))) if wd < 5 else rng.randint(3, 6)
        if d.day >= 25:  # 월말 마감 수요
            n += rng.randint(1, 4)
        for _ in range(n):
            branch = rng.choices(branches, branch_w)[0]
            gw = [
                GROUP_SHARE[g] * SEASONALITY[g][d.month]
                * BRANCH_AFFINITY.get((branch, C.GROUP_DIVISION[g]), 1.0)
                for g in groups
            ]
            group = rng.choices(groups, gw)[0]
            plist = products_by_group[group]
            product = rng.choices(plist, [p[5] for p in plist])[0]

            mu, sigma, qmax = QTY_PROFILE[group]
            qty = min(qmax, max(1, int(round(rng.lognormvariate(mu, sigma)))))
            unit_price = _round_price(_list_price(product, d) * (1 - rng.uniform(0, 0.03)))
            gross = qty * unit_price
            discount = int(gross * _discount_rate(rng, group, branch, qty, d) // 1000 * 1000)
            status = "CANCELLED" if rng.random() < CANCEL_RATE else "NORMAL"
            net = 0 if status == "CANCELLED" else gross - discount
            sales.append(dict(
                tx_date=d, division_code=C.GROUP_DIVISION[group], branch_code=branch,
                product_code=product[0], group_code=group, qty=qty, unit_price=unit_price,
                discount=discount, net_amount=net, status=status, orig_tx_id=None,
            ))

    _assign_ids(sales, "SO")

    returns = []
    for s in sales:
        if s["status"] != "NORMAL" or rng.random() >= RETURN_RATE[s["group_code"]]:
            continue
        rd = s["tx_date"] + timedelta(days=rng.randint(7, 30))
        if rd.weekday() == 6:
            rd += timedelta(days=1)
        if rd > C.DATA_END:
            continue
        rqty = s["qty"] if s["qty"] == 1 or rng.random() < 0.7 else rng.randint(1, s["qty"] - 1)
        rdisc = int(s["discount"] * rqty / s["qty"] // 1000 * 1000)
        returns.append(dict(
            tx_date=rd, division_code=s["division_code"], branch_code=s["branch_code"],
            product_code=s["product_code"], group_code=s["group_code"],
            qty=-rqty, unit_price=s["unit_price"], discount=-rdisc,
            net_amount=-(rqty * s["unit_price"] - rdisc), status="RETURNED",
            orig_tx_id=s["tx_id"],
        ))
    _assign_ids(returns, "RT")
    return sales + returns


def _assign_ids(rows, prefix):
    rows.sort(key=lambda r: r["tx_date"])
    seq: dict[str, int] = {}
    for r in rows:
        ym = r["tx_date"].strftime("%Y%m")
        seq[ym] = seq.get(ym, 0) + 1
        r["tx_id"] = f"{prefix}-{ym}-{seq[ym]:06d}"


def build(conn: sqlite3.Connection) -> dict:
    conn.executescript(SCHEMA)
    conn.executemany("INSERT INTO divisions VALUES (?,?)", C.DIVISIONS)
    conn.executemany("INSERT INTO product_groups VALUES (?,?,?)", C.PRODUCT_GROUPS)
    conn.executemany(
        "INSERT INTO products VALUES (?,?,?,?)", [(p[0], p[1], p[2], p[3]) for p in C.PRODUCTS]
    )
    conn.executemany("INSERT INTO branches VALUES (?,?,?)", [b[:3] for b in C.BRANCHES])

    rng = random.Random(SEED)
    for username, pw, name, dept, role in USERS:
        salt = hashlib.sha256(f"{SEED}:{username}".encode()).hexdigest()[:32]
        conn.execute(
            "INSERT INTO users (username, display_name, department, role, salt, password_hash)"
            " VALUES (?,?,?,?,?,?)",
            (username, name, dept, role, salt, hash_password(pw, salt)),
        )

    rows = generate(rng)
    rows.sort(key=lambda r: (r["tx_date"], r["tx_id"]))
    conn.executemany(
        "INSERT INTO sales VALUES (:tx_id,:tx_date,:division_code,:branch_code,:product_code,"
        ":group_code,:qty,:unit_price,:discount,:net_amount,:status,:orig_tx_id)",
        [{**r, "tx_date": r["tx_date"].isoformat()} for r in rows],
    )
    conn.commit()

    digest = hashlib.sha256()
    for r in conn.execute("SELECT * FROM sales ORDER BY tx_id"):
        digest.update("|".join(str(v) for v in tuple(r)).encode())

    demo_nb = conn.execute(
        "SELECT COUNT(*) FROM sales WHERE group_code='NB' AND tx_date BETWEEN '2026-07-01' AND '2026-09-30'"
    ).fetchone()[0]
    stats = {
        "total": len(rows),
        "by_status": dict(conn.execute("SELECT status, COUNT(*) FROM sales GROUP BY status").fetchall()),
        "demo_nb_q3": demo_nb,
        "hash": digest.hexdigest()[:16],
    }
    assert 2000 <= stats["total"] <= 3200, stats
    assert demo_nb >= 180, f"시연 조건(7~9월 노트북) 데이터 부족: {demo_nb}"
    return stats


TABLES = ["users", "sessions", "divisions", "product_groups", "products", "branches",
          "sales", "activity_log", "export_log"]


def reset(keep_sessions: bool = False) -> dict:
    """모든 데이터·이력·생성 파일을 지우고 재생성한다.

    서버 실행 중에도 동작하도록 DB 파일을 지우지 않고 테이블을 다시 만든다.
    keep_sessions=True면 로그인 세션을 유지한다 (관리자 화면에서 초기화할 때).
    """
    if EXPORT_DIR.exists():
        shutil.rmtree(EXPORT_DIR, ignore_errors=True)
    EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    conn = connect()
    try:
        for t in TABLES:
            if keep_sessions and t == "sessions":
                continue
            conn.execute(f"DROP TABLE IF EXISTS {t}")
        conn.commit()
        return build(conn)
    finally:
        conn.close()


def ensure() -> None:
    """DB가 없으면 생성한다 (서버 기동 시 호출)."""
    if not DB_PATH.exists():
        reset()


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="ATLAS ERP 가상 데이터 생성")
    ap.add_argument("--reset", action="store_true", help="기존 데이터·이력을 지우고 재생성")
    args = ap.parse_args()
    if not args.reset and DB_PATH.exists():
        print("DB가 이미 존재합니다. 초기화하려면 --reset 옵션을 사용하세요.")
        return
    s = reset()
    print(f"[ATLAS] 매출 거래 {s['total']:,}건 생성 · 상태별 {s['by_status']}")
    print(f"[ATLAS] 시연 조건(2026-07~09 · 노트북) {s['demo_nb_q3']}건 · 데이터 해시 {s['hash']}")


if __name__ == "__main__":
    main()
