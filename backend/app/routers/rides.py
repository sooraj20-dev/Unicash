from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Bike, Ride
from app.schemas import RideCreate, RideOut, RideUpdate

router = APIRouter(prefix="/api/rides", tags=["Rides"])


@router.get("", response_model=list[RideOut])
def get_rides(
    bike_id: Optional[str] = Query(None, alias="bikeId"),
    db: Session = Depends(get_db),
):
    query = db.query(Ride)
    if bike_id:
        query = query.filter(Ride.bike_id == bike_id)
    return query.order_by(Ride.date.asc()).all()


@router.post("", response_model=RideOut, status_code=status.HTTP_201_CREATED)
def create_ride(payload: RideCreate, db: Session = Depends(get_db)):
    if payload.end_odometer < payload.start_odometer:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="End odometer must be greater than or equal to start odometer",
        )
    data = payload.model_dump()
    data["distance"] = payload.end_odometer - payload.start_odometer
    ride = Ride(**data)
    db.add(ride)

    bike = db.query(Bike).filter(Bike.id == payload.bike_id).first()
    if bike and payload.end_odometer > bike.current_odometer:
        bike.current_odometer = payload.end_odometer

    db.commit()
    db.refresh(ride)
    return ride


@router.put("/{ride_id}", response_model=RideOut)
def update_ride(ride_id: str, payload: RideUpdate, db: Session = Depends(get_db)):
    ride = db.query(Ride).filter(Ride.id == ride_id).first()
    if not ride:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ride not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(ride, field, value)
    if ride.end_odometer < ride.start_odometer:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="End odometer must be greater than or equal to start odometer",
        )
    ride.distance = ride.end_odometer - ride.start_odometer
    db.commit()
    db.refresh(ride)
    return ride


@router.delete("/{ride_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_ride(ride_id: str, db: Session = Depends(get_db)):
    ride = db.query(Ride).filter(Ride.id == ride_id).first()
    if not ride:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ride not found")
    db.delete(ride)
    db.commit()
