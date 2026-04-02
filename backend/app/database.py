from pymongo import MongoClient

# MongoDB connection
client = MongoClient("mongodb://localhost:27017")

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