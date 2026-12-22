# Unicash Backend (Python + FastAPI)

REST API backend for **Unicash — Personal Motorcycle Management & Expense Tracker**.

## Prerequisites

- **Python 3.11+**
- A MongoDB database, either local or hosted on MongoDB Atlas

## Setup & Run

```bash
cd backend
py -m venv .venv
.\.venv\Scripts\activate      # Windows PowerShell
# source .venv/bin/activate   # macOS / Linux
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8080
```

Alternatively, start the backend from this directory with `python main.py`.

Interactive API docs (Swagger UI) will be available at `http://localhost:8080/docs`.
On startup, the backend verifies the MongoDB connection and prints its status in the terminal. Successful inserts, updates, and deletes are logged there as well; `GET /api/health` also checks the connection.

## MongoDB setup

### MongoDB Atlas

1. Create a cluster at [MongoDB Atlas](https://www.mongodb.com/atlas/database) (choose a free tier if available) and create a database user with a password.
2. In **Network Access**, allow the machine running this API to connect. For local development, add your current IP address.
3. In the cluster, choose **Connect → Drivers → Python** and copy the connection string. Replace `<password>` with the database user's password (URL-encode special characters in it).
4. Copy `.env.example` to `.env`, set `MONGODB_URI` to that connection string, and set `MONGODB_DATABASE` to the desired database name.
5. Install dependencies and start the API using the commands above.

The API creates its collections on first write: `bikes`, `fuel_entries`, `rides`, `expenses`, `maintenance_records`, `maintenance_reminders`, `vehicle_documents`, `notifications`, `budgets`, and `bike_health_checks`. Keep the database password private and do not commit `.env`.

## Environment Variables

Copy `.env.example` to `.env` if you want to customize settings:

| Variable | Default | Description |
|---|---|---|
| `MONGODB_URI` | — | MongoDB connection string from Atlas or your local server |
| `MONGODB_DATABASE` | `Unicash` | Database name to use (must match the cluster database name, including capitalization) |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Comma-separated allowed frontend origins |
| `PORT` | `8080` | Server port |

For a deployed frontend, set `CORS_ORIGINS` on the backend host to include the exact Vercel site origin (for example, `https://your-project.vercel.app`). Keep `MONGODB_URI` configured only on the backend host.

## Deploy on Render

This repository includes a root `render.yaml` Blueprint for the FastAPI service. In Render, create a new Blueprint from the repository. The service uses `backend/` as its root, installs `backend/requirements.txt`, starts Uvicorn on Render's `$PORT`, and checks `/api/health`.

When prompted or after the service is created, set these secret/environment values in the Render dashboard:

- `MONGODB_URI`: your Atlas connection string (keep it private).
- `CORS_ORIGINS`: the exact deployed Vercel origin, such as `https://your-project.vercel.app` (add any additional origins comma-separated).

`MONGODB_DATABASE` is set to `Unicash` in the Blueprint to match the current Atlas database. The Python runtime is pinned in `backend/.python-version`. After deploy, use the Render service URL as the Vercel `VITE_API_BASE_URL`, with `/api` appended, and verify `https://<render-service>.onrender.com/api/health` returns `{"status":"ok","database":"connected"}`.

In MongoDB Atlas Network Access, add the outbound IP ranges shown for the Render service under **Connect → Outbound**. Render services use ranges that vary by region, so use the ranges shown for your service rather than your local computer's IP.

## API Endpoints

- `GET /api/health`
- `GET/POST /api/bikes`, `GET/PUT/DELETE /api/bikes/{id}`, `GET /api/bikes/{bikeId}/health`
- `GET/POST /api/fuel`, `PUT/DELETE /api/fuel/{id}`
- `GET/POST /api/rides`, `PUT/DELETE /api/rides/{id}`
- `GET/POST /api/expenses`, `PUT/DELETE /api/expenses/{id}`
- `GET/POST /api/maintenance`, `PUT/DELETE /api/maintenance/{id}`
- `GET/POST /api/reminders`, `PUT/DELETE /api/reminders/{id}`
- `GET/POST /api/documents`, `PUT/DELETE /api/documents/{id}`
- `GET /api/notifications`, `PUT /api/notifications/{id}/read`, `PUT /api/notifications/read-all`, `DELETE /api/notifications/{id}`
- `GET/POST /api/budget`, `PUT/DELETE /api/budget/{id}`
