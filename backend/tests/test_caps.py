from app.core.caps import CappedLLMClient, Caps, LLMCallLimitExceeded, WallTimeExceeded


class EchoClient:
    def generate(self, prompt, *, system=None):
        return prompt


def test_capped_llm_client_truncates_output_tokens():
    client = CappedLLMClient(
        EchoClient(),
        caps=Caps(max_output_tokens=3),
    )

    answer = client.generate("one two three four")

    assert answer == "one two three"
    assert client.output_tokens == 3


def test_capped_llm_client_rejects_seventh_call():
    client = CappedLLMClient(EchoClient(), caps=Caps(max_llm_calls=6))

    for _ in range(6):
        client.generate("answer")

    try:
        client.generate("answer")
    except LLMCallLimitExceeded:
        pass
    else:
        raise AssertionError("7th call was not rejected")


def test_capped_llm_client_rejects_expired_wall_time():
    client = CappedLLMClient(
        EchoClient(),
        caps=Caps(wall_time_seconds=20),
        start_monotonic=0,
    )
    client.start_monotonic = 100

    import time

    if time.monotonic() - client.start_monotonic < 20:
        client.start_monotonic = time.monotonic() - 21

    try:
        client.generate("answer")
    except WallTimeExceeded:
        pass
    else:
        raise AssertionError("expired request was not rejected")


def test_daily_token_budget_reserves_until_limit():
    from app.core.caps import DailyTokenBudget

    budget = DailyTokenBudget(limit=100)

    assert budget.reserve(60) is True
    assert budget.reserve(40) is True
    assert budget.reserve(1) is False
    assert budget.used == 100


def test_config_defaults_match_request_hard_caps():
    from app.core.config import Settings

    settings = Settings(_env_file=None)

    assert settings.max_llm_calls == 6
    assert settings.max_output_tokens == 600
    assert settings.request_wall_time_seconds == 20.0
    assert settings.slot_turn_limit == 5
