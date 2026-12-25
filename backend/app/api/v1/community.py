from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.core.database import get_db
from app.models.models import CommunityPost, CommunityPostLike, User

router = APIRouter(prefix="/api/v1/community", tags=["community"])
MOOD_TAGS = {"Reflection", "Exam Stress", "Recovery", "Overwhelmed", "Hopeful"}


@router.get("/posts")
def get_community_posts(
    limit: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    posts = (
        db.query(CommunityPost)
        .order_by(CommunityPost.created_at.desc())
        .limit(limit)
        .all()
    )
    post_ids = [post.id for post in posts]
    liked_post_ids = (
        {
            row.post_id
            for row in db.query(CommunityPostLike.post_id)
            .filter(
                CommunityPostLike.user_id == current_user.id,
                CommunityPostLike.post_id.in_(post_ids),
            )
            .all()
        }
        if post_ids
        else set()
    )
    return [
        {
            "id": post.id,
            "content": post.content,
            "mood_tag": post.mood_tag,
            "likes": post.likes,
            "liked_by_me": post.id in liked_post_ids,
            "is_mine": post.author_id == current_user.id,
            "created_at": post.created_at.isoformat(),
        }
        for post in posts
    ]


class CommunityPostCreateRequest(BaseModel):
    content: str = Field(min_length=1, max_length=2000)
    mood_tag: str = Field(min_length=1, max_length=40)

    @field_validator("content", "mood_tag")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()

    @field_validator("mood_tag")
    @classmethod
    def validate_mood_tag(cls, value: str) -> str:
        if value not in MOOD_TAGS:
            raise ValueError("Please select a supported mood tag.")
        return value


@router.post("/posts")
def create_community_post(
    payload: CommunityPostCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if not payload.content.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Content cannot be empty.",
        )

    post = CommunityPost(
        author_id=current_user.id,
        content=payload.content.strip(),
        mood_tag=payload.mood_tag.strip(),
        likes=0,
    )
    db.add(post)
    db.commit()
    db.refresh(post)

    return {
        "id": post.id,
        "content": post.content,
        "mood_tag": post.mood_tag,
        "likes": post.likes,
        "liked_by_me": False,
        "is_mine": True,
        "created_at": post.created_at.isoformat(),
    }


@router.delete("/posts/{post_id}")
def delete_community_post(
    post_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, int | str]:
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    if post.author_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own posts.",
        )
    db.delete(post)
    db.commit()
    return {"message": "Post deleted.", "id": post_id}


@router.post("/posts/{post_id}/like")
def like_community_post(
    post_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, int | bool]:
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    existing_like = db.query(CommunityPostLike).filter(
        CommunityPostLike.post_id == post_id,
        CommunityPostLike.user_id == current_user.id,
    ).first()
    if existing_like:
        db.delete(existing_like)
        post.likes = max(0, post.likes - 1)
        liked = False
    else:
        db.add(CommunityPostLike(post_id=post_id, user_id=current_user.id))
        post.likes += 1
        liked = True
    db.commit()
    return {"id": post_id, "likes": post.likes, "liked_by_me": liked}