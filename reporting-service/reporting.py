"""reporting-service : tableau de bord de l'administration. Il écoute tous les événements ("#"), ne publie rien
et n'interroge aucun autre service : ses chiffres sont construits à partir de ce qui s'est passé."""
from campus_kit import Base, Db, Service, require
from fastapi import APIRouter, Depends
from sqlalchemy import Float, Integer, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

STATUSES = ("DRAFT", "SUBMITTED", "APPROVED", "ENROLLED", "REJECTED", "CANCELLED")
KINDS = ("DOSSIER", "REGISTRATION", "TRANCHE_1", "TRANCHE_2")


class Entry(Base):
    """Dernier état connu d'un objet. `parent` relie : matière et dossier -> classe, paiement -> dossier,
    note et absence -> matière."""

    __tablename__ = "ledger"
    kind: Mapped[str] = mapped_column(String(20), primary_key=True)
    key: Mapped[str] = mapped_column(String(120), primary_key=True)
    parent: Mapped[str | None] = mapped_column(String(300))
    label: Mapped[str | None] = mapped_column(String(300))
    value: Mapped[float | None] = mapped_column(Float)


class Journal(Base):
    __tablename__ = "journal"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    type: Mapped[str] = mapped_column(String(80))
    occurred_at: Mapped[str] = mapped_column(String(40))
    detail: Mapped[str] = mapped_column(Text)


def classroom(data: dict) -> str:
    return f"{data['fieldName']} · {data['levelCode']}"


def project(db: Session, data: dict, event: dict) -> None:
    kind = event["type"].split(".")[0]
    detail = data.get("courseTitle") or data.get("title") or data.get("email") or ""
    if kind == "user":
        db.merge(Entry(kind="user", key=data["userId"], label=",".join(data["roles"])))
    elif kind == "course":
        db.merge(Entry(kind="course", key=data["courseId"], parent=classroom(data), label=data["title"]))
    elif kind == "enrollment":
        db.merge(Entry(kind="enrollment", key=data["enrollmentId"], parent=classroom(data), label=data["status"]))
        detail = f"{data['studentName']} · {classroom(data)}"
    elif event["type"] == "payment.succeeded":  # un rappel d'échéance n'est pas une recette
        db.merge(Entry(kind="payment", key=data["paymentId"], parent=data["enrollmentId"], label=data["kind"],
                       value=data["amount"]))
        detail = data["label"]
    elif kind == "payment":
        detail = f"{data['label']} en retard"
    elif kind == "grade" and data["final"] is not None:
        db.merge(Entry(kind="grade", key=f"{data['courseId']}:{data['studentId']}", parent=data["courseId"],
                       value=data["final"]))
    elif kind == "attendance":
        db.merge(Entry(kind="absence", key=f"{data['courseId']}:{data['studentId']}:{data['day']}",
                       parent=data["courseId"]))
    db.add(Journal(type=event["type"], occurred_at=event["occurredAt"], detail=detail))


router = APIRouter(prefix="/api/reports", tags=["Rapports"], dependencies=[Depends(require("ADMIN"))])


def _average(values: list[float]) -> float | None:
    return round(sum(values) / len(values), 2) if values else None


@router.get("/summary")
def summary(db: Db):
    entries: dict[str, list[Entry]] = {}
    for entry in db.scalars(select(Entry)):
        entries.setdefault(entry.kind, []).append(entry)
    users, courses, enrollments = (entries.get(k, []) for k in ("user", "course", "enrollment"))
    payments, grades, absences = (entries.get(k, []) for k in ("payment", "grade", "absence"))

    class_of_course = {c.key: c.parent for c in courses}
    class_of_file = {e.key: e.parent for e in enrollments}
    names = {c.parent for c in courses} | {e.parent for e in enrollments if e.label == "ENROLLED"}
    classes = [{
        "name": name,
        "students": sum(e.parent == name and e.label == "ENROLLED" for e in enrollments),
        "subjects": sum(c.parent == name for c in courses),
        "revenue": int(sum(p.value for p in payments if class_of_file.get(p.parent) == name)),
        "average": _average([g.value for g in grades if class_of_course.get(g.parent) == name]),
        "absences": sum(class_of_course.get(a.parent) == name for a in absences),
    } for name in sorted(names)]

    return {
        "accounts": sum("STUDENT" in u.label for u in users),
        "students": sum(e.label == "ENROLLED" for e in enrollments),
        "lecturers": sum("LECTURER" in u.label for u in users),
        "courses": len(courses),
        "enrollments": {status: sum(e.label == status for e in enrollments) for status in STATUSES},
        "revenue": int(sum(p.value for p in payments)),
        "revenueByKind": {kind: int(sum(p.value for p in payments if p.label == kind)) for kind in KINDS},
        "averageScore": _average([g.value for g in grades]),
        "absences": len(absences),
        "byClass": classes,
    }


@router.get("/events")
def recent_events(db: Db):
    rows = db.scalars(select(Journal).order_by(Journal.id.desc()).limit(50))
    return [{"id": e.id, "type": e.type, "occurredAt": e.occurred_at, "detail": e.detail} for e in rows]


def build(database_url: str | None = None) -> Service:
    return Service("reporting-service", 8090, [router], {"#": project}, database_url)


if __name__ == "__main__":
    build().run()
