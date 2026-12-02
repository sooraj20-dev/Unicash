from sqlalchemy.orm import DeclarativeBase
from app.mongo_database import get_mongo_db as get_db

class Base(DeclarativeBase):
    pass
