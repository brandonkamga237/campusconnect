"""attendance-service : faire l'appel et suivre l'assiduité.
Consomme enrollment.* et course.updated ; publie attendance.absence-recorded."""
from datetime import date
from typing import Annotated

from campus_kit import Base, CurrentUser, Db, Service, User, emit, require, roster
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import Boolean, Date, String, select
from sqlalchemy.orm import Mapped, mapped_column


class Attendance(Base):
    __tablename__ = "attendance"
    student_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    course_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    present: Mapped[bool] = mapped_column(Boolean)
    course_title: Mapped[str] = mapped_column(String(200))


class Mark(BaseModel):
    studentId: str
    present: bool


class RollCall(BaseModel):
    courseId: str
    day: date
    records: list[Mark]


router = APIRouter(prefix="/api/attendance", tags=["Présences"])
Teacher = Annotated[User, Depends(require("ADMIN", "LECTURER"))]


@router.put("")
def roll_call(body: RollCall, db: Db, user: Teacher):
    students = {s.student_id: s for s in roster.students_of(db, body.courseId, user)}
    saved = 0
    for mark in body.records:
        enrolled = students.get(mark.studentId)
        if enrolled is None:
            continue
        key = (mark.studentId, body.courseId, body.day)
        previous = db.get(Attendance, key)
        # On ne prévient qu'au passage à « absent », pas à chaque réenregistrement de l'appel.
        newly_absent = not mark.present and (previous is None or previous.present)
        db.merge(Attendance(student_id=mark.studentId, course_id=body.courseId, day=body.day, present=mark.present,
                            course_title=enrolled.course_title))
        saved += 1
        if newly_absent:
            emit(db, "attendance.absence-recorded", {
                "studentId": mark.studentId, "studentEmail": enrolled.student_email, "courseId": body.courseId,
                "courseTitle": enrolled.course_title, "day": body.day.isoformat()})
    db.commit()
    return {"saved": saved}


@router.get("/courses/{course_id}")
def sheet(course_id: str, day: date, db: Db, user: Teacher):
    marks = {a.student_id: a.present for a in db.scalars(
        select(Attendance).where(Attendance.course_id == course_id, Attendance.day == day))}
    return [{"studentId": s.student_id, "studentEmail": s.student_email, "present": marks.get(s.student_id)}
            for s in roster.students_of(db, course_id, user)]


@router.get("/mine")
def my_attendance(db: Db, user: CurrentUser):
    courses: dict[str, dict] = {}
    for row in db.scalars(select(Attendance).where(Attendance.student_id == user.id)):
        course = courses.setdefault(row.course_id, {"courseId": row.course_id, "courseTitle": row.course_title,
                                                    "sessions": 0, "present": 0})
        course["sessions"] += 1
        course["present"] += row.present
    return [{**c, "rate": round(100 * c["present"] / c["sessions"])} for c in courses.values()]


def build(database_url: str | None = None) -> Service:
    return Service("attendance-service", 8088, [router], roster.handlers_renaming(Attendance), database_url)


if __name__ == "__main__":
    build().run()
