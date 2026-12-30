from app.settings import mongo_url
from pymongo import MongoClient

MONGO_URL = mongo_url()

if not MONGO_URL:
    # If no URL is found, we log it (this helps us debug in Railway logs)
    print("⚠️ WARNING: No MongoDB URL found in environment variables! Falling back to localhost.")
    MONGO_URL = "mongodb://localhost:27017"

client = MongoClient(MONGO_URL, serverSelectionTimeoutMS=5000, connectTimeoutMS=5000, connect=False)
db = client["habit_tracker"]
collection = db["entries"]
users_collection = db["users"]