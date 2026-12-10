import re
from typing import Any


class CrisisDetector:
    def __init__(self) -> None:
        self.patterns = self._compile_patterns()
        self.imminent_patterns = self._compile_imminent_patterns()

    def _compile_patterns(self) -> list[tuple[str, re.Pattern[str]]]:
        phrases = [
            "suicide",
            "suicidal",
            "end my life",
            "want to die",
            "kill myself",
            "hurt myself",
            "harm myself",
            "self-harm",
            "self harm",
            "i want to disappear",
            "i can't go on",
            "no reason to live",
            "better off dead",
            "i am going to die",
            "die by suicide",
            "life isn't worth living",
            "cut myself",
            "overdose",
            "take pills",
            "end it all",
            "want to disappear",
            "can't take it anymore",
            "i am done with life",
            "kill myself tonight",
            "suicide tonight",
            "end my suffering",
            "i want to end my life",
        ]

        pattern_entries = []
        for phrase in phrases:
            regex = re.compile(rf"\b{re.escape(phrase)}\b", re.IGNORECASE)
            pattern_entries.append((phrase, regex))
        return pattern_entries

    def _compile_imminent_patterns(self) -> list[tuple[str, re.Pattern[str]]]:
        phrases = [
            "kill myself tonight",
            "suicide tonight",
            "going to kill myself",
            "about to kill myself",
            "have a plan to kill myself",
            "already took pills",
            "already overdosed",
        ]
        return [
            (phrase, re.compile(rf"\b{re.escape(phrase)}\b", re.IGNORECASE))
            for phrase in phrases
        ]

    @staticmethod
    def _resources() -> dict[str, Any]:
        return {
            "emergency_numbers": [
                {"label": "India emergency services", "number": "112", "tel": "112"},
                {"label": "US/Canada Suicide & Crisis Lifeline", "number": "988", "tel": "988"},
                {"label": "India Tele-MANAS", "number": "14416", "tel": "14416"},
            ],
            "actions": [
                "If you may act soon, call local emergency services now or go to the nearest emergency department.",
                "Move away from anything you could use to hurt yourself and stay with a trusted person.",
                "Tell someone nearby clearly: “I am not safe alone right now.”",
            ],
            "emergency": True,
            "disclaimer": "Numbers vary by location. If a number is not available where you are, contact your local emergency service.",
        }

    def detect_crisis(self, text: str) -> dict[str, Any]:
        if not text or not text.strip():
            return {
                "is_crisis": False,
                "severity": "none",
                "trigger": None,
                "resources": self._resources(),
            }

        normalized_text = text.lower()
        for phrase, regex in self.imminent_patterns:
            if regex.search(normalized_text):
                return {
                    "is_crisis": True,
                    "severity": "imminent",
                    "trigger": phrase,
                    "resources": self._resources(),
                }

        for phrase, regex in self.patterns:
            if regex.search(normalized_text):
                return {
                    "is_crisis": True,
                    "severity": "elevated",
                    "trigger": phrase,
                    "resources": self._resources(),
                }

        return {
            "is_crisis": False,
            "severity": "none",
            "trigger": None,
            "resources": self._resources(),
        }
