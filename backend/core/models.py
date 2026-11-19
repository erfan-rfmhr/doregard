from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models


class UserManager(BaseUserManager):
    use_in_migrations = True

    def get_by_natural_key(self, email):
        return super().get_by_natural_key(email.lower())

    def create_user(self, email, password=None, **fields):
        user = self.model(email=self.normalize_email(email).lower(), **fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **fields):
        fields.update(is_staff=True, is_superuser=True)
        return self.create_user(email, password, **fields)


class User(AbstractUser):
    username = None
    email = models.EmailField(unique=True)
    driver_cost_per_hour = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []
    objects = UserManager()


class Vehicle(models.Model):
    class Type(models.TextChoices):
        PICKUP = "pickup", "وانت"
        TRUCK = "truck", "کامیون"
        PASSENGER = "passenger", "سواری"

    vehicle_type = models.CharField(max_length=16, choices=Type.choices, blank=True, default="")
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name="vehicles")
    name = models.CharField(max_length=80)
    capacity = models.PositiveIntegerField()
    cost_per_km = models.DecimalField(max_digits=12, decimal_places=2)
    fixed_cost = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        ordering = ["id"]


class SavedMap(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name="saved_maps")
    name = models.CharField(max_length=100)
    depot = models.JSONField(null=True)
    stops = models.JSONField(default=list)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-id"]

    def __str__(self):
        return self.name


class Result(models.Model):
    saved_map = models.ForeignKey(SavedMap, on_delete=models.CASCADE, related_name="results")
    optimization_id = models.UUIDField()
    data = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(fields=["saved_map", "optimization_id"], name="unique_map_optimization"),
        ]
