"""grade-service : contrôle continu (30 %) et examen (70 %), sur 20. La note finale existe quand les deux sont saisis.
Consomme enrollment.* et course.* (qui est dans quelle classe, qui enseigne quoi) ; publie grade.published."""
from typing import Annotated

from campus_kit import ApiError, Base, CurrentUser, Db, Service, User, emit, require, roster
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import Float, String, select
from sqlalchemy.orm import Mapped, mapped_column

CA_WEIGHT, EXAM_WEIGHT = 0.3, 0.7


class Mark(Base):
    __tablename__ = "marks"
    student_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    course_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    ca: Mapped[float | None] = mapped_column(Float)
    exam: Mapped[float | None] = mapped_column(Float)


def final_score(mark: Mark | None) -> float | None:
    if mark is None or mark.ca is None or mark.exam is None:
        return None
    return round(CA_WEIGHT * mark.ca + EXAM_WEIGHT * mark.exam, 2)


def scores(mark: Mark | None) -> dict:
    return {"ca": mark.ca if mark else None, "exam": mark.exam if mark else None, "final": final_score(mark)}


class MarkInput(BaseModel):
    courseId: str
    studentId: str
    ca: float | None = Field(default=None, ge=0, le=20)
    exam: float | None = Field(default=None, ge=0, le=20)


router = APIRouter(prefix="/api/grades", tags=["Notes"])
Teacher = Annotated[User, Depends(require("ADMIN", "LECTURER"))]


@router.put("")
def publish_marks(body: MarkInput, db: Db, user: Teacher):
    if body.ca is None and body.exam is None:
        raise ApiError(400, "VALIDATION_ERROR", "ca or exam is required")
    subject = roster.subject_for(db, body.courseId, user)
    student = next((m for m in roster.members_of(db, subject) if m.student_id == body.studentId), None)
    if student is None:
        raise ApiError(404, "STUDENT_NOT_ENROLLED", "This student is not in this class")
    mark = db.get(Mark, (body.studentId, body.courseId))
    if mark is None:
        mark = Mark(student_id=body.studentId, course_id=body.courseId)
        db.add(mark)
    changed = []
    for attribute, assessment, score in (("ca", "CC", body.ca), ("exam", "EXAM", body.exam)):
        if score is not None and getattr(mark, attribute) != score:
            setattr(mark, attribute, score)
            changed.append((assessment, score))
    # Un événement par note réellement modifiée : réenregistrer la feuille ne prévient personne.
    for assessment, score in changed:
        emit(db, "grade.published", {
            "studentId": student.student_id, "studentEmail": student.student_email, "courseId": subject.course_id,
            "courseTitle": subject.title, "assessment": assessment, "score": score, "final": final_score(mark)})
    db.commit()
    return {"studentId": body.studentId, **scores(mark)}


@router.get("/mine")
def my_marks(db: Db, user: CurrentUser):
    """Le relevé de l'étudiant : toutes les matières de sa classe, notées ou non."""
    marks = {m.course_id: m for m in db.scalars(select(Mark).where(Mark.student_id == user.id))}
    return [{"courseId": s.course_id, "code": s.code, "title": s.title, "credits": s.credits, "semester": s.semester,
             **scores(marks.get(s.course_id))} for s in roster.subjects_of(db, user.id)]


@router.get("/courses/{course_id}")
def course_marks(course_id: str, db: Db, user: Teacher):
    subject = roster.subject_for(db, course_id, user)
    marks = {m.student_id: m for m in db.scalars(select(Mark).where(Mark.course_id == course_id))}
    return [{**roster.person(m), **scores(marks.get(m.student_id))} for m in roster.members_of(db, subject)]


def build(database_url: str | None = None) -> Service:
    return Service("grade-service", 8087, [router], roster.HANDLERS, database_url)


if __name__ == "__main__":
    build().run()
