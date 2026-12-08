"""Qui est dans quelle classe, et quelles matières elle suit : copie locale construite à partir des événements.
Une classe est une filière et un niveau. Utilisée par les notes, les présences et l'emploi du temps,
chacun dans sa propre base. La jointure se fait à la lecture : l'ordre d'arrivée des événements n'importe pas."""
from sqlalchemy import Integer, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from . import ApiError, Base, User


class Member(Base):
    """Un étudiant inscrit et sa classe."""

    __tablename__ = "members"
    student_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    student_email: Mapped[str] = mapped_column(String(254))
    student_name: Mapped[str] = mapped_column(String(200))
    field_id: Mapped[str] = mapped_column(String(36))
    level_id: Mapped[str] = mapped_column(String(36))


class Subject(Base):
    """Une matière d'une classe."""

    __tablename__ = "subjects"
    course_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    code: Mapped[str] = mapped_column(String(40))
    title: Mapped[str] = mapped_column(String(200))
    credits: Mapped[int] = mapped_column(Integer)
    semester: Mapped[int] = mapped_column(Integer)
    field_id: Mapped[str] = mapped_column(String(36))
    field_name: Mapped[str] = mapped_column(String(200))
    level_id: Mapped[str] = mapped_column(String(36))
    level_code: Mapped[str] = mapped_column(String(40))
    teacher_id: Mapped[str | None] = mapped_column(String(36))


def _confirmed(db: Session, data: dict, _event: dict) -> None:
    db.merge(Member(student_id=data["studentId"], student_email=data["studentEmail"],
                    student_name=data["studentName"], field_id=data["fieldId"], level_id=data["levelId"]))


def _cancelled(db: Session, data: dict, _event: dict) -> None:
    if not data["matricule"]:  # dossier jamais devenu une inscription
        return
    member = db.get(Member, data["studentId"])
    if member and (member.field_id, member.level_id) == (data["fieldId"], data["levelId"]):
        db.delete(member)


def _subject(db: Session, data: dict, _event: dict) -> None:
    db.merge(Subject(course_id=data["courseId"], code=data["code"], title=data["title"], credits=data["credits"],
                     semester=data["semester"], field_id=data["fieldId"], field_name=data["fieldName"],
                     level_id=data["levelId"], level_code=data["levelCode"], teacher_id=data["teacherId"]))


HANDLERS = {
    "enrollment.confirmed": _confirmed,
    "enrollment.cancelled": _cancelled,
    "course.created": _subject,
    "course.updated": _subject,
}


def subject_for(db: Session, course_id: str, user: User) -> Subject:
    """La matière, pour un administrateur ou pour son enseignant."""
    subject = db.get(Subject, course_id)
    if subject is None:
        raise ApiError(404, "COURSE_NOT_FOUND", "Subject not found")
    if not user.is_admin and subject.teacher_id != user.id:
        raise ApiError(403, "FORBIDDEN", "You do not teach this subject")
    return subject


def members_of(db: Session, subject: Subject) -> list[Member]:
    query = (select(Member).where(Member.field_id == subject.field_id, Member.level_id == subject.level_id)
             .order_by(Member.student_name))
    return list(db.scalars(query))


def subjects_of(db: Session, student_id: str) -> list[Subject]:
    """Toutes les matières de la classe d'un étudiant (aucune s'il n'est pas inscrit)."""
    member = db.get(Member, student_id)
    if member is None:
        return []
    query = (select(Subject).where(Subject.field_id == member.field_id, Subject.level_id == member.level_id)
             .order_by(Subject.semester, Subject.code))
    return list(db.scalars(query))


def person(member: Member) -> dict:
    return {"studentId": member.student_id, "studentEmail": member.student_email, "studentName": member.student_name}
