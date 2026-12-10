from __future__ import annotations

from datetime import date, datetime, timedelta
import os

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine
from app.core.security import get_password_hash
from app.models.models import (
    Appointment,
    AppointmentStatus,
    CommunityPost,
    ChatMessage,
    Resource,
    ResourceContentType,
    SessionType,
    User,
    UserRole,
)


def reset_database() -> None:
    Base.metadata.create_all(bind=engine)
    with engine.begin() as connection:
        connection.execute(text("DELETE FROM appointments"))
        connection.execute(text("DELETE FROM community_posts"))
        connection.execute(text("DELETE FROM community_post_likes"))
        connection.execute(text("DELETE FROM resources"))
        connection.execute(text("DELETE FROM chat_messages"))
        connection.execute(text("DELETE FROM users"))
    print("[seed] Database tables cleared and identities reset.")


def seed_users(db: Session) -> dict[str, User]:
    student_password = os.getenv("SEED_STUDENT_PASSWORD")
    counsellor_password = os.getenv("SEED_COUNSELLOR_PASSWORD")
    if not student_password or not counsellor_password:
        raise RuntimeError(
            "Set SEED_STUDENT_PASSWORD and SEED_COUNSELLOR_PASSWORD before running the seed script."
        )
    student = User(
        email="student@mindcampus.edu",
        hashed_password=get_password_hash(student_password),
        full_name="Student",
        role=UserRole.STUDENT,
        specialization=None,
    )
    counsellor = User(
        email="counsellor@mindcampus.edu",
        hashed_password=get_password_hash(counsellor_password),
        full_name="Dr. Priya Sharma",
        role=UserRole.COUNSELLOR,
        specialization="Anxiety & Academic Burnout",
    )

    db.add_all([student, counsellor])
    db.commit()
    db.refresh(student)
    db.refresh(counsellor)

    print("[seed] Demo users created.")
    return {"student": student, "counsellor": counsellor}


def seed_resources(db: Session) -> None:
    resources = [
        Resource(
            title="Student stress: self-help tips",
            description="NHS guidance on exam pressure, deadlines, changes, and practical ways students can manage stress.",
            topic="Anxiety",
            content_type=ResourceContentType.ARTICLE,
            url="https://www.nhs.uk/mental-health/children-and-young-adults/help-for-teenagers-young-adults-and-students/student-stress-self-help-tips/",
        ),
        Resource(
            title="Anxiety disorders",
            description="NIMH information about anxiety symptoms, treatment, and when to seek professional support.",
            topic="Anxiety",
            content_type=ResourceContentType.ARTICLE,
            url="https://www.nimh.nih.gov/health/topics/anxiety-disorders",
        ),
        Resource(
            title="Stress",
            description="NIMH educational information about stress, common signs, and healthy coping approaches.",
            topic="Burnout",
            content_type=ResourceContentType.ARTICLE,
            url="https://www.nimh.nih.gov/health/publications/so-stressed-out-fact-sheet",
        ),
        Resource(
            title="Sleep and tiredness",
            description="NHS advice about sleep, tiredness, and habits that can support better rest.",
            topic="Sleep",
            content_type=ResourceContentType.ARTICLE,
            url="https://www.nhs.uk/live-well/sleep-and-tiredness/",
        ),
        Resource(
            title="Student mental health resources",
            description="NIMH resources created for students and educators, including shareable mental health information.",
            topic="Stress",
            content_type=ResourceContentType.ARTICLE,
            url="https://www.nimh.nih.gov/get-involved/digital-shareables/mental-health-resources-for-students-and-educators",
        ),
        Resource(
            title="Managing stress and seeking help",
            description="NHS guidance on recognising when stress is becoming difficult to manage and finding support.",
            topic="Stress",
            content_type=ResourceContentType.ARTICLE,
            url="https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/stress/",
        ),
    ]

    db.add_all(resources)
    db.commit()
    print("[seed] 6 curated resources inserted.")


def seed_community_posts(db: Session) -> None:
    posts = [
        CommunityPost(
            author_id=None,
            content="I feel overwhelmed with deadlines and can’t switch off at night.",
            mood_tag="Exam Stress",
            likes=18,
            created_at=datetime.utcnow() - timedelta(days=1),
        ),
        CommunityPost(
            author_id=None,
            content="I’m learning to recover slowly after trying to push through everything alone.",
            mood_tag="Recovery",
            likes=32,
            created_at=datetime.utcnow() - timedelta(days=3),
        ),
        CommunityPost(
            author_id=None,
            content="I’m exhausted and everything feels too heavy lately.",
            mood_tag="Overwhelmed",
            likes=27,
            created_at=datetime.utcnow() - timedelta(days=5),
        ),
        CommunityPost(
            author_id=None,
            content="Some days I feel like I’m doing okay, and others I’m barely holding it together.",
            mood_tag="Recovery",
            likes=21,
            created_at=datetime.utcnow() - timedelta(days=7),
        ),
        CommunityPost(
            author_id=None,
            content="Exam season is making me spiral and I don’t know how to reset.",
            mood_tag="Exam Stress",
            likes=40,
            created_at=datetime.utcnow() - timedelta(days=10),
        ),
    ]

    db.add_all(posts)
    db.commit()
    print("[seed] 5 anonymous community posts inserted.")


def seed_appointments(db: Session, student: User, counsellor: User) -> None:
    today = date.today()
    appointments = [
        Appointment(
            student_id=student.id,
            counsellor_id=counsellor.id,
            date=today + timedelta(days=2),
            time_slot="10:00 AM",
            status=AppointmentStatus.SCHEDULED,
            session_type=SessionType.ONLINE,
        ),
        Appointment(
            student_id=student.id,
            counsellor_id=counsellor.id,
            date=today + timedelta(days=5),
            time_slot="02:00 PM",
            status=AppointmentStatus.SCHEDULED,
            session_type=SessionType.IN_PERSON,
        ),
        Appointment(
            student_id=student.id,
            counsellor_id=counsellor.id,
            date=today - timedelta(days=3),
            time_slot="11:30 AM",
            status=AppointmentStatus.COMPLETED,
            session_type=SessionType.ONLINE,
        ),
    ]

    db.add_all(appointments)
    db.commit()
    print("[seed] 3 dummy appointments inserted for demo student.")


def main() -> None:
    print("[seed] Starting MindCampus demo data seeding...")
    reset_database()

    db = SessionLocal()
    try:
        users = seed_users(db)
        seed_resources(db)
        seed_community_posts(db)
        seed_appointments(db, users["student"], users["counsellor"])
        print("[seed] Demo seeding completed successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
