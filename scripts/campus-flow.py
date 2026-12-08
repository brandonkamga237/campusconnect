#!/usr/bin/env python3
"""Parcours complet du campus sur la pile démarrée, à travers l'interface (nginx -> gateway) :
compte -> cours -> inscription -> paiement -> confirmation -> notes -> présences -> emploi du temps
-> notifications -> rapports. Chaque « attend » prouve qu'un événement RabbitMQ est bien arrivé.

Usage : ./scripts/campus-flow.py           (variables : BASE_URL, MAILPIT_URL, ADMIN_EMAIL, ADMIN_PASSWORD)
Les comptes et le cours créés restent en base : pratique pour une démonstration."""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = os.getenv("BASE_URL", "http://localhost:3000")
MAILPIT = os.getenv("MAILPIT_URL", "http://localhost:8025")
RUN = str(int(time.time()))[-6:]
PASSWORD = "Demo-Passw0rd!"


def call(method, path, token=None, body=None, base=BASE):
    request = urllib.request.Request(base + path, method=method, data=json.dumps(body).encode() if body else None)
    request.add_header("Content-Type", "application/json")
    if token:
        request.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            text = response.read().decode()
            return response.status, json.loads(text) if text else None
    except urllib.error.HTTPError as error:
        text = error.read().decode()
        try:
            return error.code, json.loads(text)
        except ValueError:
            return error.code, text


def ok(method, path, token=None, body=None):
    status, data = call(method, path, token, body)
    if status >= 300:
        sys.exit(f"ÉCHEC {method} {path} : {status} {data}")
    return data


def wait(label, probe, seconds=90):
    """Réessaie jusqu'à obtenir une valeur vraie (la synchronisation est asynchrone)."""
    deadline, last = time.time() + seconds, None
    while time.time() < deadline:
        try:
            last = probe()
            if last:
                print(f"  ok  {label}")
                return last
        except (OSError, KeyError, TypeError) as error:
            last = error
        time.sleep(1)
    sys.exit(f"ÉCHEC : {label} (dernier résultat : {last})")


def login(email, password=PASSWORD):
    return ok("POST", "/api/auth/login", body={"email": email, "password": password})["accessToken"]


def verification_token(email):
    query = urllib.parse.urlencode({"query": f'to:"{email}"'})
    found = call("GET", f"/api/v1/search?{query}", base=MAILPIT)[1]["messages"]
    if not found:
        return None
    message = call("GET", f"/api/v1/message/{found[-1]['ID']}", base=MAILPIT)[1]
    return re.search(r"token=([A-Za-z0-9_\-.]+)", message["Text"]).group(1)


def only(items, **match):
    return next((i for i in items if all(i[k] == v for k, v in match.items())), None)


print(f"Parcours campus sur {BASE}")
wait("auth-service joignable", lambda: call("GET", "/api/auth/ping")[0] == 200, seconds=240)
admin = login(os.getenv("ADMIN_EMAIL", "admin@campusconnect.dev"), os.getenv("ADMIN_PASSWORD", "Admin123!"))
# Avec un jeton valide : un 200 prouve que la gateway a trouvé le service dans Eureka.
for path in ("/api/faculties", "/api/students", "/api/courses", "/api/enrollments/mine", "/api/payments/mine",
             "/api/notifications/mine", "/api/grades/mine", "/api/attendance/mine", "/api/timetable",
             "/api/reports/summary"):
    wait(path, lambda: call("GET", path, admin)[0] == 200, seconds=240)

lecturer_email, student_email = f"prof{RUN}@campusconnect.dev", f"etudiant{RUN}@campusconnect.dev"
lecturer_id = ok("POST", "/api/auth/users", admin,
                 {"email": lecturer_email, "password": PASSWORD, "roles": ["LECTURER"]})["id"]
lecturer = login(lecturer_email)

ok("POST", "/api/auth/register", body={"email": student_email, "password": PASSWORD})
token = wait("email de vérification reçu", lambda: verification_token(student_email))
ok("POST", "/api/auth/verify-email", body={"token": token})
student = login(student_email)
wait("student-service connaît l'étudiant (user.*)", lambda: only(
    ok("GET", f"/api/students?q={student_email}", admin)["content"], emailVerified=True))

course = ok("POST", "/api/courses", admin, {
    "code": f"INF{RUN}", "title": f"Microservices {RUN}", "capacity": 30, "fee": 25000,
    "teacherId": lecturer_id, "teacherEmail": lecturer_email})
cid = course["id"]


def enroll():
    status, data = call("POST", "/api/enrollments", student, {"courseId": cid})
    return data if status == 201 else None


enrollment = wait("inscription possible (course.created reçu)", enroll)
invoice = wait("facture créée (enrollment.created)", lambda: only(
    ok("GET", "/api/payments/mine", student), enrollmentId=enrollment["id"], status="PENDING"))
ok("POST", f"/api/payments/{invoice['id']}/pay", student, {"method": "MOBILE_MONEY"})
wait("inscription confirmée (payment.succeeded)", lambda: only(
    ok("GET", "/api/enrollments/mine", student), id=enrollment["id"], status="CONFIRMED"))

sheet = wait("grade-service connaît l'inscrit (enrollment.confirmed)", lambda: (
    lambda r: r[1] if r[0] == 200 and r[1] else None)(call("GET", f"/api/grades/courses/{cid}", lecturer)))
student_id = sheet[0]["studentId"]
ok("PUT", "/api/grades", lecturer, {"courseId": cid, "studentId": student_id, "score": 15.5})
wait("performance du cours à jour (grade.published)", lambda: ok(
    "GET", f"/api/courses/{cid}/performance", lecturer)["average"] == 15.5)

day = time.strftime("%Y-%m-%d")
wait("attendance-service connaît l'inscrit", lambda: call("GET", f"/api/attendance/courses/{cid}?day={day}", lecturer)[1])
ok("PUT", "/api/attendance", lecturer,
   {"courseId": cid, "day": day, "records": [{"studentId": student_id, "present": False}]})


def schedule():
    # un horaire de nuit propre à chaque exécution évite les conflits avec les parcours précédents
    minute = int(RUN) % 50
    status, data = call("POST", "/api/timetable", admin, {
        "courseId": cid, "weekday": int(RUN) % 7, "startsAt": f"05:{minute:02d}", "endsAt": f"05:{minute + 9:02d}",
        "room": f"R{RUN}"})
    return data if status == 201 else None


wait("séance planifiée", schedule)
wait("l'étudiant voit sa séance", lambda: only(ok("GET", "/api/timetable/mine", student), courseId=cid))

expected = {"Inscription enregistrée", "Paiement reçu", "Inscription confirmée", "Nouvelle note", "Absence signalée"}
wait("notifications reçues", lambda: expected <= {n["title"] for n in ok("GET", "/api/notifications/mine", student)})
report = wait("rapports à jour", lambda: (lambda r: r if only(
    r["byCourse"], courseId=cid, confirmed=1, revenue=25000, average=15.5, absences=1) else None)(
    ok("GET", "/api/reports/summary", admin)))
print(f"Parcours réussi : {report['students']} étudiant(s), {report['courses']} cours, "
      f"{report['revenue']} FCFA encaissés.")
