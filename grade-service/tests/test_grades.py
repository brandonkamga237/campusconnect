from campus_kit.testing import CONTRACT, Harness, assert_contract, bearer, database_url, user
from grades import build

DATA = CONTRACT["enrollment.confirmed"]["data"]
TEACHER = user("LECTURER", DATA["teacherId"])
STUDENT = user("STUDENT", DATA["studentId"])


def grade(app, who, score):
    body = {"courseId": DATA["courseId"], "studentId": DATA["studentId"], "score": score}
    return app.http.put("/api/grades", json=body, headers=bearer(who))


def test_the_teacher_grades_an_enrolled_student_and_the_event_is_published():
    app = Harness(build(database_url()))
    app.deliver("enrollment.confirmed")

    assert grade(app, TEACHER, 15.5).status_code == 200

    assert app.http.get("/api/grades/mine", headers=bearer(STUDENT)).json()[0]["score"] == 15.5
    [event] = app.emitted()
    assert event["type"] == "grade.published"
    assert_contract(event)


def test_only_the_teacher_of_the_course_can_grade_and_scores_are_bounded():
    app = Harness(build(database_url()))
    app.deliver("enrollment.confirmed")

    assert grade(app, user("LECTURER"), 12).status_code == 403
    assert grade(app, STUDENT, 20).status_code == 403
    assert grade(app, TEACHER, 25).json()["code"] == "VALIDATION_ERROR"
    assert app.emitted() == []


def test_a_cancelled_student_can_no_longer_be_graded():
    app = Harness(build(database_url()))
    app.deliver("enrollment.confirmed")
    app.deliver("enrollment.cancelled")

    assert grade(app, user("ADMIN"), 12).json()["code"] == "STUDENT_NOT_ENROLLED"


def test_a_course_without_students_is_an_empty_sheet_not_an_error():
    app = Harness(build(database_url()))

    response = app.http.get(f"/api/grades/courses/{DATA['courseId']}", headers=bearer(TEACHER))

    assert (response.status_code, response.json()) == (200, [])


def test_renaming_a_course_also_renames_the_grades_already_published():
    app = Harness(build(database_url()))
    app.deliver("enrollment.confirmed")
    grade(app, TEACHER, 14)

    app.deliver("course.updated", courseId=DATA["courseId"], title="Nouveau titre", teacherId=DATA["teacherId"])

    assert app.http.get("/api/grades/mine", headers=bearer(STUDENT)).json()[0]["courseTitle"] == "Nouveau titre"
