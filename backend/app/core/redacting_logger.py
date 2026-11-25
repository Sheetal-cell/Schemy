import logging
from typing import Any

PROFILE_KEYS = {
    "annual_family_income_inr",
    "category",
    "gender",
    "state_of_domicile",
    "class_level",
    "course_type",
    "marks_percent",
    "institution_type",
    "disability",
    "age",
}


def redact_sensitive(value: Any) -> Any:
    if isinstance(value, dict):
        return {
            key: "[REDACTED]" if key in PROFILE_KEYS else redact_sensitive(nested)
            for key, nested in value.items()
        }
    if isinstance(value, list):
        return [redact_sensitive(item) for item in value]
    if isinstance(value, tuple):
        return tuple(redact_sensitive(item) for item in value)
    return value


class RedactingLogger:
    def __init__(self, name: str = "schemeguide") -> None:
        self.logger = logging.getLogger(name)

    def info(self, message: str, **fields: Any) -> None:
        self.logger.info(message, extra={"fields": redact_sensitive(fields)})

    def warning(self, message: str, **fields: Any) -> None:
        self.logger.warning(message, extra={"fields": redact_sensitive(fields)})

    def error(self, message: str, **fields: Any) -> None:
        self.logger.error(message, extra={"fields": redact_sensitive(fields)})
