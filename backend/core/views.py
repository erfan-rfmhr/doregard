from uuid import uuid4

from django.contrib.auth import authenticate, login, logout
from django.db import IntegrityError, transaction
from django.db.models import F
from django.http import FileResponse, JsonResponse
from django.shortcuts import get_object_or_404
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.cache import never_cache
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .excel import workbook
from .geocoding import GeocodingError, search_places
from .models import Result, User
from .routing import RoutingError, plan
from .serializers import CredentialsSerializer, OptimizationSerializer, ProfileSerializer, SaveResultSerializer, SavedMapSerializer, VehicleSerializer


def csrf_failure(request, reason=""):
    return JsonResponse({"detail": "اعتبار نشست بررسی نشد. صفحه را دوباره بارگذاری کنید."}, status=403)


def account_response(request, user=None, response_status=200):
    return Response({"email": user.email if user else None, "csrfToken": get_token(request)}, status=response_status)


@method_decorator(never_cache, name="dispatch")
@method_decorator(csrf_protect, name="dispatch")
class SessionView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]

    def get(self, request):
        return account_response(request, request.user if request.user.is_authenticated else None)

    def post(self, request, action):
        if action == "logout":
            logout(request)
            return account_response(request)
        if action not in ("login", "register"):
            return Response(status=status.HTTP_404_NOT_FOUND)

        serializer = CredentialsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        credentials = serializer.validated_data
        if action == "register":
            try:
                with transaction.atomic():
                    user = User.objects.create_user(**credentials)
            except IntegrityError:
                return Response({"email": ["حسابی با این ایمیل وجود دارد."]}, status=409)
            login(request, user)
            return account_response(request, user, 201)

        user = authenticate(request, **credentials)
        if user is None:
            return Response({"detail": "ایمیل یا رمز عبور درست نیست."}, status=400)
        login(request, user)
        return account_response(request, user)


class AccountActionView(SessionView):
    throttle_scope = "account"
    http_method_names = ["post", "options"]


class ProfileView(APIView):
    def get(self, request):
        return Response(ProfileSerializer(request.user).data)

    def patch(self, request):
        serializer = ProfileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        request.user.driver_cost_per_hour = serializer.validated_data["driver_cost_per_hour"]
        request.user.save(update_fields=["driver_cost_per_hour"])
        return self.get(request)


class OwnedResources(viewsets.ModelViewSet):
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return self.serializer_class.Meta.model.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class VehicleViewSet(OwnedResources):
    serializer_class = VehicleSerializer


class SavedMapViewSet(OwnedResources):
    http_method_names = ["get", "post", "delete", "head", "options"]
    serializer_class = SavedMapSerializer

    @action(detail=True, methods=["get", "post"])
    def results(self, request, pk=None):
        saved_map = self.get_object()
        if request.method == "GET":
            results = saved_map.results.values("id", "created_at", cost=F("data__cost"))
            return Response(list(results))

        serializer = SaveResultSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        optimization_id = serializer.validated_data["optimization_id"]
        result = saved_map.results.filter(optimization_id=optimization_id).first()
        if result:
            return Response(result_report(result))

        pending = pending_report(request, optimization_id.hex)
        if not pending:
            return Response({"detail": "نتیجه در نشست فعلی در دسترس نیست. مسیر را دوباره محاسبه کنید."}, status=404)
        saved_depot = {**saved_map.depot, "name": saved_map.depot.get("name", "مبدأ")} if saved_map.depot else None
        if pending.get("scenario") != {"depot": saved_depot, "stops": saved_map.stops}:
            return Response({"detail": "نقاط این نتیجه با نقشهٔ ذخیره‌شده یکسان نیستند."}, status=409)

        result, created = Result.objects.get_or_create(
            saved_map=saved_map, optimization_id=optimization_id, defaults={"data": pending["data"]},
        )
        return Response(result_report(result), status=201 if created else 200)

    @action(detail=True, url_path=r"results/(?P<result_id>[0-9]+)")
    def result(self, request, pk=None, result_id=None):
        result = get_object_or_404(self.get_object().results, pk=result_id)
        return Response(result_report(result))

    @action(detail=True, url_path=r"results/(?P<result_id>[0-9]+)/excel")
    def result_excel(self, request, pk=None, result_id=None):
        result = get_object_or_404(self.get_object().results, pk=result_id)
        return excel_response(result.data)


def result_report(result):
    return {
        **result.data,
        "id": result.optimization_id.hex,
        "saved_map_id": result.saved_map_id,
        "result_id": result.id,
    }


def pending_report(request, report_id):
    report = request.session.get("route_report")
    if report and report["owner"] == request.user.pk and report["id"] == report_id:
        return report
    return None


def excel_response(data):
    return FileResponse(
        workbook(data),
        as_attachment=True,
        filename="dooregard-routes.xlsx",
        content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )


@method_decorator(never_cache, name="dispatch")
class OptimizationView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "optimization"

    def post(self, request):
        serializer = OptimizationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        scenario = serializer.validated_data.copy()
        vehicle_ids = scenario.pop("vehicle_ids", None)
        vehicles = request.user.vehicles.all()
        if vehicle_ids is not None:
            selected_ids = set(vehicle_ids)
            fleet = list(vehicles.filter(pk__in=selected_ids))
            if len(fleet) != len(selected_ids):
                return Response({"detail": "برخی خودروهای انتخاب‌شده در ناوگان شما در دسترس نیستند."}, status=400)
        else:
            fleet = list(vehicles)
        try:
            report = plan(scenario, fleet, request.user.driver_cost_per_hour)
        except RoutingError as error:
            return Response({"detail": str(error)}, status=error.status)
        report_id = uuid4().hex
        request.session["route_report"] = {
            "id": report_id, "data": report, "owner": request.user.pk, "scenario": scenario,
        }
        return Response({"id": report_id, **report})


@method_decorator(never_cache, name="dispatch")
class ReportView(APIView):
    def get(self, request, report_id):
        report = pending_report(request, report_id)
        if report is None:
            return Response({"detail": "گزارش در دسترس نیست. مسیر را دوباره محاسبه کنید."}, status=404)
        return excel_response(report["data"])


class PlaceSearchView(APIView):
    def get(self, request):
        query = request.query_params.get("q", "").strip()
        if len(query) < 3 or len(query) > 200:
            return Response({"detail": "عبارت جست‌وجو باید بین ۳ تا ۲۰۰ نویسه باشد."}, status=400)
        try:
            return Response(search_places(query))
        except GeocodingError:
            return Response({"detail": "جست‌وجوی مکان در دسترس نیست. دوباره تلاش کنید."}, status=503)
