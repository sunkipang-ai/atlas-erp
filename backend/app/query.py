"""매출 실적 조회 쿼리.

화면 조회(/api/sales)와 Excel 내보내기(/api/sales/export)가 이 모듈 하나를 공유한다.
조건·정렬이 같으면 결과 행과 순서가 항상 같다.
"""

import hashlib
import json
import sqlite3
from dataclasses import asdict, dataclass
from datetime import date

from fastapi import HTTPException, Query

from . import catalog as C

SORT_COLUMNS = {
    "txId": "s.tx_id",
    "txDate": "s.tx_date",
    "division": "d.name",
    "branch": "b.name",
    "model": "p.model_name",
    "productGroup": "g.name",
    "qty": "s.qty",
    "unitPrice": "s.unit_price",
    "discount": "s.discount",
    "netAmount": "s.net_amount",
    "status": "s.status",
}
DEFAULT_SORT = "-txDate"
PAGE_SIZES = (25, 50, 100)


@dataclass(frozen=True)
class SalesFilters:
    date_from: str
    date_to: str
    division: str | None
    branch: str | None
    product_group: str | None
    status: str | None
    sort: str

    @property
    def query_id(self) -> str:
        raw = json.dumps(asdict(self), sort_keys=True, ensure_ascii=False)
        return "Q-" + hashlib.sha1(raw.encode()).hexdigest()[:10].upper()

    def label_parts(self) -> list[tuple[str, str]]:
        return [
            ("조회 기간", f"{self.date_from} ~ {self.date_to}"),
            ("사업부", C.DIVISION_NAME.get(self.division, "전체") if self.division else "전체"),
            ("지점", C.BRANCH_NAME.get(self.branch, "전체") if self.branch else "전체"),
            ("제품군", C.GROUP_NAME.get(self.product_group, "전체") if self.product_group else "전체"),
            ("거래 상태", C.STATUS_NAME.get(self.status, "전체") if self.status else "전체"),
        ]


def _check_code(value: str | None, valid: dict, name: str) -> str | None:
    if value in (None, "", "ALL"):
        return None
    if value not in valid:
        raise HTTPException(422, f"알 수 없는 {name} 코드입니다: {value}")
    return value


def _check_date(value: str, name: str) -> str:
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError:
        raise HTTPException(422, f"{name} 형식이 올바르지 않습니다 (YYYY-MM-DD): {value}")


def sales_filters(
    date_from: str = Query(..., alias="from"),
    date_to: str = Query(..., alias="to"),
    division: str | None = None,
    branch: str | None = None,
    product_group: str | None = Query(None, alias="productGroup"),
    status: str | None = None,
    sort: str = DEFAULT_SORT,
) -> SalesFilters:
    """쿼리스트링 → 검증된 조회 조건 (FastAPI 의존성)."""
    f, t = _check_date(date_from, "조회 시작일"), _check_date(date_to, "조회 종료일")
    if f > t:
        raise HTTPException(422, "조회 시작일이 종료일보다 늦습니다.")
    if sort.lstrip("-") not in SORT_COLUMNS:
        raise HTTPException(422, f"정렬할 수 없는 컬럼입니다: {sort}")
    return SalesFilters(
        date_from=f,
        date_to=t,
        division=_check_code(division, C.DIVISION_NAME, "사업부"),
        branch=_check_code(branch, C.BRANCH_NAME, "지점"),
        product_group=_check_code(product_group, C.GROUP_NAME, "제품군"),
        status=_check_code(status, C.STATUS_NAME, "거래 상태"),
        sort=sort,
    )


_FROM = """
FROM sales s
JOIN divisions d ON d.code = s.division_code
JOIN branches b ON b.code = s.branch_code
JOIN products p ON p.code = s.product_code
JOIN product_groups g ON g.code = s.group_code
"""

_SELECT = """
SELECT s.tx_id, s.tx_date, s.division_code, d.name AS division_name,
       s.branch_code, b.name AS branch_name, s.product_code, p.model_name,
       s.group_code, g.name AS group_name, s.qty, s.unit_price, s.discount,
       s.net_amount, s.status, s.orig_tx_id
"""


def _where(f: SalesFilters) -> tuple[str, list]:
    clauses, params = ["s.tx_date BETWEEN ? AND ?"], [f.date_from, f.date_to]
    for col, val in (
        ("s.division_code", f.division),
        ("s.branch_code", f.branch),
        ("s.group_code", f.product_group),
        ("s.status", f.status),
    ):
        if val:
            clauses.append(f"{col} = ?")
            params.append(val)
    return " WHERE " + " AND ".join(clauses), params


def _order(f: SalesFilters) -> str:
    desc = f.sort.startswith("-")
    col = SORT_COLUMNS[f.sort.lstrip("-")]
    direction = "DESC" if desc else "ASC"
    # 동률일 때 거래번호로 순서를 고정한다 (화면·Excel 순서 일치)
    tie = "" if col == "s.tx_id" else f", s.tx_id {direction}"
    return f" ORDER BY {col} {direction}{tie}"


def row_to_dict(r: sqlite3.Row) -> dict:
    return {
        "txId": r["tx_id"],
        "txDate": r["tx_date"],
        "divisionCode": r["division_code"],
        "division": r["division_name"],
        "branchCode": r["branch_code"],
        "branch": r["branch_name"],
        "productCode": r["product_code"],
        "model": r["model_name"],
        "productGroupCode": r["group_code"],
        "productGroup": r["group_name"],
        "qty": r["qty"],
        "unitPrice": r["unit_price"],
        "discount": r["discount"],
        "netAmount": r["net_amount"],
        "status": r["status"],
        "statusName": C.STATUS_NAME[r["status"]],
        "origTxId": r["orig_tx_id"],
    }


def summarize(conn: sqlite3.Connection, f: SalesFilters) -> dict:
    where, params = _where(f)
    r = conn.execute(
        "SELECT COUNT(*) AS cnt,"
        " COALESCE(SUM(CASE WHEN s.status<>'CANCELLED' THEN s.qty ELSE 0 END),0) AS qty,"
        " COALESCE(SUM(CASE WHEN s.status='NORMAL' THEN s.qty*s.unit_price ELSE 0 END),0) AS gross,"
        " COALESCE(SUM(CASE WHEN s.status='NORMAL' THEN s.discount ELSE 0 END),0) AS discount,"
        " COALESCE(SUM(CASE WHEN s.status='RETURNED' THEN s.net_amount ELSE 0 END),0) AS returns,"
        " COALESCE(SUM(s.net_amount),0) AS net" + _FROM + where,
        params,
    ).fetchone()
    return {
        "count": r["cnt"],
        "qty": r["qty"],
        "grossAmount": r["gross"],
        "discountAmount": r["discount"],
        "returnAmount": r["returns"],
        "netAmount": r["net"],
    }


def fetch_page(conn: sqlite3.Connection, f: SalesFilters, page: int, page_size: int) -> list[dict]:
    where, params = _where(f)
    sql = _SELECT + _FROM + where + _order(f) + " LIMIT ? OFFSET ?"
    return [row_to_dict(r) for r in conn.execute(sql, [*params, page_size, (page - 1) * page_size])]


def fetch_all(conn: sqlite3.Connection, f: SalesFilters) -> list[dict]:
    where, params = _where(f)
    return [row_to_dict(r) for r in conn.execute(_SELECT + _FROM + where + _order(f), params)]
