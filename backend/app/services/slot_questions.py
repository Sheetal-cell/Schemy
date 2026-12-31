from app.schemas.eligibility import SlotQuestion

ORDER = [
    "annual_family_income_inr",
    "class_level",
    "study_mode",
    "institution_recognized",
    "availing_other_scholarship",
    "class_12_above_80th_percentile",
    "category",
    "gender",
    "state_of_domicile",
    "course_type",
    "marks_percent",
    "institution_type",
    "disability",
    "age",
]

QUESTIONS = {
    "annual_family_income_inr": {
        "en": "What is your family's total yearly income (in rupees)?",
        "hi": "आपके परिवार की कुल वार्षिक आय (₹ में) कितनी है?",
        "input_type": "number",
    },
    "class_level": {
        "en": "Which level are you studying at?",
        "hi": "आप किस स्तर की पढ़ाई कर रहे हैं?",
        "input_type": "select",
        "options": ["class_10", "class_12", "ug", "pg", "diploma"],
    },
    "study_mode": {
        "en": "Is your course regular, distance or correspondence?",
        "hi": "आपका कोर्स नियमित (regular), दूरस्थ (distance) या पत्राचार (correspondence) है?",
        "input_type": "select",
        "options": ["regular", "distance", "correspondence"],
    },
    "institution_recognized": {
        "en": (
            "Is your college or institution recognised "
            "(for example by AICTE or the relevant regulator)?"
        ),
        "hi": "क्या आपका कॉलेज या संस्थान मान्यता प्राप्त है (जैसे AICTE या संबंधित नियामक से)?",
        "input_type": "boolean",
    },
    "availing_other_scholarship": {
        "en": "Are you currently getting any other scholarship, fee waiver or reimbursement?",
        "hi": "क्या आपको अभी कोई अन्य छात्रवृत्ति, फीस माफी या प्रतिपूर्ति मिल रही है?",
        "input_type": "boolean",
    },
    "class_12_above_80th_percentile": {
        "en": (
            "Did you score above the 80th percentile in your Class 12 board exam (for your stream)?"
        ),
        "hi": "क्या आपने कक्षा 12 की बोर्ड परीक्षा (अपनी स्ट्रीम में) 80वें पर्सेंटाइल से ऊपर पास की है?",
        "input_type": "boolean",
    },
    "category": {
        "en": "Which category do you belong to?",
        "hi": "आप किस श्रेणी से हैं?",
        "input_type": "select",
        "options": ["GEN", "OBC", "EBC", "DNT", "SC", "ST", "EWS"],
    },
    "gender": {
        "en": "What is your gender?",
        "hi": "आपका लिंग क्या है?",
        "input_type": "select",
        "options": ["female", "male", "other"],
    },
    "state_of_domicile": {
        "en": "Which state do you live in (domicile)?",
        "hi": "आप किस राज्य के निवासी हैं?",
        "input_type": "text",
    },
    "course_type": {
        "en": "Which course are you studying?",
        "hi": "आप कौन सा कोर्स कर रहे हैं?",
                "input_type": "select",
        "options": ["mphil", "phd", "mphil_phd", "masters", "postdoc","other"],
    },
    "marks_percent": {
        "en": "What percentage did you score in your last exam?",
        "hi": "आपकी पिछली परीक्षा में कितने प्रतिशत अंक आए?",
        "input_type": "number",
    },
    "institution_type": {
        "en": "Is your institution government, private or aided?",
        "hi": "आपका संस्थान सरकारी, निजी या सहायता प्राप्त है?",
        "input_type": "select",
        "options": ["government", "private", "aided"],
    },
    "disability": {
        "en": "Do you have a disability?",
        "hi": "क्या आपको कोई दिव्यांगता है?",
        "input_type": "boolean",
    },
    "age": {
        "en": "How old are you?",
        "hi": "आपकी उम्र क्या है?",
        "input_type": "number",
    },
}


def next_question(missing_slots: list[str], lang: str = "en") -> SlotQuestion | None:
    for slot in ORDER:
        if slot in missing_slots:
            entry = QUESTIONS[slot]
            return SlotQuestion(
                slot=slot,
                question=entry["hi" if lang == "hi" else "en"],
                input_type=entry["input_type"],
                options=entry.get("options"),
            )
    return None
