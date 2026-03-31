import spacy
from transformers import pipeline
import re

nlp = spacy.load("en_core_web_sm")
classifier = pipeline("sentiment-analysis")

def extract_habits(text):
    text_lower = text.lower()

    result = {
        "study": False,
        "exercise": False,
        "sleep": False,
        "study_hours": 0,
        "sentiment": "NEUTRAL"
    }

    # Habit detection
    if "study" in text_lower or "studied" in text_lower:
        result["study"] = True

    if "gym" in text_lower or "exercise" in text_lower:
        result["exercise"] = True

    if "sleep" in text_lower:
        result["sleep"] = True

    # Extract hours (regex)
    match = re.search(r'(\d+)\s*(hour|hours|hr|hrs)', text_lower)
    if match:
        result["study_hours"] = int(match.group(1))

    # Sentiment
    sentiment = classifier(text)[0]
    result["sentiment"] = sentiment["label"]

    return result