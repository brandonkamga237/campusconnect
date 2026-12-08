from attendance import build
from campus_kit.testing import CONTRACT, Harness, assert_contract, bearer, database_url, user

DATA = CONTRACT["enrollment.confirmed"]["data"]
TEACHER = user("LECTURER", DATA["teacherId"])
STUDENT = user("STUDENT", DATA["studentId"])


def call_roll(app, day, present, who=TEACHER):
    body = {"courseId": DATA["courseId"], "day": day, "records": [{"studentId": DATA["studentId"], "present": present}]}
    return app.http.put("/api/attendance", json=body, headers=bearer(who))


def test_an_absence_is_published_once():
    app = Harness(build(database_url()))
    app.deliver("enrollment.confirmed")

    call_roll(app, "2026-12-08", False)
    call_roll(app, "2026-12-08", False)

    [event] = app.emitted()
    assert event["type"] == "attendance.absence-recorded"
    assert_contract(event)


def test_the_student_sees_the_attendance_rate():
    app = Harness(build(database_url()))
    app.deliver("enrollment.confirmed")
    call_roll(app, "2026-12-07", True)
    call_roll(app, "2026-12-08", False)

    [course] = app.http.get("/api/attendance/mine", headers=bearer(STUDENT)).json()

    assert (course["sessions"], course["present"], course["rate"]) == (2, 1, 50)


def test_another_lecturer_cannot_call_the_roll():
    app = Harness(build(database_url()))
    app.deliver("enrollment.confirmed")

    assert call_roll(app, "2026-12-08", True, user("LECTURER")).status_code == 403
