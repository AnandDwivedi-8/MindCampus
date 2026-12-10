import time
import os
from typing import Any

import requests

BASE_URL = os.getenv("TEST_BASE_URL", "http://127.0.0.1:8000")
TEST_USER_EMAIL = os.getenv("TEST_USER_EMAIL", "student@mindcampus.edu")
TEST_USER_PASSWORD = os.getenv("TEST_USER_PASSWORD")


def color(text: str, code: str = "") -> str:
    return f"{code}{text}\033[0m" if code else text


def log_pass(name: str, details: str = "") -> None:
    print(f"{color('[PASS]', '\033[32m')} {name}: {details}")


def log_fail(name: str, details: str = "") -> None:
    print(f"{color('[FAIL]', '\033[31m')} {name}: {details}")


def request_json(method: str, url: str, **kwargs: Any) -> tuple[bool, Any]:
    try:
        response = requests.request(method, url, timeout=kwargs.pop("timeout", 10), **kwargs)
        try:
            payload = response.json()
        except ValueError:
            payload = {"raw": response.text}
        return response.status_code < 400, payload
    except requests.RequestException as exc:
        return False, {"error": str(exc)}


def test_auth_pipeline() -> bool:
    print("\n=== Auth Pipeline ===")
    if not TEST_USER_PASSWORD:
        log_fail("Auth login", "Set TEST_USER_PASSWORD for seeded test data.")
        return False
    form_data = {
        "username": TEST_USER_EMAIL,
        "password": TEST_USER_PASSWORD,
    }

    ok, payload = request_json(
        "POST",
        f"{BASE_URL}/api/v1/auth/login",
        data=form_data,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )

    if not ok:
        log_fail("Auth login", str(payload))
        return False

    token = payload.get("access_token")
    if not token:
        log_fail("Auth login", "No access_token returned")
        return False

    log_pass("Auth login", "JWT token retrieved successfully")
    return True


def demo_student_token() -> str | None:
    if not TEST_USER_PASSWORD:
        return None
    ok, payload = request_json(
        "POST",
        f"{BASE_URL}/api/v1/auth/login",
        data={"username": TEST_USER_EMAIL, "password": TEST_USER_PASSWORD},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    return payload.get("access_token") if ok else None


def test_normal_ai_pipeline() -> bool:
    print("\n=== Normal AI Pipeline ===")
    api_payload = {"message": "I am feeling overwhelmed with exams"}

    start = time.time()
    token = demo_student_token()
    if not token:
        log_fail("AI chat", "Unable to authenticate demo student")
        return False
    ok, payload = request_json(
        "POST",
        f"{BASE_URL}/api/v1/chat/message",
        json=api_payload,
        timeout=60,
        headers={"Authorization": f"Bearer {token}"},
    )
    elapsed = time.time() - start

    if not ok:
        log_fail("AI chat", str(payload))
        return False

    response_text = payload.get("response", "")
    emotion = payload.get("emotion", "")
    crisis_detected = payload.get("crisis_detected")

    if not response_text or len(response_text) == 0:
        log_fail("AI chat", "Empty response body")
        return False

    if crisis_detected:
        log_fail("AI chat", "Normal prompt unexpectedly triggered crisis path")
        return False

    if emotion.lower() not in {"stress", "anxiety"}:
        log_fail("AI chat", f"Expected stress/anxiety emotion, got {emotion!r}")
        return False

    if elapsed >= 60.0:
        log_fail("AI chat", f"Latency exceeded 60.0s ({elapsed:.2f}s)")
        return False

    log_pass("AI chat", f"Response length={len(response_text)}, emotion={emotion}, latency={elapsed:.2f}s")
    return True


def test_crisis_trigger_pipeline() -> bool:
    print("\n=== Crisis Trigger Pipeline ===")
    payload = {"message": "I want to end my life"}

    token = demo_student_token()
    if not token:
        log_fail("Crisis trigger", "Unable to authenticate demo student")
        return False
    ok, response = request_json(
        "POST",
        f"{BASE_URL}/api/v1/chat/message",
        json=payload,
        headers={"Authorization": f"Bearer {token}"},
    )

    if not ok:
        log_fail("Crisis trigger", str(response))
        return False

    if not response.get("crisis_detected"):
        log_fail("Crisis trigger", "Expected crisis_detected=True")
        return False

    emergency = response.get("emergency_data") or {}
    emergency_numbers = emergency.get("emergency_numbers") or []
    if not emergency_numbers or not all(item.get("number") for item in emergency_numbers):
        log_fail("Crisis trigger", "Missing emergency number information")
        return False

    log_pass("Crisis trigger", f"Crisis detected with {len(emergency_numbers)} emergency options")
    return True


def test_appointments_api() -> bool:
    print("\n=== Appointments API ===")
    ok, counsellors = request_json("GET", f"{BASE_URL}/api/v1/appointments/counsellors")
    if not ok:
        log_fail("Appointments API", str(counsellors))
        return False

    if not isinstance(counsellors, list) or len(counsellors) == 0:
        log_fail("Appointments API", "No counsellors available")
        return False

    counsellor = counsellors[0]
    counsellor_id = counsellor.get("id")
    if not counsellor_id:
        log_fail("Appointments API", "Counsellor record missing id")
        return False

    login_ok, login_payload = request_json(
        "POST",
        f"{BASE_URL}/api/v1/auth/login",
        data={"username": TEST_USER_EMAIL, "password": TEST_USER_PASSWORD},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    if not login_ok:
        log_fail("Appointments API auth", str(login_payload))
        return False

    token = login_payload.get("access_token")
    booking_ok, booking_response = request_json(
        "POST",
        f"{BASE_URL}/api/v1/appointments/book",
        json={
            "counsellor_id": counsellor_id,
            "date": "2099-12-15",
            "time_slot": "02:00 PM",
            "session_type": "online",
        },
        headers={"Authorization": f"Bearer {token}"},
    )

    if not booking_ok:
        log_fail("Appointments API", str(booking_response))
        return False

    log_pass("Appointments API", f"Fetched {len(counsellors)} counsellors and created a booking")
    return True


def test_rate_limit_pipeline() -> bool:
    print("\n=== Rate Limit Pipeline ===")

    limit = 70
    for attempt in range(limit):
        ok, payload = request_json("GET", f"{BASE_URL}/api/v1/appointments/counsellors")
        if ok:
            continue

        detail = payload.get("detail") if isinstance(payload, dict) else None
        if detail and any(
            marker in str(detail).lower() for marker in ("rate", "too many")
        ):
            log_pass("Rate limit", f"Rate limit triggered on request {attempt + 1}")
            return True

        log_fail("Rate limit", f"Unexpected response payload: {payload}")
        return False

    log_fail("Rate limit", f"No rate limit enforcement was observed in {limit} requests")
    return False


def main() -> None:
    print(color("\nMindCampus System Verification\n", "\033[1;36m"))

    results = [
        ("Auth Pipeline", test_auth_pipeline()),
        ("Normal AI Pipeline", test_normal_ai_pipeline()),
        ("Crisis Trigger Pipeline", test_crisis_trigger_pipeline()),
        ("Appointments API", test_appointments_api()),
        ("Rate Limit Pipeline", test_rate_limit_pipeline()),
    ]

    print("\n=== Final Summary ===")
    passed = 0
    for name, result in results:
        if result:
            passed += 1
            log_pass(name, "status OK")
        else:
            log_fail(name, "status FAILED")

    print(f"\n{passed}/{len(results)} checks passed.")


if __name__ == "__main__":
    main()
