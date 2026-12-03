"""parliament.mn-ийн нийтийн API (2026.12-оос шинэ бүтэц: https://parliament.mn/api/...).

Хуучин замууд (/api/parliament_members_list/, /api/parliament_member/detail/{id}/) 2026.12-д сайт шинэчлэгдэхэд
устсан тул 404 буцааж байсан. Шинэ замууд:
    parliament/members/                    — 126 гишүүн, нам, албан тушаал
    election/members/{id}/results/         — тойрог, санал, сонгуулийн тогтолцоо
    attendance/parliament-members/{id}/    — хуралдааны ирц
    poll/members/{id}/votes/               — санал хураалт (дэмжсэн / татгалзсан / оролцоогүй)
    protocol/members/{id}/speeches/        — хуралдаанд үг хэлсэн
    billbulletin/members/{id}/submitted-drafts/ — өргөн барьсан хуулийн төсөл
Мөрийн хөтөлбөр (амлалт) parliament.mn-д нийтлэгддэггүй.
"""
import time
from concurrent.futures import ThreadPoolExecutor

import requests
from django.utils import timezone

API = "https://parliament.mn/api"
UA = {"User-Agent": "PulseMN/1.0 (+https://pulse-mn-platform.vercel.app)", "Accept": "application/json"}


def get(path, timeout=12):
    r = requests.get(f"{API}/{path}", headers=UA, timeout=timeout)
    r.raise_for_status()
    return r.json()


def position_title(positions):
    """УИХ-ын түвшний албан тушаал (Дарга, Дэд дарга) байвал түүнийг, үгүй бол «УИХ-ын гишүүн»."""
    lead = [p for p in positions or [] if p.get("unit_type") == "PARLIAMENT" and p.get("name") != "Гишүүн"]
    lead.sort(key=lambda p: p.get("display_order", 99))
    return f"УИХ-ын {lead[0]['name'].lower()}" if lead else "УИХ-ын гишүүн"


def other_positions(positions):
    """Байнгын хороо, бүлэг дэх албан тушаал (жишээ: «Төсвийн байнгын хороо — Дарга»)."""
    return [f"{p['unit_name']} — {p['name']}" for p in positions or []
            if p.get("unit_type") != "PARLIAMENT" and p.get("name") != "Гишүүн"]


def fetch_activity(mid):
    """Нэг гишүүний ирц, санал хураалт, үг, хуулийн төслийн нэгтгэл. Хэсэг бүр бие даан унаж болно."""
    out = {}
    try:
        s = get(f"attendance/parliament-members/{mid}/").get("summary") or {}
        out["attendance"] = {k: s.get(k) for k in ("percentage", "present", "total", "on_time", "late", "leave",
                                                   "medical_leave", "local_trip", "foreign_trip", "absent")}
    except Exception:  # noqa: BLE001
        pass
    try:
        s = get(f"poll/members/{mid}/votes/").get("summary") or {}
        out["votes"] = {"tracked": s.get("tracked_polls"), "for": s.get("for_count"), "against": s.get("against_count"),
                        "not_participated": s.get("not_participated_count")}
    except Exception:  # noqa: BLE001
        pass
    try:
        out["speeches"] = get(f"protocol/members/{mid}/speeches/").get("count")
    except Exception:  # noqa: BLE001
        pass
    try:
        b = get(f"billbulletin/members/{mid}/submitted-drafts/")
        out["bills"] = {"count": b.get("count"), "items": [
            {"title": x.get("title", "")[:300], "link": x.get("link", ""), "date": x.get("submitted_date"),
             "role": x.get("role_display", "")} for x in (b.get("results") or [])[:6]]}
    except Exception:  # noqa: BLE001
        pass
    return out


def sync_activity(budget_seconds=40, stale_hours=12, workers=12):
    """Хуучирсан гишүүдийн үйл ажиллагааг хугацааны хязгаар дотор шинэчилнэ (serverless 60 сек-д багтаана).
    Дуусаагүй бол дараагийн дуудлага үргэлжлүүлнэ. Буцаах: {"updated", "remaining"}."""
    from django.db.models import Q
    from .models import Politician
    start = time.monotonic()
    cutoff = timezone.now() - timezone.timedelta(hours=stale_hours)
    qs = Politician.objects.filter(parliament_id__isnull=False).filter(
        Q(activity_synced_at__isnull=True) | Q(activity_synced_at__lt=cutoff)).order_by("activity_synced_at", "id")
    todo = list(qs.values_list("id", "parliament_id"))
    updated = 0
    batch = workers
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for i in range(0, len(todo), batch):
            if time.monotonic() - start > budget_seconds:
                break
            chunk = todo[i:i + batch]
            for (pk, _), act in zip(chunk, pool.map(lambda t: fetch_activity(t[1]), chunk)):
                if act:
                    Politician.objects.filter(pk=pk).update(activity=act, activity_synced_at=timezone.now())
                    updated += 1
    return {"updated": updated, "remaining": max(0, len(todo) - updated)}
