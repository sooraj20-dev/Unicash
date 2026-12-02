from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi import HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import CORS_ORIGINS
from app.mongo_database import close_mongodb, connect_mongodb
from app.routers import (
    bikes,
    budget,
    documents,
    expenses,
    fuel,
    maintenance,
    notifications,
    reminders,
    rides,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    connect_mongodb()
    try:
        yield
    finally:
        close_mongodb()


app = FastAPI(
    title="Unicash API",
    description="Personal Motorcycle Management & Expense Tracker REST API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in [
    bikes.router,
    fuel.router,
    rides.router,
    expenses.router,
    maintenance.router,
    reminders.router,
    documents.router,
    notifications.router,
    budget.router,
]:
    app.include_router(router)


@app.get("/api/health")
def health_check():
    try:
        connect_mongodb()
        return {"status": "ok", "database": "connected"}
    except Exception as error:
        raise HTTPException(status_code=503, detail="MongoDB connection failed") from error
