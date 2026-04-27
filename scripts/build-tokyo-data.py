#!/usr/bin/env python3
"""
Excel(東京23区ワクチン助成データ) → JSON 変換スクリプト

入力: data/source/tokyo_vaccine_recommendation_site_data_23ku_complete_*.xlsx
出力: lib/data/tokyo-vaccine-data.json

再実行可能。Excelを更新したら `python3 scripts/build-tokyo-data.py` で再生成する。
"""

from __future__ import annotations

import glob
import json
import os
import sys
from datetime import date, datetime
from pathlib import Path

try:
    import openpyxl
except ImportError:
    sys.stderr.write("openpyxl が必要です: pip install openpyxl\n")
    sys.exit(1)


REPO_ROOT = Path(__file__).resolve().parents[1]
SOURCE_GLOB = str(REPO_ROOT / "data" / "source" / "tokyo_vaccine_recommendation_site_data_23ku_complete_*.xlsx")
OUTPUT_PATH = REPO_ROOT / "lib" / "data" / "tokyo-vaccine-data.json"

MAIN_SHEET = "サイト掲載用_一覧"
DIFF_HISTORY_SHEET = "区別差分更新履歴"
SUMMARY_SHEETS = {
    # ワクチン名: 差分サマリシート名
    "骨髄移植等後の再接種": "骨髄移植後再接種_差分サマリ",
    "おたふくかぜ": None,  # 区別詳細シートは存在するがサマリではない
    "小児インフルエンザ": "小児インフル_差分サマリ",
    "男性HPV": None,
    "帯状疱疹": None,
}

COLUMN_KEYS = [
    "municipality",       # 0 自治体
    "municipalityCode",   # 1 自治体コード
    "targetGroup",        # 2 対象グループ
    "vaccine",            # 3 ワクチン
    "regime",             # 4 制度区分
    "recommendation",     # 5 推奨表示
    "subsidyStatus",      # 6 助成ステータス
    "eligibility",        # 7 対象者要約
    "cost",               # 8 費用/助成額
    "period",             # 9 接種期間
    "facilities",         # 10 接種可能施設
    "howTo",              # 11 利用方法
    "preApplication",     # 12 事前申請/予診票
    "outsideWard",        # 13 償還払い/区外接種
    "officialUrl",        # 14 公式URL
    "facilityUrl",        # 15 施設一覧URL
    "lastChecked",        # 16 最終確認日
    "dataQuality",        # 17 データ品質
    "siteMemo",           # 18 サイト表示用メモ
    "searchKeywords",     # 19 検索用キーワード
]


def normalize_value(v):
    if v is None:
        return None
    if isinstance(v, (datetime, date)):
        return v.strftime("%Y-%m-%d")
    if isinstance(v, str):
        s = v.strip()
        return s if s else None
    return v


def load_main(wb) -> list[dict]:
    ws = wb[MAIN_SHEET]
    rows = []
    for r in ws.iter_rows(min_row=2, values_only=True):
        if not r or all(cell is None for cell in r):
            continue
        record = {}
        for i, key in enumerate(COLUMN_KEYS):
            if i >= len(r):
                record[key] = None
            else:
                record[key] = normalize_value(r[i])
        if record.get("municipality") and record.get("vaccine"):
            rows.append(record)
    return rows


def load_diff_history(wb) -> list[dict]:
    if DIFF_HISTORY_SHEET not in wb.sheetnames:
        return []
    ws = wb[DIFF_HISTORY_SHEET]
    out = []
    for r in ws.iter_rows(min_row=2, values_only=True):
        if not r or not r[0]:
            continue
        out.append({
            "updatedOn": normalize_value(r[0]),
            "subject": normalize_value(r[1]) if len(r) > 1 else None,
            "change": normalize_value(r[2]) if len(r) > 2 else None,
            "evidence": normalize_value(r[3]) if len(r) > 3 else None,
            "appliedTo": normalize_value(r[4]) if len(r) > 4 else None,
            "note": normalize_value(r[5]) if len(r) > 5 else None,
        })
    return out


def load_summary(wb, sheet_name: str | None) -> list[dict]:
    if not sheet_name or sheet_name not in wb.sheetnames:
        return []
    ws = wb[sheet_name]
    headers = [normalize_value(c.value) for c in ws[1]]
    out = []
    for r in ws.iter_rows(min_row=2, values_only=True):
        if not r or all(cell is None for cell in r):
            continue
        rec = {}
        for h, v in zip(headers, r):
            if h is None:
                continue
            rec[h] = normalize_value(v)
        if rec:
            out.append(rec)
    return out


def derive_status(recommendation: str | None) -> str:
    """推奨表示の先頭から表示ステータスを抽出"""
    if not recommendation:
        return "unknown"
    head = recommendation.split("｜", 1)[0].strip()
    if head.startswith("○無料"):
        return "free"
    if head.startswith("○一部助成"):
        return "partial"
    if head.startswith("○"):
        return "available"
    if head.startswith("△"):
        return "limited"
    if head.startswith("—") or head.startswith("-") or head.startswith("ー"):
        return "unavailable"
    return "unknown"


def derive_quality_tier(quality: str | None) -> str:
    """データ品質のティア化（UI警告レベル用）"""
    if not quality:
        return "unknown"
    if quality.startswith("一次確認済"):
        return "verified"
    if "年度更新待ち" in quality:
        return "pending"
    if "要精査" in quality:
        return "review"
    return "partial"


def main():
    files = sorted(glob.glob(SOURCE_GLOB))
    if not files:
        sys.stderr.write(f"ソースExcelが見つかりません: {SOURCE_GLOB}\n")
        sys.exit(1)
    src = files[-1]  # 最新版を採用
    print(f"Loading: {src}")
    wb = openpyxl.load_workbook(src, data_only=True)

    rows = load_main(wb)
    for r in rows:
        r["displayStatus"] = derive_status(r.get("recommendation"))
        r["qualityTier"] = derive_quality_tier(r.get("dataQuality"))

    output = {
        "meta": {
            "sourceFile": os.path.basename(src),
            "generatedAt": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "totalRows": len(rows),
        },
        "rows": rows,
        "diffHistory": load_diff_history(wb),
        "summaries": {
            vaccine: load_summary(wb, sheet)
            for vaccine, sheet in SUMMARY_SHEETS.items()
            if sheet
        },
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_PATH.open("w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    print(f"Wrote: {OUTPUT_PATH}")
    print(f"  rows: {len(rows)}")
    print(f"  diffHistory: {len(output['diffHistory'])}")
    print(f"  summaries: {sum(len(v) for v in output['summaries'].values())}")


if __name__ == "__main__":
    main()
