import os
from pymongo import MongoClient

# Railway standard provides MONGODB_URL
# We check multiple common names just in case
MONGO_URL = (
    os.environ.get("MONGO_URL") or 
    os.environ.get("MONGODB_URL") or 
    os.environ.get("DATABASE_URL")
)

if not MONGO_URL:
    # If no URL is found, we log it (this helps us debug in Railway logs)
    print("⚠️ WARNING: No MongoDB URL found in environment variables! Falling back to localhost.")
    MONGO_URL = "mongodb://localhost:27017"

client = MongoClient(MONGO_URL, serverSelectionTimeoutMS=5000, connectTimeoutMS=5000)
db = client["habit_tracker"]
collection = db["entries"]
users_collection = db["users"]