from __future__ import annotations

import base64
import hashlib
import hmac
import json
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import HTTPException, status
from passlib.context import CryptContext

from app.core.config import settings


def _normalize_bcrypt_password(password: str) -> str:
    encoded = password.encode("utf-8")
    return encoded[:72].decode("utf-8", errors="ignore") if len(encoded) > 72 else password


def _encode_part(value: object) -> str:
    encoded = json.dumps(value, separators=(",", ":"), ensure_ascii=False).encode()
    return base64.urlsafe_b64encode(encoded).rstrip(b"=").decode()


def _decode_part(value: str) -> Any:
    padding = "=" * (-len(value) % 4)
    return json.loads(base64.urlsafe_b64decode(f"{value}{padding}"))


pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def get_password_hash(password: str) -> str:
    return pwd_context.hash(_normalize_bcrypt_password(password))


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(_normalize_bcrypt_password(plain_password), hashed_password)


def create_access_token(data: dict[str, Any], expires_delta: timedelta | None = None) -> str:
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    header = _encode_part({"alg": settings.ALGORITHM, "typ": "JWT"})
    payload = _encode_part({**data, "exp": int(expire.timestamp())})
    signing_input = f"{header}.{payload}".encode()
    signature = hmac.new(
        settings.JWT_SECRET.encode(),
        signing_input,
        hashlib.sha256,
    ).digest()
    encoded_signature = base64.urlsafe_b64encode(signature).rstrip(b"=").decode()
    return f"{header}.{payload}.{encoded_signature}"


def decode_access_token(token: str) -> dict[str, Any]:
    try:
        header, payload, encoded_signature = token.split(".")
        if _decode_part(header).get("alg") != settings.ALGORITHM:
            raise ValueError("Unsupported JWT algorithm")
        signing_input = f"{header}.{payload}".encode()
        expected_signature = hmac.new(
            settings.JWT_SECRET.encode(),
            signing_input,
            hashlib.sha256,
        ).digest()
        actual_signature = base64.urlsafe_b64decode(
            f"{encoded_signature}{'=' * (-len(encoded_signature) % 4)}"
        )
        if not hmac.compare_digest(actual_signature, expected_signature):
            raise ValueError("Invalid JWT signature")
        decoded_payload = _decode_part(payload)
        if int(decoded_payload["exp"]) <= int(datetime.now(timezone.utc).timestamp()):
            raise ValueError("Expired JWT")
        return decoded_payload
    except (KeyError, TypeError, ValueError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
