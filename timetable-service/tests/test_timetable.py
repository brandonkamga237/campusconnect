from campus_kit.testing import CONTRACT, Harness, assert_contract, bearer, database_url, user
from timetable import build

COURSE = CONTRACT["course.created"]["data"]
ADMIN = user("ADMIN")


def setup():
    app = Harness(build(database_url()))
    app.deliver("course.created")
    app.deliver("course.created", courseId="other", code="MAT101", teacherId="someone-else")
    return app


def schedule(app, course_id=COURSE["courseId"], start="08:00", end="10:00", room="B12"):
    body = {"courseId": course_id, "weekday": 0, "startsAt": start, "endsAt": end, "room": room}
    return app.http.post("/api/timetable", json=body, headers=bearer(ADMIN))


def test_a_session_is_scheduled_and_published():
    app = setup()

    assert schedule(app).status_code == 201

    [event] = app.emitted()
    assert_contract(event)


def test_overlapping_sessions_are_refused_but_back_to_back_ones_are_not():
    app = setup()
    schedule(app)

    assert schedule(app, "other", "09:00", "11:00").json()["code"] == "ROOM_CONFLICT"
    assert schedule(app, start="09:00", end="11:00", room="C1").json()["code"] == "COURSE_CONFLICT"
    assert schedule(app, "other", "10:00", "12:00").status_code == 201


def test_students_see_the_sessions_of_their_courses_only():
    app = setup()
    schedule(app)
    schedule(app, "other", "10:00", "12:00")
    app.deliver("enrollment.confirmed")
    student = user("STUDENT", CONTRACT["enrollment.confirmed"]["data"]["studentId"])

    mine = app.http.get("/api/timetable/mine", headers=bearer(student)).json()

    assert [s["courseCode"] for s in mine] == ["INF301"]
