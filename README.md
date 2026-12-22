# Unicash — Personal Motorcycle Management & Expense Tracker

Unicash is a personal digital garage web application for tracking motorcycle fuel fill-ups, mileage, daily rides, expenses, maintenance, service history, and vehicle document expiry dates.

## Project Structure

```text
unicorn/
├── frontend/                  # React + Vite + TypeScript + Tailwind CSS
│   ├── public/                # Static assets & 360° motorcycle video/images
│   ├── src/
│   │   ├── components/        # UI primitives, layout, BikeShowroom, QuickFuelForm
│   │   ├── data/              # Default app settings (no mock data)
│   │   ├── pages/             # Dashboard, Fuel, Rides, Expenses, Maintenance, Documents, Reports, Settings, Bike Profile
│   │   ├── services/          # Typed REST API client (api.ts)
│   │   ├── store/             # Zustand state + localStorage persistence
│   │   ├── types/             # TypeScript interfaces
│   │   └── utils/             # Mileage, cost-per-km, date & currency helpers
│   ├── .env.example
│   └── package.json
├── backend/                   # Python + FastAPI + MongoDB
│   ├── app/
│   │   ├── main.py            # FastAPI entrypoint, CORS & DB initialization
│   │   ├── config.py          # Environment configuration
│   │   ├── database.py        # MongoDB / SQLAlchemy database selection
│   │   ├── models.py          # ORM models
│   │   ├── schemas.py         # Pydantic v2 camelCase schemas
│   │   └── routers/           # REST API routers (/api/*)
│   ├── .env.example
│   ├── requirements.txt
│   └── README.md
└── package.json               # Root convenience scripts
```

## Quick Start

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Or from the repository root:

```bash
npm run dev
```

On first launch, Unicash starts with a clean empty garage. Click **Add Your Motorcycle** to add your bike and begin recording fuel fill-ups, rides, expenses, and maintenance.

### Install on Android

The frontend is an installable Android Progressive Web App. Deploy it over HTTPS, open its URL in Chrome on the Android phone, then choose **⋮ → Install app** (or **Add to Home screen**). Unicash opens from the home screen in its own app window and keeps records available offline.

To see the bike and history already stored in your existing garage, point the deployed frontend at the same backend by setting `VITE_API_BASE_URL` to that backend's public `/api` URL before building/deploying. The app loads those records automatically; it does not create another bike. If your existing records are only in a browser's local storage, use **Settings → Export Backup** there, then **Settings → Import Backup** in the Android app once. Browser storage does not transfer between browser and installed app automatically.

This repository does not contain a bike record or a published backend URL, so there is no personal bike data to bundle into the app itself. The Android install uses the existing Unicash frontend and data model.

### Backend (Python + FastAPI)

See [backend/README.md](./backend/README.md) for setup and running the FastAPI server on `http://localhost:8080/api`.

After installing the backend dependencies, start it from the backend folder with:

```bash
cd backend
python main.py
```

## Deploy the frontend to Vercel

The frontend is a Vite single-page app. Create a Vercel project from this repository and set **Root Directory** to `frontend`. Vercel uses the included `frontend/vercel.json` to send React Router paths back to `index.html`.

Use these project settings if Vercel does not detect them automatically:

- **Install command:** `npm ci`
- **Build command:** `npm run build`
- **Output directory:** `dist`

Add the Vercel environment variable `VITE_API_BASE_URL` with the public URL of the separately hosted FastAPI backend, including `/api` (for example, `https://your-api.example.com/api`). The backend must be deployed to a host that supports Python/FastAPI; Vercel serves this frontend only. Set the backend's `CORS_ORIGINS` to include the Vercel production domain, such as `https://your-project.vercel.app`, then redeploy both services after changing environment variables. Do not put MongoDB credentials in frontend/Vercel variables; keep `MONGODB_URI` on the backend host only.
