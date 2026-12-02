from __future__ import annotations

import hmac
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import RedirectResponse
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2 import id_token

from app.core.config import settings
from app.services.google_oauth import (
    AuthUser,
    GoogleOAuthError,
    GoogleOAuthStore,
)
from app.services.runtime import pdf_sessions

router = APIRouter(prefix="/auth", tags=["authentication"])
auth_store = GoogleOAuthStore(settings.auth_session_ttl_seconds)
_GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token"
_SESSION_COOKIE = "schemeguide_session"
_STATE_COOKIE = "schemeguide_oauth_state"


def _google_configured() -> bool:
    client_secret = settings.google_client_secret
    return bool(
        settings.google_client_id
        and client_secret
        and client_secret.get_secret_value()
        and settings.google_oauth_redirect_uri
    )


def _secure_cookie() -> bool:
    return settings.auth_cookie_secure or settings.app_env.casefold() in {
        "prod",
        "production",
    }


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        _SESSION_COOKIE,
        token,
        max_age=settings.auth_session_ttl_seconds,
        httponly=True,
        secure=_secure_cookie(),
        samesite="lax",
        path=settings.api_v1_prefix,
    )


def _raise_oauth_error(error: GoogleOAuthError) -> None:
    raise HTTPException(
        status_code=error.status_code,
        detail={"code": error.code, "message": error.message},
    ) from error


def get_current_user(request: Request, response: Response) -> AuthUser:
    require_same_origin(request)
    token = request.cookies.get(_SESSION_COOKIE)
    user = auth_store.get_user(token, renew=True)
    if user is None:
        raise HTTPException(status_code=401, detail="Sign in with Google to continue.")
    if token is not None:
        _set_session_cookie(response, token)
    return user


def require_same_origin(request: Request) -> None:
    if request.method not in {"GET", "HEAD", "OPTIONS"}:
        origin = request.headers.get("origin")
        if origin != settings.frontend_origin:
            raise HTTPException(status_code=403, detail="Request origin validation failed.")


@router.get("/google/login")
def google_login() -> RedirectResponse:
    if not _google_configured():
        raise HTTPException(
            status_code=503,
            detail="Google sign-in is not configured. Set the Google OAuth environment values.",
        )
    try:
        authorization_url, state, _ = auth_store.begin(
            settings.google_client_id,
            settings.google_oauth_redirect_uri,
        )
    except GoogleOAuthError as error:
        _raise_oauth_error(error)
    response = RedirectResponse(authorization_url, status_code=302)
    response.set_cookie(
        _STATE_COOKIE,
        state,
        max_age=600,
        httponly=True,
        secure=_secure_cookie(),
        samesite="lax",
        path=f"{settings.api_v1_prefix}/auth/google/callback",
    )
    return response


@router.get("/google/callback")
async def google_callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
) -> RedirectResponse:
    if not _google_configured():
        raise HTTPException(status_code=503, detail="Google sign-in is not configured.")
    try:
        attempt = auth_store.consume_attempt(
            state,
            request.cookies.get(_STATE_COOKIE),
        )
    except GoogleOAuthError as oauth_error:
        _raise_oauth_error(oauth_error)
    if error:
        raise HTTPException(status_code=400, detail="Google sign-in was cancelled.")
    if not code:
        raise HTTPException(status_code=400, detail="Google did not return an authorization code.")

    try:
        encoded_id_token = await _exchange_code_for_id_token(code, attempt.code_verifier)
        claims = await run_in_threadpool(_verify_google_id_token, encoded_id_token)
    except HTTPException:
        raise
    except (GoogleAuthError, ValueError) as exc:
        raise HTTPException(
            status_code=401,
            detail="Google identity could not be verified.",
        ) from exc

    token_nonce = claims.get("nonce")
    if (
        not isinstance(token_nonce, str)
        or not hmac.compare_digest(token_nonce, attempt.nonce)
    ):
        raise HTTPException(status_code=401, detail="Google identity nonce validation failed.")
    subject = claims.get("sub")
    email = claims.get("email")
    if (
        not isinstance(subject, str)
        or not subject
        or not isinstance(email, str)
        or not email
        or claims.get("email_verified") is not True
    ):
        raise HTTPException(
            status_code=401,
            detail="Google returned an incomplete or unverified profile.",
        )

    user = AuthUser(
        user_id=subject,
        email=email,
        name=claims.get("name") if isinstance(claims.get("name"), str) else None,
        picture=claims.get("picture") if isinstance(claims.get("picture"), str) else None,
    )
    try:
        session_token = auth_store.create_session(user)
    except GoogleOAuthError as oauth_error:
        _raise_oauth_error(oauth_error)

    redirect = RedirectResponse(settings.frontend_origin, status_code=303)
    _set_session_cookie(redirect, session_token)
    redirect.delete_cookie(
        _STATE_COOKIE,
        path=f"{settings.api_v1_prefix}/auth/google/callback",
    )
    return redirect


async def _exchange_code_for_id_token(code: str, verifier: str) -> str:
    client_secret = settings.google_client_secret
    if (
        client_secret is None
        or not client_secret.get_secret_value()
        or settings.google_client_id is None
        or settings.google_oauth_redirect_uri is None
    ):
        raise HTTPException(status_code=503, detail="Google sign-in is not configured.")
    async with httpx.AsyncClient(timeout=10) as client:
        try:
            response = await client.post(
                _GOOGLE_TOKEN_ENDPOINT,
                data={
                    "code": code,
                    "client_id": settings.google_client_id,
                    "client_secret": client_secret.get_secret_value(),
                    "redirect_uri": settings.google_oauth_redirect_uri,
                    "grant_type": "authorization_code",
                    "code_verifier": verifier,
                },
            )
            response.raise_for_status()
            payload: Any = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise HTTPException(
                status_code=502, detail="Google authorization could not be completed."
            ) from exc
    encoded_id_token = payload.get("id_token") if isinstance(payload, dict) else None
    if not isinstance(encoded_id_token, str) or not encoded_id_token:
        raise HTTPException(status_code=502, detail="Google did not return an identity token.")
    return encoded_id_token


def _verify_google_id_token(encoded_id_token: str) -> dict[str, Any]:
    if not settings.google_client_id:
        raise HTTPException(status_code=503, detail="Google sign-in is not configured.")
    return id_token.verify_oauth2_token(
        encoded_id_token,
        GoogleRequest(),
        audience=settings.google_client_id,
    )


@router.get("/me")
def current_session(request: Request, response: Response) -> dict[str, Any]:
    token = request.cookies.get(_SESSION_COOKIE)
    user = auth_store.get_user(token, renew=True)
    if token and user is None:
        response.delete_cookie(
            _SESSION_COOKIE,
            path=settings.api_v1_prefix,
            httponly=True,
            secure=_secure_cookie(),
            samesite="lax",
        )
    elif token and user is not None:
        _set_session_cookie(response, token)
    return {
        "authenticated": user is not None,
        "login_available": _google_configured(),
        "user": (
            {
                "user_id": user.user_id,
                "email": user.email,
                "name": user.name,
                "picture": user.picture,
            }
            if user is not None
            else None
        ),
    }


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    _: None = Depends(require_same_origin),
) -> dict[str, bool]:
    token = request.cookies.get(_SESSION_COOKIE)
    user = auth_store.get_user(token)
    if user is not None:
        pdf_sessions.delete_owner(user.user_id)
    auth_store.revoke_session(token)
    response.delete_cookie(
        _SESSION_COOKIE,
        path=settings.api_v1_prefix,
        httponly=True,
        secure=_secure_cookie(),
        samesite="lax",
    )
    return {"logged_out": True}
