from __future__ import annotations

from collections import defaultdict, deque
from pathlib import Path
from time import monotonic
import re
from time import time

from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette import status

from app.api.v1.appointments import router as appointments_router
from app.api.v1.auth import router as auth_router
from app.api.v1.chat import router as chat_router
from app.api.v1.community import router as community_router
from app.api.v1.resources import router as resources_router
from app.core.database import Base, engine
from app.core.database import SessionLocal
from app.core.config import settings
from app.models.models import Appointment, AppointmentStatus, SessionType, User

RATE_LIMIT_WINDOW_SECONDS = 60
RATE_LIMIT_MAX_REQUESTS = 60
AUTH_RATE_LIMIT_MAX_REQUESTS = 30
MAX_SIGNALING_MESSAGE_CHARS = 2000
SESSION_ROOM_PATTERN = re.compile(r"^session-(\d+)$")

app = FastAPI(title=settings.PROJECT_NAME, version="1.0.0")

app.state.rate_limit_buckets = defaultdict(deque)
app.state.signaling_rooms = defaultdict(set)
app.state.websocket_tickets = {}


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(self), microphone=(self), display-capture=(self)"
    if settings.ENVIRONMENT.lower() == "production":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    client_ip = request.client.host if request.client else "unknown"
    path = request.url.path

    if request.method == "OPTIONS" or not path.startswith("/api/v1/"):
        return await call_next(request)

    if path.startswith("/api/v1/auth/login"):
        bucket_key = f"{client_ip}:auth"
        bucket_limit = AUTH_RATE_LIMIT_MAX_REQUESTS
    else:
        bucket_key = f"{client_ip}:api"
        bucket_limit = RATE_LIMIT_MAX_REQUESTS

    now = monotonic()
    bucket = app.state.rate_limit_buckets[bucket_key]
    while bucket and now - bucket[0] > RATE_LIMIT_WINDOW_SECONDS:
        bucket.popleft()

    if len(bucket) >= bucket_limit:
        return JSONResponse(
            status_code=429,
            content={"detail": "Too many requests. Please wait a moment and try again."},
        )

    bucket.append(now)
    return await call_next(request)


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup_event() -> None:
    Base.metadata.create_all(bind=engine)


app.include_router(auth_router)
app.include_router(chat_router)
app.include_router(appointments_router)
app.include_router(community_router)
app.include_router(resources_router)

@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.websocket("/ws/signaling/{room_id}")
async def websocket_signaling(websocket: WebSocket, room_id: str) -> None:
    match = SESSION_ROOM_PATTERN.fullmatch(room_id)
    ticket = websocket.query_params.get("ticket")
    ticket_data = app.state.websocket_tickets.pop(ticket, None) if ticket else None
    if (
        not match
        or not ticket_data
        or ticket_data["expires_at"] < time()
        or ticket_data["room_id"] != room_id
    ):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    db = SessionLocal()
    try:
        user_id = ticket_data["user_id"]
        if not isinstance(user_id, int):
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return

        user = db.query(User).filter(User.id == user_id).first()
        appointment = db.query(Appointment).filter(
            Appointment.id == int(match.group(1)),
            Appointment.status == AppointmentStatus.SCHEDULED,
        ).first()
        if not user or not appointment or user.id not in {
            appointment.student_id,
            appointment.counsellor_id,
        } or appointment.session_type != SessionType.ONLINE:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return

        await websocket.accept()
    except HTTPException:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return
    finally:
        db.close()

    room = app.state.signaling_rooms[room_id]
    if len(room) >= 2:
        await websocket.close(code=status.WS_1013_TRY_AGAIN_LATER)
        return
    room.add(websocket)
    try:
        while True:
            message = await websocket.receive_text()
            if len(message) > MAX_SIGNALING_MESSAGE_CHARS:
                await websocket.close(code=status.WS_1009_MESSAGE_TOO_BIG)
                break
            disconnected = []
            for peer in room:
                if peer is websocket:
                    continue
                try:
                    await peer.send_text(message)
                except Exception:
                    disconnected.append(peer)
            for peer in disconnected:
                room.discard(peer)
    except WebSocketDisconnect:
        room.discard(websocket)
        if not room:
            app.state.signaling_rooms.pop(room_id, None)


FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if (FRONTEND_DIST / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")


@app.get("/{full_path:path}", include_in_schema=False)
def frontend_fallback(full_path: str) -> FileResponse:
    requested_file = (FRONTEND_DIST / full_path).resolve()
    try:
        requested_file.relative_to(FRONTEND_DIST.resolve())
    except ValueError:
        raise HTTPException(status_code=404, detail="Frontend asset not found")
    if full_path and requested_file.is_file():
        return FileResponse(requested_file)
    index_file = FRONTEND_DIST / "index.html"
    if index_file.is_file():
        return FileResponse(index_file)
    raise HTTPException(status_code=404, detail="Frontend build not found")
