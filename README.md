# Dooregard

Dooregard plans delivery routes based on vehicle capacity and costs. Select a depot and destinations on the map, enter the number of packages for each destination, and view each vehicle's Persian route report on screen or in Excel. Each account has its own fleet and saved maps.

## Local setup

Python 3.11 or newer and Node.js 22.12 or newer are required. Optimization also requires an OSRM service with road data for the area of interest.

For the backend, run the following in the `backend` directory:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py runserver
```

For the frontend, run the following in the `frontend` directory in another terminal:

```bash
cp .env.example .env
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173) in your browser. Create an account, add vehicles and driver wages on the Dashboard, then choose the depot and destinations on the Planning page.

## Configuration

| Area | Variables |
| --- | --- |
| Backend | `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_SQLITE_PATH`, and `DJANGO_SECURE_COOKIES` |
| Browser connection | `DJANGO_CORS_ALLOWED_ORIGINS`, `DJANGO_CSRF_TRUSTED_ORIGINS`, `VITE_API_URL`, and `VITE_DEV_API_PROXY` |
| Routing | `OSRM_BASE_URL`, `OSRM_TIMEOUT_SECONDS`, and `ROUTING_SOLVE_SECONDS` |
| Map | `VITE_TILE_URL`, `VITE_TILE_ATTRIBUTION`, `VITE_MAP_LAT`, `VITE_MAP_LNG`, and `VITE_MAP_ZOOM` |

In development, the frontend sends `/api/` requests to Django through Vite by default. For deployment, serve the output of `npm run build` with application routes rewritten to `index.html`, and forward `/api/` requests to Django. For same-site subdomains, you can set `VITE_API_URL` to the full API address and add the frontend origin to the CORS and CSRF settings. In a public environment, configure a unique Django secret key, HTTPS, and secure cookies. `VITE_*` variables are visible in the browser output.

Set the OSRM address in `backend/.env`. The service must support car routing, distance and duration matrices for at least 51 points, and GeoJSON route geometry. See the [OSRM documentation](https://project-osrm.org/docs/v5.24.0/api/).

Set `GEOAPIFY_API_KEY` in the backend configuration to enable place search.

## Route calculation

- On the Planning page, select the vehicles available for the current run. All vehicles are selected initially.
- Capacity and load are measured in packages. Each destination is assigned in full to one vehicle.
- Each vehicle starts and ends its trip at the depot.
- Trip cost is the sum of the vehicle's fixed cost, distance multiplied by the per-kilometer rate, and driving time multiplied by the hourly wage. The fixed cost applies only to vehicles used.
- The result comes from a time-limited search. Driving time is estimated from road data and excludes live traffic and time spent at destinations.
- A saved map includes the depot, destinations, and package counts. Recalculating a restored map uses the current fleet settings.
- After optimization, “Save result” links the report and vehicle routes to the current map. Select a map to view previous results and download an Excel file. Deleting a map also deletes its results.

## Verification

Run `python manage.py test` in the backend directory and `npm run build` in the frontend directory. Backend tests use controlled data for OSRM responses.

## GitHub Pages presentation

The standalone Persian presentation lives in `docs/` and needs no build step or backend. To publish it, open the repository's **Settings → Pages**, choose **Deploy from a branch**, select the branch containing `docs/` and the `/docs` folder, and save. GitHub Pages will publish the presentation at the URL shown in those settings. The presentation describes the project; running route optimization still requires the application and its backend.
