"""reporting-service : tableau de bord de l'administration. Il écoute tous les événements ("#"), ne publie rien
et n'interroge aucun autre service : ses chiffres sont construits à partir de ce qui s'est passé."""
from campus_kit import Base, Db, Service, require
from fastapi import APIRouter, Depends
from sqlalchemy import Integer, String, Text, func, select
from sqlalchemy.orm import Mapped, Session, mapped_column


class Fact(Base):
    """Dernier état connu d'un objet (compte, cours, inscription, paiement, note, absence)."""

    __tablename__ = "facts"
    kind: Mapped[str] = mapped_column(String(20), primary_key=True)
    key: Mapped[str] = mapped_column(String(120), primary_key=True)
    course_id: Mapped[str | None] = mapped_column(String(36))
    label: Mapped[str | None] = mapped_column(String(200))
    value: Mapped[float | None]


class Journal(Base):
    __tablename__ = "journal"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    type: Mapped[str] = mapped_column(String(80))
    occurred_at: Mapped[str] = mapped_column(String(40))
    detail: Mapped[str] = mapped_column(Text)


def project(db: Session, data: dict, event: dict) -> None:
    kind = event["type"].split(".")[0]
    if kind == "user":
        db.merge(Fact(kind="user", key=data["userId"], label=",".join(data["roles"])))
    elif kind == "course":
        db.merge(Fact(kind="course", key=data["courseId"], course_id=data["courseId"], label=data["title"]))
    elif kind == "enrollment":
        db.merge(Fact(kind="enrollment", key=data["enrollmentId"], course_id=data["courseId"], label=data["status"]))
    elif kind == "payment":
        db.merge(Fact(kind="payment", key=data["paymentId"], course_id=data["courseId"], value=data["amount"]))
    elif kind == "grade":
        db.merge(Fact(kind="grade", key=f"{data['courseId']}:{data['studentId']}", course_id=data["courseId"],
                      value=data["score"]))
    elif kind == "attendance":
        db.merge(Fact(kind="absence", key=f"{data['courseId']}:{data['studentId']}:{data['day']}",
                      course_id=data["courseId"]))
    detail = data.get("courseTitle") or data.get("title") or data.get("email") or ""
    db.add(Journal(type=event["type"], occurred_at=event["occurredAt"], detail=detail))


router = APIRouter(prefix="/api/reports", tags=["Rapports"], dependencies=[Depends(require("ADMIN"))])


def _facts(db: Session, kind: str) -> list[Fact]:
    return list(db.scalars(select(Fact).where(Fact.kind == kind)))


@router.get("/summary")
def summary(db: Db):
    users, enrollments = _facts(db, "user"), _facts(db, "enrollment")
    payments, grades, absences = _facts(db, "payment"), _facts(db, "grade"), _facts(db, "absence")
    average = db.scalar(select(func.avg(Fact.value)).where(Fact.kind == "grade"))
    courses = []
    for course in _facts(db, "course"):
        scores = [g.value for g in grades if g.course_id == course.key]
        courses.append({
            "courseId": course.key, "title": course.label,
            "confirmed": sum(e.course_id == course.key and e.label == "CONFIRMED" for e in enrollments),
            "revenue": int(sum(p.value for p in payments if p.course_id == course.key)),
            "average": round(sum(scores) / len(scores), 2) if scores else None,
            "absences": sum(a.course_id == course.key for a in absences),
        })
    return {
        "students": sum("STUDENT" in u.label for u in users),
        "lecturers": sum("LECTURER" in u.label for u in users),
        "courses": len(courses),
        "enrollments": {status: sum(e.label == status for e in enrollments)
                        for status in ("PENDING_PAYMENT", "CONFIRMED", "CANCELLED")},
        "revenue": int(sum(p.value for p in payments)),
        "averageScore": round(average, 2) if average is not None else None,
        "absences": len(absences),
        "byCourse": sorted(courses, key=lambda c: c["title"] or ""),
    }


@router.get("/events")
def recent_events(db: Db):
    rows = db.scalars(select(Journal).order_by(Journal.id.desc()).limit(50))
    return [{"id": e.id, "type": e.type, "occurredAt": e.occurred_at, "detail": e.detail} for e in rows]


def build(database_url: str | None = None) -> Service:
    return Service("reporting-service", 8090, [router], {"#": project}, database_url)


if __name__ == "__main__":
    build().run()
