"""HMAC-signed bearer token authentication and bounded rate limiting for YEARLY API routes."""

from __future__ import annotations

import base64
from collections import defaultdict
import hashlib
import hmac
import json
import threading
import time
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from app.config import settings

bearer_scheme = HTTPBearer(auto_error=False)
TOKEN_TTL_SECONDS = 60 * 60 * 24  # 24 hours
_LOGIN_WINDOW_SECONDS = 60
_MAX_FAILED_LOGINS = 15
_MAX_TRACKED_IPS = 1000
_failed_login_attempts: dict[str, list[float]] = defaultdict(list)
_rate_lock = threading.Lock()


def _prune_stale_entries(now: float) -> None:
    """Evict expired IP buckets so the rate-limit table stays strictly bounded."""
    stale_ips = [
        ip
        for ip, timestamps in _failed_login_attempts.items()
        if not timestamps or (now - timestamps[-1]) >= _LOGIN_WINDOW_SECONDS
    ]
    for ip in stale_ips:
        del _failed_login_attempts[ip]

    # Hard cap in case of high-cardinality IP flood
    if len(_failed_login_attempts) >= _MAX_TRACKED_IPS:
        oldest_ip = min(
            _failed_login_attempts,
            key=lambda k: _failed_login_attempts[k][-1] if _failed_login_attempts[k] else 0.0,
        )
        del _failed_login_attempts[oldest_ip]


def check_login_rate_limit(client_ip: str) -> None:
    """Reject excessive failed login attempts within a 60s sliding window."""
    now = time.time()
    with _rate_lock:
        recent = [ts for ts in _failed_login_attempts.get(client_ip, []) if now - ts < _LOGIN_WINDOW_SECONDS]
        if recent:
            _failed_login_attempts[client_ip] = recent
        else:
            _failed_login_attempts.pop(client_ip, None)

        if len(recent) >= _MAX_FAILED_LOGINS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many failed login attempts. Please wait 60 seconds and try again.",
            )


def record_failed_login(client_ip: str) -> None:
    now = time.time()
    with _rate_lock:
        if client_ip not in _failed_login_attempts:
            _prune_stale_entries(now)
        _failed_login_attempts[client_ip].append(now)


def clear_login_failures(client_ip: str) -> None:
    with _rate_lock:
        _failed_login_attempts.pop(client_ip, None)


class LoginRequest(BaseModel):
    username: str
    password: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str


def _b64_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64_decode(raw: str) -> bytes:
    padding = "=" * (-len(raw) % 4)
    return base64.urlsafe_b64decode(raw + padding)


def authenticate_user(username: str, password: str) -> bool:
    """Validate credentials using constant-time comparison."""
    user_ok = hmac.compare_digest(username.strip(), settings.login_username)
    pass_ok = hmac.compare_digest(password, settings.login_password)
    return user_ok and pass_ok


def create_access_token(username: str) -> str:
    """Create a signed HMAC-SHA256 token containing username and expiry."""
    payload = {
        "sub": username,
        "exp": int(time.time()) + TOKEN_TTL_SECONDS,
    }
    payload_b64 = _b64_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(
        settings.auth_secret.encode("utf-8"),
        payload_b64.encode("ascii"),
        hashlib.sha256,
    ).digest()
    return f"{payload_b64}.{_b64_encode(sig)}"


def verify_access_token(token: str) -> Optional[str]:
    """Verify signature and expiration; return username if valid else None."""
    try:
        payload_b64, sig_b64 = token.split(".", 1)
    except ValueError:
        return None

    expected_sig = hmac.new(
        settings.auth_secret.encode("utf-8"),
        payload_b64.encode("ascii"),
        hashlib.sha256,
    ).digest()
    try:
        provided_sig = _b64_decode(sig_b64)
    except Exception:
        return None

    if not hmac.compare_digest(expected_sig, provided_sig):
        return None

    try:
        payload = json.loads(_b64_decode(payload_b64).decode("utf-8"))
    except Exception:
        return None

    if int(payload.get("exp", 0)) < int(time.time()):
        return None

    sub = payload.get("sub")
    return str(sub) if sub else None


def require_auth(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> str:
    """FastAPI dependency enforcing valid bearer token authentication."""
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Sign in with demo credentials (admin / admin).",
        )
    username = verify_access_token(credentials.credentials)
    if not username:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token. Please sign in again.",
        )
    return username
