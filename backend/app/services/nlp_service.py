import re
import os
import logging

logger = logging.getLogger(__name__)

# Load spaCy model — graceful fallback. Vercel uses the lightweight path.
_lightweight = (os.environ.get("HABIT_LIGHTWEIGHT_NLP") == "1"
                or os.environ.get("VERCEL") == "1")
try:
    if _lightweight:
        raise ImportError("lightweight deployment")
    import spacy
    nlp = spacy.load("en_core_web_sm")
    logger.info("✅ spaCy model loaded")
except Exception as e:
    logger.warning(f"⚠️ spaCy load failed: {e} — using regex fallback")
    nlp = None

# Load sentiment pipeline — graceful fallback
_sentiment_pipeline = None
try:
    if _lightweight:
        raise ImportError("lightweight deployment")
    from transformers import pipeline
    _sentiment_pipeline = pipeline("sentiment-analysis")
    logger.info("✅ Sentiment pipeline loaded")
except Exception as e:
    logger.warning(f"⚠️ Transformers load failed: {e} — using fallback sentiment")

# OpenAI client — optional, gracefully handles missing API key
_openai_client = None
try:
    api_key = os.environ.get("OPENAI_API_KEY")
    if not _lightweight and api_key and api_key != "your_openai_api_key_here":
        from openai import OpenAI
        _openai_client = OpenAI(api_key=api_key)
        print("✅ OpenAI client initialized")
    else:
        print("⚠️  No OPENAI_API_KEY set — using fallback insights")
except Exception as e:
    print(f"⚠️  OpenAI init failed: {e} — using fallback insights")

# ─── keyword sets ────────────────────────────────────────────────────────────
_STUDY_LEMMAS = {"study", "learn", "read", "revise", "research", "practice", "review"}
_EXERCISE_LEMMAS = {"exercise", "workout", "run", "gym", "train", "walk", "jog", "swim", "cycle", "yoga"}
_SLEEP_LEMMAS = {"sleep", "nap", "rest", "slept"}


def extract_habits(text: str) -> dict:
    """Extract habit signals and sentiment from free-form text."""
    text_lower = text.lower()

    result = {
        "study": False,
        "exercise": False,
        "sleep": False,
        "study_hours": 0,
        "sentiment": "NEUTRAL",
        "water": False,
        "meditation": False,
    }

    if nlp is not None:
        # Use spaCy NLP pipeline
        doc = nlp(text)
        for token in doc:
            lemma = token.lemma_.lower()
            if lemma in _STUDY_LEMMAS:
                result["study"] = True
            if lemma in _EXERCISE_LEMMAS:
                result["exercise"] = True
            if lemma in _SLEEP_LEMMAS:
                result["sleep"] = True
            if lemma in {"water", "hydrat"}:
                result["water"] = True
            if lemma in {"meditat", "mindful", "breathe"}:
                result["meditation"] = True

        # Extract study hours from NER or fallback regex
        hours_found = False
        for ent in doc.ents:
            if ent.label_ in ("TIME", "QUANTITY") and not hours_found:
                m = re.search(r"\d+", ent.text)
                if m:
                    result["study_hours"] = int(m.group())
                    hours_found = True

        if not hours_found:
            m = re.search(r"(\d+)\s*(?:hour|hours|hr|hrs)", text_lower)
            if m:
                result["study_hours"] = int(m.group(1))
    else:
        # Recognize common English inflections without a model or network access.
        study = r"\b(?:stud(?:y|ies|ied|ying)|learn(?:s|ed|t|ing)?|read(?:s|ing)?|revis(?:e|es|ed|ing)|research(?:es|ed|ing)?|practi[cs](?:e|es|ed|ing)|review(?:s|ed|ing)?)\b"
        patterns = {
            "study": study,
            "exercise": r"\b(?:exercis(?:e|es|ed|ing)|workouts?|work(?:ed|ing)?\s+out|run(?:s|ning)?|ran|gyms?|train(?:s|ed|ing)?|walk(?:s|ed|ing)?|jog(?:s|ged|ging)?|swim(?:s|ming)?|swam|cycl(?:e|es|ed|ing)|yoga)\b",
            "sleep": r"\b(?:sleep(?:s|ing)?|slept|nap(?:s|ped|ping)?|rest(?:s|ed|ing)?)\b",
            "water": r"\b(?:water|hydrat\w*)\b",
            "meditation": r"\b(?:meditat\w*|mindful\w*|breath\w*)\b",
        }
        for habit, pattern in patterns.items():
            result[habit] = bool(re.search(pattern, text_lower))

        # Only attribute hours to study, not e.g. a preceding eight-hour sleep.
        for clause in re.split(r"[,;.!?\n]|\b(?:and|then|but)\b", text_lower):
            if re.search(study, clause):
                m = re.search(r"\b(\d+)\s*(?:hours?|hrs?)\b", clause)
                if m:
                    result["study_hours"] = int(m.group(1))
                    break

    # Sentiment analysis
    if _sentiment_pipeline is not None:
        try:
            sentiment = _sentiment_pipeline(text[:512])[0]
            result["sentiment"] = sentiment["label"]  # POSITIVE / NEGATIVE
        except Exception:
            result["sentiment"] = "NEUTRAL"
    else:
        # Simple keyword-based sentiment fallback
        positive_words = {"great", "good", "amazing", "happy", "productive", "excellent", "wonderful", "fantastic"}
        negative_words = {"bad", "tired", "stressed", "awful", "terrible", "lazy", "exhausted", "sad"}
        words = set(re.findall(r"\b[a-z]+\b", text_lower))
        pos = len(words & positive_words)
        neg = len(words & negative_words)
        if pos > neg:
            result["sentiment"] = "POSITIVE"
        elif neg > pos:
            result["sentiment"] = "NEGATIVE"

    return result


def generate_insights(text: str, analysis: dict) -> list[str]:
    """Use GPT-4o-mini to generate 3 personalised habit coaching tips."""
    if _openai_client is None:
        return _fallback_insights(analysis)
    try:
        prompt = (
            f'User activity log: "{text}"\n\n'
            f"Detected habits today:\n"
            f"  Study:      {analysis.get('study')}\n"
            f"  Exercise:   {analysis.get('exercise')}\n"
            f"  Sleep:      {analysis.get('sleep')}\n"
            f"  Water:      {analysis.get('water')}\n"
            f"  Meditation: {analysis.get('meditation')}\n"
            f"  Study Hours: {analysis.get('study_hours')}\n"
            f"  Sentiment:  {analysis.get('sentiment')}\n\n"
            "Give exactly 3 short, practical, motivating coaching suggestions "
            "tailored to what is missing or could improve. Be concise (1 sentence each). "
            "Output as a plain numbered list."
        )

        response = _openai_client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=180,
            temperature=0.7,
        )
        raw = response.choices[0].message.content or ""
        insights = [
            re.sub(r"^[\d\.\-\*\•]+\s*", "", line).strip()
            for line in raw.split("\n")
            if line.strip()
        ]
        return insights[:3]

    except Exception as e:
        print(f"[nlp_service] OpenAI error: {e}")
        return _fallback_insights(analysis)


def _fallback_insights(analysis: dict) -> list[str]:
    tips = []

    # Sentiment-based
    if analysis.get("sentiment") == "NEGATIVE":
        tips.append("🧠 Your mood seems low today. Take short breaks, practice deep breathing, and remember — rest is part of productivity.")
    elif analysis.get("sentiment") == "POSITIVE":
        tips.append("🌟 Great positive energy today! Channel this momentum into building your most important habits.")

    # Study insights
    hours = analysis.get("study_hours", 0)
    if analysis.get("study"):
        if hours >= 4:
            tips.append(f"📚 Impressive {hours}-hour study session! Use the Pomodoro technique to maintain quality over long sessions.")
        elif hours >= 2:
            tips.append(f"📖 Solid {hours} hours of study. Try active recall methods to boost retention by up to 50%.")
        else:
            tips.append("📚 Good that you studied! Try to gradually increase your focused study time for better results.")
    else:
        tips.append("📖 No study activity detected. Even 25 minutes of focused learning daily compounds into mastery over time.")

    # Exercise insights
    if analysis.get("exercise"):
        tips.append("💪 Great job exercising! Regular physical activity improves memory, reduces stress, and boosts creativity.")
    else:
        tips.append("🏃 No exercise logged today. A 15-minute walk or quick stretch can boost your energy and focus by 20%.")

    # Sleep insights
    if analysis.get("sleep"):
        tips.append("😴 Sleep logged — excellent! Quality sleep is the #1 performance enhancer. Keep a consistent bedtime routine.")
    else:
        tips.append("🌙 Don't forget to prioritize sleep. 7-9 hours of quality sleep improves learning, memory, and emotional regulation.")

    # Water insights
    if not analysis.get("water"):
        tips.append("💧 Stay hydrated! Dehydration can reduce cognitive performance by up to 25%. Aim for 8 glasses today.")

    # Meditation insights
    if analysis.get("meditation"):
        tips.append("🧘 Mindfulness practice detected! Even 5 minutes of meditation reduces cortisol and improves focus throughout the day.")
    else:
        tips.append("🧘 Consider adding 5 minutes of meditation or deep breathing. It reduces stress hormones and sharpens mental clarity.")

    return tips[:3] if tips else ["✨ Keep it up — consistency is the key to progress! Log your habits daily to see powerful trends."]


def calculate_score(analysis: dict) -> dict:
    """Score out of 100 based on habits completed today, returning a transparent breakdown."""
    score = 0
    breakdown = []
    
    if analysis.get("study"):
        score += 30
        breakdown.append({"category": "Study", "points": "+30"})
    if analysis.get("exercise"):
        score += 25
        breakdown.append({"category": "Exercise", "points": "+25"})
    if analysis.get("sleep"):
        score += 20
        breakdown.append({"category": "Sleep", "points": "+20"})
    else:
        # Example of penalty/inconsistency
        score -= 5
        breakdown.append({"category": "Sleep Inconsistency", "points": "-5"})
        
    if analysis.get("water"):
        score += 10
        breakdown.append({"category": "Hydration", "points": "+10"})
    if analysis.get("meditation"):
        score += 5
        breakdown.append({"category": "Meditation", "points": "+5"})

    hours = analysis.get("study_hours", 0)
    if hours >= 6:
        score += 10
        breakdown.append({"category": "Deep Work (6h+)", "points": "+10"})
    elif hours >= 4:
        score += 7
        breakdown.append({"category": "Focused Study (4h+)", "points": "+7"})
    elif hours >= 2:
        score += 4
        breakdown.append({"category": "Study Session (2h+)", "points": "+4"})

    total = max(0, min(score, 100))
    return {"total": total, "breakdown": breakdown}


def chat_with_assistant(message: str, user_data: list) -> str:
    """Use GPT-4o-mini to answer user questions using their habit history for context."""
    if _openai_client is None:
        # Fallback keyword logic
        message_lower = message.lower()
        if "sleep" in message_lower: return "Aim for 7-9 hours of sleep. Consistent bedtimes work best. 😴"
        if "study" in message_lower: return "Try the Pomodoro technique to maintain focus without burnout. 📚"
        if "exercise" in message_lower: return "Even a 15-minute walk helps boost your energy and score! 🏃"
        if "score" in message_lower: return "Log more 'strong' habits like studying or exercising to boost your score! 🌟"
        return "I can help you build better routines. Keep tracking your habits! 🤖"

    try:
        # Prepare context (last 5 entries = recent context)
        context_str = ""
        recent = sorted(user_data, key=lambda x: x.get("date", ""), reverse=True)[:5]
        for entry in recent:
            context_str += f"- {entry.get('date')}: '{entry.get('text', '')}' -> Score: {entry.get('score', 0)}\n"
        
        prompt = (
            "You are HabitAI, an expert, personalized habit coach.\n"
            f"Here is the user's recent habit log data:\n{context_str}\n"
            "Answer the user's following message directly, concisely (1-2 sentences), "
            "and base your advice on their provided history if relevant.\n\n"
            f"User message: {message}"
        )

        response = _openai_client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=150,
            temperature=0.7,
        )
        return response.choices[0].message.content or "I'm here to help you improve your habits!"
    except Exception as e:
        print(f"[nlp_service] Chat error: {e}")
        return "Sorry, I'm having trouble analyzing your data right now. Keep tracking!"