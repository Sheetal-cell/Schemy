from app.core.rate_limiter import InMemoryRateLimiter


def test_rate_limiter_allows_limit_then_blocks():
    limiter = InMemoryRateLimiter(limit=20, window_seconds=60)

    results = [limiter.check("127.0.0.1") for _ in range(21)]

    assert all(result.allowed for result in results[:20])
    assert results[20].allowed is False
    assert results[20].retry_after_s >= 1


def test_rate_limiter_tracks_keys_separately():
    limiter = InMemoryRateLimiter(limit=1, window_seconds=60)

    first = limiter.check("10.0.0.1")
    blocked = limiter.check("10.0.0.1")
    separate = limiter.check("10.0.0.2")

    assert first.allowed is True
    assert blocked.allowed is False
    assert separate.allowed is True
