from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Bike, Expense, FuelEntry, Notification
from app.schemas import FuelEntryCreate, FuelEntryOut, FuelEntryUpdate

router = APIRouter(prefix="/api/fuel", tags=["Fuel"])


@router.get("", response_model=list[FuelEntryOut])
def get_fuel_entries(
    bike_id: Optional[str] = Query(None, alias="bikeId"),
    db: Session = Depends(get_db),
):
    query = db.query(FuelEntry)
    if bike_id:
        query = query.filter(FuelEntry.bike_id == bike_id)
    return query.order_by(FuelEntry.date.asc(), FuelEntry.odometer.asc()).all()


@router.post("", response_model=FuelEntryOut, status_code=status.HTTP_201_CREATED)
def create_fuel_entry(payload: FuelEntryCreate, db: Session = Depends(get_db)):
    existing = (
        db.query(FuelEntry)
        .filter(FuelEntry.bike_id == payload.bike_id)
        .order_by(FuelEntry.date.asc(), FuelEntry.odometer.asc())
        .all()
    )

    calculated_mileage = payload.calculated_mileage
    if payload.is_full_tank and calculated_mileage is None:
        prev_full = None
        accumulated_litres = payload.litres
        for prev in reversed(existing):
            if prev.is_full_tank:
                prev_full = prev
                break
            accumulated_litres += prev.litres

        if prev_full and payload.odometer > prev_full.odometer and accumulated_litres > 0:
            distance = payload.odometer - prev_full.odometer
            calculated_mileage = round(distance / accumulated_litres, 2)

    data = payload.model_dump()
    data["calculated_mileage"] = calculated_mileage
    entry = FuelEntry(**data)
    db.add(entry)
    db.flush()

    # Sync bike odometer if advanced
    bike = db.query(Bike).filter(Bike.id == payload.bike_id).first()
    if bike and payload.odometer > bike.current_odometer:
        bike.current_odometer = payload.odometer

    # Auto-log corresponding fuel expense
    db.add(
        Expense(
            bike_id=payload.bike_id,
            date=payload.date,
            category="fuel",
            amount=payload.total_amount,
            odometer=payload.odometer,
            description=f"Fuel fill-up — {payload.litres}L @ ₹{payload.price_per_litre}/L",
            vendor=payload.station,
        )
    )

    # Auto-create mileage notification
    msg = (
        f"Added ₹{payload.total_amount} ({payload.litres}L). Mileage: {calculated_mileage} km/L."
        if calculated_mileage
        else f"Added ₹{payload.total_amount} ({payload.litres}L) at {payload.odometer} km."
    )
    db.add(
        Notification(
            bike_id=payload.bike_id,
            title="Fuel Fill Logged",
            message=msg,
            type="mileage_update",
            related_entity_id=entry.id,
            is_read=False,
        )
    )

    db.commit()
    db.refresh(entry)
    return entry


@router.put("/{entry_id}", response_model=FuelEntryOut)
def update_fuel_entry(entry_id: str, payload: FuelEntryUpdate, db: Session = Depends(get_db)):
    entry = db.query(FuelEntry).filter(FuelEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fuel entry not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(entry, field, value)
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_fuel_entry(entry_id: str, db: Session = Depends(get_db)):
    entry = db.query(FuelEntry).filter(FuelEntry.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fuel entry not found")
    db.delete(entry)
    db.commit()
