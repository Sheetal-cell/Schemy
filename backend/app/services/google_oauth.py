"""Short-lived OAuth transactions and opaque, process-local login sessions."""
from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import threading
import time
from dataclasses import dataclass
from urllib.parse import urlencode

_GOOGLE_AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"
_AUTH_ATTEMPT_TTL_SECONDS = 600
_MAX_PENDING_ATTEMPTS = 1000
_MAX_AUTH_SESSIONS = 5000


class GoogleOAuthError(Exception):
    def __init__(self, status_code: int, code: str, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


@dataclass(frozen=True)
class OAuthAttempt:
    nonce: str
    code_verifier: str
    expires_at: float


@dataclass(frozen=True)
class AuthUser:
    user_id: str
    email: str
    name: str | None = None
    picture: str | None = None


class GoogleOAuthStore:
    def __init__(self, session_ttl_seconds: int = 86400):
        if session_ttl_seconds < 1:
            raise ValueError("Authentication session TTL must be positive")
        self.session_ttl_seconds = session_ttl_seconds
        self._attempts: dict[str, OAuthAttempt] = {}
        self._sessions: dict[str, tuple[AuthUser, float]] = {}
        self._lock = threading.RLock()
        self._cleanup_event: threading.Event | None = None
        self._cleanup_thread: threading.Thread | None = None

    def begin(self, client_id: str, redirect_uri: str) -> tuple[str, str, OAuthAttempt]:
        verifier = secrets.token_urlsafe(64)
        state = secrets.token_urlsafe(32)
        attempt = OAuthAttempt(
            nonce=secrets.token_urlsafe(32),
            code_verifier=verifier,
            expires_at=time.monotonic() + _AUTH_ATTEMPT_TTL_SECONDS,
        )
        challenge = base64.urlsafe_b64encode(
            hashlib.sha256(verifier.encode("ascii")).digest()
        ).rstrip(b"=").decode("ascii")
        parameters = urlencode({
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "prompt": "select_account",
            "state": state,
            "nonce": attempt.nonce,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        })
        with self._lock:
            self._purge_expired()
            if len(self._attempts) >= _MAX_PENDING_ATTEMPTS:
                raise GoogleOAuthError(
                    429, "OAUTH_BUSY", "Too many sign-in attempts are pending."
                )
            self._attempts[state] = attempt
        return f"{_GOOGLE_AUTHORIZATION_ENDPOINT}?{parameters}", state, attempt

    def consume_attempt(self, state: str | None, cookie_state: str | None) -> OAuthAttempt:
        if (
            not state
            or not cookie_state
            or not hmac.compare_digest(state, cookie_state)
        ):
            raise GoogleOAuthError(400, "OAUTH_STATE_INVALID", "The sign-in state is invalid.")
        with self._lock:
            self._purge_expired()
            attempt = self._attempts.pop(state, None)
            if attempt is None:
                raise GoogleOAuthError(
                    400, "OAUTH_STATE_EXPIRED", "The sign-in attempt expired or was already used."
                )
            return attempt

    def create_session(self, user: AuthUser) -> str:
        with self._lock:
            self._purge_expired()
            if len(self._sessions) >= _MAX_AUTH_SESSIONS:
                raise GoogleOAuthError(
                    503, "AUTH_SESSION_LIMIT", "The sign-in service is temporarily unavailable."
                )
            token = secrets.token_urlsafe(32)
            self._sessions[token] = (
                user,
                time.monotonic() + self.session_ttl_seconds,
            )
            return token

    def get_user(self, token: str | None, *, renew: bool = False) -> AuthUser | None:
        if not token:
            return None
        with self._lock:
            session = self._sessions.get(token)
            if session is None:
                return None
            user, expires_at = session
            if expires_at <= time.monotonic():
                del self._sessions[token]
                return None
            if renew:
                self._sessions[token] = (
                    user,
                    time.monotonic() + self.session_ttl_seconds,
                )
            return user

    def revoke_session(self, token: str | None) -> None:
        if token:
            with self._lock:
                self._sessions.pop(token, None)

    def clear(self) -> None:
        with self._lock:
            self._attempts.clear()
            self._sessions.clear()

    def start_cleanup(self) -> None:
        with self._lock:
            if self._cleanup_thread is not None and self._cleanup_thread.is_alive():
                return
            self._cleanup_event = threading.Event()
            self._cleanup_thread = threading.Thread(
                target=self._cleanup_loop,
                args=(self._cleanup_event,),
                name="google-auth-expiry",
                daemon=True,
            )
            self._cleanup_thread.start()

    def stop_cleanup(self) -> None:
        with self._lock:
            event = self._cleanup_event
            thread = self._cleanup_thread
            self._cleanup_event = None
            self._cleanup_thread = None
        if event is not None:
            event.set()
        if thread is not None:
            thread.join(timeout=2)

    def _cleanup_loop(self, event: threading.Event) -> None:
        while not event.wait(1):
            with self._lock:
                self._purge_expired()

    def _purge_expired(self) -> None:
        now = time.monotonic()
        self._attempts = {
            state: attempt
            for state, attempt in self._attempts.items()
            if attempt.expires_at > now
        }
        self._sessions = {
            token: session
            for token, session in self._sessions.items()
            if session[1] > now
        }
