from datetime import datetime, timezone
import uuid
from sqlalchemy import Boolean, Column, Float, Integer, String, Text

from app.database import Base


def gen_uuid() -> str:
    return str(uuid.uuid4())


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class Bike(Base):
    __tablename__ = "bikes"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    name = Column(String(120), nullable=False)
    manufacturer = Column(String(100), nullable=False)
    model = Column(String(100), nullable=False)
    variant = Column(String(100), nullable=True)
    registration_number = Column(String(32), nullable=False)
    registration_date = Column(String(32), nullable=True)
    purchase_date = Column(String(32), nullable=True)
    purchase_price = Column(Float, nullable=True)
    engine_capacity = Column(Integer, nullable=True)
    fuel_type = Column(String(30), nullable=False, default="Petrol")
    initial_odometer = Column(Integer, nullable=False, default=0)
    current_odometer = Column(Integer, nullable=False, default=0)
    engine_number = Column(String(64), nullable=True)
    chassis_number = Column(String(64), nullable=True)
    image_url = Column(String(512), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)
    updated_at = Column(String(40), nullable=False, default=utc_now_iso, onupdate=utc_now_iso)


class FuelEntry(Base):
    __tablename__ = "fuel_entries"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    bike_id = Column(String(36), nullable=False, index=True)
    date = Column(String(32), nullable=False)
    odometer = Column(Integer, nullable=False)
    litres = Column(Float, nullable=False)
    price_per_litre = Column(Float, nullable=False)
    total_amount = Column(Float, nullable=False)
    is_full_tank = Column(Boolean, nullable=False, default=True)
    station = Column(String(150), nullable=True)
    calculated_mileage = Column(Float, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class Ride(Base):
    __tablename__ = "rides"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    bike_id = Column(String(36), nullable=False, index=True)
    date = Column(String(32), nullable=False)
    start_odometer = Column(Integer, nullable=False)
    end_odometer = Column(Integer, nullable=False)
    distance = Column(Integer, nullable=False)
    ride_type = Column(String(40), nullable=False)
    purpose = Column(String(200), nullable=True)
    start_location = Column(String(150), nullable=True)
    destination = Column(String(150), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class Expense(Base):
    __tablename__ = "expenses"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    bike_id = Column(String(36), nullable=False, index=True)
    date = Column(String(32), nullable=False)
    category = Column(String(50), nullable=False)
    amount = Column(Float, nullable=False)
    odometer = Column(Integer, nullable=True)
    description = Column(String(255), nullable=False)
    vendor = Column(String(150), nullable=True)
    receipt_path = Column(String(512), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class MaintenanceRecord(Base):
    __tablename__ = "maintenance_records"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    bike_id = Column(String(36), nullable=False, index=True)
    date = Column(String(32), nullable=False)
    odometer = Column(Integer, nullable=False)
    category = Column(String(50), nullable=False)
    title = Column(String(150), nullable=False)
    cost = Column(Float, nullable=False, default=0.0)
    description = Column(Text, nullable=True)
    service_centre = Column(String(150), nullable=True)
    parts_replaced = Column(String(255), nullable=True)
    next_due_date = Column(String(32), nullable=True)
    next_due_odometer = Column(Integer, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class MaintenanceReminder(Base):
    __tablename__ = "maintenance_reminders"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    bike_id = Column(String(36), nullable=False, index=True)
    title = Column(String(150), nullable=False)
    category = Column(String(50), nullable=False)
    due_date = Column(String(32), nullable=True)
    due_odometer = Column(Integer, nullable=True)
    interval_km = Column(Integer, nullable=True)
    interval_months = Column(Integer, nullable=True)
    status = Column(String(30), nullable=False, default="upcoming")
    last_done_date = Column(String(32), nullable=True)
    last_done_odometer = Column(Integer, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class VehicleDocument(Base):
    __tablename__ = "vehicle_documents"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    bike_id = Column(String(36), nullable=False, index=True)
    document_type = Column(String(40), nullable=False)
    document_name = Column(String(150), nullable=False)
    issue_date = Column(String(32), nullable=True)
    expiry_date = Column(String(32), nullable=True)
    document_number = Column(String(100), nullable=True)
    file_path = Column(String(512), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    bike_id = Column(String(36), nullable=True, index=True)
    title = Column(String(150), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(50), nullable=False)
    related_entity_id = Column(String(36), nullable=True)
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class Budget(Base):
    __tablename__ = "budgets"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    bike_id = Column(String(36), nullable=False, index=True)
    month = Column(Integer, nullable=False)
    year = Column(Integer, nullable=False)
    category = Column(String(50), nullable=False)
    amount = Column(Float, nullable=False)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class HealthCheckItem(Base):
    __tablename__ = "bike_health_checks"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    bike_id = Column(String(36), nullable=False, index=True)
    item = Column(String(100), nullable=False)
    status = Column(String(30), nullable=False, default="not_checked")
    check_date = Column(String(32), nullable=False)
    notes = Column(Text, nullable=True)
