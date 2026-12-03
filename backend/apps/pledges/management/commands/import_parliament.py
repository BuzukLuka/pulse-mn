"""parliament.mn-ийн нийтийн API-гаас УИХ-ын гишүүд, албан тушаал, тойрог, сонгуулийн үр дүн, үйл ажиллагааг импортолно.

    python manage.py import_parliament              # гишүүд + тойрог + үйл ажиллагаа (ирц, санал хураалт, үг, төсөл)
    python manage.py import_parliament --no-activity
Мөрийн хөтөлбөр (амлалт) parliament.mn-д нийтлэгддэггүй тул admin-аас эх сурвалжтайгаар оруулна.
"""
from concurrent.futures import ThreadPoolExecutor

from django.core.management.base import BaseCommand

from apps.pledges import parliament as pm
from apps.pledges.models import Politician


def election(mid):
    try:
        res = pm.get(f"election/members/{mid}/results/").get("results") or []
        cur = next((r for r in res if (r.get("election") or {}).get("is_current")), res[0] if res else {})
        c = cur.get("constituency") or {}
        return {"constituency_number": c.get("number"), "constituency_name": c.get("name") or "",
                "election_system": cur.get("election_system") or "", "votes": cur.get("votes_received")}
    except Exception:  # noqa: BLE001 — нэг гишүүн унавал жагсаалтын мэдээллээр үлдээнэ
        return {}


class Command(BaseCommand):
    help = "parliament.mn-ээс УИХ-ын гишүүд ба үйл ажиллагааг импортолно"

    def add_arguments(self, parser):
        parser.add_argument("--no-activity", action="store_true")

    def handle(self, *a, **o):
        members = pm.get("parliament/members/", timeout=30)["members"]
        with ThreadPoolExecutor(max_workers=12) as pool:
            elections = list(pool.map(lambda m: election(m["id"]), members))
        made = updated = 0
        # Хоёр гишүүн ижил товч нэртэй (жишээ: Б.Бат-Эрдэнэ) — давхардвал бүтэн нэрийг хэрэглэнэ
        short = [f"{m['last_name'][:1]}.{m['first_name']}" for m in members]
        dup = {n for n in short if short.count(n) > 1}
        for m, el, sn in zip(members, elections, short):
            name = f"{m['last_name']} {m['first_name']}" if sn in dup else sn
            defaults = {
                "name": name, "position": pm.position_title(m.get("positions")), "party": (m.get("party") or {}).get("name", ""),
                "term_year": 2024, "photo_url": m.get("profile_image") or "", "profile_url": f"https://parliament.mn/member/{m['id']}",
                "extra_positions": pm.other_positions(m.get("positions")), **el,
            }
            obj = Politician.objects.filter(parliament_id=m["id"]).first() or \
                Politician.objects.filter(name=name, term_year=2024, parliament_id__isnull=True).first()
            if obj:
                for k, v in defaults.items():
                    if v not in (None, "") or k in ("extra_positions",):
                        setattr(obj, k, v)
                obj.parliament_id = m["id"]
                obj.save()
                updated += 1
            else:
                Politician.objects.create(parliament_id=m["id"], **defaults)
                made += 1
        self.stdout.write(self.style.SUCCESS(f"parliament.mn: {len(members)} гишүүн (шинэ {made}, шинэчилсэн {updated})"))
        if not o.get("no_activity"):
            r = pm.sync_activity(budget_seconds=10 ** 6, stale_hours=0)
            self.stdout.write(self.style.SUCCESS(f"Үйл ажиллагаа (ирц, санал хураалт, үг, төсөл): {r['updated']} гишүүн"))
