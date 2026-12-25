from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.models import (
    AppointmentStatus,
    ResourceContentType,
    SessionType,
    UserRole,
)


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    full_name: str = Field(min_length=2, max_length=100)
    role: UserRole = UserRole.STUDENT
    specialization: str | None = Field(default=None, max_length=120)

    model_config = ConfigDict(from_attributes=True)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        normalized = " ".join(value.split())
        if len(normalized) < 2:
            raise ValueError("Full name must contain at least two characters.")
        return normalized


class UserResponse(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    role: UserRole
    specialization: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    email: str | None = None


class AppointmentCreate(BaseModel):
    student_id: int
    counsellor_id: int
    date: date
    time_slot: str
    status: AppointmentStatus = AppointmentStatus.SCHEDULED
    session_type: SessionType = SessionType.ONLINE

    model_config = ConfigDict(from_attributes=True)


class AppointmentResponse(BaseModel):
    id: int
    student_id: int
    counsellor_id: int
    date: date
    time_slot: str
    status: AppointmentStatus
    session_type: SessionType

    model_config = ConfigDict(from_attributes=True)


class CommunityPostCreate(BaseModel):
    author_id: int
    content: str
    mood_tag: str
    likes: int = 0

    model_config = ConfigDict(from_attributes=True)


class CommunityPostResponse(BaseModel):
    id: int
    author_id: int
    content: str
    mood_tag: str
    likes: int = 0
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ResourceResponse(BaseModel):
    id: int
    title: str
    description: str
    topic: str
    content_type: ResourceContentType
    url: str

    model_config = ConfigDict(from_attributes=True)