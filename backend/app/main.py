import logging
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime
from jose import JWTError, jwt
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

# ✅ CREATE APP
app = FastAPI()

# ✅ CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ✅ IMPORTS
from app.services.nlp_service import extract_habits, generate_insights
from app.auth import hash_password, verify_password, create_access_token
from app.database import collection, users_collection

# ✅ JWT CONFIG
SECRET_KEY = "secret123"
ALGORITHM = "HS256"

security = HTTPBearer()

# ✅ LOGGING
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# =========================
# 🔐 AUTH HELPER
# =========================
def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")

        if not username:
            raise HTTPException(status_code=401, detail="Invalid token")

        return username

    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")


# =========================
# 🏠 ROOT
# =========================
@app.get("/")
def home():
    return {"message": "Backend running 🚀"}


# =========================
# 🔐 REGISTER
# =========================
@app.post("/register")
def register(data: dict):
    username = data.get("username")
    password = data.get("password")

    if not username or not password:
        raise HTTPException(status_code=400, detail="Missing fields")

    if users_collection.find_one({"username": username}):
        raise HTTPException(status_code=400, detail="User already exists")

    try:
        users_collection.insert_one({
            "username": username,
            "password": hash_password(password)
        })

        return {"message": "User created successfully"}

    except Exception as e:
        print("🔥 REGISTER ERROR:", e)
        raise HTTPException(status_code=500, detail="Database error")
# =========================
# 🔐 LOGIN
# =========================
@app.post("/login")
def login(data: dict):
    username = data.get("username")
    password = data.get("password")

    if not username or not password:
        raise HTTPException(status_code=400, detail="Missing username or password")

    user = users_collection.find_one({"username": username})

    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    if not verify_password(password, user["password"]):
        raise HTTPException(status_code=401, detail="Wrong password")

    token = create_access_token({"sub": username})

    return {
        "access_token": token,
        "token_type": "bearer"
    }

# =========================
# 🧠 ANALYZE (WITH SCORE - CLEAN)
# =========================
from app.services.nlp_service import calculate_score

@app.post("/analyze")
def analyze(data: dict, user: str = Depends(get_current_user)):
    text = data.get("text", "")

    if not text:
        raise HTTPException(status_code=400, detail="Text is required")

    # 🔥 NLP + AI
    result = extract_habits(text)
    insights = generate_insights(text, result)

    # 🔥 SCORE (REUSABLE FUNCTION)
    score = calculate_score(result)

    # 🧾 RECORD
    record = {
        "user_id": user,
        "date": datetime.now().strftime("%Y-%m-%d"),
        "text": text,
        "analysis": result,
        "insights": insights,
        "score": score
    }

    inserted = collection.insert_one(record)
    record["_id"] = str(inserted.inserted_id)

    return {
        "message": "Processed successfully",
        "data": record
    }

# =========================
# 📊 DASHBOARD
# =========================
@app.get("/dashboard")
def dashboard(user: str = Depends(get_current_user)):
    data = list(collection.find({"user_id": user}))

    for item in data:
        item["_id"] = str(item["_id"])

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

    # 🔥 STREAK
    streak = 0
    sorted_data = sorted(data, key=lambda x: x.get("date", ""), reverse=True)

    prev_date = None

    for entry in sorted_data:
        if not entry.get("analysis", {}).get("study"):
            break

        current_date = datetime.strptime(entry["date"], "%Y-%m-%d")

        if prev_date is None:
            streak += 1
        else:
            if (prev_date - current_date).days == 1:
                streak += 1
            else:
                break

        prev_date = current_date

    return {
        "summary": summary,
        "streak": streak,
        "data": data
    }