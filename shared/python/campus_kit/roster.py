"""Qui suit quel cours : copie locale construite à partir des événements enrollment.* et course.*.
Utilisée par les notes, les présences et l'emploi du temps, chacun dans sa propre base."""
from sqlalchemy import String, select, update
from sqlalchemy.orm import Mapped, Session, mapped_column

from . import ApiError, Base, User


class Enrolled(Base):
    __tablename__ = "roster"
    student_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    course_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    student_email: Mapped[str] = mapped_column(String(254))
    course_title: Mapped[str] = mapped_column(String(200))
    teacher_id: Mapped[str | None] = mapped_column(String(36))


def _confirmed(db: Session, data: dict, _event: dict) -> None:
    db.merge(Enrolled(student_id=data["studentId"], course_id=data["courseId"], student_email=data["studentEmail"],
                      course_title=data["courseTitle"], teacher_id=data["teacherId"]))


def _cancelled(db: Session, data: dict, _event: dict) -> None:
    row = db.get(Enrolled, (data["studentId"], data["courseId"]))
    if row:
        db.delete(row)


def _course_updated(db: Session, data: dict, _event: dict) -> None:
    db.execute(update(Enrolled).where(Enrolled.course_id == data["courseId"])
               .values(course_title=data["title"], teacher_id=data["teacherId"]))


HANDLERS = {
    "enrollment.confirmed": _confirmed,
    "enrollment.cancelled": _cancelled,
    "course.updated": _course_updated,
}


def handlers_renaming(model) -> dict:
    """HANDLERS, plus le nouveau titre du cours dans les lignes déjà saisies de `model`."""
    def course_updated(db: Session, data: dict, event: dict) -> None:
        _course_updated(db, data, event)
        db.execute(update(model).where(model.course_id == data["courseId"]).values(course_title=data["title"]))

    return {**HANDLERS, "course.updated": course_updated}


def students_of(db: Session, course_id: str, user: User) -> list[Enrolled]:
    """Les inscrits d'un cours, pour un administrateur ou l'enseignant du cours."""
    rows = list(db.scalars(select(Enrolled).where(Enrolled.course_id == course_id).order_by(Enrolled.student_email)))
    # Un cours sans inscrit renvoie une liste vide : il n'y a rien à protéger ni à modifier.
    if rows and not user.is_admin and not any(r.teacher_id == user.id for r in rows):
        raise ApiError(403, "FORBIDDEN", "You do not teach this course")
    return rows
