from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Expense, MaintenanceRecord
from app.schemas import MaintenanceCreate, MaintenanceOut, MaintenanceUpdate

router = APIRouter(prefix="/api/maintenance", tags=["Maintenance"])


@router.get("", response_model=list[MaintenanceOut])
def get_maintenance(
    bike_id: Optional[str] = Query(None, alias="bikeId"),
    db: Session = Depends(get_db),
):
    query = db.query(MaintenanceRecord)
    if bike_id:
        query = query.filter(MaintenanceRecord.bike_id == bike_id)
    return query.order_by(MaintenanceRecord.date.asc()).all()


@router.post("", response_model=MaintenanceOut, status_code=status.HTTP_201_CREATED)
def create_maintenance(payload: MaintenanceCreate, db: Session = Depends(get_db)):
    record = MaintenanceRecord(**payload.model_dump())
    db.add(record)

    if payload.cost > 0:
        db.add(
            Expense(
                bike_id=payload.bike_id,
                date=payload.date,
                category="servicing",
                amount=payload.cost,
                odometer=payload.odometer,
                description=payload.title,
                vendor=payload.service_centre,
            )
        )

    db.commit()
    db.refresh(record)
    return record


@router.put("/{record_id}", response_model=MaintenanceOut)
def update_maintenance(record_id: str, payload: MaintenanceUpdate, db: Session = Depends(get_db)):
    record = db.query(MaintenanceRecord).filter(MaintenanceRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Maintenance record not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(record, field, value)
    db.commit()
    db.refresh(record)
    return record


@router.delete("/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_maintenance(record_id: str, db: Session = Depends(get_db)):
    record = db.query(MaintenanceRecord).filter(MaintenanceRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Maintenance record not found")
    db.delete(record)
    db.commit()
