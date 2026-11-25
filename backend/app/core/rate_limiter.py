import time
from collections import deque
from dataclasses import dataclass


@dataclass(frozen=True)
class RateLimitResult:
    allowed: bool
    retry_after_s: int


class InMemoryRateLimiter:
    def __init__(self, limit: int = 20, window_seconds: int = 60) -> None:
        self.limit = limit
        self.window_seconds = window_seconds
        self._requests: dict[str, deque[float]] = {}

    def check(self, key: str) -> RateLimitResult:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        timestamps = self._requests.setdefault(key, deque())

        while timestamps and timestamps[0] <= cutoff:
            timestamps.popleft()
        if len(timestamps) >= self.limit:
            retry_after_s = max(1, int(timestamps[0] + self.window_seconds - now))
            return RateLimitResult(allowed=False, retry_after_s=retry_after_s)

        timestamps.append(now)
        return RateLimitResult(allowed=True, retry_after_s=0)
