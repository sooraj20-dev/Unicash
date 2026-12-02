"""MongoDB-backed compatibility layer for the existing SQLAlchemy-style routers."""
from datetime import datetime, timezone
import logging

from pymongo import MongoClient
from sqlalchemy.sql import operators
from sqlalchemy.sql.elements import BinaryExpression, UnaryExpression

from app.config import MONGODB_DATABASE, MONGODB_URI

_client = None
logger = logging.getLogger("unicash.mongodb")


def _database():
    global _client
    if not MONGODB_URI:
        raise RuntimeError("MONGODB_URI is not configured.")
    if "<" in MONGODB_URI or ">" in MONGODB_URI or "cluster-host" in MONGODB_URI:
        raise RuntimeError(
            "MONGODB_URI still contains example placeholders. Replace it with the full connection string from MongoDB Atlas."
        )
    if _client is None:
        _client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=10000)
    return _client[MONGODB_DATABASE]


def connect_mongodb():
    """Connect to MongoDB and provision its visible database on API startup."""
    db = _database()
    try:
        _client.admin.command("ping")
        # MongoDB Atlas only shows a database after it contains a collection.
        # Provision the first collection so the configured database is visible
        # even before the user creates their first bike.
        if "bikes" not in db.list_collection_names():
            db.create_collection("bikes")
    except Exception:
        logger.exception("MongoDB connection check failed")
        raise
    logger.info("MongoDB connected successfully: database '%s' is ready", MONGODB_DATABASE)
    return db


def close_mongodb():
    global _client
    if _client is not None:
        _client.close()
        _client = None


class MongoQuery:
    def __init__(self, db, model, session):
        self.db, self.model, self.session = db, model, session
        self.filters: list[tuple[str, object]] = []
        self.sorts: list[tuple[str, int]] = []

    def filter(self, *expressions):
        for expression in expressions:
            if not isinstance(expression, BinaryExpression) or expression.operator is not operators.eq:
                raise NotImplementedError("MongoDB compatibility supports equality filters only")
            self.filters.append((expression.left.key, expression.right.value))
        return self

    def order_by(self, *columns):
        for column in columns:
            descending = isinstance(column, UnaryExpression) and column.modifier is operators.desc_op
            target = column.element if isinstance(column, UnaryExpression) else column
            self.sorts.append((target.key, -1 if descending else 1))
        return self

    def _rows(self):
        selector = dict(self.filters)
        cursor = self.db[self.model.__tablename__].find(selector)
        if self.sorts:
            cursor = cursor.sort(self.sorts)
        rows = []
        for document in cursor:
            document["id"] = document.pop("_id")
            row = self.model(**document)
            self.session.track(row)
            rows.append(row)
        return rows

    def all(self):
        return self._rows()

    def first(self):
        rows = self._rows()
        return rows[0] if rows else None

    def update(self, values: dict):
        updates = {key.key: value for key, value in values.items()}
        result = self.db[self.model.__tablename__].update_many(dict(self.filters), {"$set": updates})
        logger.info("MongoDB updated %s document(s) in '%s'", result.modified_count, self.model.__tablename__)


class MongoSession:
    def __init__(self, db):
        self.db = db
        self.loaded = {}

    def query(self, model):
        return MongoQuery(self.db, model, self)

    def add(self, instance):
        now = datetime.now(timezone.utc).isoformat()
        values = {}
        for column in instance.__table__.columns:
            value = getattr(instance, column.name, None)
            if value is None and column.default is not None:
                default = column.default.arg
                if callable(default):
                    # SQLAlchemy wraps callable defaults as context-aware
                    # functions, while plain Python defaults take no args.
                    try:
                        value = default(None)
                    except TypeError:
                        value = default()
                else:
                    value = default
                setattr(instance, column.name, value)
            values[column.name] = value
        if hasattr(instance, "created_at") and not instance.created_at:
            instance.created_at = values["created_at"] = now
        if hasattr(instance, "updated_at") and not instance.updated_at:
            instance.updated_at = values["updated_at"] = now
        self.db[instance.__tablename__].insert_one({"_id": instance.id, **values})
        logger.info("MongoDB inserted document into '%s' (id=%s)", instance.__tablename__, instance.id)

    def delete(self, instance):
        result = self.db[instance.__tablename__].delete_one({"_id": instance.id})
        logger.info("MongoDB deleted %s document(s) from '%s'", result.deleted_count, instance.__tablename__)

    def track(self, instance):
        self.loaded[(instance.__tablename__, instance.id)] = instance

    def commit(self):
        for (collection, doc_id), instance in self.loaded.items():
            values = {column.name: getattr(instance, column.name) for column in instance.__table__.columns}
            if hasattr(instance, "updated_at"):
                instance.updated_at = values["updated_at"] = datetime.now(timezone.utc).isoformat()
            result = self.db[collection].replace_one({"_id": doc_id}, {"_id": doc_id, **values})
            if result.acknowledged:
                logger.info("MongoDB saved document in '%s' (id=%s)", collection, doc_id)
        self.loaded.clear()

    def flush(self):
        return None

    def refresh(self, instance):
        return instance

    def close(self):
        return None


def get_mongo_db():
    db = MongoSession(_database())
    try:
        yield db
    finally:
        db.close()
