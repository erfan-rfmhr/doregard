from decimal import Decimal

from rest_framework import serializers

from .models import SavedMap, Vehicle

MAX_STOPS = 50
MAX_PACKAGES = 1_000_000


def amount():
    return serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal(0))


class CredentialsSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(trim_whitespace=False, allow_blank=True)


class ProfileSerializer(serializers.Serializer):
    email = serializers.EmailField(read_only=True)
    date_joined = serializers.DateTimeField(read_only=True)
    driver_cost_per_hour = amount()


class VehicleSerializer(serializers.ModelSerializer):
    capacity = serializers.IntegerField(min_value=1, max_value=MAX_PACKAGES)
    cost_per_km = amount()
    fixed_cost = amount()

    class Meta:
        model = Vehicle
        fields = ["id", "name", "vehicle_type", "capacity", "cost_per_km", "fixed_cost"]


class PointSerializer(serializers.Serializer):
    lat = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=Decimal(-90), max_value=Decimal(90))
    lng = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=Decimal(-180), max_value=Decimal(180))

    def validate(self, attrs):
        return {key: float(value) for key, value in attrs.items()}


class DepotSerializer(PointSerializer):
    name = serializers.CharField(max_length=80, required=False, default="مبدأ")

    def validate(self, attrs):
        point = super().validate({key: attrs[key] for key in ("lat", "lng")})
        return {**point, "name": attrs["name"]}


class StopSerializer(PointSerializer):
    name = serializers.CharField(max_length=80)
    demand = serializers.IntegerField(min_value=1, max_value=MAX_PACKAGES)

    def validate(self, attrs):
        point = super().validate({key: attrs[key] for key in ("lat", "lng")})
        return {**attrs, **point}


class ScenarioSerializer(serializers.Serializer):
    depot = DepotSerializer()
    stops = StopSerializer(many=True, allow_empty=False, max_length=MAX_STOPS)


class OptimizationSerializer(ScenarioSerializer):
    vehicle_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        allow_empty=False,
        error_messages={"empty": "دست‌کم یک خودرو انتخاب کنید."},
    )


class SavedMapSerializer(serializers.ModelSerializer):
    depot = DepotSerializer(allow_null=True)
    stops = StopSerializer(many=True, max_length=MAX_STOPS)

    class Meta:
        model = SavedMap
        fields = ["id", "name", "depot", "stops", "updated_at"]

    def validate(self, attrs):
        if not attrs.get("depot", getattr(self.instance, "depot", None)) and not attrs.get(
            "stops", getattr(self.instance, "stops", [])
        ):
            raise serializers.ValidationError("برای ذخیرهٔ نقشه، دست‌کم یک نقطه مشخص کنید.")
        return attrs


class SaveResultSerializer(serializers.Serializer):
    optimization_id = serializers.UUIDField()
