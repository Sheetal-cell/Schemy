import re
from typing import Any

from app.services.slot_questions import QUESTIONS

DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")
YES_WORDS = {
    "yes",
    "y",
    "yeah",
    "yep",
    "yup",
    "sure",
    "true",
    "haan",
    "han",
    "ha",
    "haa",
    "ji",
    "हाँ",
    "हां",
    "हा",
    "जी",
    "है",
}
NO_WORDS = {"no", "n", "nope", "nah", "not", "false", "nahi", "nahin", "nhi", "नहीं", "नही", "ना"}
MULTIPLIERS = {
    "lakh": 100000,
    "lakhs": 100000,
    "lac": 100000,
    "lacs": 100000,
    "लाख": 100000,
    "crore": 10000000,
    "crores": 10000000,
    "करोड़": 10000000,
    "करोड": 10000000,
    "k": 1000,
    "thousand": 1000,
    "हज़ार": 1000,
    "हजार": 1000,
}
SYNONYMS = {
    "class_10": ["10th", "class 10", "matric", "tenth", "दसवीं"],
    "class_12": ["12th", "class 12", "inter", "twelfth", "बारहवीं"],
    "ug": [
        "undergraduate",
        "under graduate",
        "b.tech",
        "btech",
        "bachelor",
        "graduation",
        "degree",
        "bsc",
        "ba",
        "bcom",
        "स्नातक",
    ],
    "pg": [
        "postgraduate",
        "post graduate",
        "post graduation",
        "master",
        "masters",
        "m.tech",
        "mtech",
        "mba",
        "msc",
        "स्नातकोत्तर",
    ],
    "diploma": ["diploma", "polytechnic", "डिप्लोमा"],
    "regular": ["regular", "full time", "नियमित"],
    "distance": ["distance", "दूरस्थ"],
    "correspondence": ["correspondence", "पत्राचार"],
    "GEN": ["general", "gen", "unreserved", "सामान्य"],
    "OBC": ["obc"],
    "EBC": ["ebc"],
    "DNT": ["dnt"],
    "SC": ["scheduled caste", "sc"],
    "ST": ["scheduled tribe", "st"],
    "EWS": ["ews"],
    "female": ["female", "woman", "girl", "महिला", "लड़की"],
    "male": ["male", "man", "boy", "पुरुष", "लड़का"],
    "other": ["other", "non-binary"],
    "government": ["government", "govt", "सरकारी"],
    "private": ["private", "निजी"],
    "aided": ["aided", "सहायता"],
}


def _parse_number(text: str) -> float | None:
    cleaned = text.lower().translate(DIGITS).replace(",", "")
    cleaned = re.sub(r"\brs\.?", " ", cleaned).replace("₹", " ")
    pairs = re.findall(r"(\d+(?:\.\d+)?)\s*([a-z\u0900-\u097f]+)?", cleaned)
    if not pairs:
        return None
    scaled = [float(n) * MULTIPLIERS[w] for n, w in pairs if w in MULTIPLIERS]
    return sum(scaled) if scaled else float(pairs[0][0])


def _parse_yes_no(text: str) -> bool | None:
    words = set(re.findall(r"[\w\u0900-\u097f]+", text.lower()))
    if words & NO_WORDS:
        return False
    if words & YES_WORDS:
        return True
    return None


def _found(synonym: str, text: str) -> bool:
    if synonym.isascii():
        return re.search(rf"(?<![a-z0-9]){re.escape(synonym)}(?![a-z0-9])", text) is not None
    return synonym in text


def _parse_choice(text: str, options: list[str]) -> str | None:
    lowered = text.lower()
    pairs = [
        (word.lower(), option) for option in options for word in SYNONYMS.get(option, [option])
    ]
    for word, option in sorted(pairs, key=lambda pair: len(pair[0]), reverse=True):
        if _found(word, lowered):
            return option
    return None


def parse_answer(slot: str, text: str) -> Any | None:
    entry = QUESTIONS.get(slot)
    if entry is None or not text.strip():
        return None
    kind = entry["input_type"]
    if kind == "number":
        return _parse_number(text)
    if kind == "boolean":
        return _parse_yes_no(text)
    if kind == "select":
        return _parse_choice(text, entry["options"])
    return text.strip()
