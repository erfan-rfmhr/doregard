"""Plan minimum estimated operating cost with a heterogeneous fleet."""
import math
from decimal import Decimal

import requests
from django.conf import settings
from ortools.constraint_solver import pywrapcp, routing_enums_pb2


class RoutingError(Exception):
    def __init__(self, message, status=422):
        super().__init__(message)
        self.status = status


def osrm(service, points, **params):
    coordinates = ";".join(f"{p['lng']:.6f},{p['lat']:.6f}" for p in points)
    url = f"{settings.OSRM_BASE_URL.rstrip('/')}/{service}/v1/driving/{coordinates}"
    try:
        response = requests.get(url, params=params, timeout=settings.OSRM_TIMEOUT_SECONDS)
        if response.status_code >= 500:
            response.raise_for_status()
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        raise RoutingError("سرویس مسیریابی در دسترس نیست. دوباره تلاش کنید.", 503) from exc
    if not isinstance(data, dict):
        raise RoutingError("پاسخ سرویس مسیریابی نامعتبر است.", 503)
    if data.get("code") in {"NoRoute", "NoSegment", "NoTable"}:
        raise RoutingError("برخی نقاط به جاده متصل نیستند. جای آن‌ها را روی نقشه تغییر دهید.")
    if not response.ok or data.get("code") != "Ok":
        raise RoutingError("سرویس مسیریابی نتوانست درخواست را پردازش کند.", 503)
    return data


def valid_measurement(value):
    return isinstance(value, (int, float)) and math.isfinite(value) and value >= 0


def matrix(data, key, size):
    rows = data.get(key)
    if not isinstance(rows, list) or len(rows) != size or any(
        not isinstance(row, list) or len(row) != size for row in rows
    ):
        raise RoutingError("پاسخ سرویس مسیریابی ناقص است.", 503)
    if any(not valid_measurement(x) for row in rows for x in row):
        raise RoutingError("بین بعضی از نقاط مسیر جاده‌ای وجود ندارد. نقاط را بررسی کنید.")
    return rows


def plan(scenario, fleet, hourly_rate):
    stops = scenario["stops"]
    points = [scenario["depot"], *stops]
    demands = [0, *(stop["demand"] for stop in stops)]
    capacities = [vehicle.capacity for vehicle in fleet]
    if not capacities:
        raise RoutingError("ابتدا در پروفایل یک خودرو اضافه کنید.")
    if max(demands) > max(capacities) or sum(demands) > sum(capacities):
        raise RoutingError("ظرفیت ناوگان برای بسته‌ها کافی نیست. ظرفیت خودروها یا تعداد بسته‌ها را اصلاح کنید.")

    table = osrm("table", points, annotations="distance,duration")
    distances = matrix(table, "distances", len(points))
    durations = matrix(table, "durations", len(points))
    manager = pywrapcp.RoutingIndexManager(len(points), len(fleet), 0)
    model = pywrapcp.RoutingModel(manager)

    def arc_cost(a, b, per_km):
        i, j = manager.IndexToNode(a), manager.IndexToNode(b)
        return round(100 * (distances[i][j] / 1000 * per_km + durations[i][j] / 3600 * float(hourly_rate)))

    for index, vehicle in enumerate(fleet):
        callback = model.RegisterTransitCallback(
            lambda a, b, rate=float(vehicle.cost_per_km): arc_cost(a, b, rate)
        )
        model.SetArcCostEvaluatorOfVehicle(callback, index)
        model.SetFixedCostOfVehicle(round(vehicle.fixed_cost * 100), index)

    demand_callback = model.RegisterUnaryTransitCallback(lambda i: demands[manager.IndexToNode(i)])
    model.AddDimensionWithVehicleCapacity(demand_callback, 0, capacities, True, "Capacity")
    params = pywrapcp.DefaultRoutingSearchParameters()
    params.first_solution_strategy = routing_enums_pb2.FirstSolutionStrategy.PARALLEL_CHEAPEST_INSERTION
    params.local_search_metaheuristic = routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    params.time_limit.seconds = settings.ROUTING_SOLVE_SECONDS
    assignment = model.SolveWithParameters(params)
    if assignment is None:
        raise RoutingError("با ظرفیت فعلی مسیر قابل اجرایی پیدا نشد. تعداد بسته‌ها یا ناوگان را بررسی کنید.")

    # The demo's baseline prefers earlier-entered destinations while enforcing capacity.
    baseline_model = pywrapcp.RoutingModel(manager)
    baseline_arc = baseline_model.RegisterTransitCallback(
        lambda a, b: manager.IndexToNode(b)
    )
    baseline_model.SetArcCostEvaluatorOfAllVehicles(baseline_arc)
    baseline_demand = baseline_model.RegisterUnaryTransitCallback(lambda i: demands[manager.IndexToNode(i)])
    baseline_model.AddDimensionWithVehicleCapacity(baseline_demand, 0, capacities, True, "Capacity")
    for index, vehicle in enumerate(fleet):
        baseline_model.SetFixedCostOfVehicle(round(vehicle.fixed_cost * 100), index)
    baseline_params = pywrapcp.DefaultRoutingSearchParameters()
    baseline_params.first_solution_strategy = routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    baseline_params.time_limit.seconds = settings.ROUTING_SOLVE_SECONDS
    baseline_assignment = baseline_model.SolveWithParameters(baseline_params)
    baseline_cost = None
    if baseline_assignment:
        baseline_cost = Decimal(0)
        for index, vehicle in enumerate(fleet):
            if not baseline_model.IsVehicleUsed(baseline_assignment, index):
                continue
            cursor = baseline_model.Start(index)
            nodes = [0]
            while not baseline_model.IsEnd(cursor):
                cursor = baseline_assignment.Value(baseline_model.NextVar(cursor))
                nodes.append(manager.IndexToNode(cursor))
            data = osrm("route", [points[node] for node in nodes], overview="false", geometries="geojson", continue_straight="false")
            try:
                road = data["routes"][0]
                distance, duration = road["distance"], road["duration"]
            except (KeyError, IndexError, TypeError) as exc:
                raise RoutingError("پاسخ مسیر مبنا نامعتبر است.", 503) from exc
            if not all(map(valid_measurement, (distance, duration))):
                raise RoutingError("پاسخ مسیر مبنا نامعتبر است.", 503)
            cost = (Decimal(str(distance)) / 1000 * vehicle.cost_per_km
                    + Decimal(str(duration)) / 3600 * hourly_rate + vehicle.fixed_cost)
            baseline_cost += round(cost, 2)

    routes = []
    for index, vehicle in enumerate(fleet):
        if not model.IsVehicleUsed(assignment, index):
            continue
        cursor = model.Start(index)
        nodes = [0]
        while not model.IsEnd(cursor):
            cursor = assignment.Value(model.NextVar(cursor))
            nodes.append(manager.IndexToNode(cursor))

        route_points = [points[node] for node in nodes]
        data = osrm("route", route_points, overview="full", geometries="geojson", continue_straight="false")
        try:
            road = data["routes"][0]
            geometry = [[lat, lng] for lng, lat in road["geometry"]["coordinates"]]
            distance, duration = road["distance"], road["duration"]
        except (KeyError, ValueError, IndexError, TypeError) as exc:
            raise RoutingError("نمایش مسیر روی نقشه ممکن نیست. دوباره تلاش کنید.", 503) from exc
        if len(geometry) < 2 or not all(map(valid_measurement, (distance, duration))):
            raise RoutingError("پاسخ سرویس مسیریابی ناقص است.", 503)
        cost = (
            Decimal(str(distance)) / 1000 * vehicle.cost_per_km
            + Decimal(str(duration)) / 3600 * hourly_rate
            + vehicle.fixed_cost
        )
        routes.append({
            "vehicle_id": vehicle.id,
            "vehicle": vehicle.name,
            "capacity": vehicle.capacity,
            "load": sum(demands[node] for node in nodes),
            "kilometers": round(distance / 1000, 3),
            "seconds": round(duration),
            "cost": float(round(cost, 2)),
            "stops": [
                {**points[node], "name": points[node]["name"] if node else "مبدأ", "demand": demands[node]}
                for node in nodes
            ],
            "geometry": geometry,
        })
    return {
        "routes": routes,
        "baseline_cost": float(baseline_cost) if baseline_cost is not None else None,
        "kilometers": round(sum(route["kilometers"] for route in routes), 3),
        "seconds": sum(route["seconds"] for route in routes),
        "cost": round(sum(route["cost"] for route in routes), 2),
    }
