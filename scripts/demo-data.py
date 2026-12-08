#!/usr/bin/env python3
"""Remplit une pile démarrée avec une université de démonstration crédible.

Lancé tout seul par le service « seed » de Docker Compose (SEED_DEMO=false pour une base vide).
À la main : ./scripts/demo-data.py            # BASE_URL=http://localhost:3000 par défaut
Une fois la démonstration chargée, le relancer ne change rien ; un chargement interrompu reprend.

Mot de passe de tous les comptes : Demo-Passw0rd!
  awa.ndiaye        étudiante inscrite en Génie logiciel L3 (2e tranche à payer avant son échéance)
  mireille.abena    étudiante inscrite, 1re tranche à payer (aucun retard pendant 30 jours après l'inscription)
  junior.tchamba    dossier validé, doit payer ses frais d'inscription pour entrer sur le campus
  nadia.essomba     vient de créer son compte, aucun dossier
  franck.mvondo     dossier transmis (frais d'étude payés), à étudier par l'administration
  paul.mbarga       enseignant
"""
import base64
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
if os.getenv("SEED_DEMO", "true").lower() == "false":
    print("SEED_DEMO=false : aucune donnée de démonstration.")
    sys.exit(0)

LECTURERS = ["paul.mbarga", "sandrine.fotso", "alain.kamdem"]
FACULTIES = {"FS": "Faculté des Sciences", "FSEG": "Faculté des Sciences économiques et de gestion"}
DEPARTMENTS = {"INFO": ("FS", "Informatique"), "GEST": ("FSEG", "Gestion")}
FIELDS = {  # code : département, nom, cycles proposés
    "GL": ("INFO", "Génie logiciel", ["LICENCE", "MASTER"]),
    "RT": ("INFO", "Réseaux et télécommunications", ["LICENCE"]),
    "GES": ("GEST", "Gestion des entreprises", ["LICENCE"]),
}
COURSES = [  # code, intitulé, filière, niveau, semestre, crédits, enseignant, description
    ("INF301", "Architecture des systèmes distribués", "GL", "L3", 1, 6, "paul.mbarga", "Concevoir des applications faites de services qui coopèrent."),
    ("INF302", "Bases de données avancées", "GL", "L3", 1, 5, "sandrine.fotso", "Modéliser, interroger et protéger les données."),
    ("INF303", "Génie logiciel", "GL", "L3", 1, 5, "paul.mbarga", "Du besoin à la livraison, en équipe."),
    ("MAT301", "Probabilités et statistiques", "GL", "L3", 1, 4, "alain.kamdem", "Décrire l'incertain et raisonner sur des données."),
    ("MGT301", "Gestion de projet", "GL", "L3", 1, 3, "sandrine.fotso", "Planifier, répartir et suivre un travail."),
    ("INF351", "Sécurité des applications", "GL", "L3", 2, 5, "paul.mbarga", "Protéger les comptes et les données."),
    ("INF352", "Projet de fin de cycle", "GL", "L3", 2, 10, "sandrine.fotso", "Un produit complet, présenté devant un jury."),
    ("INF101", "Algorithmique", "GL", "L1", 1, 6, "paul.mbarga", "Raisonner avant de programmer."),
    ("MAT101", "Mathématiques discrètes", "GL", "L1", 1, 5, "alain.kamdem", "Logique, ensembles et graphes."),
    ("GES101", "Comptabilité générale", "GES", "L1", 1, 5, "sandrine.fotso", "Lire et tenir les comptes."),
    ("ECO101", "Microéconomie", "GES", "L1", 1, 4, "alain.kamdem", "Choix, prix et marchés."),
]
SLOTS = [  # matière, jour (0 = lundi), début, fin, salle
    ("INF301", 0, "08:00", "10:00", "Amphi A"), ("MAT301", 0, "10:15", "12:15", "Amphi B"),
    ("INF303", 1, "08:00", "10:00", "Salle B12"), ("INF302", 1, "10:15", "12:15", "Salle B12"),
    ("INF301", 2, "08:00", "10:00", "Labo 2"),
    ("INF303", 3, "08:00", "10:00", "Labo 1"), ("MGT301", 3, "10:15", "12:15", "Salle A05"),
    ("INF302", 4, "08:00", "10:00", "Labo 1"), ("INF301", 4, "10:15", "12:15", "Amphi A"),
    ("INF101", 1, "14:00", "16:00", "Amphi A"), ("MAT101", 2, "10:15", "12:15", "Salle C03"),
    ("GES101", 0, "14:00", "16:00", "Salle D01"), ("ECO101", 3, "14:00", "16:00", "Salle D01"),
]
# étudiant : (filière, niveau, état visé, versements faits après validation). Le niveau d'entrée vient du diplôme :
# Bac pour la L1, BTS / HND / DUT pour la L3 (docs/candidature.md).
REG, ENTRY, FULL = ["REGISTRATION"], ["REGISTRATION", "TRANCHE_1"], ["REGISTRATION", "TRANCHE_1", "TRANCHE_2"]
STUDENTS = {
    "awa.ndiaye": ("GL", "L3", "ENROLLED", ENTRY), "eric.nkoulou": ("GL", "L3", "ENROLLED", FULL),
    "mireille.abena": ("GL", "L3", "ENROLLED", REG), "serge.manga": ("GL", "L3", "ENROLLED", ENTRY),
    "grace.ewane": ("GL", "L3", "ENROLLED", FULL), "yannick.djomo": ("GL", "L1", "ENROLLED", ENTRY),
    "clarisse.ngono": ("GL", "L1", "ENROLLED", FULL), "boris.talla": ("GES", "L1", "ENROLLED", ENTRY),
    "junior.tchamba": ("GL", "L3", "APPROVED", []), "franck.mvondo": ("GL", "L3", "SUBMITTED", []),
    "linda.ekani": ("GES", "L1", "SUBMITTED", []), "nadia.essomba": None,
}
SERIES = "CDACDCAD"  # séries du Bac des bacheliers, à tour de rôle
# matière : {étudiant : (contrôle continu, examen ou None)}
MARKS = {
    "INF301": {"awa.ndiaye": (15, 17), "eric.nkoulou": (12, 13), "mireille.abena": (14, 15), "serge.manga": (8, 9), "grace.ewane": (16, 18)},
    "INF302": {"awa.ndiaye": (13, 14), "eric.nkoulou": (11, 12), "mireille.abena": (10, 13), "serge.manga": (12, 8), "grace.ewane": (17, 16)},
    "INF303": {"awa.ndiaye": (16, None), "eric.nkoulou": (13, None), "grace.ewane": (15, None)},
    "MAT301": {"awa.ndiaye": (12.5, None), "serge.manga": (15, None)},
}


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
        try:
            result = probe()
        except OSError:  # l'application n'écoute pas encore
            result = None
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


def ensure(path, code, body):
    """Crée l'élément du référentiel, ou retrouve celui qui porte déjà ce code."""
    found = [i for i in ok("GET", f"{path}?q={code}&size=100", admin)["content"] if i["code"] == code]
    return found[0] if found else ok("POST", path, admin, {"code": code, **body})


def account(name, role):
    """Le compte de démonstration, créé s'il n'existe pas encore."""
    found = [u for u in ok("GET", f"/api/auth/users?q={email(name)}", admin)["content"] if u["email"] == email(name)]
    body = {"email": email(name), "password": PASSWORD, "roles": [role]}
    return (found[0] if found else ok("POST", "/api/auth/users", admin, body))["id"]


def person(name):
    return " ".join(part.capitalize() for part in name.split("."))


def certificate(lines):
    """Un PDF d'une page, assez vrai pour s'afficher dans l'aperçu de l'administration."""
    def escape(text):
        return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    text = "BT /F1 13 Tf 72 770 Td 22 TL " + " ".join(f"({escape(line)}) Tj T*" for line in lines) + " ET"
    stream = text.encode("cp1252")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    ]
    pdf, offsets = bytearray(b"%PDF-1.4\n"), []
    for number, body in enumerate(objects, 1):
        offsets.append(len(pdf))
        pdf += b"%d 0 obj\n" % number + body + b"\nendobj\n"
    xref = len(pdf)
    pdf += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1)
    pdf += b"".join(b"%010d 00000 n \n" % offset for offset in offsets)
    pdf += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objects) + 1, xref)
    return base64.b64encode(bytes(pdf)).decode()


# Rien n'est créé tant que tous les services ne répondent pas : juste après un démarrage, la passerelle
# met un moment à les découvrir.
print("Attente des services…")
until("auth-service", lambda: call("GET", "/api/auth/ping")[0] == 200, seconds=900)
admin = login(os.getenv("ADMIN_EMAIL", f"admin@{DOMAIN}"), os.getenv("ADMIN_PASSWORD", "Admin123!"))
for path in ("/api/faculties", "/api/students", "/api/courses", "/api/enrollments/mine", "/api/payments/fees",
             "/api/notifications/mine", "/api/grades/mine", "/api/attendance/mine", "/api/timetable",
             "/api/reports/summary"):
    until(path, lambda: call("GET", path, admin)[0] == 200, seconds=300)
# Le dossier de linda.ekani est la toute dernière chose créée : s'il existe, tout a été chargé.
if any(a["studentEmail"] == email("linda.ekani") for a in ok("GET", "/api/enrollments", admin)):
    print("La démonstration est déjà chargée.")
    sys.exit(0)

print("Comptes…")
ids = {name: account(name, "LECTURER") for name in LECTURERS}
ids.update({name: account(name, "STUDENT") for name in STUDENTS})

print("Facultés, départements et filières…")
faculties = {c: ensure("/api/faculties", c, {"name": n})["id"] for c, n in FACULTIES.items()}
departments = {c: ensure("/api/departments", c, {"name": n, "facultyId": faculties[f]})["id"]
               for c, (f, n) in DEPARTMENTS.items()}
cycles = {c["code"]: c["id"] for c in ok("GET", "/api/academic-cycles", admin)}
levels = {lv["code"]: lv["id"] for lv in ok("GET", "/api/study-levels", admin)}
fields = {}
for code, (department, name, offered) in FIELDS.items():
    fields[code] = ensure("/api/fields", code, {"name": name, "departmentId": departments[department]})["id"]
    for cycle in offered:
        status, data = call("POST", f"/api/fields/{fields[code]}/cycles", admin, {"academicCycleId": cycles[cycle]})
        if status not in (201, 409):
            sys.exit(f"ÉCHEC cycle {cycle} de {code} : {status} {data}")


def classroom(field, level):
    return {"fieldId": fields[field], "fieldName": FIELDS[field][1], "levelId": levels[level], "levelCode": level}


print("Frais et échéances…")
# La 1re tranche tombe bientôt, la 2e plus tard dans l'année.
fees = {f["kind"]: f["amount"] for f in ok("GET", "/api/payments/fees", admin)}
ok("PUT", "/api/payments/fees", admin, {**fees, "dueDates": {
    "TRANCHE_1": (date.today() + timedelta(days=20)).isoformat(),
    "TRANCHE_2": (date.today() + timedelta(days=70)).isoformat()}})

print("Matières et calendrier…")
courses = {c["code"]: c["id"] for c in ok("GET", "/api/courses", admin)}
for code, title, field, level, semester, credit, teacher, description in COURSES:
    if code in courses:
        continue
    courses[code] = ok("POST", "/api/courses", admin, {
        "code": code, "title": title, "description": description, "semester": semester, "credits": credit,
        "teacherId": ids[teacher], "teacherEmail": email(teacher), **classroom(field, level)})["id"]
today = date.today()
year = today.year if today.month >= 8 else today.year - 1
# La période couvre le 1er semestre et, quelle que soit la date, les semaines autour d'aujourd'hui.
starts = min(date(year, 10, 5), today - timedelta(weeks=4))
ends = max(date(year + 1, 1, 29), today + timedelta(weeks=8))
if (ends - starts).days > 366:
    starts, ends = today - timedelta(weeks=4), today + timedelta(weeks=8)
planned = {(s["courseId"], s["weekday"], s["startsAt"]) for s in ok("GET", "/api/timetable", admin)}
for code, weekday, start, end, room in SLOTS:
    if (courses[code], weekday, start) in planned:
        continue
    slot = {"courseId": courses[code], "weekday": weekday, "startsAt": start, "endsAt": end, "room": room,
            "startsOn": starts.isoformat(), "endsOn": ends.isoformat()}
    until(f"créneau {code}", lambda: call("POST", "/api/timetable", admin, slot)[0] == 201)

def apply(name):
    """Le candidat dépose son dossier (identité, CNI, diplôme et justificatif), s'il n'en a pas déjà un."""
    field, level = STUDENTS[name][:2]
    token = login(email(name))
    for current in ok("GET", "/api/enrollments/mine", token):
        if current["status"] not in ("REJECTED", "CANCELLED"):
            return token, current
    rank = list(STUDENTS).index(name)
    first, last = person(name).split(" ", 1)
    diploma = {"diploma": "BAC", "diplomaSeries": SERIES[rank % len(SERIES)]} if level == "L1" \
        else {"diploma": "BTS_HND_DUT", "diplomaSeries": None}
    title = f"Baccalauréat série {diploma['diplomaSeries']}" if level == "L1" else "BTS Informatique de gestion"
    document = certificate([
        "Document fictif, créé pour la démonstration de CampusConnect", "", f"Attestation de réussite : {title}",
        f"Titulaire : {last.upper()} {first}", "Session : juin " + str(date.today().year - 1), "Mention : Assez bien"])
    application = ok("POST", "/api/enrollments", token, {
        "firstName": first, "lastName": last, "phone": str(690000000 + 1117 * rank), "nationalId": f"CM{110204500 + rank}",
        **diploma, **classroom(field, level),
        "document": {"fileName": f"attestation-{name.replace('.', '-')}.pdf", "contentType": "application/pdf", "data": document}})
    return token, application


def pay(token, application, kinds):
    """Règle les versements demandés du dossier ; les factures naissent d'événements, on les attend."""
    def bills():
        found = {i["kind"]: i for i in ok("GET", "/api/payments/mine", token) if i["enrollmentId"] == application["id"]}
        return found if all(kind in found for kind in kinds) else None
    found = until(f"factures {kinds}", bills)
    for kind in kinds:
        if found[kind]["status"] == "PENDING":
            ok("POST", f"/api/payments/{found[kind]['id']}/pay", token, {"method": "MOBILE_MONEY"})


def submit(name):
    """Dépose le dossier et paie les frais d'étude : il arrive chez l'administration."""
    token, application = apply(name)
    if application["status"] == "DRAFT":
        pay(token, application, ["DOSSIER"])
        until(f"dossier transmis de {name}",
              lambda: ok("GET", "/api/enrollments/mine", token)[0]["status"] != "DRAFT")
    return token, ok("GET", "/api/enrollments/mine", token)[0]


print("Dossiers de candidature et paiements…")
for name, plan in STUDENTS.items():
    if plan is None or plan[2] == "SUBMITTED":
        continue
    target, payments = plan[2:]
    token, application = submit(name)
    if application["status"] == "SUBMITTED":
        ok("POST", f"/api/enrollments/{application['id']}/approve", admin, {})
    if payments:
        pay(token, application, payments)
    if target == "ENROLLED":
        until(f"inscription de {name}", lambda: ok("GET", "/api/enrollments/mine", token)[0]["status"] == "ENROLLED")

print("Notes et présences…")
for code, marks in MARKS.items():
    for name, (ca, exam) in marks.items():
        body = {"courseId": courses[code], "studentId": ids[name], "ca": ca, **({"exam": exam} if exam is not None else {})}
        until(f"note {code} de {name}", lambda: call("PUT", "/api/grades", admin, body)[0] == 200)

# L'appel des trois dernières semaines ; les séances du jour restent à faire pendant la démonstration.
since, yesterday = today - timedelta(weeks=3), today - timedelta(days=1)
meetings = until("séances connues du service des présences", lambda: call(
    "GET", f"/api/attendance/sessions?start={since}&end={yesterday}", admin)[1])
for index, meeting in enumerate(meetings):
    sheet = ok("GET", f"/api/attendance/sessions/{meeting['sessionId']}", admin)
    records = [{"studentId": s["studentId"],
                "present": not (index % 4 == 1 and s["studentEmail"] in (email("awa.ndiaye"), email("serge.manga")))}
               for s in sheet["students"]]
    ok("PUT", f"/api/attendance/sessions/{meeting['sessionId']}", admin, {"records": records})

# Les dossiers à étudier arrivent en dernier : ils sont en tête de l'activité de l'administration.
for name, plan in STUDENTS.items():
    if plan and plan[2] == "SUBMITTED":
        submit(name)

print(f"Démonstration prête sur {os.getenv('PUBLIC_URL', BASE)} (mot de passe des comptes : {PASSWORD}).")
