import logging
import math

import requests
from django.conf import settings

logger = logging.getLogger("core.geocoding")


class GeocodingError(Exception):
    pass


def search_places(query):
    key = settings.GEOAPIFY_API_KEY
    if not key:
        logger.warning("Place search provider geoapify unavailable: key missing")
        raise GeocodingError
    try:
        response = requests.get(
            "https://api.geoapify.com/v1/geocode/autocomplete",
            params={"text": query, "apiKey": key, "format": "json", "lang": "fa", "limit": 5},
            timeout=5,
        )
        response.raise_for_status()
        items = response.json()["results"]
        if not isinstance(items, list):
            raise ValueError("Invalid provider response")
        results = []
        for item in items:
            lat, lng = float(item["lat"]), float(item["lon"])
            label = item["formatted"]
            if not isinstance(label, str) or not label or not math.isfinite(lat) or not math.isfinite(lng) or not (-90 <= lat <= 90 and -180 <= lng <= 180):
                raise ValueError("Invalid place")
            results.append({"label": label, "lat": lat, "lng": lng})
        logger.info("Place search provider geoapify succeeded (%d results)", len(results))
        return {"results": results, "provider": "geoapify"}
    except (requests.RequestException, ValueError, TypeError, KeyError):
        logger.warning("Place search provider geoapify failed")
        raise GeocodingError
