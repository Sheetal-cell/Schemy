from app.core.redacting_logger import redact_sensitive


def test_redacts_profile_values_recursively():
    record = {
        "trace_id": "trace-1",
        "profile": {
            "annual_family_income_inr": 250000,
            "category": "GEN",
        },
        "slots_filled": ["annual_family_income_inr"],
    }

    redacted = redact_sensitive(record)

    assert redacted["trace_id"] == "trace-1"
    assert redacted["profile"]["annual_family_income_inr"] == "[REDACTED]"
    assert redacted["profile"]["category"] == "[REDACTED]"
    assert redacted["slots_filled"] == ["annual_family_income_inr"]
