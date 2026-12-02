from __future__ import annotations

import base64
import hashlib
import time
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.api.routers import auth as auth_router
from app.main import app
from app.services.google_oauth import (
    AuthUser,
    GoogleOAuthError,
    GoogleOAuthStore,
)
from app.services.pdf_workflow import PDFWorkflowError
from app.services.runtime import pdf_sessions

_ORIGIN = "http://localhost:5173"


def test_google_login_requires_configured_credentials(monkeypatch):
    monkeypatch.setattr(auth_router.settings, "google_client_id", None)
    monkeypatch.setattr(auth_router.settings, "google_client_secret", None)
    monkeypatch.setattr(auth_router.settings, "google_oauth_redirect_uri", None)

    with TestClient(app, headers={"Origin": _ORIGIN}) as client:
        response = client.get("/api/v1/auth/google/login")

    assert response.status_code == 503


def test_oauth_state_is_bound_once_and_pkce_is_s256():
    store = GoogleOAuthStore()
    authorization_url, state, attempt = store.begin(
        "client-id",
        "https://app.example.test/api/v1/auth/google/callback",
    )
    query = parse_qs(urlparse(authorization_url).query)
    expected_challenge = (
        base64.urlsafe_b64encode(hashlib.sha256(attempt.code_verifier.encode("ascii")).digest())
        .rstrip(b"=")
        .decode("ascii")
    )

    assert query["state"] == [state]
    assert query["nonce"] == [attempt.nonce]
    assert query["code_challenge"] == [expected_challenge]
    assert query["code_challenge_method"] == ["S256"]
    with pytest.raises(GoogleOAuthError, match="state is invalid"):
        store.consume_attempt(state, "wrong-state")
    assert store.consume_attempt(state, state) == attempt
    with pytest.raises(GoogleOAuthError, match="already used"):
        store.consume_attempt(state, state)


def test_google_callback_verifies_nonce_sets_http_only_cookie_and_logout_clears_user_data(
    monkeypatch,
):
    monkeypatch.setattr(auth_router.settings, "google_client_id", "client-id")
    monkeypatch.setattr(
        auth_router.settings,
        "google_client_secret",
        SecretStr("client-secret"),
    )
    monkeypatch.setattr(
        auth_router.settings,
        "google_oauth_redirect_uri",
        "http://localhost:8000/api/v1/auth/google/callback",
    )
    monkeypatch.setattr(auth_router.settings, "auth_cookie_secure", False)

    async def exchange(code, verifier):
        assert code == "authorization-code"
        assert verifier
        return "mock-google-id-token"

    monkeypatch.setattr(auth_router, "_exchange_code_for_id_token", exchange)
    claims: dict[str, object] = {}
    monkeypatch.setattr(auth_router, "_verify_google_id_token", lambda _: claims)

    with TestClient(app, headers={"Origin": _ORIGIN}) as client:
        login = client.get("/api/v1/auth/google/login", follow_redirects=False)
        params = parse_qs(urlparse(login.headers["location"]).query)
        state = params["state"][0]
        attempt = auth_router.auth_store._attempts[state]
        claims.update(
            {
                "sub": "google-user-123",
                "email": "student@example.test",
                "email_verified": True,
                "name": "Student",
                "nonce": attempt.nonce,
            }
        )

        callback = client.get(
            "/api/v1/auth/google/callback",
            params={"code": "authorization-code", "state": state},
            follow_redirects=False,
        )
        assert callback.status_code == 303
        assert "httponly" in callback.headers["set-cookie"].lower()
        assert "samesite=lax" in callback.headers["set-cookie"].lower()
        user_session = client.get("/api/v1/auth/me").json()
        assert user_session["authenticated"] is True
        assert user_session["user"]["email"] == "student@example.test"

        owned_pdf_session = pdf_sessions.create(
            "private.pdf",
            [],
            {"warnings": []},
            owner_id="google-user-123",
        )
        logout = client.post("/api/v1/auth/logout")
        assert logout.status_code == 200
        assert client.get("/api/v1/auth/me").json()["authenticated"] is False
        with pytest.raises(PDFWorkflowError):
            pdf_sessions.get(owned_pdf_session.session_id, owner_id="google-user-123")


def test_invalid_nonce_is_rejected(monkeypatch):
    monkeypatch.setattr(auth_router.settings, "google_client_id", "client-id")
    monkeypatch.setattr(
        auth_router.settings,
        "google_client_secret",
        SecretStr("client-secret"),
    )
    monkeypatch.setattr(
        auth_router.settings,
        "google_oauth_redirect_uri",
        "http://localhost:8000/api/v1/auth/google/callback",
    )

    async def exchange(_code, _verifier):
        return "mock-google-id-token"

    monkeypatch.setattr(auth_router, "_exchange_code_for_id_token", exchange)
    monkeypatch.setattr(
        auth_router,
        "_verify_google_id_token",
        lambda _: {
            "sub": "google-user-123",
            "email": "student@example.test",
            "email_verified": True,
            "nonce": "incorrect-nonce",
        },
    )

    with TestClient(app, headers={"Origin": _ORIGIN}) as client:
        login = client.get("/api/v1/auth/google/login", follow_redirects=False)
        state = parse_qs(urlparse(login.headers["location"]).query)["state"][0]
        callback = client.get(
            "/api/v1/auth/google/callback",
            params={"code": "authorization-code", "state": state},
            follow_redirects=False,
        )

    assert callback.status_code == 401


def test_auth_sessions_expire_and_revoke():
    store = GoogleOAuthStore(session_ttl_seconds=60)
    user = AuthUser("google-sub", "student@example.test")
    token = store.create_session(user)
    assert store.get_user(token) == user

    store._sessions[token] = (user, time.monotonic() - 1)
    assert store.get_user(token) is None

    second_token = store.create_session(user)
    store.revoke_session(second_token)
    assert store.get_user(second_token) is None
