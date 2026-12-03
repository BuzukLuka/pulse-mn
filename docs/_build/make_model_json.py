"""Одоогийн систем (data.js, models.json, make_diagrams.py)-ээс EA-д зориулсан pulse_model.json үүсгэнэ.
    python docs/_build/make_model_json.py  →  docs/model/pulse_model.json
"""
import ast
import json
import os
import re
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL = os.path.join(HERE, "..", "model")

# --- шаардлага (data.js) ---
js = subprocess.run(["node", "-e", "const d=require('./data.js');console.log(JSON.stringify({FR:d.FR,NFR:d.NFR,LR:d.LR}))"],
                    cwd=HERE, capture_output=True, text=True, encoding="utf8").stdout
d = json.loads(js)
reqs, n = [], 0
for r in d["FR"]:
    n += 1
    reqs.append({"no": n, "type": "Functional", "name": f"{r[0]} {r[3]}", "detail": r[3], "function": r[1], "actor": r[2],
                 "priority": "Дунд", "status": r[4], "impl": r[5]})
for r in d["NFR"]:
    n += 1
    reqs.append({"no": n, "type": "Non-functional", "name": f"{r[0]} {r[1]}", "detail": r[2], "function": r[1], "actor": "Систем",
                 "priority": "Дунд", "status": r[3], "impl": r[4]})
for r in d["LR"]:
    n += 1
    reqs.append({"no": n, "type": "Legal", "name": f"{r[0]} {r[1]}", "detail": r[1], "function": r[2], "actor": "Систем",
                 "priority": "Өндөр", "status": r[3], "impl": r[2]})
fr_no = {r["name"].split()[0]: r["no"] for r in reqs}

# --- use case (make_diagrams.py-ийн uc(...) дуудлагуудаас) ---
tree = ast.parse(open(os.path.join(HERE, "make_diagrams.py"), encoding="utf8").read())
use_cases, actors = [], {}
UC_REQ = {  # use case → шаардлага (Realisation)
    "Бүртгүүлэх": ["FR-001", "LR-01", "LR-02"], "Профайл": ["FR-002"], "Баталгаажуулалт хүсэх": ["FR-083"],
    "Мэдээ байршуулах": ["FR-003", "FR-004", "FR-005"], "Урьдчилан шалгах": ["FR-085", "LR-03"], "Шалгалтад илгээх": ["FR-010", "FR-097"],
    "Төлвийн түүх": ["FR-008", "FR-009"], "Редакцад нэгдэх": ["FR-080"], "Топ мэдээ": ["FR-090"], "Хандалт": ["FR-096"],
    "Мэдэгдэл": ["FR-025", "FR-097"], "Хуулийн этгээдээр": ["FR-026", "LR-09"], "гишүүнчлэл батлах": ["FR-080"],
    "Редакцын редактор": ["FR-082", "FR-035"], "Мэдээ шалгаж": ["FR-011", "FR-012", "FR-015", "FR-081"], "Залруулга": ["FR-086", "LR-06"],
    "лицензлэх": ["FR-030", "FR-031"], "үнэлгээ өгөх": ["FR-087"], "Үнэлгээ өгөх": ["FR-087"], "Амлалтын төлөв": ["FR-021", "FR-022"],
    "Мэдээ хайх": ["FR-027", "FR-058", "FR-091"], "Pulse Trust": ["FR-085"], "Сэтгэгдэл": ["FR-089"], "Мэдээллийн самбар": ["FR-038", "FR-045"],
    "Статистикийн самбар": ["FR-038", "FR-045"], "Амлалт: тойрог": ["FR-049", "FR-050", "FR-094"], "явцын зураг": ["FR-095"],
    "Дэлхийн мэдээ": ["FR-088"], "Гомдол гаргах": ["FR-036", "FR-057"], "Хувийн мэдээлэл": ["FR-098", "LR-08"],
    "Хэрэглэгч, эрх": ["FR-060", "FR-061"], "Мэдээ хянах": ["FR-062", "LR-07"], "Гомдол шийдвэрлэх": ["FR-075"],
    "Төлбөр хянах": ["FR-076", "LR-12"], "Амлалт: хугацаа": ["FR-094", "FR-019"], "Иргэний явцын": ["FR-095"],
    "УИХ-ын гишүүд": ["FR-093", "FR-069"], "Статистик: эх сурвалж": ["FR-063", "FR-067", "FR-068"], "Нөөцлөлт": ["FR-073", "FR-071"],
}
for node in ast.walk(tree):
    if isinstance(node, ast.Call) and getattr(node.func, "id", "") == "uc":
        _, acts, ucs = [ast.literal_eval(a) for a in node.args[:3]]
        sec = ast.literal_eval(node.args[3]) if len(node.args) > 3 else []
        for a in list(acts) + list(sec):
            actors.setdefault(a, "")
        for name, who, ext in ucs:
            if any(u["name"] == name for u in use_cases):
                u = next(u for u in use_cases if u["name"] == name)
                u["actors"] = sorted(set(u["actors"]) | set(who) | set(ext))
                continue
            rq = sorted({fr_no[x] for k, v in UC_REQ.items() if k.lower() in name.lower() for x in v if x in fr_no})
            use_cases.append({"name": name, "actors": list(who) + list(ext), "reqs": rq})

# --- activity (өмнөхийг үлдээж, иргэний явцын мэдээг нэмнэ) ---
old = json.load(open(os.path.join(MODEL, "pulse_model.json"), encoding="utf8"))
activities = {k.replace("Мэдээ лицензлэх", "Мэдээ лицензлэх"): v for k, v in old["activities"].items()}
activities["UC-07 Иргэний амлалтын явцын мэдээ"] = [
    ["action", "Нэвтэрсэн иргэн амлалт сонгоно"],
    ["action", "Тайлбар, зураг (jpg/png/webp ≤10MB), байршил (сонголттой), явцын үнэлгээ"],
    ["action", "sha256 + dHash тооцоолох"],
    ["action", "AI урьдчилсан шалгалт: давхар зураг, байршил, тайлбар → оноо 0–100"],
    ["action", "«Шалгаж буй» төлөвтэй хадгална (нийтэд харагдахгүй)"],
    ["decision", "Админ / редактор шийдвэр", [["Баталгаажуулах", 6], ["Татгалзах", 8]]],
    ["action", "Амлалтын явц % шинэчлэх, нотлох баримт үүсгэх"],
    ["final", "Нийтэд харагдана; иргэнд мэдэгдэл"],
    ["final", "Татгалзсан; иргэнд мэдэгдэл"],
]

# --- класс (Django моделиос) ---
models = json.load(open(os.path.join(HERE, "models.json"), encoding="utf8"))
SKIP = {"id", "password", "groups", "user_permissions", "last_login", "is_superuser", "is_staff"}
TYPE = {"CharField": "string", "TextField": "text", "BooleanField": "bool", "DateTimeField": "datetime", "DateField": "date",
        "PositiveIntegerField": "int", "PositiveSmallIntegerField": "int", "IntegerField": "int", "FloatField": "float",
        "JSONField": "json", "FileField": "file", "URLField": "url", "EmailField": "email", "DecimalField": "decimal", "TimeField": "time",
        "SlugField": "slug", "BigIntegerField": "int"}
names = {m["name"] for m in models}
classes = [{"name": m["name"], "note": f"{m['app']}.{m['name']}",
            "attrs": [[f[0], TYPE.get(f[1], f[1])] for f in m["fields"] if not f[2] and f[0] not in SKIP]} for m in models]
associations = [[m["name"], f[2], f[0], "0..*" if f[3] == "fk" else "*", "1" if f[3] == "fk" else "0..*"]
                for m in models for f in m["fields"] if f[2] in names and f[0] not in SKIP]

deployment = {
    "nodes": ["Хэрэглэгчийн хөтөч / гар утас", "Vercel · pulse-mn-platform (Next.js 14)", "Vercel · pulse-mn-admin (Next.js 14)",
              "Vercel · pulse-mn-api (Django 5, iad1)", "Neon Postgres (iad1)", "Vercel Blob (медиа)", "Vercel Cron (өдөр бүр)",
              "Gemini API", "RSS эх сурвалжууд", "parliament.mn", "GitHub · BuzukLuka/pulse-mn"],
    "links": [["Хэрэглэгчийн хөтөч / гар утас", "Vercel · pulse-mn-platform (Next.js 14)", "HTTPS"],
              ["Хэрэглэгчийн хөтөч / гар утас", "Vercel · pulse-mn-admin (Next.js 14)", "HTTPS"],
              ["Vercel · pulse-mn-platform (Next.js 14)", "Vercel · pulse-mn-api (Django 5, iad1)", "REST /api/v1 (JWT)"],
              ["Vercel · pulse-mn-admin (Next.js 14)", "Vercel · pulse-mn-api (Django 5, iad1)", "REST /api/v1 (JWT)"],
              ["Vercel · pulse-mn-api (Django 5, iad1)", "Neon Postgres (iad1)", "SQL"],
              ["Vercel · pulse-mn-api (Django 5, iad1)", "Vercel Blob (медиа)", "PUT"],
              ["Vercel Cron (өдөр бүр)", "Vercel · pulse-mn-api (Django 5, iad1)", "/world-news/refresh"],
              ["Vercel · pulse-mn-api (Django 5, iad1)", "Gemini API", "HTTPS (сонголттой)"],
              ["Vercel · pulse-mn-api (Django 5, iad1)", "RSS эх сурвалжууд", "HTTPS RSS"],
              ["Vercel · pulse-mn-api (Django 5, iad1)", "parliament.mn", "import_parliament"],
              ["GitHub · BuzukLuka/pulse-mn", "Vercel · pulse-mn-api (Django 5, iad1)", "push → deploy"]],
}
DESC = {"Сэтгүүлч": "Мэдээ байршуулж шалгуулна", "Редакц": "Хэвлэл мэдээллийн байгууллага", "Редакцын редактор": "Редакцын ажилтан",
        "Pulse.mn редактор": "Pulse.mn-ийн редактор", "Иргэн": "Уншигч", "Админ": "Системийн админ"}
actors = {a: DESC.get(a, "Гадаад систем") for a in actors}
out = {"requirements": reqs, "actors": actors, "use_cases": use_cases, "activities": activities, "classes": classes,
       "associations": associations, "deployment": deployment}
json.dump(out, open(os.path.join(MODEL, "pulse_model.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
print(len(reqs), "req,", len(use_cases), "uc,", sum(1 for u in use_cases if u["reqs"]), "uc→req,", len(classes), "class,", len(associations), "assoc")
