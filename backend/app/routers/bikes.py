from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Bike, HealthCheckItem
from app.schemas import BikeCreate, BikeOut, BikeUpdate, HealthCheckOut

router = APIRouter(prefix="/api/bikes", tags=["Bikes"])


@router.get("", response_model=list[BikeOut])
def get_bikes(db: Session = Depends(get_db)):
    return db.query(Bike).all()


@router.get("/{bike_id}", response_model=BikeOut)
def get_bike(bike_id: str, db: Session = Depends(get_db)):
    bike = db.query(Bike).filter(Bike.id == bike_id).first()
    if not bike:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bike not found")
    return bike


@router.post("", response_model=BikeOut, status_code=status.HTTP_201_CREATED)
def create_bike(payload: BikeCreate, db: Session = Depends(get_db)):
    bike = Bike(**payload.model_dump())
    db.add(bike)
    db.commit()
    db.refresh(bike)
    return bike


@router.put("/{bike_id}", response_model=BikeOut)
def update_bike(bike_id: str, payload: BikeUpdate, db: Session = Depends(get_db)):
    bike = db.query(Bike).filter(Bike.id == bike_id).first()
    if not bike:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bike not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(bike, field, value)
    db.commit()
    db.refresh(bike)
    return bike


@router.delete("/{bike_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_bike(bike_id: str, db: Session = Depends(get_db)):
    bike = db.query(Bike).filter(Bike.id == bike_id).first()
    if not bike:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bike not found")
    db.delete(bike)
    db.commit()


@router.get("/{bike_id}/health", response_model=list[HealthCheckOut])
def get_health_checks(bike_id: str, db: Session = Depends(get_db)):
    return db.query(HealthCheckItem).filter(HealthCheckItem.bike_id == bike_id).all()
