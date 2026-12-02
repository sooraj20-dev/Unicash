from typing import Optional
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


# ── Bike ──────────────────────────────────────────────────
class BikeBase(CamelModel):
    name: str = Field(..., min_length=1, max_length=120)
    manufacturer: str = Field(..., min_length=1, max_length=100)
    model: str = Field(..., min_length=1, max_length=100)
    variant: Optional[str] = None
    registration_number: str = Field(..., min_length=1, max_length=32)
    registration_date: Optional[str] = None
    purchase_date: Optional[str] = None
    purchase_price: Optional[float] = None
    engine_capacity: Optional[int] = None
    fuel_type: str = "Petrol"
    initial_odometer: int = 0
    current_odometer: int = 0
    engine_number: Optional[str] = None
    chassis_number: Optional[str] = None
    image_url: Optional[str] = None
    notes: Optional[str] = None


class BikeCreate(BikeBase):
    pass


class BikeUpdate(CamelModel):
    name: Optional[str] = None
    manufacturer: Optional[str] = None
    model: Optional[str] = None
    variant: Optional[str] = None
    registration_number: Optional[str] = None
    registration_date: Optional[str] = None
    purchase_date: Optional[str] = None
    purchase_price: Optional[float] = None
    engine_capacity: Optional[int] = None
    fuel_type: Optional[str] = None
    initial_odometer: Optional[int] = None
    current_odometer: Optional[int] = None
    engine_number: Optional[str] = None
    chassis_number: Optional[str] = None
    image_url: Optional[str] = None
    notes: Optional[str] = None


class BikeOut(BikeBase):
    id: str
    created_at: str
    updated_at: str


# ── Fuel Entry ────────────────────────────────────────────
class FuelEntryBase(CamelModel):
    bike_id: str
    date: str
    odometer: int = Field(..., ge=0)
    litres: float = Field(..., gt=0)
    price_per_litre: float = Field(..., gt=0)
    total_amount: float = Field(..., gt=0)
    is_full_tank: bool = True
    station: Optional[str] = None
    calculated_mileage: Optional[float] = None
    notes: Optional[str] = None


class FuelEntryCreate(FuelEntryBase):
    pass


class FuelEntryUpdate(CamelModel):
    date: Optional[str] = None
    odometer: Optional[int] = None
    litres: Optional[float] = None
    price_per_litre: Optional[float] = None
    total_amount: Optional[float] = None
    is_full_tank: Optional[bool] = None
    station: Optional[str] = None
    calculated_mileage: Optional[float] = None
    notes: Optional[str] = None


class FuelEntryOut(FuelEntryBase):
    id: str
    created_at: str


# ── Ride ──────────────────────────────────────────────────
class RideBase(CamelModel):
    bike_id: str
    date: str
    start_odometer: int = Field(..., ge=0)
    end_odometer: int = Field(..., ge=0)
    distance: Optional[int] = None
    ride_type: str
    purpose: Optional[str] = None
    start_location: Optional[str] = None
    destination: Optional[str] = None
    notes: Optional[str] = None


class RideCreate(RideBase):
    pass


class RideUpdate(CamelModel):
    date: Optional[str] = None
    start_odometer: Optional[int] = None
    end_odometer: Optional[int] = None
    ride_type: Optional[str] = None
    purpose: Optional[str] = None
    start_location: Optional[str] = None
    destination: Optional[str] = None
    notes: Optional[str] = None


class RideOut(RideBase):
    id: str
    distance: int
    created_at: str


# ── Expense ───────────────────────────────────────────────
class ExpenseBase(CamelModel):
    bike_id: str
    date: str
    category: str
    amount: float = Field(..., gt=0)
    odometer: Optional[int] = None
    description: str = Field(..., min_length=1)
    vendor: Optional[str] = None
    receipt_path: Optional[str] = None
    notes: Optional[str] = None


class ExpenseCreate(ExpenseBase):
    pass


class ExpenseUpdate(CamelModel):
    date: Optional[str] = None
    category: Optional[str] = None
    amount: Optional[float] = None
    odometer: Optional[int] = None
    description: Optional[str] = None
    vendor: Optional[str] = None
    receipt_path: Optional[str] = None
    notes: Optional[str] = None


class ExpenseOut(ExpenseBase):
    id: str
    created_at: str


# ── Maintenance Record ────────────────────────────────────
class MaintenanceBase(CamelModel):
    bike_id: str
    date: str
    odometer: int = Field(..., ge=0)
    category: str
    title: str = Field(..., min_length=1)
    cost: float = Field(0.0, ge=0)
    description: Optional[str] = None
    service_centre: Optional[str] = None
    parts_replaced: Optional[str] = None
    next_due_date: Optional[str] = None
    next_due_odometer: Optional[int] = None
    notes: Optional[str] = None


class MaintenanceCreate(MaintenanceBase):
    pass


class MaintenanceUpdate(CamelModel):
    date: Optional[str] = None
    odometer: Optional[int] = None
    category: Optional[str] = None
    title: Optional[str] = None
    cost: Optional[float] = None
    description: Optional[str] = None
    service_centre: Optional[str] = None
    parts_replaced: Optional[str] = None
    next_due_date: Optional[str] = None
    next_due_odometer: Optional[int] = None
    notes: Optional[str] = None


class MaintenanceOut(MaintenanceBase):
    id: str
    created_at: str


# ── Maintenance Reminder ──────────────────────────────────
class ReminderBase(CamelModel):
    bike_id: str
    title: str = Field(..., min_length=1)
    category: str
    due_date: Optional[str] = None
    due_odometer: Optional[int] = None
    interval_km: Optional[int] = None
    interval_months: Optional[int] = None
    status: str = "upcoming"
    last_done_date: Optional[str] = None
    last_done_odometer: Optional[int] = None
    notes: Optional[str] = None


class ReminderCreate(ReminderBase):
    pass


class ReminderUpdate(CamelModel):
    title: Optional[str] = None
    category: Optional[str] = None
    due_date: Optional[str] = None
    due_odometer: Optional[int] = None
    interval_km: Optional[int] = None
    interval_months: Optional[int] = None
    status: Optional[str] = None
    last_done_date: Optional[str] = None
    last_done_odometer: Optional[int] = None
    notes: Optional[str] = None


class ReminderOut(ReminderBase):
    id: str
    created_at: str


# ── Vehicle Document ──────────────────────────────────────
class DocumentBase(CamelModel):
    bike_id: str
    document_type: str
    document_name: str = Field(..., min_length=1)
    issue_date: Optional[str] = None
    expiry_date: Optional[str] = None
    document_number: Optional[str] = None
    file_path: Optional[str] = None
    notes: Optional[str] = None


class DocumentCreate(DocumentBase):
    pass


class DocumentUpdate(CamelModel):
    document_type: Optional[str] = None
    document_name: Optional[str] = None
    issue_date: Optional[str] = None
    expiry_date: Optional[str] = None
    document_number: Optional[str] = None
    file_path: Optional[str] = None
    notes: Optional[str] = None


class DocumentOut(DocumentBase):
    id: str
    created_at: str


# ── Notification ──────────────────────────────────────────
class NotificationOut(CamelModel):
    id: str
    bike_id: Optional[str] = None
    title: str
    message: str
    type: str
    related_entity_id: Optional[str] = None
    is_read: bool
    created_at: str


# ── Budget ────────────────────────────────────────────────
class BudgetBase(CamelModel):
    bike_id: str
    month: int = Field(..., ge=1, le=12)
    year: int = Field(..., ge=2000)
    category: str
    amount: float = Field(..., gt=0)


class BudgetCreate(BudgetBase):
    pass


class BudgetUpdate(CamelModel):
    month: Optional[int] = None
    year: Optional[int] = None
    category: Optional[str] = None
    amount: Optional[float] = None


class BudgetOut(BudgetBase):
    id: str
    created_at: str


# ── Health Check ──────────────────────────────────────────
class HealthCheckOut(CamelModel):
    id: str
    bike_id: str
    item: str
    status: str
    check_date: str
    notes: Optional[str] = None
