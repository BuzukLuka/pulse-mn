"""Системийн шаардлага v3 (.xlsx + .csv) — data.js ба TEST_RESULTS.md-ээс.  python docs/_build/make_requirements_xlsx.py"""
import csv
import json
import os
import re
import subprocess

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

HERE = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(HERE, "..")
d = json.loads(subprocess.run(["node", "-e", "const d=require('./data.js');console.log(JSON.stringify(d))"], cwd=HERE,
                              capture_output=True, text=True, encoding="utf8").stdout)
tc = {}
for line in open(os.path.join(DOCS, "TEST_RESULTS.md"), encoding="utf8"):
    m = re.match(r"^\| (TC-\d+) \| `([^`]+)`", line)
    if m:
        tc[m.group(2)] = m.group(1)
ids = lambda names: ", ".join(tc[n] for n in names)

TONE = {"Хэрэгжсэн": "E4F2EA", "Хэсэгчлэн": "FFF3DC", "ДЕМО": "E5EEF8", "Хэрэгжээгүй": "F7E8EE", "Тэнцээгүй": "F7E8EE"}
b = Side(style="thin", color="C9CDD3")
BD = Border(top=b, bottom=b, left=b, right=b)
wb = Workbook()
ov = wb.active
ov.title = "Тойм"
rows_fr = [[r[0], r[1], r[2], r[3], r[4], r[5], ids(r[6]), "Анхны SRS" if int(r[0][3:]) <= 79 else "Нэмэлт"] for r in d["FR"]]
rows_nfr = [[r[0], r[1], r[2], r[3], r[4], ids(r[5])] for r in d["NFR"]]
rows_lr = [[r[0], r[1], r[2], r[3], ids(r[4])] for r in d["LR"]]
ov.append(["Pulse.mn — Системийн шаардлага v3"])
ov["A1"].font = Font(bold=True, size=14)
ov.append(["Огноо", "2026.12.03"])
ov.append(["Эх сурвалж", "System Requirements (FR-NFR).xlsx v1.0 + хэрэгжүүлэх явцад нэмэгдсэн; бүгдийг кодтой тулгасан"])
ov.append([])
ov.append(["Бүлэг", "Нийт", "Хэрэгжсэн", "Хэсэгчлэн", "ДЕМО", "Хэрэгжээгүй / тэнцээгүй"])
for name, rows, si in [("FR — анхны SRS", [r for r in rows_fr if r[7] == "Анхны SRS"], 4), ("FR — нэмэлт", [r for r in rows_fr if r[7] == "Нэмэлт"], 4),
                       ("NFR", rows_nfr, 3), ("Хууль эрх зүй (LR)", rows_lr, 3)]:
    c = lambda s: sum(1 for r in rows if r[si] == s)
    ov.append([name, len(rows), c("Хэрэгжсэн"), c("Хэсэгчлэн"), c("ДЕМО"), c("Хэрэгжээгүй") + c("Тэнцээгүй")])
ov.column_dimensions["A"].width = 24
ov.column_dimensions["B"].width = 60


def sheet(title, head, rows, widths, tone_col):
    ws = wb.create_sheet(title)
    ws.append(head)
    for r in rows:
        ws.append(r)
    for i, w in enumerate(widths):
        ws.column_dimensions[chr(65 + i)].width = w
    for row in ws.iter_rows():
        for c in row:
            c.border = BD
            c.alignment = Alignment(wrap_text=True, vertical="top")
    for c in ws[1]:
        c.font = Font(bold=True)
        c.fill = PatternFill("solid", fgColor="E2F0F2")
    for row in ws.iter_rows(min_row=2):
        v = row[tone_col].value
        if v in TONE:
            row[tone_col].fill = PatternFill("solid", fgColor=TONE[v])
    ws.freeze_panes = "B2"
    ws.auto_filter.ref = ws.dimensions


sheet("Functional (FR)", ["ID", "Модуль", "Оролцогч", "Шаардлага", "Төлөв", "Хэрэгжилт / тайлбар", "Тест", "Эх"], rows_fr,
      [9, 16, 16, 48, 13, 52, 26, 11], 4)
sheet("Non-functional (NFR)", ["ID", "Ангилал", "Шаардлага", "Төлөв", "Нотолгоо / хэмжилт", "Тест"], rows_nfr, [9, 20, 40, 13, 60, 22], 3)
sheet("Хууль эрх зүй (LR)", ["ID", "Шаардлага", "Хууль / дүрэм", "Төлөв", "Тест"], rows_lr, [8, 48, 50, 12, 22], 3)
out = os.path.join(DOCS, "Pulse.mn — Системийн шаардлага v3.xlsx")
wb.save(out)
with open(os.path.join(DOCS, "requirements.csv"), "w", encoding="utf-8-sig", newline="") as f:
    w = csv.writer(f)
    w.writerow(["ID", "Төрөл", "Модуль / ангилал", "Оролцогч", "Шаардлага", "Төлөв", "Хэрэгжилт / тайлбар", "Тест"])
    for r in rows_fr:
        w.writerow([r[0], "Functional", r[1], r[2], r[3], r[4], r[5], r[6]])
    for r in rows_nfr:
        w.writerow([r[0], "Non-functional", r[1], "Систем", r[2], r[3], r[4], r[5]])
    for r in rows_lr:
        w.writerow([r[0], "Legal", r[2], "Систем", r[1], r[3], "", r[4]])
print(out, len(rows_fr), len(rows_nfr), len(rows_lr))
