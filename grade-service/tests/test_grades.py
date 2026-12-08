from campus_kit.testing import CONTRACT, Harness, assert_contract, bearer, database_url, user
from grades import build

COURSE = CONTRACT["course.created"]["data"]
STUDENT_ID = CONTRACT["enrollment.confirmed"]["data"]["studentId"]
TEACHER = user("LECTURER", COURSE["teacherId"])
STUDENT = user("STUDENT", STUDENT_ID)


def setup():
    app = Harness(build(database_url()))
    app.deliver("course.created")
    app.deliver("enrollment.confirmed")
    return app


def mark(app, who=TEACHER, **scores):
    body = {"courseId": COURSE["courseId"], "studentId": STUDENT_ID, **scores}
    return app.http.put("/api/grades", json=body, headers=bearer(who))


def mine(app):
    return app.http.get("/api/grades/mine", headers=bearer(STUDENT)).json()


def test_the_final_mark_is_30_percent_continuous_and_70_percent_exam():
    app = setup()

    assert mark(app, ca=12).json()["final"] is None
    assert mark(app, exam=16).json()["final"] == 14.8

    assert [(m["credits"], m["ca"], m["exam"], m["final"]) for m in mine(app)] == [(6, 12, 16, 14.8)]
    events = app.emitted()
    assert [e["data"]["assessment"] for e in events] == ["CC", "EXAM"]
    for event in events:
        assert_contract(event)


def test_saving_the_same_mark_again_notifies_nobody():
    app = setup()
    mark(app, ca=12)
    mark(app, ca=12)

    assert len(app.emitted()) == 1


def test_only_the_teacher_of_the_subject_can_mark_and_scores_are_bounded():
    app = setup()

    assert mark(app, user("LECTURER"), ca=12).status_code == 403
    assert mark(app, STUDENT, ca=20).status_code == 403
    assert mark(app, ca=25).json()["code"] == "VALIDATION_ERROR"
    assert mark(app).json()["code"] == "VALIDATION_ERROR"
    assert app.emitted() == []


def test_a_student_of_another_class_cannot_be_marked():
    app = setup()
    app.deliver("enrollment.cancelled")

    assert mark(app, user("ADMIN"), ca=12).json()["code"] == "STUDENT_NOT_ENROLLED"
    assert mine(app) == []


def test_the_student_sees_every_subject_of_the_class_even_unmarked():
    app = setup()
    app.deliver("course.created", courseId="other", code="MAT301", title="Statistiques", semester=2)
    app.deliver("course.created", courseId="elsewhere", code="DRT101", levelId="another-level")

    assert [m["code"] for m in mine(app)] == ["INF301", "MAT301"]
