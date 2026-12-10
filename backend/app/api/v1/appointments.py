from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.core.database import get_db
from app.models.models import Appointment, AppointmentStatus, SessionType, User, UserRole
from app.schemas.schemas import AppointmentCreate, AppointmentResponse

router = APIRouter(prefix="/api/v1/appointments", tags=["appointments"])
BOOKABLE_TIME_SLOTS = {
    "10:00 AM",
    "11:30 AM",
    "02:00 PM",
    "03:30 PM",
    "05:00 PM",
    "06:30 PM",
}


@router.get("/counsellors")
def get_counsellors(db: Session = Depends(get_db)) -> list[dict]:
    counsellors = db.query(User).filter(User.role == UserRole.COUNSELLOR).all()
    return [
        {
            "id": counsellor.id,
            "full_name": counsellor.full_name,
            "email": counsellor.email,
            "specialization": counsellor.specialization,
        }
        for counsellor in counsellors
    ]


class AppointmentBookingRequest(BaseModel):
    counsellor_id: int
    date: date
    time_slot: str = Field(..., min_length=1, max_length=20)
    session_type: SessionType = SessionType.ONLINE


@router.post("/book", response_model=AppointmentResponse, status_code=status.HTTP_201_CREATED)
def book_appointment(
    payload: AppointmentBookingRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Appointment:
    if current_user.role != UserRole.STUDENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only students can book appointments.",
        )

    if payload.date <= date.today():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Appointments must be booked for a future date.",
        )

    if payload.time_slot not in BOOKABLE_TIME_SLOTS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please select an available time slot.",
        )

    counsellor = db.query(User).filter(User.id == payload.counsellor_id, User.role == UserRole.COUNSELLOR).first()
    if not counsellor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Counsellor not found.",
        )

    conflict = db.query(Appointment).filter(
        Appointment.counsellor_id == payload.counsellor_id,
        Appointment.date == payload.date,
        Appointment.time_slot == payload.time_slot,
        Appointment.status == AppointmentStatus.SCHEDULED,
    ).first()
    if conflict:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That time is no longer available. Please choose another slot.",
        )

    student_conflict = db.query(Appointment).filter(
        Appointment.student_id == current_user.id,
        Appointment.date == payload.date,
        Appointment.time_slot == payload.time_slot,
        Appointment.status == AppointmentStatus.SCHEDULED,
    ).first()
    if student_conflict:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You already have an appointment at that date and time.",
        )

    appointment_payload = AppointmentCreate(
        student_id=current_user.id,
        counsellor_id=payload.counsellor_id,
        date=payload.date,
        time_slot=payload.time_slot,
        status=AppointmentStatus.SCHEDULED,
        session_type=payload.session_type,
    )

    appointment = Appointment(
        student_id=appointment_payload.student_id,
        counsellor_id=appointment_payload.counsellor_id,
        date=appointment_payload.date,
        time_slot=appointment_payload.time_slot,
        status=appointment_payload.status,
        session_type=appointment_payload.session_type,
    )
    db.add(appointment)
    db.commit()
    db.refresh(appointment)
    return appointment


@router.get("/availability")
def get_appointment_availability(
    counsellor_id: int = Query(..., ge=1),
    appointment_date: date = Query(..., alias="date"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, list[str]]:
    if current_user.role != UserRole.STUDENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only students can view booking availability.",
        )
    if appointment_date <= date.today():
        return {"available_slots": []}

    counsellor_exists = db.query(User.id).filter(
        User.id == counsellor_id,
        User.role == UserRole.COUNSELLOR,
    ).first()
    if not counsellor_exists:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Counsellor not found.",
        )

    booked_slots = {
        slot
        for (slot,) in db.query(Appointment.time_slot).filter(
            Appointment.counsellor_id == counsellor_id,
            Appointment.date == appointment_date,
            Appointment.status == AppointmentStatus.SCHEDULED,
        ).all()
    }
    return {
        "available_slots": sorted(BOOKABLE_TIME_SLOTS - booked_slots),
    }


@router.get("/my-sessions")
def get_my_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    sessions = db.query(Appointment).filter(
        or_(Appointment.student_id == current_user.id, Appointment.counsellor_id == current_user.id)
    ).all()

    return [
        {
            "id": session.id,
            "student_id": session.student_id,
            "counsellor_id": session.counsellor_id,
            "student_name": session.student.full_name,
            "student_email": session.student.email,
            "counsellor_name": session.counsellor.full_name,
            "counsellor_email": session.counsellor.email,
            "date": session.date.isoformat(),
            "time_slot": session.time_slot,
            "status": session.status.value,
            "session_type": session.session_type.value,
        }
        for session in sessions
    ]


class AppointmentStatusUpdate(BaseModel):
    status: AppointmentStatus
    time_slot: str | None = Field(default=None, max_length=20)


@router.put("/{id}/status")
def update_appointment_status(
    id: int,
    payload: AppointmentStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    appointment = db.query(Appointment).filter(Appointment.id == id).first()
    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found.",
        )

    if current_user.id not in (appointment.student_id, appointment.counsellor_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this appointment.",
        )

    if appointment.status != AppointmentStatus.SCHEDULED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only scheduled appointments can be updated.",
        )

    if current_user.role == UserRole.STUDENT and payload.status != AppointmentStatus.CANCELLED:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students may only cancel their appointments.",
        )

    if current_user.role == UserRole.COUNSELLOR and payload.status not in {
        AppointmentStatus.CANCELLED,
        AppointmentStatus.COMPLETED,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Counsellors may complete or cancel appointments.",
        )

    if payload.status == AppointmentStatus.COMPLETED and appointment.date > date.today():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="An appointment can only be completed after its scheduled date.",
        )

    appointment.status = payload.status
    if payload.time_slot:
        if payload.time_slot not in BOOKABLE_TIME_SLOTS:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Please select an available time slot.",
            )
        conflict = db.query(Appointment).filter(
            Appointment.id != appointment.id,
            Appointment.counsellor_id == appointment.counsellor_id,
            Appointment.date == appointment.date,
            Appointment.time_slot == payload.time_slot,
            Appointment.status == AppointmentStatus.SCHEDULED,
        ).first()
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="That time is no longer available. Please choose another slot.",
            )
        appointment.time_slot = payload.time_slot
    db.commit()
    db.refresh(appointment)

    return {
        "id": appointment.id,
        "status": appointment.status.value,
        "time_slot": appointment.time_slot,
        "student_id": appointment.student_id,
        "counsellor_id": appointment.counsellor_id,
    }
