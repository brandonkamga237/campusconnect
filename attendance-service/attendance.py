"""attendance-service : l'appel, séance par séance, sur le calendrier prévu à l'avance.
L'enseignant fait l'appel de 15 minutes avant le début de la séance jusqu'à la fin de sa journée ; ensuite il est clos
(l'administration peut encore corriger). Consomme timetable.session-*, enrollment.* et course.* ;
publie attendance.absence-recorded."""
import os
from datetime import date, datetime, time, timedelta, timezone
from typing import Annotated
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from campus_kit import ApiError, Base, CurrentUser, Db, Service, User, emit, require, roster
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import Boolean, Date, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column


class Meeting(Base):
    """Copie locale d'une séance du calendrier."""

    __tablename__ = "meetings"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    course_id: Mapped[str] = mapped_column(String(36), index=True)
    day: Mapped[date] = mapped_column(Date, index=True)
    starts_at: Mapped[str] = mapped_column(String(5), default="")
    ends_at: Mapped[str] = mapped_column(String(5), default="")
    room: Mapped[str] = mapped_column(String(40), default="")
    cancelled: Mapped[bool] = mapped_column(Boolean, default=False)


class Presence(Base):
    __tablename__ = "presence"
    session_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    student_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    course_id: Mapped[str] = mapped_column(String(36), index=True)
    day: Mapped[date] = mapped_column(Date)
    present: Mapped[bool] = mapped_column(Boolean)


try:
    ZONE = ZoneInfo(os.getenv("CAMPUS_TZ", "Africa/Douala"))
except ZoneInfoNotFoundError:  # image sans base des fuseaux : heure du Cameroun
    ZONE = timezone(timedelta(hours=1), "WAT")
OPENS_BEFORE = timedelta(minutes=15)


def now() -> datetime:
    """L'heure du campus (remplacée dans les tests)."""
    return datetime.now(ZONE)


def window(meeting: Meeting) -> tuple[datetime, datetime]:
    """Ouverture et clôture de l'appel d'une séance, à l'heure du campus."""
    starts = time.fromisoformat(meeting.starts_at) if meeting.starts_at else time.min
    return (datetime.combine(meeting.day, starts, ZONE) - OPENS_BEFORE,
            datetime.combine(meeting.day, time.max, ZONE))


def roll_state(meeting: Meeting, at: datetime) -> str:
    opens, closes = window(meeting)
    return "UPCOMING" if at < opens else "OPEN" if at <= closes else "CLOSED"


class Answer(BaseModel):
    studentId: str
    present: bool


class RollCall(BaseModel):
    records: list[Answer]


def meeting_view(meeting: Meeting, subject: roster.Subject, called: bool) -> dict:
    opens, closes = window(meeting)
    return {"sessionId": meeting.id, "courseId": subject.course_id, "courseCode": subject.code,
            "courseTitle": subject.title, "fieldId": subject.field_id, "fieldName": subject.field_name,
            "levelId": subject.level_id, "levelCode": subject.level_code,
            "day": meeting.day.isoformat(), "startsAt": meeting.starts_at, "endsAt": meeting.ends_at,
            "room": meeting.room, "called": called, "state": roll_state(meeting, now()),
            "opensAt": opens.isoformat(), "closesAt": closes.isoformat()}


def meeting_for(db: Session, session_id: str, user: User) -> tuple[Meeting, roster.Subject]:
    meeting = db.get(Meeting, session_id)
    if meeting is None:
        raise ApiError(404, "SESSION_NOT_FOUND", "Session not found")
    return meeting, roster.subject_for(db, meeting.course_id, user)


def answers(db: Session, session_id: str) -> dict[str, bool]:
    return {p.student_id: p.present for p in db.scalars(select(Presence).where(Presence.session_id == session_id))}


def history(rows: list[Presence]) -> dict:
    return {"sessions": len(rows), "present": sum(p.present for p in rows),
            "absences": sorted(p.day.isoformat() for p in rows if not p.present)}


router = APIRouter(prefix="/api/attendance", tags=["Présences"])
Teacher = Annotated[User, Depends(require("ADMIN", "LECTURER"))]


@router.get("/sessions")
def meetings(start: date, end: date, db: Db, user: Teacher):
    """Les séances de la période : celles de l'enseignant, ou toutes pour l'administration."""
    query = (select(Meeting, roster.Subject).join(roster.Subject, roster.Subject.course_id == Meeting.course_id)
             .where(Meeting.day >= start, Meeting.day <= end, Meeting.cancelled.is_(False))
             .order_by(Meeting.day, Meeting.starts_at))
    if not user.is_admin:
        query = query.where(roster.Subject.teacher_id == user.id)
    rows = db.execute(query).all()
    done = set(db.scalars(select(Presence.session_id).where(Presence.day >= start, Presence.day <= end)))
    return [meeting_view(meeting, subject, meeting.id in done) for meeting, subject in rows]


@router.get("/sessions/{session_id}")
def sheet(session_id: str, db: Db, user: Teacher):
    meeting, subject = meeting_for(db, session_id, user)
    marked = answers(db, session_id)
    return {**meeting_view(meeting, subject, bool(marked)),
            "students": [{**roster.person(m), "present": marked.get(m.student_id)}
                         for m in roster.members_of(db, subject)]}


@router.put("/sessions/{session_id}")
def call_roll(session_id: str, body: RollCall, db: Db, user: Teacher):
    meeting, subject = meeting_for(db, session_id, user)
    if meeting.cancelled:
        raise ApiError(409, "SESSION_CANCELLED", "This session was cancelled")
    # L'appel suit le calendrier : pas avant la séance, et plus après sa journée (sauf correction par l'administration).
    state = roll_state(meeting, now())
    if state == "UPCOMING":
        raise ApiError(409, "SESSION_NOT_STARTED", "Roll call opens 15 minutes before the session")
    if state == "CLOSED" and not user.is_admin:
        raise ApiError(409, "ROLL_CALL_CLOSED", "Roll call is closed for this session; ask the administration")
    students = {m.student_id: m for m in roster.members_of(db, subject)}
    saved = 0
    for answer in body.records:
        student = students.get(answer.studentId)
        if student is None:
            continue
        previous = db.get(Presence, (session_id, answer.studentId))
        # On ne prévient qu'au passage à « absent », pas à chaque réenregistrement de l'appel.
        newly_absent = not answer.present and (previous is None or previous.present)
        db.merge(Presence(session_id=session_id, student_id=answer.studentId, course_id=meeting.course_id,
                          day=meeting.day, present=answer.present))
        saved += 1
        if newly_absent:
            emit(db, "attendance.absence-recorded", {
                "studentId": student.student_id, "studentEmail": student.student_email,
                "courseId": subject.course_id, "courseTitle": subject.title, "day": meeting.day.isoformat()})
    db.commit()
    return {"saved": saved}


@router.get("/courses/{course_id}")
def class_attendance(course_id: str, db: Db, user: Teacher):
    """L'assiduité de chaque étudiant dans une matière."""
    subject = roster.subject_for(db, course_id, user)
    rows = list(db.scalars(select(Presence).where(Presence.course_id == course_id)))
    return [{**roster.person(m), **history([p for p in rows if p.student_id == m.student_id])}
            for m in roster.members_of(db, subject)]


@router.get("/mine")
def my_attendance(db: Db, user: CurrentUser):
    rows = list(db.scalars(select(Presence).where(Presence.student_id == user.id)))
    result = []
    for subject in roster.subjects_of(db, user.id):
        own = history([p for p in rows if p.course_id == subject.course_id])
        if own["sessions"]:
            result.append({"courseId": subject.course_id, "courseTitle": subject.title, **own,
                           "rate": round(100 * own["present"] / own["sessions"])})
    return result


def _scheduled(db: Session, data: dict, _event: dict) -> None:
    for item in data["sessions"]:
        db.merge(Meeting(id=item["sessionId"], course_id=data["courseId"], day=date.fromisoformat(item["day"]),
                         starts_at=data["startsAt"], ends_at=data["endsAt"], room=data["room"]))


def _cancelled(db: Session, data: dict, _event: dict) -> None:
    for item in data["sessions"]:
        meeting = db.get(Meeting, item["sessionId"])
        if meeting is None:
            db.add(Meeting(id=item["sessionId"], course_id=data["courseId"], day=date.fromisoformat(item["day"]),
                           cancelled=True))
        else:
            meeting.cancelled = True


HANDLERS = {**roster.HANDLERS, "timetable.session-scheduled": _scheduled, "timetable.session-cancelled": _cancelled}


def build(database_url: str | None = None) -> Service:
    return Service("attendance-service", 8088, [router], HANDLERS, database_url)


if __name__ == "__main__":
    build().run()
