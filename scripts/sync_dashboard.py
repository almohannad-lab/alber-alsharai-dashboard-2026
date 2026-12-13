#!/usr/bin/env python3
"""Read the shared XLSX and refresh the dashboard's JSON data file."""

from __future__ import annotations

import argparse
import io
import json
import math
import os
import re
import unicodedata
import urllib.request
import zipfile
from datetime import date, datetime, timezone
from pathlib import Path

import openpyxl


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data" / "dashboard.json"


def text(value: object) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def key(value: object) -> str:
    value = unicodedata.normalize("NFKC", text(value))
    value = "".join(ch for ch in value if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", "", value)


def numeric(value: object) -> float | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)) and math.isfinite(value):
        return float(value)
    return None


def budget_number(value: object) -> float:
    direct = numeric(value)
    if direct is not None:
        return direct
    raw = text(value).replace(" ", "")
    if not raw:
        return 0.0
    # The source workbook stores some whole-riyal amounts as text with dot
    # thousand separators, for example 3.000.000.
    if re.fullmatch(r"\d{1,3}(?:\.\d{3})+", raw):
        raw = raw.replace(".", "")
    try:
        return float(raw)
    except ValueError:
        return 0.0


def as_date(value: object) -> date | None:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        raw = value.strip()
        for fmt in ("%Y-%m-%d", "%d/%m/%Y"):
            try:
                return datetime.strptime(raw, fmt).date()
            except ValueError:
                pass
    return None


def iso_date(value: object) -> str | None:
    parsed = as_date(value)
    return parsed.isoformat() if parsed else None


def elapsed_ratio(start: date | None, end: date | None, report: date | None) -> float:
    if not start or not end or not report or end <= start:
        return 0.0
    return max(0.0, min(1.0, (report - start).days / (end - start).days))


def schedule_status(status: str, progress: float, elapsed: float) -> str:
    if status == "تم التنفيذ" or progress >= 1:
        return "مكتمل"
    gap = min(progress, 1.0) - elapsed
    if gap >= -0.1:
        return "على المسار"
    if gap >= -0.3:
        return "متأخر قليلاً"
    return "متأخر"


def download_source(file_id: str) -> tuple[bytes, str | None]:
    source_url = f"https://drive.google.com/uc?export=download&id={file_id}"
    request = urllib.request.Request(
        source_url,
        headers={"User-Agent": "AlsharaiDashboardSync/1.0"},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        content = response.read()
        modified = response.headers.get("Last-Modified")
    if not zipfile.is_zipfile(io.BytesIO(content)):
        raise RuntimeError(
            "Drive did not return an XLSX file. Confirm that the source file is "
            "available to anyone with its link."
        )
    return content, modified


def read_dashboard(workbook_bytes: bytes, source_modified: str | None) -> dict:
    workbook = openpyxl.load_workbook(
        io.BytesIO(workbook_bytes), data_only=True, read_only=False
    )
    required = {"الخطة التشغيلية", "لوحة المتابعة"}
    missing = required.difference(workbook.sheetnames)
    if missing:
        raise RuntimeError(f"Missing expected worksheet(s): {', '.join(sorted(missing))}")

    plan = workbook["الخطة التشغيلية"]
    dashboard = workbook["لوحة المتابعة"]
    report = as_date(dashboard["O5"].value)
    metric_columns: dict[str, int | None] = {
        "ramadanBeneficiaries": None,
        "waterBottles": None,
    }
    metric_headers = {
        key("مستفيدو رمضان"): "ramadanBeneficiaries",
        key("عبوات المياه"): "waterBottles",
        key("عدد عبوات المياه"): "waterBottles",
    }
    for column in range(1, plan.max_column + 1):
        field = metric_headers.get(key(plan.cell(2, column).value))
        if field:
            metric_columns[field] = column
    groups: list[dict] = []
    current_path = ""
    current: dict | None = None
    unparsed_expense_entries: list[dict] = []

    for row_num in range(4, plan.max_row + 1):
        path_value = text(plan.cell(row_num, 1).value)
        if path_value:
            current_path = path_value

        has_program_inputs = any(
            plan.cell(row_num, col).value is not None for col in (7, 8, 11, 12)
        )
        program_name = text(plan.cell(row_num, 2).value)
        if not program_name and has_program_inputs:
            # A few standalone programs, such as عمرة البدل, use column C
            # instead of B in the source workbook.
            program_name = text(plan.cell(row_num, 3).value)
        if program_name and has_program_inputs:
            current = {
                "sheetRow": row_num,
                "path": current_path,
                "program": program_name,
                "start": as_date(plan.cell(row_num, 7).value),
                "end": as_date(plan.cell(row_num, 8).value),
                "target": numeric(plan.cell(row_num, 11).value) or 0.0,
                "budget": budget_number(plan.cell(row_num, 12).value),
                "statusInput": text(plan.cell(row_num, 16).value),
                "objective": text(plan.cell(row_num, 4).value),
                "owner": text(plan.cell(row_num, 5).value),
                "support": text(plan.cell(row_num, 6).value),
                "beneficiaries": text(plan.cell(row_num, 10).value),
                "achieved": 0.0,
                "spent": 0.0,
                "ramadanBeneficiaries": None,
                "waterBottles": None,
                "subprojects": [],
            }
            groups.append(current)
        elif current:
            subproject = text(plan.cell(row_num, 3).value)
            if subproject and subproject not in current["subprojects"]:
                current["subprojects"].append(subproject)

        if current:
            current["achieved"] += numeric(plan.cell(row_num, 13).value) or 0.0
            for field, column in metric_columns.items():
                if column:
                    metric_value = numeric(plan.cell(row_num, column).value)
                    if metric_value is not None:
                        current[field] = (current[field] or 0.0) + metric_value
            # Excel SUM ignores text cells; mirror that behavior for the raw spend
            # column so the website agrees with the workbook's formulas.
            raw_spent = plan.cell(row_num, 14).value
            parsed_spent = numeric(raw_spent)
            current["spent"] += parsed_spent or 0.0
            if parsed_spent is None and raw_spent is not None:
                raw_text = text(raw_spent)
                digits = re.sub(r"[^0-9]", "", raw_text)
                if digits and int(digits) > 0:
                    unparsed_expense_entries.append(
                        {
                            "program": current["program"],
                            "cell": f"N{row_num}",
                            "value": raw_text,
                        }
                    )

    programs = []
    for index, item in enumerate(groups, start=1):
        target = item["target"]
        budget = item["budget"]
        achieved = item["achieved"]
        spent = item["spent"]
        progress = achieved / target if target else 0.0
        spend_rate = spent / budget if budget else 0.0
        status = item["statusInput"]
        if not status:
            if achieved <= 0:
                status = "لم يتم بدء التنفيذ"
            elif target and achieved >= target:
                status = "تم التنفيذ"
            else:
                status = "قيد التنفيذ"
        elapsed = elapsed_ratio(item["start"], item["end"], report)
        programs.append(
            {
                "id": f"program-{item['sheetRow']}-{index}",
                "path": item["path"],
                "program": item["program"],
                "start": item["start"].isoformat() if item["start"] else None,
                "end": item["end"].isoformat() if item["end"] else None,
                "target": target,
                "achieved": achieved,
                "progress": progress,
                "budget": budget,
                "spent": spent,
                "spendRate": spend_rate,
                "status": status,
                "elapsed": elapsed,
                "scheduleGap": min(progress, 1.0) - elapsed,
                "scheduleStatus": schedule_status(status, progress, elapsed),
                "objective": item["objective"],
                "owner": item["owner"],
                "support": item["support"],
                "beneficiaries": item["beneficiaries"],
                "ramadanBeneficiaries": item["ramadanBeneficiaries"],
                "waterBottles": item["waterBottles"],
                "subprojects": item["subprojects"],
            }
        )

    if not programs:
        raise RuntimeError("No program rows were found in the operational plan.")

    title = text(plan["A1"].value) or "الخطة التشغيلية"
    workbook.close()
    return {
        "organization": "جمعية البر الخيرية بالشرائع",
        "title": title,
        "year": 2026,
        "reportDate": report.isoformat() if report else None,
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sourceModifiedAt": source_modified,
        "source": {"name": "ملف متابعة الخطة التشغيلية 2026"},
        "dataQuality": {
            "unparsedExpenseCount": len(unparsed_expense_entries),
        },
        "programs": programs,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--input",
        type=Path,
        help="Use a local XLSX copy instead of downloading the Drive source.",
    )
    args = parser.parse_args()

    if args.input:
        workbook_bytes = args.input.read_bytes()
        source_modified = None
    else:
        file_id = os.environ.get("GOOGLE_DRIVE_FILE_ID", "").strip()
        if not file_id:
            raise RuntimeError(
                "Set GOOGLE_DRIVE_FILE_ID in the environment or pass --input."
            )
        workbook_bytes, source_modified = download_source(file_id)

    data = read_dashboard(workbook_bytes, source_modified)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    if OUTPUT.exists():
        current = json.loads(OUTPUT.read_text(encoding="utf-8"))
        stable_fields = (
            "organization", "title", "year", "reportDate", "source",
            "dataQuality", "programs",
        )
        if all(current.get(field) == data.get(field) for field in stable_fields):
            print("Source data is unchanged; skipped the commit-triggering rewrite.")
            return
    OUTPUT.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        f"Refreshed {OUTPUT.relative_to(ROOT)} with "
        f"{len(data['programs'])} programs."
    )


if __name__ == "__main__":
    main()
