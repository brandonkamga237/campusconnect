from campus_kit.testing import CONTRACT, Harness, assert_contract, bearer, database_url, user
from timetable import build

COURSE = CONTRACT["course.created"]["data"]
ADMIN = user("ADMIN")
MONTH = {"start": "2026-12-01", "end": "2026-12-31"}


def setup():
    app = Harness(build(database_url()))
    app.deliver("course.created")
    # même classe, autre enseignant ; puis autre classe
    app.deliver("course.created", courseId="same-class", code="MAT301", teacherId="someone-else")
    app.deliver("course.created", courseId="other-class", code="DRT101", teacherId="third", levelId="another-level")
    return app


def schedule(app, course_id=COURSE["courseId"], start="08:00", end="10:00", room="B12"):
    body = {"courseId": course_id, "weekday": 0, "startsAt": start, "endsAt": end, "room": room,
            "startsOn": "2026-12-01", "endsOn": "2026-12-21"}
    return app.http.post("/api/timetable", json=body, headers=bearer(ADMIN))


def calendar(app, who):
    return app.http.get("/api/timetable/sessions", params=MONTH, headers=bearer(who)).json()


def test_one_weekly_slot_creates_every_dated_session():
    app = setup()

    assert schedule(app).json()["sessions"] == 3

    assert [s["day"] for s in calendar(app, ADMIN)] == ["2026-12-07", "2026-12-14", "2026-12-21"]
    [event] = app.emitted()
    assert_contract(event)


def test_room_class_and_teacher_cannot_be_double_booked():
    app = setup()
    schedule(app)

    assert schedule(app, "other-class", "09:00", "11:00").json()["code"] == "ROOM_CONFLICT"
    assert schedule(app, "same-class", "09:00", "11:00", "C1").json()["code"] == "CLASS_CONFLICT"
    app.deliver("course.created", courseId="same-teacher", code="INF101", levelId="first-year")
    assert schedule(app, "same-teacher", "09:00", "11:00", "C2").json()["code"] == "TEACHER_CONFLICT"
    assert schedule(app, "same-class", "10:00", "12:00").status_code == 201


def test_students_and_teachers_only_see_their_own_sessions():
    app = setup()
    schedule(app)
    schedule(app, "other-class", "10:00", "12:00")
    app.deliver("enrollment.confirmed")
    student = user("STUDENT", CONTRACT["enrollment.confirmed"]["data"]["studentId"])
    teacher = user("LECTURER", "third")

    assert {s["courseCode"] for s in calendar(app, student)} == {"INF301"}
    assert {s["courseCode"] for s in calendar(app, teacher)} == {"DRT101"}
    assert calendar(app, user("STUDENT")) == []


def test_cancelling_one_session_is_published():
    app = setup()
    schedule(app)
    first = calendar(app, ADMIN)[0]

    assert app.http.delete(f"/api/timetable/sessions/{first['id']}", headers=bearer(ADMIN)).status_code == 204

    assert calendar(app, ADMIN)[0]["cancelled"] is True
    cancelled = app.emitted()[-1]
    assert cancelled["type"] == "timetable.session-cancelled"
    assert_contract(cancelled)
