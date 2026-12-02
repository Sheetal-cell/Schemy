from typing import get_args

from app.services.rule_engine import FieldName
from app.services.slot_questions import QUESTIONS, next_question


def test_asks_income_first_in_english() -> None:
    question = next_question(["study_mode", "annual_family_income_inr"], "en")
    assert question.slot == "annual_family_income_inr"
    assert question.input_type == "number"
    assert "income" in question.question.lower()


def test_asks_in_hindi() -> None:
    question = next_question(["institution_recognized"], "hi")
    assert question.slot == "institution_recognized"
    assert "मान्यता" in question.question


def test_choice_questions_carry_their_options() -> None:
    question = next_question(["study_mode"], "en")
    assert question.input_type == "select"
    assert question.options == ["regular", "distance", "correspondence"]


def test_yes_no_questions_are_boolean() -> None:
    assert next_question(["availing_other_scholarship"], "en").input_type == "boolean"


def test_nothing_missing_means_no_question() -> None:
    assert next_question([], "en") is None


def test_every_checklist_box_has_a_question_in_both_languages() -> None:
    for field in get_args(FieldName):
        assert field in QUESTIONS
        assert QUESTIONS[field]["en"]
        assert QUESTIONS[field]["hi"]
