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

### Backend (Python + FastAPI)

See [backend/README.md](./backend/README.md) for setup and running the FastAPI server on `http://localhost:8080/api`.
