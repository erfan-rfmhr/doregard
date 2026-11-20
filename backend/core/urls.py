from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import SimpleRouter

from .views import AccountActionView, OptimizationView, PlaceSearchView, ProfileView, ReportView, SavedMapViewSet, SessionView, VehicleViewSet

router = SimpleRouter()
router.register("vehicles", VehicleViewSet, basename="vehicle")
router.register("maps", SavedMapViewSet, basename="saved-map")

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/session/", SessionView.as_view(http_method_names=["get", "options"])),
    path("api/session/<str:action>/", AccountActionView.as_view()),
    path("api/places/", PlaceSearchView.as_view()),
    path("api/profile/", ProfileView.as_view()),
    path("api/optimize/", OptimizationView.as_view()),
    path("api/reports/<str:report_id>/excel/", ReportView.as_view()),
    path("api/", include(router.urls)),
]
