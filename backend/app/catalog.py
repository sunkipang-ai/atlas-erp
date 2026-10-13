"""ATLAS ERP 가상 마스터 데이터 (사업부·제품군·제품·지점·거래 상태)."""

from datetime import date

DIVISIONS = [
    ("IT", "IT기기사업부"),
    ("HA", "생활가전사업부"),
    ("IS", "산업솔루션사업부"),
]

# (코드, 이름, 사업부코드)
PRODUCT_GROUPS = [
    ("NB", "노트북", "IT"),
    ("MN", "모니터", "IT"),
    ("PR", "주변기기", "IT"),
    ("AC", "공기조화", "HA"),
    ("AP", "청정·위생", "HA"),
    ("KS", "키오스크", "IS"),
    ("PS", "POS단말", "IS"),
]

# (제품코드, 모델명, 제품군, 정가, 7/1 이후 정가 또는 None, 그룹 내 판매 가중치)
PRODUCTS = [
    ("NB-1401", "AT-Book 14", "NB", 1_290_000, 1_190_000, 5),
    ("NB-1602", "AT-Book 16 Pro", "NB", 2_190_000, None, 3),
    ("NB-1303", "AT-Book Air 13", "NB", 990_000, None, 4),
    ("MN-2701", "AT-View 27Q", "MN", 389_000, 359_000, 5),
    ("MN-3202", "AT-View 32U", "MN", 689_000, None, 2),
    ("MN-2403", "AT-View 24F", "MN", 219_000, None, 4),
    ("PR-0101", "AT-Dock C1", "PR", 159_000, None, 3),
    ("PR-0702", "AT-Key K7", "PR", 89_000, None, 4),
    ("PR-0503", "AT-Mouse M5", "PR", 49_000, None, 5),
    ("AC-1801", "AT-Cool 18", "AC", 1_450_000, None, 3),
    ("AC-0902", "AT-Cool 9", "AC", 790_000, None, 4),
    ("AP-4001", "AT-Pure 40", "AP", 459_000, None, 4),
    ("AP-7002", "AT-Pure 70", "AP", 729_000, None, 3),
    ("KS-2101", "AT-Kiosk 21", "KS", 2_900_000, None, 3),
    ("KS-3202", "AT-Kiosk 32", "KS", 3_800_000, None, 2),
    ("PS-0201", "AT-POS T2", "PS", 690_000, None, 4),
    ("PS-0102", "AT-POS H1", "PS", 420_000, None, 3),
    ("PR-0904", "AT-Cam W9", "PR", 129_000, None, 2),
]

PRICE_CHANGE_DATE = date(2026, 7, 1)

# (코드, 지점명, 권역, 거래 가중치)
BRANCHES = [
    ("SEL", "서울본점", "수도권", 18),
    ("GNM", "강남지점", "수도권", 15),
    ("PGY", "판교지점", "수도권", 13),
    ("ICN", "인천지점", "수도권", 9),
    ("DJN", "대전지점", "중부권", 8),
    ("DGU", "대구지점", "영남권", 9),
    ("BSN", "부산지점", "영남권", 11),
    ("GWJ", "광주지점", "호남권", 7),
    ("JJU", "제주지점", "제주권", 3),
]

STATUSES = [
    ("NORMAL", "정상"),
    ("CANCELLED", "취소"),
    ("RETURNED", "반품"),
]

DATA_START = date(2026, 4, 1)
DATA_END = date(2026, 9, 30)

DIVISION_NAME = dict(DIVISIONS)
GROUP_NAME = {g[0]: g[1] for g in PRODUCT_GROUPS}
GROUP_DIVISION = {g[0]: g[2] for g in PRODUCT_GROUPS}
BRANCH_NAME = {b[0]: b[1] for b in BRANCHES}
STATUS_NAME = dict(STATUSES)
