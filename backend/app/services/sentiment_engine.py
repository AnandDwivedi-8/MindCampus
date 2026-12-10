from __future__ import annotations

import re


class SentimentEngine:
    EMOTIONS = (
        "stress",
        "anxiety",
        "depression",
        "hopelessness",
        "burnout",
        "loneliness",
        "grief",
        "anger",
        "fear",
        "joy",
        "calm",
        "neutral",
    )
    KEYWORD_EMOTIONS = {
        "stress": ("stress", "stressed", "overwhelmed", "pressure", "deadline", "exam", "exams"),
        "anxiety": ("anxious", "anxiety", "panic", "nervous", "worried", "fearful"),
        "depression": ("depressed", "empty", "low", "sad"),
        "hopelessness": ("hopeless", "despair", "worthless", "giving up"),
        "burnout": ("burnout", "burned out", "exhausted", "drained"),
        "loneliness": ("lonely", "isolated", "alone"),
        "grief": ("grief", "grieving", "mourning", "loss"),
        "anger": ("angry", "anger", "furious", "irritated", "frustrated"),
        "fear": ("afraid", "scared", "terrified", "threat"),
        "joy": ("happy", "joy", "excited", "cheerful"),
        "calm": ("calm", "peaceful", "relaxed", "content"),
    }

    def __init__(self, model_name: str | None = None) -> None:
        del model_name
        self._patterns = {
            emotion: tuple(
                re.compile(rf"\b{re.escape(keyword)}\b", re.IGNORECASE)
                for keyword in keywords
            )
            for emotion, keywords in self.KEYWORD_EMOTIONS.items()
        }

    def predict_emotion(self, text: str) -> dict[str, str | float]:
        if not text or not text.strip():
            return {"emotion": "neutral", "score": 0.0}

        scores = {
            emotion: sum(bool(pattern.search(text)) for pattern in patterns)
            for emotion, patterns in self._patterns.items()
        }
        emotion, matches = max(scores.items(), key=lambda item: item[1])
        if matches == 0:
            return {"emotion": "neutral", "score": 0.0}
        return {
            "emotion": emotion,
            "score": round(min(matches / 3, 1.0), 4),
        }
