"""timetable-service : l'emploi du temps hebdomadaire, sans conflit de salle, d'enseignant ou de cours.
Consomme course.* et enrollment.* ; publie timetable.session-scheduled."""
from datetime import time

from campus_kit import ApiError, Base, CurrentUser, Db, Service, emit, new_id, require, roster
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import Integer, String, Time, select
from sqlalchemy.orm import Mapped, Session, mapped_column


class Course(Base):
    __tablename__ = "courses"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    code: Mapped[str] = mapped_column(String(40))
    title: Mapped[str] = mapped_column(String(200))
    teacher_id: Mapped[str | None] = mapped_column(String(36))


class Slot(Base):
    __tablename__ = "sessions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    course_id: Mapped[str] = mapped_column(String(36))
    weekday: Mapped[int] = mapped_column(Integer)  # 0 = lundi
    starts_at: Mapped[time] = mapped_column(Time)
    ends_at: Mapped[time] = mapped_column(Time)
    room: Mapped[str] = mapped_column(String(40))


class SlotInput(BaseModel):
    courseId: str
    weekday: int = Field(ge=0, le=6)
    startsAt: time
    endsAt: time
    room: str = Field(min_length=1, max_length=40)


def view(slot: Slot, course: Course) -> dict:
    return {"id": slot.id, "courseId": course.id, "courseCode": course.code, "courseTitle": course.title,
            "weekday": slot.weekday, "startsAt": slot.starts_at.strftime("%H:%M"),
            "endsAt": slot.ends_at.strftime("%H:%M"), "room": slot.room}


def slots(db: Session, *conditions):
    query = (select(Slot, Course).join(Course, Course.id == Slot.course_id).where(*conditions)
             .order_by(Slot.weekday, Slot.starts_at))
    return db.execute(query).all()


router = APIRouter(prefix="/api/timetable", tags=["Emploi du temps"])


@router.post("", status_code=201, dependencies=[Depends(require("ADMIN"))])
def schedule(body: SlotInput, db: Db):
    if body.endsAt <= body.startsAt:
        raise ApiError(400, "VALIDATION_ERROR", "endsAt must be after startsAt")
    course = db.get(Course, body.courseId)
    if course is None:
        raise ApiError(404, "COURSE_NOT_FOUND", "Course not found")
    room = body.room.strip().upper()
    overlapping = slots(db, Slot.weekday == body.weekday, Slot.starts_at < body.endsAt, Slot.ends_at > body.startsAt)
    for other, other_course in overlapping:
        if other.room == room:
            raise ApiError(409, "ROOM_CONFLICT", f"Room {room} is already used by {other_course.code}")
        if other.course_id == course.id:
            raise ApiError(409, "COURSE_CONFLICT", "This course already has a session at that time")
        if course.teacher_id and other_course.teacher_id == course.teacher_id:
            raise ApiError(409, "TEACHER_CONFLICT", f"The lecturer already teaches {other_course.code}")
    slot = Slot(id=new_id(), course_id=course.id, weekday=body.weekday, starts_at=body.startsAt,
                ends_at=body.endsAt, room=room)
    db.add(slot)
    result = view(slot, course)
    emit(db, "timetable.session-scheduled", {
        "sessionId": slot.id, "courseId": course.id, "courseTitle": course.title, "weekday": slot.weekday,
        "startsAt": result["startsAt"], "endsAt": result["endsAt"], "room": room})
    db.commit()
    return result


@router.get("")
def all_sessions(db: Db, _: CurrentUser):
    return [view(*row) for row in slots(db)]


@router.get("/mine")
def my_sessions(db: Db, user: CurrentUser):
    """Étudiant : les cours suivis. Enseignant : les cours enseignés."""
    followed = select(roster.Enrolled.course_id).where(roster.Enrolled.student_id == user.id)
    return [view(*row) for row in slots(db, Course.id.in_(followed) | (Course.teacher_id == user.id))]


@router.delete("/{slot_id}", status_code=204, dependencies=[Depends(require("ADMIN"))])
def cancel(slot_id: str, db: Db):
    slot = db.get(Slot, slot_id)
    if slot is None:
        raise ApiError(404, "SESSION_NOT_FOUND", "Session not found")
    db.delete(slot)
    db.commit()


def _save_course(db: Session, data: dict, event: dict) -> None:
    db.merge(Course(id=data["courseId"], code=data["code"], title=data["title"], teacher_id=data["teacherId"]))
    if event["type"] == "course.updated":
        roster.HANDLERS["course.updated"](db, data, event)


HANDLERS = {**roster.HANDLERS, "course.created": _save_course, "course.updated": _save_course}


def build(database_url: str | None = None) -> Service:
    return Service("timetable-service", 8089, [router], HANDLERS, database_url)


if __name__ == "__main__":
    build().run()
