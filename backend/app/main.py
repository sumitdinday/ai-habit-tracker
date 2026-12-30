import os
import logging
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime, timedelta
from jose import JWTError, jwt
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from bson import ObjectId
from pymongo.errors import PyMongoError
from collections import defaultdict
from google.oauth2 import id_token
from google.auth.exceptions import TransportError
from google.auth.transport import requests as google_requests
# ✅ CREATE APP
app = FastAPI()

# Configure the exact frontend origin on the dedicated Vercel backend.
from app.settings import allowed_origins, strict_deployment

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins(),
    allow_credentials=not strict_deployment(),
    allow_methods=["*"],
    allow_headers=["*"],
)

# ✅ IMPORTS
from app.services.nlp_service import extract_habits, generate_insights, calculate_score
from app.auth import hash_password, verify_password, create_access_token, SECRET_KEY, ALGORITHM
from app.database import collection, users_collection

security = HTTPBearer()

# ✅ LOGGING
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ✅ MOTIVATIONAL QUOTES
MOTIVATIONAL_QUOTES = [
    {"text": "Success is the sum of small efforts repeated day in and day out.", "author": "Robert Collier"},
    {"text": "We are what we repeatedly do. Excellence is not an act, but a habit.", "author": "Aristotle"},
    {"text": "The secret of getting ahead is getting started.", "author": "Mark Twain"},
    {"text": "Small daily improvements are the key to staggering long-term results.", "author": "Robin Sharma"},
    {"text": "Motivation gets you going, but discipline keeps you growing.", "author": "John C. Maxwell"},
    {"text": "You don't have to be extreme, just consistent.", "author": "Unknown"},
    {"text": "The only bad workout is the one that didn't happen.", "author": "Unknown"},
    {"text": "It's not about being the best. It's about being better than you were yesterday.", "author": "Unknown"},
    {"text": "Discipline is choosing between what you want now and what you want most.", "author": "Abraham Lincoln"},
    {"text": "A year from now you may wish you had started today.", "author": "Karen Lamb"},
    {"text": "Take care of your body. It's the only place you have to live.", "author": "Jim Rohn"},
    {"text": "The groundwork for all happiness is good health.", "author": "Leigh Hunt"},
    {"text": "What you do every day matters more than what you do once in a while.", "author": "Gretchen Rubin"},
    {"text": "Healthy habits are learned in the same way as unhealthy ones — through practice.", "author": "Wayne Dyer"},
    {"text": "You will never change your life until you change something you do daily.", "author": "John C. Maxwell"},
]

# ✅ CHATBOT RESPONSES — habit & health focused
CHAT_RESPONSES = {
    "motivation": [
        "Remember, every small step counts! Even a 5-minute walk is progress. 🌟",
        "You're building something amazing with daily consistency. Keep it up! 💪",
        "Your future self will thank you for the habits you build today. 🔥",
    ],
    "study": [
        "Try the Pomodoro technique: 25 min focused work, 5 min break. It's incredibly effective! 📚",
        "Study tip: Review your notes within 24 hours to boost retention by 60%. 🧠",
        "Create a dedicated study space free from distractions for better focus. 🎯",
    ],
    "exercise": [
        "Even 20 minutes of walking daily reduces heart disease risk by 30%! 🏃",
        "Try mixing cardio with strength training for optimal fitness results. 💪",
        "Morning exercise boosts your metabolism and energy for the entire day! ⚡",
    ],
    "sleep": [
        "Aim for 7-9 hours of sleep. Your brain consolidates memories during deep sleep! 😴",
        "Avoid screens 1 hour before bed — blue light disrupts your circadian rhythm. 🌙",
        "Keep a consistent sleep schedule, even on weekends, for better sleep quality. ⏰",
    ],
    "water": [
        "Drinking water first thing in the morning kickstarts your metabolism! 💧",
        "Try keeping a water bottle at your desk — you'll naturally drink more. 🥤",
        "Dehydration can reduce cognitive performance by up to 25%. Stay hydrated! 💦",
    ],
    "meditation": [
        "Start with just 5 minutes of deep breathing. It reduces cortisol levels immediately! 🧘",
        "Meditation improves focus, reduces anxiety, and boosts emotional well-being. 🌿",
        "Try body scan meditation before sleep — it's incredibly relaxing. ✨",
    ],
    "stress": [
        "Take 3 deep breaths right now. Inhale for 4 seconds, hold for 4, exhale for 6. 🌬️",
        "Physical activity is one of the best stress relievers. Even stretching helps! 🤸",
        "Write down 3 things you're grateful for — it shifts your mindset instantly. 📝",
    ],
    "default": [
        "I'm your HabitAI assistant! Ask me about study tips, exercise, sleep, hydration, meditation, or stress management. 🤖",
        "Try logging your habits daily — consistency is the key to transformation! 📊",
        "What would you like to improve today? I can help with study, exercise, sleep, water intake, or meditation tips! 🌟",
    ],
}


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
# 💬 QUOTE OF THE DAY
# =========================
@app.get("/quote")
def get_quote():
    import random
    quote = random.choice(MOTIVATIONAL_QUOTES)
    return quote


# =========================
# 🔐 REGISTER
# =========================
@app.post("/register")
def register(data: dict):
    username = data.get("username")
    password = data.get("password")

    if not isinstance(username, str) or not username.strip() or not isinstance(password, str) or not password.strip():
        raise HTTPException(status_code=400, detail="Missing or invalid username or password")
    if len(password.encode("utf-8")) > 72:
        raise HTTPException(status_code=400, detail="Password must not exceed 72 UTF-8 bytes")

    try:
        if users_collection.find_one({"username": username}):
            raise HTTPException(status_code=400, detail="User already exists")
        users_collection.insert_one({
            "username": username,
            "password": hash_password(password),
            "xp": 0,
            "level": 1,
            "badges": [],
            "goals": ["Build a better routine"],
            "created_at": datetime.now()
        })

        return {"message": "User created successfully"}

    except PyMongoError:
        logger.warning("Registration database unavailable")
        raise HTTPException(status_code=503, detail="Authentication service temporarily unavailable")


# =========================
# 🔐 LOGIN
# =========================
@app.post("/login")
def login(data: dict):
    username = data.get("username")
    password = data.get("password")

    if not isinstance(username, str) or not username.strip() or not isinstance(password, str) or not password.strip():
        raise HTTPException(status_code=400, detail="Missing or invalid username or password")

    try:
        user = users_collection.find_one({"username": username})
    except PyMongoError:
        logger.warning("Login database unavailable")
        raise HTTPException(status_code=503, detail="Authentication service temporarily unavailable")

    if not user or not isinstance(user.get("password"), str):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    try:
        valid = verify_password(password, user["password"])
    except (ValueError, TypeError):
        valid = False
    if not valid:
        raise HTTPException(status_code=401, detail="Invalid username or password")

    token = create_access_token({"sub": user["username"]})

    return {
        "access_token": token,
        "token_type": "bearer"
    }

# =========================
# 🇬 GOOGLE LOGIN
# =========================
@app.post("/auth/google")
def google_login(data: dict):
    token = data.get("token")
    if not isinstance(token, str) or not token.strip():
        raise HTTPException(status_code=400, detail="Missing Google token")

    client_id = os.environ.get("GOOGLE_CLIENT_ID")
    if not client_id:
        logger.warning("Google authentication is not configured")
        raise HTTPException(status_code=503, detail="Google sign-in is temporarily unavailable")
        
    try:
        # Verify the token with Google
        id_info = id_token.verify_oauth2_token(token, google_requests.Request(), client_id)
        
        # Get user info
        email = id_info.get("email")
        name = id_info.get("name")
        sub = id_info.get("sub") # Google's unique ID
        
        if not isinstance(email, str) or "@" not in email or not sub or id_info.get("email_verified") is not True:
            raise HTTPException(status_code=401, detail="Google account could not be verified")

        # Reuse only an explicitly linked Google identity; do not infer ownership
        # of an existing local account from the email's local part.
        user = users_collection.find_one({"google_id": sub})
        if user:
            username = user["username"]
        else:
            username = email.split("@", 1)[0]
            if users_collection.find_one({"$or": [{"email": email}, {"username": username}]}):
                raise HTTPException(status_code=409, detail="An account with this username or email already exists. Sign in with its original method.")
            # Create a new user account linked to Google
            users_collection.insert_one({
                "username": username,
                "email": email,
                "google_id": sub,
                "name": name,
                # Random strong password since they use Google
                "password": hash_password(os.urandom(24).hex()), 
                "xp": 0,
                "level": 1,
                "badges": [],
                "goals": ["Build a better routine"],
                "created_at": datetime.now()
            })
            
        # Issue our own JWT token (just like the regular login)
        access_token = create_access_token({"sub": username})
        
        return {
            "access_token": access_token,
            "token_type": "bearer"
        }
        
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid Google token")
    except TransportError:
        logger.warning("Google authentication provider unavailable")
        raise HTTPException(status_code=503, detail="Google sign-in is temporarily unavailable")
    except PyMongoError:
        logger.warning("Google authentication database unavailable")
        raise HTTPException(status_code=503, detail="Authentication service temporarily unavailable")

# =========================
# 🧠 ANALYZE (WITH SCORE + TIMESTAMP)
# =========================
@app.post("/analyze")
def analyze(data: dict, user: str = Depends(get_current_user)):
    text = data.get("text", "")
    mood = data.get("mood", "")

    if not text:
        raise HTTPException(status_code=400, detail="Text is required")

    # 🔥 NLP + AI
    result = extract_habits(text)
    insights = generate_insights(text, result)

    # 🔥 SCORE (REUSABLE FUNCTION)
    score_data = calculate_score(result)
    total_score = score_data["total"]

    now = datetime.now()

    # 🏷️ BEHAVIOR TAGGING & AUTO SUGGESTIONS
    behavior_tags = []
    if total_score >= 80: behavior_tags.append("🔥 Elite Day")
    elif total_score >= 50: behavior_tags.append("✅ Productive")
    else: behavior_tags.append("🛋️ Recovery Day")
    
    if result.get("study") and result.get("study_hours", 0) > 2: behavior_tags.append("📚 Scholar")
    if result.get("exercise"): behavior_tags.append("💪 Active")
    if result.get("sleep"): behavior_tags.append("😴 Rested")

    suggested = []
    if not result.get("sleep"): suggested.append("You didn't track sleep → Add it?")
    if not result.get("water"): suggested.append("Hydration missing → Drink water")

    # 🧾 RECORD — now stores full timestamp and score breakdown
    record = {
        "user_id": user,
        "date": now.strftime("%Y-%m-%d"),
        "timestamp": now.strftime("%Y-%m-%d %H:%M:%S"),
        "time": now.strftime("%I:%M %p"),
        "text": text,
        "mood": mood,
        "analysis": result,
        "insights": insights,
        "score": total_score,
        "score_breakdown": score_data["breakdown"],
        "behavior_tags": behavior_tags,
        "suggested_habits": suggested
    }

    inserted = collection.insert_one(record)
    record["_id"] = str(inserted.inserted_id)

    # 🎮 GAMIFICATION LOGIC
    user_doc = users_collection.find_one({"username": user})
    if user_doc:
        xp_reward = 10  # Base
        if total_score >= 70: xp_reward += 20
        
        new_xp = user_doc.get("xp", 0) + xp_reward
        current_level = user_doc.get("level", 1)
        xp_needed = current_level * 100
        
        new_badges = user_doc.get("badges", [])
        
        # Check Level Up
        if new_xp >= xp_needed:
            new_xp -= xp_needed
            current_level += 1
            
        # Check Badges
        if "First Step" not in new_badges:
            new_badges.append("First Step")
        
        curr_time = datetime.now().hour
        if curr_time < 8 and "Early Bird" not in new_badges:
            new_badges.append("Early Bird")
            
        users_collection.update_one(
            {"username": user},
            {"$set": {"xp": new_xp, "level": current_level, "badges": new_badges}}
        )

    return {
        "message": "Processed successfully",
        "data": record
    }


# =========================
# 🗑️ DELETE ENTRY
# =========================
@app.delete("/entry/{entry_id}")
def delete_entry(entry_id: str, user: str = Depends(get_current_user)):
    try:
        result = collection.delete_one({"_id": ObjectId(entry_id), "user_id": user})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Entry not found")
        return {"message": "Entry deleted successfully"}
    except Exception as e:
        print(f"🔥 DELETE ERROR: {e}")
        raise HTTPException(status_code=500, detail="Failed to delete entry")


# =========================
# ✏️ UPDATE/MODIFY ENTRY
# =========================
@app.put("/entry/{entry_id}")
def update_entry(entry_id: str, data: dict, user: str = Depends(get_current_user)):
    new_text = data.get("text", "")
    new_mood = data.get("mood", "")

    if not new_text:
        raise HTTPException(status_code=400, detail="Text is required")

    try:
        # Re-analyze the updated text
        analysis = extract_habits(new_text)
        insights = generate_insights(new_text, analysis)
        score_data = calculate_score(analysis)

        now = datetime.now()

        update_data = {
            "text": new_text,
            "mood": new_mood,
            "analysis": analysis,
            "insights": insights,
            "score": score_data["total"],
            "score_breakdown": score_data["breakdown"],
            "modified_at": now.strftime("%Y-%m-%d %H:%M:%S"),
        }

        result = collection.update_one(
            {"_id": ObjectId(entry_id), "user_id": user},
            {"$set": update_data}
        )

        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Entry not found")

        return {"message": "Entry updated successfully", "data": update_data}

    except HTTPException:
        raise
    except Exception as e:
        print(f"🔥 UPDATE ERROR: {e}")
        raise HTTPException(status_code=500, detail="Failed to update entry")


# =========================
# 🤖 CHATBOT ENDPOINT
# =========================
from app.services.nlp_service import chat_with_assistant

@app.post("/chat")
def chat(data: dict, user: str = Depends(get_current_user)):
    message = data.get("message", "").strip()

    if not message:
        raise HTTPException(status_code=400, detail="Message is required")

    # Fetch user data to supply context to AI
    user_data = list(collection.find({"user_id": user}))

    response_text = chat_with_assistant(message, user_data)

    return {"reply": response_text, "category": "AI Context"}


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
        "exercise_days": 0,
        "sleep_days": 0,
        "water_days": 0,
        "meditation_days": 0,
        "avg_score": 0,
        "avg_sentiment": 0,
    }

    total_score = 0
    positive_count = 0

    # Weekly averages: group scores by date
    daily_scores = defaultdict(list)

    # Mood distribution
    mood_counts = defaultdict(int)

    for entry in data:
        analysis = entry.get("analysis", {})

        if analysis.get("study"):
            summary["study_days"] += 1
        if analysis.get("exercise"):
            summary["exercise_days"] += 1
        if analysis.get("sleep"):
            summary["sleep_days"] += 1
        if analysis.get("water"):
            summary["water_days"] += 1
        if analysis.get("meditation"):
            summary["meditation_days"] += 1

        entry_score = entry.get("score", 0)
        total_score += entry_score
        if analysis.get("sentiment") == "POSITIVE":
            positive_count += 1

        # Group scores by date for weekly chart
        date_key = entry.get("date", "")
        if date_key:
            daily_scores[date_key].append(entry_score)

        # Mood distribution
        mood = entry.get("mood", "")
        if mood:
            mood_counts[mood] += 1

    if len(data) > 0:
        summary["avg_score"] = round(total_score / len(data), 1)
        summary["avg_sentiment"] = round((positive_count / len(data)) * 100, 1)

    # Build weekly averages (last 7 days)
    weekly_avg = []
    today = datetime.now().date()
    for i in range(6, -1, -1):
        day = today - timedelta(days=i)
        day_str = day.strftime("%Y-%m-%d")
        day_label = day.strftime("%a")
        scores = daily_scores.get(day_str, [])
        avg = round(sum(scores) / len(scores), 1) if scores else 0
        count = len(scores)
        weekly_avg.append({
            "date": day_str,
            "label": day_label,
            "avg_score": avg,
            "entries": count,
        })

    # 🔥 TREND ANALYSIS (Weekly vs Previous Week)
    current_week_start = today - timedelta(days=7)
    prev_week_start = today - timedelta(days=14)
    
    current_week_scores = [e.get("score", 0) for e in data if datetime.strptime(e.get("date", ""), "%Y-%m-%d").date() >= current_week_start]
    prev_week_scores = [e.get("score", 0) for e in data if prev_week_start <= datetime.strptime(e.get("date", ""), "%Y-%m-%d").date() < current_week_start]
    
    curr_avg = sum(current_week_scores) / len(current_week_scores) if current_week_scores else 0
    prev_avg = sum(prev_week_scores) / len(prev_week_scores) if prev_week_scores else 0
    trend_pct = round(((curr_avg - prev_avg) / prev_avg) * 100, 1) if prev_avg > 0 else 0

    # 🔗 HABIT CORRELATIONS (e.g. Exercise vs Score)
    ex_score = [e.get("score", 0) for e in data if e.get("analysis", {}).get("exercise")]
    no_ex_score = [e.get("score", 0) for e in data if not e.get("analysis", {}).get("exercise")]
    impact = round(sum(ex_score)/len(ex_score) - sum(no_ex_score)/len(no_ex_score), 1) if ex_score and no_ex_score else 0

    # 🏥 HABIT HEALTH PANEL (Last 14 Days)
    recent_14 = [e for e in data if datetime.strptime(e.get("date", ""), "%Y-%m-%d").date() >= prev_week_start]
    n_days = max(1, len(set(e.get("date", "") for e in recent_14)))
    
    habit_health = {}
    for h in ["study", "exercise", "sleep"]:
        count = sum(1 for e in recent_14 if e.get("analysis", {}).get(h))
        pct = round((count / 14) * 100) # out of 14 days
        status = "Strong" if pct >= 60 else "Inconsistent" if pct >= 30 else "Weak"
        habit_health[h] = {"status": status, "pct": pct}

    # User Gamification Data
    user_info = users_collection.find_one({"username": user})
    gamification = {
        "xp": user_info.get("xp", 0),
        "level": user_info.get("level", 1),
        "xp_needed": user_info.get("level", 1) * 100,
        "badges": user_info.get("badges", []),
        "goals": user_info.get("goals", ["Build a routine"])
    }

    # 🔥 STREAK — one qualifying study day counts once, regardless of log order.
    study_dates = {
        entry.get("date")
        for entry in data
        if entry.get("analysis", {}).get("study")
    }
    # Keep yesterday's streak active until today ends, giving the user time to study.
    current_day = today
    if current_day.isoformat() not in study_dates:
        current_day -= timedelta(days=1)

    streak = 0
    while current_day.isoformat() in study_dates:
        streak += 1
        current_day -= timedelta(days=1)

    # 📝 AI WEEKLY REPORT (Intelligent & Contextual)
    weekly_report = ""
    if len(data) < 3:
        weekly_report = "Welcome! Keep logging your daily habits to unlock personalized correlations and trend insights."
    else:
        if trend_pct > 0:
            weekly_report += f"Your consistency is compounding (+{trend_pct}% performance). "
        elif trend_pct < 0:
            weekly_report += f"Your performance is slipping ({trend_pct}% drop). "
        elif prev_avg > 0:
            weekly_report += f"You are maintaining a steady plateau. "
        else:
            weekly_report += f"Strong baseline established this week. "
        
        if impact > 5:
            weekly_report += f"Exercise is your super-habit (+{impact} pts avg). "
        
        weak_habits = [h for h, hdata in habit_health.items() if hdata["status"] == "Weak"]
        if weak_habits:
            weekly_report += f"Prioritize {weak_habits[0]} to immediately boost your overall score."
            
        if not weekly_report.strip():
            weekly_report = "Incredible tracking. You're building an elite routine."

    # ⏳ TIME-BASED INSIGHTS
    hour_counts = {}
    for entry in data:
        ts = entry.get("timestamp", "")
        if "T" in ts: # ISO format naive check
            try:
                hour = int(ts.split("T")[1].split(":")[0])
                hour_counts[hour] = hour_counts.get(hour, 0) + 1
            except: pass
    
    best_hours_msg = "Log more to find your best hours"
    if hour_counts:
        best_hr = max(hour_counts.keys(), key=lambda k: hour_counts[k])
        end_hr = best_hr + 2
        best_hours_msg = f"You are most active between {best_hr}:00 and {end_hr}:00"

    time_insights = {
        "best_hours_msg": best_hours_msg,
        "peak_hour": best_hr if hour_counts else None
    }

    # 📉 RISK ALERT SYSTEM
    risk_alerts = []
    if streak == 0 and len(data) > 0:
        risk_alerts.append("⚠️ Your streak broke. Start a new one today.")
    elif streak == 0:
        risk_alerts.append("⚠️ You have no active streak. Log an entry to start.")
    
    if summary.get("sleep_days", 0) < 3 and len(recent_14) > 5:
        risk_alerts.append("⚠️ Sleep patterns declining rapidly.")
    
    if trend_pct <= -15:
        risk_alerts.append(f"⚠️ Productivity dropped {abs(trend_pct)}% this week.")

    # 🔥 TODAY'S FOCUS CARD (Generated from weak habits)
    today_focus = []
    if habit_health.get("study", {}).get("pct", 0) < 50:
        today_focus.append("🎯 Complete 1 deep learning session today")
    if habit_health.get("sleep", {}).get("pct", 0) < 60:
        today_focus.append("😴 Prioritize 8 hours of sleep tonight")
    if habit_health.get("exercise", {}).get("pct", 0) < 40:
        today_focus.append("🏋️ Get your heart rate up for 20 mins")
    if habit_health.get("water", {}).get("pct", 0) < 50:
        today_focus.append("💧 Drink 3 more glasses of water")
        
    if not today_focus:
        today_focus = ["🎯 Maintain your strong streak!", "🧘 Keep your momentum going"]
    today_focus = today_focus[:3] # Keep it actionable

    # 🎯 CONSISTENCY SCORE (0-100%)
    # formula based on recent 14 days pct logs + streak + avg score
    recent_entries = len(set(e.get("date") for e in recent_14))
    log_rate = min(recent_entries / 14, 1.0)
    score_rate = min(curr_avg / 100, 1.0)
    consistency_score = round(((log_rate * 0.6) + (score_rate * 0.4)) * 100)
    
    return {
        "summary": summary,
        "streak": streak,
        "consistency_score": consistency_score,
        "weekly_avg": weekly_avg,
        "mood_distribution": dict(mood_counts),
        "trends": {"avg_score": trend_pct, "impact": impact},
        "gamification": gamification,
        "habit_health": habit_health,
        "weekly_report": weekly_report,
        "time_insights": time_insights,
        "risk_alerts": risk_alerts,
        "today_focus": today_focus,
        "data": data
    }


# =========================
# 👤 PROFILE & ACTION PLAN
# =========================
@app.get("/profile")
def get_profile(user: str = Depends(get_current_user)):
    user_info = users_collection.find_one({"username": user})
    if not user_info: raise HTTPException(status_code=404)
    return {
        "username": user,
        "level": user_info.get("level", 1),
        "xp": user_info.get("xp", 0),
        "badges": user_info.get("badges", []),
        "goals": user_info.get("goals", []),
    }

@app.post("/profile/goals")
def update_goals(data: dict, user: str = Depends(get_current_user)):
    new_goals = data.get("goals", [])
    users_collection.update_one({"username": user}, {"$set": {"goals": new_goals}})
    return {"status": "updated"}