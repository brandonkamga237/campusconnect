#!/usr/bin/env python3
"""Remplit une pile démarrée avec un campus de démonstration crédible.

    ./scripts/demo-data.py            # BASE_URL=http://localhost:3000 par défaut

Mot de passe de tous les comptes : Demo-Passw0rd!
  awa.ndiaye        étudiante inscrite (emploi du temps, notes, présences)
  junior.tchamba    candidat qui a choisi un cours et doit payer
  nadia.essomba     candidate qui vient de créer son compte
  paul.mbarga       enseignant
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request
from datetime import date, timedelta

BASE = os.getenv("BASE_URL", "http://localhost:3000")
PASSWORD = "Demo-Passw0rd!"
DOMAIN = "campusconnect.dev"

LECTURERS = ["paul.mbarga", "sandrine.fotso", "alain.kamdem"]
STUDENTS = ["awa.ndiaye", "junior.tchamba", "nadia.essomba", "eric.nkoulou", "mireille.abena", "serge.manga",
            "grace.ewane", "yannick.djomo", "clarisse.ngono", "boris.talla"]
COURSES = [  # code, intitulé, places, frais, enseignant, description
    ("INF301", "Architecture des systèmes distribués", 30, 25000, "paul.mbarga", "Concevoir des applications faites de services qui coopèrent."),
    ("INF214", "Bases de données", 40, 20000, "sandrine.fotso", "Modéliser, interroger et protéger les données."),
    ("INF202", "Algorithmique avancée", 20, 15000, "paul.mbarga", "Graphes, programmation dynamique et complexité."),
    ("MAT205", "Probabilités et statistiques", 60, 0, "alain.kamdem", "Décrire l'incertain et raisonner sur des données."),
    ("MGT110", "Gestion de projet", 25, 10000, "sandrine.fotso", "Planifier, répartir et livrer un travail d'équipe."),
]
SESSIONS = [  # cours, jour (0 = lundi), début, fin, salle
    ("INF301", 0, "08:00", "10:00", "Amphi A"), ("INF301", 3, "14:00", "16:00", "Labo 2"),
    ("INF214", 1, "10:15", "12:15", "Salle B12"), ("INF214", 4, "08:00", "10:00", "Labo 1"),
    ("INF202", 2, "08:00", "10:00", "Salle C03"), ("MAT205", 1, "14:00", "16:00", "Amphi B"),
    ("MGT110", 3, "10:15", "12:15", "Salle A05"),
]
ENROLLMENTS = {  # étudiant : cours confirmés
    "awa.ndiaye": ["INF301", "INF214", "MAT205"], "eric.nkoulou": ["INF301", "INF214", "INF202"],
    "mireille.abena": ["INF301", "INF202", "MGT110"], "serge.manga": ["INF301", "MAT205", "INF202"],
    "grace.ewane": ["INF214", "MGT110", "INF202"], "yannick.djomo": ["INF301", "INF214", "MAT205"],
    "clarisse.ngono": ["INF214", "MAT205", "MGT110"], "boris.talla": ["INF301", "INF202"],
}
GRADES = {"INF301": {"awa.ndiaye": 16.5, "eric.nkoulou": 13, "mireille.abena": 14.5, "serge.manga": 9},
          "INF214": {"awa.ndiaye": 14, "eric.nkoulou": 11.5, "grace.ewane": 17},
          "MAT205": {"awa.ndiaye": 12.5, "serge.manga": 15}}


def email(name):
    return f"{name}@{DOMAIN}"


def call(method, path, token=None, body=None):
    request = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body else None)
    request.add_header("Content-Type", "application/json")
    if token:
        request.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            text = response.read()
            return response.status, json.loads(text) if text else None
    except urllib.error.HTTPError as error:
        text = error.read()
        try:
            return error.code, json.loads(text)
        except ValueError:
            return error.code, text


def until(label, probe, seconds=60):
    """La synchronisation entre services est asynchrone : on réessaie."""
    deadline = time.time() + seconds
    while time.time() < deadline:
        result = probe()
        if result:
            return result
        time.sleep(0.7)
    sys.exit(f"ÉCHEC : {label}")


def ok(method, path, token=None, body=None):
    status, data = call(method, path, token, body)
    if status >= 300:
        sys.exit(f"ÉCHEC {method} {path} : {status} {data}")
    return data


def login(address, password=PASSWORD):
    return ok("POST", "/api/auth/login", body={"email": address, "password": password})["accessToken"]


admin = login(os.getenv("ADMIN_EMAIL", f"admin@{DOMAIN}"), os.getenv("ADMIN_PASSWORD", "Admin123!"))
if ok("GET", f"/api/auth/users?q={email('awa.ndiaye')}", admin)["content"]:
    sys.exit("La démonstration est déjà chargée.")

print("Comptes…")
ids = {}
for name, role in [(n, "LECTURER") for n in LECTURERS] + [(n, "STUDENT") for n in STUDENTS]:
    ids[name] = ok("POST", "/api/auth/users", admin, {"email": email(name), "password": PASSWORD, "roles": [role]})["id"]

print("Cours et emploi du temps…")
courses = {}
for code, title, capacity, fee, teacher, description in COURSES:
    courses[code] = ok("POST", "/api/courses", admin, {
        "code": code, "title": title, "capacity": capacity, "fee": fee, "description": description,
        "teacherId": ids[teacher], "teacherEmail": email(teacher)})["id"]
for code, weekday, start, end, room in SESSIONS:
    slot = {"courseId": courses[code], "weekday": weekday, "startsAt": start, "endsAt": end, "room": room}
    until(f"séance {code}", lambda: call("POST", "/api/timetable", admin, slot)[0] == 201)

print("Inscriptions et paiements…")


def enroll(token, code):
    return until(f"inscription {code}", lambda: (lambda r: r[1] if r[0] == 201 else None)(
        call("POST", "/api/enrollments", token, {"courseId": courses[code]})))


for name, codes in ENROLLMENTS.items():
    token = login(email(name))
    for code in codes:
        enrollment = enroll(token, code)
        if enrollment["status"] != "CONFIRMED":
            invoice = until("facture", lambda: next((i for i in ok("GET", "/api/payments/mine", token)
                                                     if i["enrollmentId"] == enrollment["id"]), None))
            ok("POST", f"/api/payments/{invoice['id']}/pay", token, {"method": "MOBILE_MONEY"})
enroll(login(email("junior.tchamba")), "INF214")  # laissée en attente de paiement

print("Notes et présences…")
for code, grades in GRADES.items():
    for name, score in grades.items():
        body = {"courseId": courses[code], "studentId": ids[name], "score": score}
        until(f"note {code}", lambda: call("PUT", "/api/grades", admin, body)[0] < 300)
for code in ("INF301", "INF214"):
    for weeks in (3, 2, 1):
        day = (date.today() - timedelta(weeks=weeks)).isoformat()
        sheet = until(f"appel {code}", lambda: call("GET", f"/api/attendance/courses/{courses[code]}?day={day}", admin)[1])
        records = [{"studentId": s["studentId"],
                    "present": not (weeks == 2 and s["studentEmail"] == email("awa.ndiaye") and code == "INF214")}
                   for s in sheet]
        ok("PUT", "/api/attendance", admin, {"courseId": courses[code], "day": day, "records": records})

print(f"Démonstration prête sur {BASE} (mot de passe des comptes : {PASSWORD}).")
