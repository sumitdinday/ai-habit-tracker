import spacy
from transformers import pipeline
import re
import os
from openai import OpenAI

# 🔑 SET API KEY (IMPORTANT)
client = OpenAI()
#client = OpenAI(api_key=os.getenv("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"))
#export OPENAI_API_KEY="k-proj-RlpWpSsCUhLfAGqCjtrAmkMbDVGoR48tbqJ7g8G52Z14rIixu0rhZlqaEfM7xHI1ftubKoX4ZGT3BlbkFJuouusbdyScRQyf0cY4JO6yaB2y2R2kCgH4YRrkP8QHLq1rG7DyCfA9I7pdIAezp3IO7NGbPhcA"
# Load models
nlp = spacy.load("en_core_web_sm")
classifier = pipeline("sentiment-analysis")


# =========================
# 🔥 HABIT EXTRACTION
# =========================
def extract_habits(text):
    doc = nlp(text)
    text_lower = text.lower()

    result = {
        "study": False,
        "exercise": False,
        "sleep": False,
        "study_hours": 0,
        "sentiment": "NEUTRAL"
    }

    for token in doc:
        lemma = token.lemma_.lower()

        if lemma in ["study", "learn", "read", "revise"]:
            result["study"] = True

        if lemma in ["exercise", "workout", "run", "gym", "train"]:
            result["exercise"] = True

        if lemma in ["sleep", "nap", "rest"]:
            result["sleep"] = True

    # Extract hours
    for ent in doc.ents:
        if ent.label_ in ["TIME", "QUANTITY"]:
            match = re.search(r'\d+', ent.text)
            if match:
                result["study_hours"] = int(match.group())

    if result["study_hours"] == 0:
        match = re.search(r'(\d+)\s*(hour|hours|hr|hrs)', text_lower)
        if match:
            result["study_hours"] = int(match.group(1))

    # Sentiment
    try:
        sentiment = classifier(text)[0]
        result["sentiment"] = sentiment["label"]
    except:
        result["sentiment"] = "NEUTRAL"

    return result


# =========================
# 🤖 AI INSIGHTS (FIXED)
# =========================
def generate_insights(text, analysis):
    try:
        prompt = f"""
User activity: "{text}"

Detected habits:
- Study: {analysis.get("study")}
- Exercise: {analysis.get("exercise")}
- Sleep: {analysis.get("sleep")}
- Study Hours: {analysis.get("study_hours")}
- Sentiment: {analysis.get("sentiment")}

Give 3 short, practical, and motivating suggestions.
"""

        response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "user", "content": prompt}
            ],
            max_tokens=150
        )

        output = response.choices[0].message.content

        insights = [
            line.strip("•- ").strip()
            for line in output.split("\n")
            if line.strip()
        ]

        return insights[:3]

    except Exception as e:
        print("AI ERROR:", e)

        # fallback
        fallback = []

        if analysis.get("sentiment") == "NEGATIVE":
            fallback.append("😞 Take breaks and relax.")

        if not analysis.get("study"):
            fallback.append("📚 Try studying daily.")

        if not analysis.get("exercise"):
            fallback.append("🏃 Add exercise.")

        if not analysis.get("sleep"):
            fallback.append("😴 Improve sleep schedule.")

        return fallback if fallback else ["⚠️ No insights available"]


# =========================
# 🔥 HABIT SCORE SYSTEM
# =========================
def calculate_score(analysis):
    score = 0

    if analysis.get("study"):
        score += 40

    if analysis.get("exercise"):
        score += 30

    if analysis.get("sleep"):
        score += 20

    hours = analysis.get("study_hours", 0)

    if hours >= 4:
        score += 10

    return score