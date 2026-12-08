"""timetable-service : le calendrier du campus. L'administration saisit un créneau hebdomadaire (jour, heures,
salle, période) ; le service crée toutes les séances datées, sans conflit de salle, d'enseignant ou de classe.
Consomme course.* et enrollment.* ; publie timetable.session-scheduled / session-cancelled."""
from datetime import date, time, timedelta

from campus_kit import ApiError, Base, CurrentUser, Db, Service, User, emit, new_id, require, roster
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, Date, Integer, String, Time, select
from sqlalchemy.orm import Mapped, Session, mapped_column


class Slot(Base):
    __tablename__ = "slots"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    course_id: Mapped[str] = mapped_column(String(36))
    weekday: Mapped[int] = mapped_column(Integer)  # 0 = lundi
    starts_at: Mapped[time] = mapped_column(Time)
    ends_at: Mapped[time] = mapped_column(Time)
    room: Mapped[str] = mapped_column(String(40))
    starts_on: Mapped[date] = mapped_column(Date)
    ends_on: Mapped[date] = mapped_column(Date)


class ClassSession(Base):
    """Une séance à une date précise."""

    __tablename__ = "class_sessions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    slot_id: Mapped[str] = mapped_column(String(36))
    course_id: Mapped[str] = mapped_column(String(36))
    day: Mapped[date] = mapped_column(Date, index=True)
    starts_at: Mapped[time] = mapped_column(Time)
    ends_at: Mapped[time] = mapped_column(Time)
    room: Mapped[str] = mapped_column(String(40))
    cancelled: Mapped[bool] = mapped_column(Boolean, default=False)


class SlotInput(BaseModel):
    courseId: str
    weekday: int = Field(ge=0, le=6)
    startsAt: time
    endsAt: time
    room: str = Field(min_length=1, max_length=40)
    startsOn: date
    endsOn: date


def hour(value: time) -> str:
    return value.strftime("%H:%M")


def about(subject: roster.Subject) -> dict:
    return {"courseId": subject.course_id, "courseCode": subject.code, "courseTitle": subject.title,
            "fieldName": subject.field_name, "levelCode": subject.level_code, "teacherId": subject.teacher_id}


def slot_view(slot: Slot, subject: roster.Subject) -> dict:
    return {"id": slot.id, **about(subject), "weekday": slot.weekday, "startsAt": hour(slot.starts_at),
            "endsAt": hour(slot.ends_at), "room": slot.room, "startsOn": slot.starts_on.isoformat(),
            "endsOn": slot.ends_on.isoformat()}


def session_view(session: ClassSession, subject: roster.Subject) -> dict:
    return {"id": session.id, **about(subject), "day": session.day.isoformat(), "startsAt": hour(session.starts_at),
            "endsAt": hour(session.ends_at), "room": session.room, "cancelled": session.cancelled}


def dates(first: date, last: date, weekday: int) -> list[date]:
    day = first + timedelta(days=(weekday - first.weekday()) % 7)
    return [day + timedelta(weeks=n) for n in range((last - day).days // 7 + 1)] if day <= last else []


def refuse_conflicts(db: Session, body: SlotInput, subject: roster.Subject, room: str) -> None:
    others = (select(Slot, roster.Subject).join(roster.Subject, roster.Subject.course_id == Slot.course_id)
              .where(Slot.weekday == body.weekday, Slot.starts_at < body.endsAt, Slot.ends_at > body.startsAt,
                     Slot.starts_on <= body.endsOn, Slot.ends_on >= body.startsOn))
    for other, taught in db.execute(others).all():
        if other.room == room:
            raise ApiError(409, "ROOM_CONFLICT", f"Room {room} is already used by {taught.code}")
        if (taught.field_id, taught.level_id) == (subject.field_id, subject.level_id):
            raise ApiError(409, "CLASS_CONFLICT", f"This class already has {taught.code} at that time")
        if subject.teacher_id and taught.teacher_id == subject.teacher_id:
            raise ApiError(409, "TEACHER_CONFLICT", f"The lecturer already teaches {taught.code}")


def cancel_sessions(db: Session, subject: roster.Subject, sessions: list[ClassSession]) -> None:
    if not sessions:
        return
    for session in sessions:
        session.cancelled = True
    emit(db, "timetable.session-cancelled", {
        "courseId": subject.course_id, "courseTitle": subject.title,
        "sessions": [{"sessionId": s.id, "day": s.day.isoformat()} for s in sessions]})


router = APIRouter(prefix="/api/timetable", tags=["Emploi du temps"])
Admin = Depends(require("ADMIN"))


@router.post("", status_code=201, dependencies=[Admin])
def schedule(body: SlotInput, db: Db):
    if body.endsAt <= body.startsAt:
        raise ApiError(400, "VALIDATION_ERROR", "endsAt must be after startsAt")
    if body.endsOn - body.startsOn > timedelta(days=366):
        raise ApiError(400, "VALIDATION_ERROR", "The period cannot exceed one year")
    days = dates(body.startsOn, body.endsOn, body.weekday)
    if not days:
        raise ApiError(400, "VALIDATION_ERROR", "No session falls within this period")
    subject = db.get(roster.Subject, body.courseId)
    if subject is None:
        raise ApiError(404, "COURSE_NOT_FOUND", "Subject not found")
    room = body.room.strip().upper()
    refuse_conflicts(db, body, subject, room)

    slot = Slot(id=new_id(), course_id=subject.course_id, weekday=body.weekday, starts_at=body.startsAt,
                ends_at=body.endsAt, room=room, starts_on=body.startsOn, ends_on=body.endsOn)
    sessions = [ClassSession(id=new_id(), slot_id=slot.id, course_id=subject.course_id, day=day,
                             starts_at=body.startsAt, ends_at=body.endsAt, room=room, cancelled=False)
                for day in days]
    db.add(slot)
    db.add_all(sessions)
    emit(db, "timetable.session-scheduled", {
        "slotId": slot.id, "courseId": subject.course_id, "courseTitle": subject.title, "weekday": slot.weekday,
        "startsAt": hour(slot.starts_at), "endsAt": hour(slot.ends_at), "room": room,
        "sessions": [{"sessionId": s.id, "day": s.day.isoformat()} for s in sessions]})
    db.commit()
    return {**slot_view(slot, subject), "sessions": len(sessions)}


@router.get("", dependencies=[Admin])
def weekly_slots(db: Db):
    query = (select(Slot, roster.Subject).join(roster.Subject, roster.Subject.course_id == Slot.course_id)
             .order_by(Slot.weekday, Slot.starts_at))
    return [slot_view(*row) for row in db.execute(query).all()]


def visible_to(db: Session, user: User):
    """Administrateur : tout. Enseignant : ses matières. Étudiant : les matières de sa classe."""
    if user.is_admin:
        return True
    if "LECTURER" in user.roles:
        return roster.Subject.teacher_id == user.id
    return roster.Subject.course_id.in_([s.course_id for s in roster.subjects_of(db, user.id)])


@router.get("/sessions")
def calendar(start: date, end: date, db: Db, user: CurrentUser):
    if end - start > timedelta(days=62):
        raise ApiError(400, "VALIDATION_ERROR", "Ask for two months at most")
    query = (select(ClassSession, roster.Subject)
             .join(roster.Subject, roster.Subject.course_id == ClassSession.course_id)
             .where(ClassSession.day >= start, ClassSession.day <= end, visible_to(db, user))
             .order_by(ClassSession.day, ClassSession.starts_at))
    return [session_view(*row) for row in db.execute(query).all()]


@router.delete("/sessions/{session_id}", status_code=204, dependencies=[Admin])
def cancel_one(session_id: str, db: Db):
    session = db.get(ClassSession, session_id)
    if session is None:
        raise ApiError(404, "SESSION_NOT_FOUND", "Session not found")
    if not session.cancelled:
        cancel_sessions(db, db.get(roster.Subject, session.course_id), [session])
    db.commit()


@router.delete("/{slot_id}", status_code=204, dependencies=[Admin])
def remove_slot(slot_id: str, db: Db):
    """Retire le créneau : les séances à venir sont annulées, les séances passées restent dans l'historique."""
    slot = db.get(Slot, slot_id)
    if slot is None:
        raise ApiError(404, "SESSION_NOT_FOUND", "Slot not found")
    coming = list(db.scalars(select(ClassSession).where(
        ClassSession.slot_id == slot_id, ClassSession.day >= date.today(), ClassSession.cancelled.is_(False))
        .order_by(ClassSession.day)))
    cancel_sessions(db, db.get(roster.Subject, slot.course_id), coming)
    db.delete(slot)
    db.commit()


def build(database_url: str | None = None) -> Service:
    return Service("timetable-service", 8089, [router], roster.HANDLERS, database_url)


if __name__ == "__main__":
    build().run()
