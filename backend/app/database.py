import os
from pymongo import MongoClient

# MongoDB connection — uses environment variable, falls back to local
MONGO_URL = os.environ.get("MONGO_URL") or os.environ.get("MONGODB_URI") or "mongodb://localhost:27017"

client = MongoClient(MONGO_URL)

db = client["habit_tracker"]

collection = db["habits"]
users_collection = db["users"]


# ✅ Function to save data
def save_record(record):
    inserted = collection.insert_one(record)

    response_data = {
        "_id": str(inserted.inserted_id),
        "user_id": record.get("user_id"),
        "date": record.get("date"),
        "text": record.get("text"),
        "analysis": record.get("analysis"),
        "insights": record.get("insights")
    }

    return {
        "status": "success",
        "data": response_data
    }