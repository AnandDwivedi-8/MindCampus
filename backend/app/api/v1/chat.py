from importlib import import_module

try:
    fastapi = import_module("fastapi")
    APIRouter = fastapi.APIRouter
    Depends = fastapi.Depends
    HTTPException = fastapi.HTTPException
    Query = fastapi.Query
    status = fastapi.status
except ImportError as err:
    raise RuntimeError(
        "FastAPI is required to run the chat API. Install it with 'pip install fastapi'."
    ) from err

try:
    pydantic = import_module("pydantic")
    BaseModel = pydantic.BaseModel
    Field = pydantic.Field
except ImportError as err:
    raise RuntimeError(
        "Pydantic is required to run the chat API. Install it with 'pip install pydantic'."
    ) from err

from app.services.ai_engine import AIEngine
from app.services.crisis_detector import CrisisDetector
from app.services.sentiment_engine import SentimentEngine
from app.api.v1.auth import get_current_user
from app.core.database import get_db
from app.models.models import ChatMessage, User
from sqlalchemy.orm import Session

router = APIRouter(prefix="/api/v1/chat", tags=["chat"])

crisis_detector = CrisisDetector()
sentiment_engine = SentimentEngine()
ai_engine = AIEngine()
MAX_CONTEXT_MESSAGES = 6
MAX_CONTEXT_CHARS = 3000


class ChatMessageRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)


def _save_exchange(
    db: Session,
    user: User,
    user_message: str,
    assistant_message: str,
    emotion: str,
    crisis_detected: bool,
) -> None:
    db.add_all(
        [
            ChatMessage(
                user_id=user.id,
                sender="user",
                content=user_message,
                emotion=emotion,
                crisis_detected=crisis_detected,
            ),
            ChatMessage(
                user_id=user.id,
                sender="ai",
                content=assistant_message,
                emotion=emotion,
                crisis_detected=crisis_detected,
            ),
        ]
    )
    db.commit()


def _recent_context(db: Session, user: User) -> list[tuple[str, str]]:
    messages = (
        db.query(ChatMessage.sender, ChatMessage.content)
        .filter(ChatMessage.user_id == user.id)
        .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
        .limit(MAX_CONTEXT_MESSAGES)
        .all()
    )
    context: list[tuple[str, str]] = []
    total_chars = 0
    for sender, content in reversed(messages):
        remaining = MAX_CONTEXT_CHARS - total_chars
        if remaining <= 0:
            break
        clipped_content = content[:remaining]
        context.append((sender, clipped_content))
        total_chars += len(clipped_content)
    return context


@router.get("/history")
def chat_history(
    limit: int = Query(default=100, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    messages = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id)
        .order_by(ChatMessage.created_at.asc(), ChatMessage.id.asc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [
        {
            "id": message.id,
            "sender": message.sender,
            "text": message.content,
            "emotion": message.emotion,
            "crisis_detected": message.crisis_detected,
            "created_at": message.created_at,
        }
        for message in messages
    ]


@router.delete("/history")
def clear_chat_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, int | str]:
    deleted_count = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id)
        .delete(synchronize_session=False)
    )
    db.commit()
    return {
        "message": "Chat history deleted.",
        "deleted_count": deleted_count,
    }


@router.post("/message")
async def chat_message(
    payload: ChatMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    try:
        message = payload.message.strip()
        if not message:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Message cannot be empty.",
            )

        # 1. Safe Crisis Detection
        try:
            crisis_result = crisis_detector.detect_crisis(message)
            if isinstance(crisis_result, dict) and crisis_result.get("is_crisis"):
                response = (
                    "I’m really glad you told me. Your safety matters more than this conversation. "
                    "Please use one of the emergency options now, and stay with a trusted person "
                    "until you are safe."
                )
                _save_exchange(db, current_user, message, response, "crisis", True)
                return {
                    "response": response,
                    "emotion": "crisis",
                    "crisis_detected": True,
                    "crisis_severity": crisis_result.get("severity", "elevated"),
                    "crisis_trigger": crisis_result.get("trigger"),
                    "emergency_data": crisis_result.get("resources", {}),
                }
        except Exception as err:
            print(f"[CHAT ROUTE] Crisis detector warning: {err}")

        # 2. Safe Emotion Detection with Fallback
        emotion = "neutral"
        try:
            sentiment_result = sentiment_engine.predict_emotion(message)
            if isinstance(sentiment_result, dict) and "emotion" in sentiment_result:
                emotion = sentiment_result["emotion"]
        except Exception as err:
            print(f"[CHAT ROUTE] Sentiment engine warning: {err}. Defaulting to 'neutral'.")

        # 3. Generate CBT Response
        response = await ai_engine.generate_cbt_response(
            message,
            emotion,
            _recent_context(db, current_user),
        )
        _save_exchange(db, current_user, message, response, emotion, False)

        return {
            "response": response,
            "emotion": emotion,
            "crisis_detected": False,
            "emergency_data": crisis_detector._resources(),
        }
    except HTTPException:
        raise
    except Exception as error:
        print(f"[CHAT ROUTE] Chat request failed: {error}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The wellness assistant is temporarily unavailable. Please try again shortly.",
        ) from error