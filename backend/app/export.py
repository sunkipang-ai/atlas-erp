"""조회 결과 → XLSX (openpyxl)."""

import re
from datetime import date, datetime
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from .query import SalesFilters

NAVY = "0B1F3A"
MONEY = "#,##0;[Red]-#,##0"

# (헤더, 키, 너비, 형식)  — 화면 테이블 컬럼과 같은 순서
COLUMNS = [
    ("거래번호", "txId", 18, None),
    ("거래일", "txDate", 12, "yyyy-mm-dd"),
    ("사업부", "division", 16, None),
    ("지점", "branch", 11, None),
    ("제품 모델", "model", 17, None),
    ("제품군", "productGroup", 11, None),
    ("거래수량", "qty", 10, MONEY),
    ("판매단가", "unitPrice", 13, MONEY),
    ("할인금액", "discount", 13, MONEY),
    ("최종 매출액", "netAmount", 15, MONEY),
    ("거래 상태", "statusName", 10, None),
]

_UNSAFE = re.compile(r'[\\/:*?"<>|\s]+')


def build_filenames(f: SalesFilters, created: datetime) -> tuple[str, str]:
    """(한글 파일명, ASCII 대체 파일명)"""
    period = f"{f.date_from.replace('-', '')}-{f.date_to.replace('-', '')}"
    stamp = created.strftime("%Y%m%d-%H%M%S")
    ko = [label for name, label in f.label_parts()[1:] if label != "전체"]
    en = [c for c in (f.division, f.branch, f.product_group, f.status) if c]
    ko_name = "_".join(["ATLAS_매출실적", period, *(_UNSAFE.sub("", p) for p in ko), stamp])
    en_name = "_".join(["ATLAS_Sales", period, *en, stamp])
    return ko_name + ".xlsx", en_name + ".xlsx"


def build_workbook(
    rows: list[dict], summary: dict, f: SalesFilters, created: datetime, user: dict
) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "매출실적"

    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill("solid", fgColor=NAVY)
    thin = Side(style="thin", color="D9DEE5")

    for ci, (title, _, width, _) in enumerate(COLUMNS, start=1):
        c = ws.cell(row=1, column=ci, value=title)
        c.font, c.fill = header_font, header_fill
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border = Border(bottom=thin)
        ws.column_dimensions[get_column_letter(ci)].width = width
    ws.row_dimensions[1].height = 22

    for ri, row in enumerate(rows, start=2):
        for ci, (_, key, _, fmt) in enumerate(COLUMNS, start=1):
            value = row[key]
            if key == "txDate":
                value = date.fromisoformat(value)
            c = ws.cell(row=ri, column=ci, value=value)
            if fmt:
                c.number_format = fmt

    ws.freeze_panes = "A2"
    last = get_column_letter(len(COLUMNS))
    ws.auto_filter.ref = f"A1:{last}{max(1, len(rows) + 1)}"

    info = wb.create_sheet("조회조건")
    info.column_dimensions["A"].width = 16
    info.column_dimensions["B"].width = 42
    info["A1"] = "ATLAS ERP · 매출 실적 조회 결과"
    info["A1"].font = Font(bold=True, size=13, color=NAVY)
    lines: list[tuple[str, object, str | None]] = [
        *((k, v, None) for k, v in f.label_parts()),
        ("결과 건수", summary["count"], "#,##0"),
        ("거래수량 합계", summary["qty"], MONEY),
        ("총매출(정상)", summary["grossAmount"], MONEY),
        ("할인 합계(정상)", summary["discountAmount"], MONEY),
        ("반품 금액", summary["returnAmount"], MONEY),
        ("순매출 합계", summary["netAmount"], MONEY),
        ("조회 ID", f.query_id, None),
        ("생성 일시", created, "yyyy-mm-dd hh:mm:ss"),
        ("생성자", f"{user['display_name']} ({user['username']})", None),
        ("비고", "교육용 가상 데이터입니다. 실제 거래와 무관합니다.", None),
    ]
    for i, (k, v, fmt) in enumerate(lines, start=3):
        info.cell(row=i, column=1, value=k).font = Font(bold=True)
        c = info.cell(row=i, column=2, value=v)
        c.alignment = Alignment(horizontal="left")
        if fmt:
            c.number_format = fmt

    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()
