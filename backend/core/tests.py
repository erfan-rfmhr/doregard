from io import BytesIO
from unittest.mock import Mock, patch

from django.test import override_settings
from openpyxl import load_workbook
from rest_framework.test import APIClient, APITestCase

ORIGIN = "http://localhost:5173"
DEPOT = {"lat": 35.6892, "lng": 51.389, "name": "انبار مرکزی"}
STOPS = [
    {"lat": 35.7192, "lng": 51.409, "name": "توقف اول", "demand": 3},
    {"lat": 35.7492, "lng": 51.429, "name": "=1+1", "demand": 2},
]


class DooregardTests(APITestCase):
    def setUp(self):
        self.client = APIClient(enforce_csrf_checks=True)

    def account(self, email, password):
        token = self.client.get("/api/session/").data["csrfToken"]
        response = self.client.post(
            "/api/session/register/", {"email": email, "password": password},
            format="json", HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, 201, response.data)
        return response.data["csrfToken"]

    def test_login_preserves_whitespace_and_has_no_password_complexity_policy(self):
        response = self.client.post(
            "/api/session/register/", {"email": "user@example.test", "password": " "}, format="json",
        )
        self.assertEqual(response.status_code, 403)
        token = self.account("USER@example.test", " ")
        response = self.client.post("/api/session/logout/", HTTP_X_CSRFTOKEN=token)
        token = response.data["csrfToken"]
        for password, expected in (("", 400), (" ", 200)):
            response = self.client.post(
                "/api/session/login/", {"email": "USER@example.test", "password": password},
                format="json", HTTP_X_CSRFTOKEN=token,
            )
            self.assertEqual(response.status_code, expected, response.data)
        self.assertEqual(response.data["email"], "user@example.test")

    @override_settings(CORS_ALLOWED_ORIGINS=[ORIGIN], CSRF_TRUSTED_ORIGINS=[ORIGIN])
    def test_cors_allows_configured_origin_and_session_credentials(self):
        response = self.client.options(
            "/api/vehicles/", HTTP_ORIGIN=ORIGIN, HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
        )
        self.assertEqual(response["Access-Control-Allow-Origin"], ORIGIN)
        self.assertEqual(response["Access-Control-Allow-Credentials"], "true")
        response = self.client.options(
            "/api/vehicles/", HTTP_ORIGIN="https://untrusted.example", HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
        )
        self.assertNotIn("Access-Control-Allow-Origin", response)

    def test_saved_maps_and_vehicles_are_private(self):
        token = self.account("first@example.test", "x")
        saved = self.client.post("/api/maps/", {"name": "تهران", "depot": DEPOT, "stops": STOPS},
                                 format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(saved.status_code, 201, saved.data)
        vehicle = self.client.post(
            "/api/vehicles/", {"name": "ون", "capacity": 5, "cost_per_km": "8", "fixed_cost": "4"},
            format="json", HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(vehicle.status_code, 201, vehicle.data)
        restored = self.client.get(f"/api/maps/{saved.data['id']}/")
        self.assertEqual(restored.data["stops"][0]["demand"], 3)
        self.assertEqual(restored.data["depot"]["name"], "انبار مرکزی")
        self.client.post("/api/session/logout/", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(self.client.get("/api/maps/").status_code, 401)
        second_token = self.account("second@example.test", "")
        map_url = f"/api/maps/{saved.data['id']}/"
        self.assertEqual(self.client.get("/api/maps/").data, [])
        self.assertEqual(self.client.get(map_url).status_code, 404)
        self.assertEqual(self.client.delete(map_url, HTTP_X_CSRFTOKEN=second_token).status_code, 404)
        self.assertEqual(self.client.get(f"/api/vehicles/{vehicle.data['id']}/").status_code, 404)
        denied = self.client.post(
            "/api/optimize/", {"depot": DEPOT, "stops": STOPS, "vehicle_ids": [vehicle.data["id"]]},
            format="json", HTTP_X_CSRFTOKEN=second_token,
        )
        self.assertEqual(denied.status_code, 400)

        self.client.post("/api/session/logout/", HTTP_X_CSRFTOKEN=second_token)
        token = self.client.get("/api/session/").data["csrfToken"]
        login = self.client.post(
            "/api/session/login/", {"email": "first@example.test", "password": "x"},
            format="json", HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(self.client.delete(map_url).status_code, 403)
        self.assertEqual(self.client.delete(map_url, HTTP_X_CSRFTOKEN=login.data["csrfToken"]).status_code, 204)
        self.assertEqual(self.client.get("/api/maps/").data, [])

    def test_vehicle_types_can_be_saved_and_updated(self):
        token = self.account("fleet@example.test", "x")
        url = "/api/vehicles/"
        payload = {"name": "خودرو", "capacity": 5, "cost_per_km": 10, "fixed_cost": 0}
        legacy = self.client.post(url, payload, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(legacy.status_code, 201)
        self.assertEqual(legacy.data["vehicle_type"], "")
        for vehicle_type in ("pickup", "truck", "passenger"):
            response = self.client.patch(
                f"{url}{legacy.data['id']}/", {"vehicle_type": vehicle_type},
                format="json", HTTP_X_CSRFTOKEN=token,
            )
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.data["vehicle_type"], vehicle_type)
        invalid = self.client.patch(
            f"{url}{legacy.data['id']}/", {"vehicle_type": "other"},
            format="json", HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(invalid.status_code, 400)
        self.assertEqual(self.client.get(url).data[0]["vehicle_type"], "passenger")

    @override_settings(ROUTING_SOLVE_SECONDS=1)
    @patch("core.routing.requests.get")
    def test_optimizer_uses_vehicle_capacities_and_costs_and_exports_the_same_report(self, request):
        def road_response(url, **kwargs):
            points = url.rsplit("/", 1)[1].split(";")
            size = len(points)
            if "/table/" in url:
                data = {
                    "code": "Ok",
                    "distances": [[2000 if i != j else 0 for j in range(size)] for i in range(size)],
                    "durations": [[600 if i != j else 0 for j in range(size)] for i in range(size)],
                }
            else:
                data = {"code": "Ok", "routes": [{
                    "distance": 2000 * (size - 1),
                    "duration": 540 * (size - 1),
                    "geometry": {"coordinates": [list(map(float, point.split(","))) for point in points]},
                }]}
            return Mock(ok=True, status_code=200, **{"json.return_value": data})

        request.side_effect = road_response
        token = self.account("planner@example.test", "a")
        profile = self.client.patch(
            "/api/profile/", {"driver_cost_per_hour": "60"}, format="json", HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(profile.data["driver_cost_per_hour"], "60.00")
        fleet = (("وانت بزرگ", 3, 5, 11), ("=1+2", 2, 10, 17), ("خودروی خارج از برنامه", 5, 0, 0))
        vehicle_ids = []
        for name, capacity, variable, fixed in fleet:
            response = self.client.post(
                "/api/vehicles/", {"name": name, "capacity": capacity, "cost_per_km": variable, "fixed_cost": fixed},
                format="json", HTTP_X_CSRFTOKEN=token,
            )
            self.assertEqual(response.status_code, 201, response.data)
            vehicle_ids.append(response.data["id"])

        response = self.client.post(
            "/api/optimize/", {"depot": DEPOT, "stops": STOPS, "vehicle_ids": vehicle_ids[:2]},
            format="json", HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, 200, response.data)
        result = response.data
        self.assertEqual([route["vehicle_id"] for route in result["routes"]], vehicle_ids[:2])
        self.assertEqual(result["routes"][0]["stops"][0]["name"], "انبار مرکزی")
        self.assertEqual(result["cost"], 124)
        self.assertIsNotNone(result["baseline_cost"])
        self.assertGreater(result["baseline_cost"], 0)
        self.assertEqual(result["seconds"], 2160)
        self.assertEqual(result["kilometers"], 8)
        self.assertEqual([(r["load"], r["cost"]) for r in result["routes"]], [(3, 49), (2, 75)])
        self.assertEqual(result["routes"][0]["geometry"], [[35.6892, 51.389], [35.7192, 51.409], [35.6892, 51.389]])
        report = self.client.get(f"/api/reports/{result['id']}/excel/")
        self.assertEqual(report.status_code, 200)
        file = load_workbook(BytesIO(b"".join(report.streaming_content)))
        self.assertEqual(file["خلاصه"]["D2"].value, 124)
        self.assertEqual(file["خلاصه"]["E2"].value, result["baseline_cost"])
        self.assertAlmostEqual(file["خلاصه"]["F2"].value, result["baseline_cost"] - result["cost"])
        self.assertEqual(file["مسیر خودروها"]["A3"].data_type, "s")
        self.assertEqual(file["ترتیب توقف‌ها"]["C6"].value, "=1+1")

        map_response = self.client.post(
            "/api/maps/", {"name": "پخش", "depot": DEPOT, "stops": STOPS},
            format="json", HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(map_response.status_code, 201, map_response.data)
        map_id = map_response.data["id"]
        results_url = f"/api/maps/{map_id}/results/"
        payload = {"optimization_id": result["id"]}
        wrong_map = self.client.post(
            "/api/maps/", {"name": "نقشهٔ دیگر", "depot": DEPOT, "stops": STOPS[:1]},
            format="json", HTTP_X_CSRFTOKEN=token,
        )
        wrong_results_url = f"/api/maps/{wrong_map.data['id']}/results/"
        self.assertEqual(
            self.client.post(wrong_results_url, payload, format="json", HTTP_X_CSRFTOKEN=token).status_code, 409,
        )

        saved = self.client.post(results_url, payload, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(saved.status_code, 201, saved.data)
        result_id = saved.data["result_id"]
        detail_url = f"{results_url}{result_id}/"
        self.assertEqual(saved.data["routes"], result["routes"])
        retry = self.client.post(results_url, payload, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(retry.status_code, 200)
        self.assertEqual(retry.data["result_id"], result_id)

        self.client.post("/api/session/logout/", HTTP_X_CSRFTOKEN=token)
        second_token = self.account("other@example.test", "b")
        self.assertEqual(self.client.get(results_url).status_code, 404)
        self.assertEqual(self.client.get(detail_url).status_code, 404)
        self.assertEqual(self.client.get(f"{detail_url}excel/").status_code, 404)
        self.assertEqual(self.client.post(results_url, payload, format="json", HTTP_X_CSRFTOKEN=second_token).status_code, 404)
        self.client.post("/api/session/logout/", HTTP_X_CSRFTOKEN=second_token)

        token = self.client.get("/api/session/").data["csrfToken"]
        login = self.client.post(
            "/api/session/login/", {"email": "planner@example.test", "password": "a"},
            format="json", HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual([item["id"] for item in self.client.get(results_url).data], [result_id])
        self.assertEqual(self.client.get(detail_url).data["routes"], result["routes"])
        download = self.client.get(f"{detail_url}excel/")
        self.assertEqual(download.status_code, 200)
        file = load_workbook(BytesIO(b"".join(download.streaming_content)))
        self.assertEqual(file["خلاصه"]["D2"].value, 124)
        deleted = self.client.delete(f"/api/maps/{map_id}/", HTTP_X_CSRFTOKEN=login.data["csrfToken"])
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(self.client.get(detail_url).status_code, 404)

    @patch("core.routing.requests.get")
    def test_insufficient_capacity_is_reported_before_contacting_osrm(self, request):
        token = self.account("planner@example.test", "a")
        self.client.post(
            "/api/vehicles/", {"name": "ون", "capacity": 2, "cost_per_km": 0, "fixed_cost": 0},
            format="json", HTTP_X_CSRFTOKEN=token,
        )
        response = self.client.post(
            "/api/optimize/", {"depot": DEPOT, "stops": STOPS}, format="json", HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, 422)
        response = self.client.post(
            "/api/optimize/", {"depot": DEPOT, "stops": STOPS, "vehicle_ids": []},
            format="json", HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, 400)
        request.assert_not_called()


class AdminTests(APITestCase):
    def test_staff_can_access_admin_and_create_email_user(self):
        from .models import User

        admin = User.objects.create_superuser("admin@example.test", "secret")
        self.client.force_login(admin)
        self.assertEqual(self.client.get("/admin/").status_code, 200)
        for model in ("user", "vehicle", "savedmap", "result"):
            self.assertEqual(self.client.get(f"/admin/core/{model}/").status_code, 200)
        response = self.client.post("/admin/core/user/add/", {
            "email": "new@example.test", "password1": "x", "password2": "x",
        }, format="multipart")
        self.assertEqual(response.status_code, 302)
        self.assertTrue(User.objects.get(email="new@example.test").check_password("x"))

    def test_non_staff_cannot_access_admin(self):
        from .models import User

        self.client.force_login(User.objects.create_user("user@example.test", "x"))
        self.assertEqual(self.client.get("/admin/").status_code, 302)


class PlaceSearchTests(APITestCase):
    @override_settings(GEOAPIFY_API_KEY="geo-secret")
    @patch("core.geocoding.requests.get")
    def test_geoapify_results_and_failure(self, request):
        from .models import User
        import requests

        self.client.force_login(User.objects.create_user("search@example.test", "x"))
        request.return_value = Mock(**{"json.return_value": {"results": [{"lat": "35.7", "lon": "51.3", "formatted": "ورزشگاه"}]}})
        with self.assertLogs("core.geocoding", level="INFO") as logs:
            response = self.client.get("/api/places/", {"q": "ورزشگاه"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["results"], [{"label": "ورزشگاه", "lat": 35.7, "lng": 51.3}])
        self.assertEqual(response.data["provider"], "geoapify")
        self.assertNotIn("secret", " ".join(logs.output))
        self.assertNotIn("ورزشگاه", " ".join(logs.output))

        request.return_value = Mock(**{"json.return_value": {"results": []}})
        self.assertEqual(self.client.get("/api/places/", {"q": "نام ناموجود"}).data["results"], [])
        request.reset_mock()
        request.side_effect = requests.Timeout("private URL should not be logged")
        with self.assertLogs("core.geocoding", level="WARNING") as logs:
            self.assertEqual(self.client.get("/api/places/", {"q": "تهران"}).status_code, 503)
        self.assertEqual(request.call_count, 1)
        self.assertNotIn("private URL", " ".join(logs.output))

    @override_settings(GEOAPIFY_API_KEY="")
    def test_unavailable_and_invalid_search(self):
        from .models import User

        self.client.force_login(User.objects.create_user("search@example.test", "x"))
        self.assertEqual(self.client.get("/api/places/", {"q": "a"}).status_code, 400)
        self.assertEqual(self.client.get("/api/places/", {"q": "تهران"}).status_code, 503)
