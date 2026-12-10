from typing import Optional
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.models import Resource, ResourceContentType

router = APIRouter(prefix="/api/v1/resources", tags=["resources"])


@router.get("")
def get_resources(
    topic: Optional[str] = Query(default=None, max_length=80),
    content_type: Optional[str] = Query(default=None, max_length=20),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[dict]:
    query = db.query(Resource)

    if topic:
        query = query.filter(Resource.topic.ilike(f"%{topic}%"))
    if content_type:
        try:
            enum_type = ResourceContentType(content_type.lower())
            query = query.filter(Resource.content_type == enum_type)
        except ValueError:
            query = query.filter(False)

    resources = query.order_by(Resource.id.asc()).limit(limit).all()
    return [
        {
            "id": resource.id,
            "title": resource.title,
            "description": resource.description,
            "topic": resource.topic,
            "content_type": resource.content_type.value,
            "url": resource.url
            if urlparse(resource.url).scheme in {"http", "https"}
            and bool(urlparse(resource.url).netloc)
            else None,
        }
        for resource in resources
    ]
