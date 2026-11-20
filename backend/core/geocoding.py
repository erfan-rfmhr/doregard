import logging
import math
import random

import requests
from django.conf import settings

logger = logging.getLogger("core.geocoding")


class GeocodingError(Exception):
    pass


def search_places(query):
    providers = [
        ("geoapify", settings.GEOAPIFY_API_KEY),
        ("locationiq", settings.LOCATIONIQ_API_KEY),
    ]
    random.shuffle(providers)
    for provider, key in providers:
        if not key:
            logger.warning("Place search provider %s unavailable: key missing", provider)
            continue
        try:
            if provider == "geoapify":
                response = requests.get(
                    "https://api.geoapify.com/v1/geocode/autocomplete",
                    params={"text": query, "apiKey": key, "format": "json", "lang": "fa", "limit": 5},
                    timeout=5,
                )
                response.raise_for_status()
                items = response.json()["results"]
                label_key = "formatted"
            else:
                response = requests.get(
                    "https://api.locationiq.com/v1/autocomplete",
                    params={"q": query, "key": key, "accept-language": "fa", "limit": 5},
                    timeout=5,
                )
                response.raise_for_status()
                items = response.json()
                label_key = "display_name"
            if not isinstance(items, list):
                raise ValueError("Invalid provider response")
            results = []
            for item in items:
                lat, lng = float(item["lat"]), float(item["lon"])
                label = item[label_key]
                if not isinstance(label, str) or not label or not math.isfinite(lat) or not math.isfinite(lng) or not (-90 <= lat <= 90 and -180 <= lng <= 180):
                    raise ValueError("Invalid place")
                results.append({"label": label, "lat": lat, "lng": lng})
            logger.info("Place search provider %s succeeded (%d results)", provider, len(results))
            return {"results": results, "provider": provider}
        except (requests.RequestException, ValueError, TypeError, KeyError):
            logger.warning("Place search provider %s failed", provider)
    raise GeocodingError
