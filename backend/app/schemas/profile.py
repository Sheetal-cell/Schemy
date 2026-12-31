from typing import Literal

from pydantic import BaseModel, Field


class UserProfile(BaseModel):
    annual_family_income_inr: int | None = Field(default=None, ge=0, le=100_000_000)
    category: Literal["GEN", "OBC", "EBC", "DNT", "SC", "ST", "EWS"] | None = None
    gender: Literal["female", "male", "other"] | None = None
    state_of_domicile: str | None = None
    class_level: Literal["class_10", "class_12", "ug", "pg", "diploma"] | None = None
    course_type: str | None = None
    marks_percent: float | None = Field(default=None, ge=0, le=100)
    institution_type: Literal["government", "private", "aided"] | None = None
    disability: bool | None = None
    age: int | None = Field(default=None, ge=0, le=120)
    class_12_above_80th_percentile: bool | None = None
    study_mode: Literal["regular", "distance", "correspondence"] | None = None
    institution_recognized: bool | None = None
    availing_other_scholarship: bool | None = None
