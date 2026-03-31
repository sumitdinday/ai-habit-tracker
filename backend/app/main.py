import logging
from fastapi import FastAPI, HTTPException, status
from datetime import datetime, timedelta

# safe DB import
try:
    from app.database import collection
except Exception as e:
    collection = None
    print("DB IMPORT ERROR:", e)

from app.services.nlp_service import extract_habits

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger()

app = FastAPI()


def _require_collection():
    if collection is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database not connected",
        )
    return collection


@app.get("/")
def root():
    return {"message": "Backend running 🚀"}


@app.post("/analyze")
def analyze(data: dict):
    text = data.get("text", "")

    logger.info(f"TEXT: {text}")

    result = extract_habits(text)

    record = {
        "user_id": "user_1",
        "date": datetime.now().strftime("%Y-%m-%d"),
        "text": text,
        "analysis": result
    }

    try:
        db_collection = _require_collection()
        inserted = db_collection.insert_one(record)
        record["_id"] = str(inserted.inserted_id)
    except Exception as e:
        logger.error(f"DB ERROR: {e}")

    return {
        "message": "Processed successfully",
        "data": record
    }


@app.get("/dashboard")
def get_dashboard():
    from app.database import collection

    last_7_days = datetime.now() - timedelta(days=7)

    data = list(collection.find({
    "date": {"$exists": True}
}))

    summary = {
        "total_entries": len(data),
        "study_days": 0,
        "exercise_days": 0
    }

    for entry in data:
        analysis = entry.get("analysis", {})

        if analysis.get("study"):
            summary["study_days"] += 1

        if analysis.get("exercise"):
            summary["exercise_days"] += 1

    return {
        "summary": summary,
        "data": data
    }