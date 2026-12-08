from datetime import date, timedelta

from attendance import build
from campus_kit.testing import CONTRACT, Harness, assert_contract, bearer, database_url, user

COURSE = CONTRACT["course.created"]["data"]
STUDENT_ID = CONTRACT["enrollment.confirmed"]["data"]["studentId"]
TEACHER = user("LECTURER", COURSE["teacherId"])
STUDENT = user("STUDENT", STUDENT_ID)
TOMORROW = (date.today() + timedelta(days=1)).isoformat()
SESSIONS = [{"sessionId": "past", "day": "2026-01-05"}, {"sessionId": "other", "day": "2026-01-12"},
            {"sessionId": "future", "day": TOMORROW}]


def setup():
    app = Harness(build(database_url()))
    app.deliver("course.created")
    app.deliver("enrollment.confirmed")
    app.deliver("timetable.session-scheduled", sessions=SESSIONS)
    return app


def call_roll(app, session_id, present, who=TEACHER):
    body = {"records": [{"studentId": STUDENT_ID, "present": present}]}
    return app.http.put(f"/api/attendance/sessions/{session_id}", json=body, headers=bearer(who))


def test_an_absence_is_published_once():
    app = setup()

    call_roll(app, "past", False)
    call_roll(app, "past", False)

    [event] = app.emitted()
    assert event["data"]["day"] == "2026-01-05"
    assert_contract(event)


def test_roll_call_only_happens_on_a_session_that_took_place():
    app = setup()

    assert call_roll(app, "unknown", True).json()["code"] == "SESSION_NOT_FOUND"
    assert call_roll(app, "future", True).json()["code"] == "SESSION_NOT_STARTED"
    app.deliver("timetable.session-cancelled", sessions=SESSIONS[:1])
    assert call_roll(app, "past", True).json()["code"] == "SESSION_CANCELLED"
    assert call_roll(app, "other", True, user("LECTURER")).status_code == 403


def test_the_teacher_sees_the_calendar_and_each_student():
    app = setup()
    call_roll(app, "past", True)
    call_roll(app, "other", False)

    sessions = app.http.get("/api/attendance/sessions", params={"start": "2026-01-01", "end": "2026-01-31"},
                            headers=bearer(TEACHER)).json()
    [student] = app.http.get(f"/api/attendance/courses/{COURSE['courseId']}", headers=bearer(TEACHER)).json()
    [mine] = app.http.get("/api/attendance/mine", headers=bearer(STUDENT)).json()

    assert [(s["sessionId"], s["called"]) for s in sessions] == [("past", True), ("other", True)]
    assert (student["studentName"], student["present"], student["absences"]) == ("Awa Ndiaye", 1, ["2026-01-12"])
    assert (mine["sessions"], mine["present"], mine["rate"]) == (2, 1, 50)
