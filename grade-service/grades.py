"""grade-service : saisir et consulter les notes (sur 20).
Consomme enrollment.* et course.updated (qui suit quoi, qui enseigne) ; publie grade.published."""
from typing import Annotated

from campus_kit import ApiError, Base, CurrentUser, Db, Service, User, emit, require, roster
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import Float, String, select
from sqlalchemy.orm import Mapped, mapped_column


class Grade(Base):
    __tablename__ = "grades"
    student_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    course_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    course_title: Mapped[str] = mapped_column(String(200))
    score: Mapped[float] = mapped_column(Float)


class GradeInput(BaseModel):
    courseId: str
    studentId: str
    score: float = Field(ge=0, le=20)


router = APIRouter(prefix="/api/grades", tags=["Notes"])
Teacher = Annotated[User, Depends(require("ADMIN", "LECTURER"))]


@router.put("")
def publish_grade(body: GradeInput, db: Db, user: Teacher):
    students = {s.student_id: s for s in roster.students_of(db, body.courseId, user)}
    enrolled = students.get(body.studentId)
    if enrolled is None:
        raise ApiError(404, "STUDENT_NOT_ENROLLED", "This student is not enrolled in this course")
    db.merge(Grade(student_id=body.studentId, course_id=body.courseId, course_title=enrolled.course_title,
                   score=body.score))
    emit(db, "grade.published", {"studentId": body.studentId, "studentEmail": enrolled.student_email,
                                 "courseId": body.courseId, "courseTitle": enrolled.course_title,
                                 "score": body.score})
    db.commit()
    return {"studentId": body.studentId, "score": body.score}


@router.get("/mine")
def my_grades(db: Db, user: CurrentUser):
    rows = db.scalars(select(Grade).where(Grade.student_id == user.id).order_by(Grade.course_title))
    return [{"courseId": g.course_id, "courseTitle": g.course_title, "score": g.score} for g in rows]


@router.get("/courses/{course_id}")
def course_grades(course_id: str, db: Db, user: Teacher):
    scores = {g.student_id: g.score for g in db.scalars(select(Grade).where(Grade.course_id == course_id))}
    return [{"studentId": s.student_id, "studentEmail": s.student_email, "score": scores.get(s.student_id)}
            for s in roster.students_of(db, course_id, user)]


def build(database_url: str | None = None) -> Service:
    return Service("grade-service", 8087, [router], roster.handlers_renaming(Grade), database_url)


if __name__ == "__main__":
    build().run()
