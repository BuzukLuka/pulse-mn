from django.db.models import Q
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from apps.catalog.models import Category
from apps.common.permissions import roles
from . import services
from .models import Pledge, PledgeUpdate, Politician
from .serializers import PledgeDetailSerializer, PledgeSerializer, PledgeUpdateSerializer, PoliticianSerializer

WRITE = roles("editor", "admin")


class PoliticianViewSet(viewsets.ModelViewSet):
    serializer_class = PoliticianSerializer
    pagination_class = None

    def get_permissions(self):
        return [permissions.AllowAny()] if self.action in ("list", "retrieve", "compare", "constituencies", "sync") else [WRITE()]

    def get_queryset(self):
        qs = Politician.objects.select_related("province", "district")
        p = self.request.query_params
        if p.get("q"):
            qs = qs.filter(Q(name__icontains=p["q"]) | Q(position__icontains=p["q"]))
        if p.get("province"):
            qs = qs.filter(province_id=p["province"])
        if p.get("district"):
            qs = qs.filter(district_id=p["district"])
        if p.get("term_year"):
            qs = qs.filter(term_year=p["term_year"])
        if p.get("constituency"):
            qs = qs.filter(constituency_number=p["constituency"])
        if p.get("parliament"):  # зөвхөн parliament.mn-ээс импортолсон УИХ-ын гишүүд
            qs = qs.filter(parliament_id__isnull=False)
        if p.get("system"):
            qs = qs.filter(election_system=p["system"])
        if p.get("category"):
            qs = qs.filter(pledges__category_id=p["category"]).distinct()
        return qs.order_by("constituency_number", "name")

    @action(detail=False, methods=["get", "post"])
    def sync(self, request):
        """parliament.mn-ээс ирц, санал хураалт, үг, хуулийн төслийг шинэчилнэ (Vercel Cron өдөр бүр).
        Нийтийн өгөгдөл тул нээлттэй, гэхдээ минутад нэгээс олон удаа ажиллахгүй; хуучирсан (12 цаг) гишүүдийг л татна."""
        from django.core.cache import cache
        from . import parliament as pm
        import time
        from django.core.management import call_command
        if not cache.add("parliament-sync-lock", 1, timeout=60):
            return Response({"updated": 0, "remaining": None, "detail": "Саяхан шинэчилсэн."})
        t0, members = time.monotonic(), None
        mps = Politician.objects.filter(parliament_id__isnull=False)
        # Анх удаа (эсвэл гишүүн дутуу) бол гишүүд, албан тушаал, тойргийг эхлээд шинэчилнэ
        if mps.count() < 126 or not mps.filter(activity_synced_at__isnull=False).exists():
            call_command("import_parliament", no_activity=True, verbosity=0)
            members = Politician.objects.filter(parliament_id__isnull=False).count()
        r = pm.sync_activity(budget_seconds=max(5, 42 - (time.monotonic() - t0)))
        return Response({**r, "members": members})

    @action(detail=False, methods=["get"])
    def constituencies(self, request):
        """Тойргууд (parliament.mn-ийн сонгуулийн үр дүнгээс)."""
        from django.db.models import Count
        rows = (Politician.objects.filter(constituency_number__isnull=False).values("constituency_number", "constituency_name")
                .annotate(members=Count("id")).order_by("constituency_number"))
        return Response(list(rows))

    def _card(self, pol):
        return {**PoliticianSerializer(pol).data, "stats": services.percentages(pol.pledges.all())}

    def list(self, request, *args, **kwargs):
        """Бүх гишүүний төлвийн тоог нэг query-гоор (өмнө нь гишүүн бүрт тусдаа query — 137 query)."""
        from django.db.models import Count
        pols = list(self.get_queryset())
        by = {}
        for r in Pledge.objects.filter(politician__in=[p.pk for p in pols]).values("politician_id", "status").annotate(n=Count("id")):
            by.setdefault(r["politician_id"], {})[r["status"]] = r["n"]
        data = PoliticianSerializer(pols, many=True).data
        return Response([{**d, "stats": services.percentages(counts=by.get(p.pk, {}))} for d, p in zip(data, pols)])

    def retrieve(self, request, *args, **kwargs):
        pol = self.get_object()
        return Response({**self._card(pol), "pledges": PledgeSerializer(pol.pledges.all(), many=True).data})

    @action(detail=False, methods=["get"])
    def compare(self, request):
        """Ижил шалгуур, ижил аргачлалаар харьцуулах."""
        ids = [int(i) for i in request.query_params.get("ids", "").split(",") if i.isdigit()][:4]
        return Response([self._card(p) for p in Politician.objects.filter(pk__in=ids)])


class AdminPledgeUpdateViewSet(viewsets.ReadOnlyModelViewSet):
    """Иргэний явцын мэдээг шалгах дараалал."""
    permission_classes = [WRITE]
    serializer_class = PledgeUpdateSerializer

    def get_queryset(self):
        qs = PledgeUpdate.objects.select_related("pledge", "pledge__politician", "author")
        return qs.filter(status=self.request.query_params.get("status", "pending"))

    @action(detail=True, methods=["post"])
    def review(self, request, pk=None):
        progress = request.data.get("progress")
        upd = services.review_update(request.user, self.get_object(), bool(request.data.get("approve")),
                                     str(request.data.get("note", "")), int(progress) if str(progress or "").isdigit() else None)
        return Response(self.get_serializer(upd).data)


class PledgeViewSet(viewsets.ModelViewSet):
    pagination_class = None

    def get_permissions(self):
        if self.action == "updates":
            return [permissions.AllowAny()] if self.request.method == "GET" else [permissions.IsAuthenticated()]
        return [permissions.AllowAny()] if self.action in ("list", "retrieve", "summary") else [WRITE()]

    def get_serializer_class(self):
        return PledgeDetailSerializer if self.action == "retrieve" else PledgeSerializer

    def get_queryset(self):
        from django.db.models import Count, Q as _Q
        qs = (Pledge.objects.select_related("politician", "category")
              .annotate(n_evidence=Count("evidence", distinct=True),
                        n_updates=Count("updates", filter=_Q(updates__status="verified"), distinct=True)))
        if self.action == "retrieve":
            qs = qs.prefetch_related("evidence", "history", "history__evidence", "history__changed_by")
        p = self.request.query_params
        if p.get("politician"):
            qs = qs.filter(politician_id=p["politician"])
        if p.get("category"):
            qs = qs.filter(category_id=p["category"])
        if p.get("status"):
            qs = qs.filter(status=p["status"])
        if p.get("constituency"):
            qs = qs.filter(politician__constituency_number=p["constituency"])
        if p.get("parliament"):
            qs = qs.filter(politician__parliament_id__isnull=False)
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        qs = Pledge.objects.all()
        p = request.query_params
        if p.get("province"):
            qs = qs.filter(politician__province_id=p["province"])
        if p.get("term_year"):
            qs = qs.filter(politician__term_year=p["term_year"])
        if p.get("parliament"):
            qs = qs.filter(politician__parliament_id__isnull=False)
        by_cat = []
        for c in Category.objects.all():
            sub = qs.filter(category=c)
            if sub.exists():
                by_cat.append({"category": c.name, **services.percentages(sub)})
        return Response({"overall": services.percentages(qs), "by_category": by_cat})

    @action(detail=True, methods=["get", "post"], url_path="updates",
            parser_classes=[MultiPartParser, FormParser, JSONParser])
    def updates(self, request, pk=None):
        """GET: баталгаажсан явцын мэдээ (нийтэд). POST: нэвтэрсэн иргэн зураг, байршилтай мэдээ оруулна."""
        pledge = self.get_object()
        if request.method == "GET":
            qs = pledge.updates.filter(status="verified").select_related("author")
            return Response(PledgeUpdateSerializer(qs, many=True).data)
        d = request.data

        def num(k, cast=float):
            try:
                return cast(d.get(k)) if d.get(k) not in (None, "") else None
            except (TypeError, ValueError):
                return None
        upd = services.submit_update(pledge, request.user, str(d.get("text", "")), request.FILES.get("photo"),
                                     num("lat"), num("lng"), num("progress", int))
        return Response(PledgeUpdateSerializer(upd).data, status=201)

    @action(detail=True, methods=["post"], url_path="update-status")
    def update_status(self, request, pk=None):
        ev = request.data.get("evidence")
        if ev is not None and not isinstance(ev, dict):
            raise ValidationError({"evidence": ["Объект байх ёстой."]})
        pledge = self.get_object()
        services.update_status(pledge, request.user, str(request.data.get("status", "")),
                               str(request.data.get("reason", "")), ev)
        return Response(PledgeDetailSerializer(Pledge.objects.get(pk=pledge.pk)).data)
