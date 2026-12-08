from datetime import date, datetime, timedelta

import attendance
from attendance import build
from campus_kit.testing import CONTRACT, Harness, assert_contract, bearer, database_url, user

COURSE = CONTRACT["course.created"]["data"]
STUDENT_ID = CONTRACT["enrollment.confirmed"]["data"]["studentId"]
TEACHER = user("LECTURER", COURSE["teacherId"])
ADMIN = user("ADMIN")
STUDENT = user("STUDENT", STUDENT_ID)
# Les séances du contrat ont lieu de 08:00 à 10:00.
TODAY = date(2026, 1, 12)
SESSIONS = [{"sessionId": "past", "day": "2026-01-05"}, {"sessionId": "today", "day": TODAY.isoformat()},
            {"sessionId": "future", "day": "2026-01-19"}]


def at(hour: int, minute: int = 0, day: date = TODAY):
    return lambda: datetime(day.year, day.month, day.day, hour, minute, tzinfo=attendance.ZONE)


def setup(monkeypatch, clock=at(9)):
    monkeypatch.setattr(attendance, "now", clock)
    app = Harness(build(database_url()))
    app.deliver("course.created")
    app.deliver("enrollment.confirmed")
    app.deliver("timetable.session-scheduled", sessions=SESSIONS)
    return app


def call_roll(app, session_id, present, who=TEACHER):
    body = {"records": [{"studentId": STUDENT_ID, "present": present}]}
    return app.http.put(f"/api/attendance/sessions/{session_id}", json=body, headers=bearer(who))


def test_an_absence_is_published_once(monkeypatch):
    app = setup(monkeypatch)

    call_roll(app, "today", False)
    call_roll(app, "today", False)

    [event] = app.emitted()
    assert event["data"]["day"] == TODAY.isoformat()
    assert_contract(event)


def test_roll_call_follows_the_calendar(monkeypatch):
    app = setup(monkeypatch, at(7, 40))
    assert call_roll(app, "today", True).json()["code"] == "SESSION_NOT_STARTED"  # plus de 15 min avant 08:00

    monkeypatch.setattr(attendance, "now", at(7, 45))
    assert call_roll(app, "today", True).status_code == 200
    monkeypatch.setattr(attendance, "now", at(23, 30))
    assert call_roll(app, "today", False).status_code == 200  # encore le jour même

    monkeypatch.setattr(attendance, "now", at(0, 5, TODAY + timedelta(days=1)))
    assert call_roll(app, "today", True).json()["code"] == "ROLL_CALL_CLOSED"
    assert call_roll(app, "today", True, ADMIN).status_code == 200  # l'administration corrige


def test_roll_call_only_happens_on_a_known_session_of_ones_own(monkeypatch):
    app = setup(monkeypatch)

    assert call_roll(app, "unknown", True).json()["code"] == "SESSION_NOT_FOUND"
    assert call_roll(app, "future", True).json()["code"] == "SESSION_NOT_STARTED"
    assert call_roll(app, "future", True, ADMIN).json()["code"] == "SESSION_NOT_STARTED"
    app.deliver("timetable.session-cancelled", sessions=SESSIONS[1:2])
    assert call_roll(app, "today", True).json()["code"] == "SESSION_CANCELLED"
    assert call_roll(app, "past", True, user("LECTURER")).status_code == 403


def test_the_teacher_sees_the_calendar_and_each_student(monkeypatch):
    app = setup(monkeypatch, at(9, 0, date(2026, 1, 5)))
    call_roll(app, "past", True)
    monkeypatch.setattr(attendance, "now", at(9))
    call_roll(app, "today", False)

    sessions = app.http.get("/api/attendance/sessions", params={"start": "2026-01-01", "end": "2026-01-31"},
                            headers=bearer(TEACHER)).json()
    [student] = app.http.get(f"/api/attendance/courses/{COURSE['courseId']}", headers=bearer(TEACHER)).json()
    [mine] = app.http.get("/api/attendance/mine", headers=bearer(STUDENT)).json()

    assert [(s["sessionId"], s["called"], s["state"]) for s in sessions] == [
        ("past", True, "CLOSED"), ("today", True, "OPEN"), ("future", False, "UPCOMING")]
    assert sessions[1]["opensAt"].startswith("2026-01-12T07:45")
    assert (student["studentName"], student["present"], student["absences"]) == ("Awa Ndiaye", 1, ["2026-01-12"])
    assert (mine["sessions"], mine["present"], mine["rate"]) == (2, 1, 50)
