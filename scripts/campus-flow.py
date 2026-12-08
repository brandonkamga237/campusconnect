#!/usr/bin/env python3
"""Parcours complet du campus sur la pile démarrée, à travers l'interface (nginx -> gateway) :
compte -> classe et matière -> dossier -> frais d'étude -> validation -> frais d'inscription -> inscription -> notes
-> calendrier -> appel
-> notifications -> rapports. Chaque « attend » prouve qu'un événement RabbitMQ est bien arrivé.

Usage : ./scripts/campus-flow.py           (variables : BASE_URL, MAILPIT_URL, ADMIN_EMAIL, ADMIN_PASSWORD)
Les comptes, la filière et la matière de test restent en base : à éviter juste avant une démonstration."""
import base64
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta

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
assert not ok("GET", f"/api/students?q={student_email}", admin)["content"], "un compte seul n'est pas un étudiant"

faculty = ok("POST", "/api/faculties", admin, {"code": f"F{RUN}", "name": f"Faculté test {RUN}"})
department = ok("POST", "/api/departments", admin,
                {"code": f"D{RUN}", "name": f"Département test {RUN}", "facultyId": faculty["id"]})
field = ok("POST", "/api/fields", admin,
           {"code": f"P{RUN}", "name": f"Filière test {RUN}", "departmentId": department["id"]})
level = only(ok("GET", "/api/study-levels", admin), code="L1")
classroom = {"fieldId": field["id"], "fieldName": field["name"], "levelId": level["id"], "levelCode": level["code"]}
cid = ok("POST", "/api/courses", admin, {
    "code": f"INF{RUN}", "title": f"Microservices {RUN}", "credits": 6, "semester": 1,
    "teacherId": lecturer_id, "teacherEmail": lecturer_email, **classroom})["id"]

# Un PDF minimal suffit : le service vérifie le type annoncé et les premiers octets.
pdf = base64.b64encode(b"%PDF-1.4\n% attestation de test\n%%EOF\n").decode()
application = ok("POST", "/api/enrollments", student, {
    "firstName": "Étudiant", "lastName": f"Test {RUN}", "phone": "690000000", "nationalId": f"CMT{RUN}",
    "diploma": "BAC", "diplomaSeries": "C", **classroom,
    "document": {"fileName": "attestation.pdf", "contentType": "application/pdf", "data": pdf}})
assert application["status"] == "DRAFT", "un dossier attend ses frais d'étude"


def bill(kind):
    return only(ok("GET", "/api/payments/mine", student), enrollmentId=application["id"], kind=kind)


def pay(kind, label):
    found = wait(label, lambda: bill(kind))
    ok("POST", f"/api/payments/{found['id']}/pay", student, {"method": "MOBILE_MONEY"})


pay("DOSSIER", "facture des frais d'étude créée (enrollment.created)")
wait("dossier transmis à l'administration (payment.succeeded)", lambda: only(
    ok("GET", "/api/enrollments", admin), id=application["id"], status="SUBMITTED"))
ok("POST", f"/api/enrollments/{application['id']}/approve", admin, {})
pay("REGISTRATION", "factures créées (enrollment.approved)")
wait("inscription confirmée par les seuls frais d'inscription (payment.succeeded)", lambda: only(
    ok("GET", "/api/enrollments/mine", student), id=application["id"], status="ENROLLED"))
wait("la personne devient étudiante, avec un matricule (enrollment.confirmed)", lambda: only(
    ok("GET", f"/api/students?q={student_email}", admin)["content"], emailVerified=True, status="ACTIVE"))

sheet = wait("grade-service connaît la classe (enrollment.confirmed)", lambda: (
    lambda r: r[1] if r[0] == 200 and r[1] else None)(call("GET", f"/api/grades/courses/{cid}", lecturer)))
student_id = sheet[0]["studentId"]
ok("PUT", "/api/grades", lecturer, {"courseId": cid, "studentId": student_id, "ca": 12, "exam": 16})
wait("résultats de la matière à jour (grade.published)", lambda: ok(
    "GET", f"/api/courses/{cid}/performance", lecturer)["average"] == 14.8)

today = date.today()
minute = int(RUN) % 50  # horaire de nuit et salle propres à chaque exécution


def schedule():
    status, data = call("POST", "/api/timetable", admin, {
        "courseId": cid, "weekday": today.weekday(), "startsAt": f"05:{minute:02d}", "endsAt": f"05:{minute + 9:02d}",
        "room": f"R{RUN}", "startsOn": (today - timedelta(weeks=1)).isoformat(),
        "endsOn": (today + timedelta(weeks=2)).isoformat()})
    return data if status == 201 else None


wait("créneau planifié, séances créées", schedule)
meeting = wait("le calendrier des présences est à jour (timetable.session-scheduled)", lambda: only(
    ok("GET", f"/api/attendance/sessions?start={today}&end={today}", lecturer), courseId=cid))
ok("PUT", f"/api/attendance/sessions/{meeting['sessionId']}", lecturer,
   {"records": [{"studentId": student_id, "present": False}]})
wait("l'étudiant voit sa séance", lambda: only(
    ok("GET", f"/api/timetable/sessions?start={today}&end={today}", student), courseId=cid))

expected = {"Dossier enregistré", "Dossier transmis", "Dossier validé", "Paiement reçu", "Inscription confirmée",
            "Nouvelle note", "Absence signalée"}
wait("notifications reçues", lambda: expected <= {n["title"] for n in ok("GET", "/api/notifications/mine", student)})
report = wait("rapports à jour", lambda: (lambda r: r if only(
    r["byClass"], name=f"{field['name']} · L1", students=1, revenue=52000, average=14.8, absences=1) else None)(
    ok("GET", "/api/reports/summary", admin)))
print(f"Parcours réussi : {report['students']} inscrit(s), {report['courses']} matière(s), "
      f"{report['revenue']} FCFA encaissés.")
