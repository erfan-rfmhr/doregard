from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.forms import UserChangeForm, UserCreationForm
from django_json_widget.widgets import JSONEditorWidget
from django.db.models import JSONField

from .models import Result, SavedMap, User, Vehicle


class UserCreateForm(UserCreationForm):
    class Meta(UserCreationForm.Meta):
        model = User
        fields = ("email",)


class UserEditForm(UserChangeForm):
    class Meta(UserChangeForm.Meta):
        model = User
        fields = "__all__"


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    form = UserEditForm
    add_form = UserCreateForm
    ordering = ("email",)
    list_display = ("email", "is_staff", "is_active", "date_joined")
    search_fields = ("email",)
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        (
            "Personal info",
            {"fields": ("first_name", "last_name", "driver_cost_per_hour")},
        ),
        (
            "Permissions",
            {
                "fields": (
                    "is_active",
                    "is_staff",
                    "is_superuser",
                    "groups",
                    "user_permissions",
                )
            },
        ),
        ("Dates", {"fields": ("last_login", "date_joined")}),
    )
    add_fieldsets = (
        (None, {"classes": ("wide",), "fields": ("email", "password1", "password2")}),
    )


@admin.register(Vehicle)
class VehicleAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "owner",
        "vehicle_type",
        "capacity",
        "cost_per_km",
        "fixed_cost",
    )
    list_filter = ("vehicle_type",)
    search_fields = ("name", "owner__email")
    autocomplete_fields = ("owner",)


@admin.register(SavedMap)
class SavedMapAdmin(admin.ModelAdmin):
    list_display = ("name", "owner", "updated_at")
    search_fields = ("name", "owner__email")
    autocomplete_fields = ("owner",)
    readonly_fields = ("updated_at",)

    formfield_overrides = {
        JSONField: {"widget": JSONEditorWidget},
    }


@admin.register(Result)
class ResultAdmin(admin.ModelAdmin):
    list_display = ("id", "saved_map", "optimization_id", "created_at")
    search_fields = ("saved_map__name", "saved_map__owner__email", "optimization_id")
    autocomplete_fields = ("saved_map",)
    readonly_fields = ("created_at",)
