#!/usr/bin/env python3
"""Remplit une pile démarrée avec une université de démonstration grandeur nature.

Lancé tout seul par le service « seed » de Docker Compose (SEED_DEMO=false pour une base vide).
À la main : ./scripts/demo-data.py            # BASE_URL=http://localhost:3000 par défaut
Une fois la démonstration chargée, le relancer ne change rien ; un chargement interrompu reprend.
Tout passe par l'API publique, comme le ferait l'interface : chaque donnée suit les vraies règles métier.

Contenu : 2 facultés, 4 départements, 5 filières, 19 classes (L1 à M2), 115 matières, 16 enseignants,
environ 250 étudiants et candidats, un emploi du temps complet du 1er semestre, des notes et trois semaines d'appel.

Mot de passe de tous les comptes : Demo-Passw0rd!
  awa.ndiaye        étudiante inscrite en Génie logiciel L3 (2e tranche à payer avant son échéance)
  mireille.abena    étudiante inscrite, 1re tranche à payer (aucun retard pendant 30 jours après l'inscription)
  junior.tchamba    dossier validé, doit payer ses frais d'inscription pour entrer sur le campus
  nadia.essomba     vient de créer son compte, aucun dossier
  franck.mvondo     dossier transmis (frais d'étude payés), à étudier par l'administration
  paul.mbarga       enseignant en Génie logiciel L1, L3 et M1
Les autres comptes (prenom.nom@campusconnect.dev) sont listés dans l'administration, page Comptes.
"""
import base64
import json
import os
import random
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

BASE = os.getenv("BASE_URL", "http://localhost:3000")
PASSWORD = "Demo-Passw0rd!"
DOMAIN = "campusconnect.dev"
WORKERS = int(os.getenv("SEED_WORKERS", "8"))
if os.getenv("SEED_DEMO", "true").lower() == "false":
    print("SEED_DEMO=false : aucune donnée de démonstration.")
    sys.exit(0)
rng = random.Random(2026)  # mêmes données à chaque chargement


class Failure(Exception):
    pass


# --- l'université ---------------------------------------------------------------------------------

FACULTIES = {"FS": "Faculté des Sciences", "FSEG": "Faculté des Sciences économiques et de gestion"}
DEPARTMENTS = {"INFO": ("FS", "Informatique"), "MATH": ("FS", "Mathématiques"), "GEST": ("FSEG", "Gestion"),
               "ECON": ("FSEG", "Économie")}
FIELDS = {  # code : département, nom, cycles proposés
    "GL": ("INFO", "Génie logiciel", ["LICENCE", "MASTER"]),
    "RT": ("INFO", "Réseaux et télécommunications", ["LICENCE"]),
    "MI": ("MATH", "Mathématiques et informatique", ["LICENCE"]),
    "GES": ("GEST", "Gestion des entreprises", ["LICENCE", "MASTER"]),
    "ECO": ("ECON", "Économie appliquée", ["LICENCE"]),
}
LEVELS = {"LICENCE": ["L1", "L2", "L3"], "MASTER": ["M1", "M2"]}

# Matières de chaque classe : (code, intitulé, crédits, semestre). Au 1er semestre, les deux premières ont deux
# séances par semaine et la session normale (SN) déjà saisie ; les suivantes n'ont encore que le contrôle continu.
S = lambda *rows: rows  # noqa: E731
COURSES = {
    ("GL", "L1"): S(("INF101", "Algorithmique", 6, 1), ("MAT101", "Mathématiques discrètes", 5, 1), ("INF102", "Architecture des ordinateurs", 4, 1),
                    ("ANG101", "Anglais technique", 3, 1), ("INF151", "Programmation en C", 6, 2), ("INF152", "Systèmes d'exploitation", 5, 2)),
    ("GL", "L2"): S(("INF201", "Programmation orientée objet", 6, 1), ("INF202", "Bases de données", 5, 1), ("INF203", "Structures de données", 5, 1),
                    ("MAT201", "Probabilités", 4, 1), ("INF251", "Réseaux informatiques", 5, 2), ("INF252", "Développement web", 5, 2)),
    ("GL", "L3"): S(("INF301", "Architecture des systèmes distribués", 6, 1), ("INF302", "Bases de données avancées", 5, 1),
                    ("INF303", "Génie logiciel", 5, 1), ("MAT301", "Probabilités et statistiques", 4, 1), ("MGT301", "Gestion de projet", 3, 1),
                    ("INF351", "Sécurité des applications", 5, 2), ("INF352", "Projet de fin de cycle", 10, 2)),
    ("GL", "M1"): S(("INF401", "Architectures logicielles", 6, 1), ("INF402", "Intelligence artificielle", 6, 1), ("INF403", "Sécurité des systèmes", 5, 1),
                    ("MGT401", "Méthodes agiles", 4, 1), ("INF451", "Cloud et DevOps", 5, 2), ("MAT451", "Recherche opérationnelle", 4, 2)),
    ("GL", "M2"): S(("INF501", "Architectures microservices", 6, 1), ("INF502", "Big data", 6, 1), ("INF503", "Qualité logicielle", 5, 1),
                    ("MGT501", "Entrepreneuriat numérique", 4, 1), ("INF551", "Stage et mémoire", 20, 2), ("INF552", "Séminaire de recherche", 4, 2)),
    ("RT", "L1"): S(("RT101", "Électronique numérique", 6, 1), ("RT102", "Algorithmique pour les réseaux", 5, 1), ("MAT102", "Analyse pour l'ingénieur", 5, 1),
                    ("RT104", "Physique des ondes", 4, 1), ("RT151", "Programmation Python", 5, 2), ("ANG151", "Anglais professionnel", 3, 2)),
    ("RT", "L2"): S(("RT201", "Transmission de données", 6, 1), ("RT202", "Réseaux locaux", 6, 1), ("RT203", "Systèmes Linux", 4, 1),
                    ("RT204", "Signaux et systèmes", 4, 1), ("RT251", "Téléphonie sur IP", 5, 2), ("RT252", "Administration système", 5, 2)),
    ("RT", "L3"): S(("RT301", "Routage et commutation", 6, 1), ("RT302", "Sécurité des réseaux", 6, 1), ("RT303", "Réseaux mobiles", 5, 1),
                    ("RT304", "Virtualisation", 4, 1), ("RT351", "Projet tutoré", 6, 2), ("RT352", "Stage en entreprise", 8, 2)),
    ("MI", "L1"): S(("MI101", "Analyse 1", 6, 1), ("MI102", "Algèbre linéaire 1", 6, 1), ("MI103", "Initiation à la programmation", 5, 1),
                    ("MI104", "Logique mathématique", 3, 1), ("MI151", "Analyse 2", 6, 2), ("MI152", "Algèbre linéaire 2", 6, 2)),
    ("MI", "L2"): S(("MI201", "Analyse numérique", 6, 1), ("MI202", "Probabilités", 5, 1), ("MI203", "Programmation scientifique", 5, 1),
                    ("MI204", "Topologie", 4, 1), ("MI251", "Statistique", 5, 2), ("MI252", "Théorie des graphes", 5, 2)),
    ("MI", "L3"): S(("MI301", "Optimisation", 6, 1), ("MI302", "Calcul scientifique", 5, 1), ("MI303", "Statistique inférentielle", 5, 1),
                    ("MI304", "Théorie des langages", 4, 1), ("MI351", "Analyse de données", 6, 2), ("MI352", "Projet de licence", 6, 2)),
    ("GES", "L1"): S(("GES101", "Comptabilité générale", 6, 1), ("GES102", "Microéconomie", 5, 1), ("GES103", "Mathématiques financières", 5, 1),
                     ("GES104", "Droit des affaires", 4, 1), ("GES151", "Marketing", 5, 2), ("GES152", "Expression écrite", 3, 2)),
    ("GES", "L2"): S(("GES201", "Comptabilité analytique", 6, 1), ("GES202", "Gestion des ressources humaines", 5, 1), ("GES203", "Statistique descriptive", 4, 1),
                     ("GES204", "Fiscalité", 4, 1), ("GES251", "Finance d'entreprise", 6, 2), ("GES252", "Informatique de gestion", 4, 2)),
    ("GES", "L3"): S(("GES301", "Contrôle de gestion", 6, 1), ("GES302", "Audit", 5, 1), ("GES303", "Stratégie d'entreprise", 5, 1),
                     ("GES304", "Gestion de la production", 4, 1), ("GES351", "Projet professionnel", 5, 2), ("GES352", "Stage", 8, 2)),
    ("GES", "M1"): S(("GES401", "Finance de marché", 6, 1), ("GES402", "Management stratégique", 6, 1), ("ECO401", "Économétrie appliquée", 5, 1),
                     ("GES404", "Logistique et supply chain", 4, 1), ("GES451", "Méthodologie de recherche", 4, 2), ("GES452", "Marketing digital", 5, 2)),
    ("GES", "M2"): S(("GES501", "Gouvernance d'entreprise", 6, 1), ("GES502", "Ingénierie financière", 6, 1), ("GES503", "Leadership", 4, 1),
                     ("GES504", "Gestion des risques", 5, 1), ("GES551", "Stage et mémoire", 20, 2), ("GES552", "Séminaire professionnel", 4, 2)),
    ("ECO", "L1"): S(("ECO101", "Microéconomie", 6, 1), ("ECO102", "Macroéconomie", 6, 1), ("MAT103", "Mathématiques pour économistes", 5, 1),
                     ("ECO104", "Histoire des faits économiques", 3, 1), ("ECO151", "Statistique", 5, 2), ("ANG152", "Anglais économique", 3, 2)),
    ("ECO", "L2"): S(("ECO201", "Économie monétaire", 6, 1), ("ECO202", "Économie du développement", 5, 1), ("MAT203", "Probabilités", 4, 1),
                     ("ECO204", "Comptabilité nationale", 4, 1), ("ECO251", "Économie publique", 5, 2), ("ECO252", "Théories de la croissance", 5, 2)),
    ("ECO", "L3"): S(("ECO301", "Économétrie", 6, 1), ("ECO302", "Économie internationale", 5, 1), ("ECO303", "Politique économique", 5, 1),
                     ("ECO304", "Économie de l'environnement", 4, 1), ("ECO351", "Mémoire de licence", 8, 2), ("ECO352", "Stage", 6, 2)),
}
DESCRIPTIONS = ["Les fondamentaux, avec des travaux dirigés chaque semaine.", "Cours, études de cas et un projet en équipe.",
                "Des notions à la pratique, sur des exemples réels.", "Méthodes, outils et exercices corrigés."]

# Enseignants par département ; quelques affectations fixes pour la démonstration.
POOLS = {
    "INFO": ["paul.mbarga", "sandrine.fotso", "herve.nana", "carine.mbida", "olivier.etoa", "patrick.onana"],
    "MATH": ["alain.kamdem", "blaise.ngando", "berthe.fouda"],
    "GEST": ["aline.ewodo", "christelle.ndongo", "pierre.atangana", "joseph.essama"],
    "ECON": ["martine.biyong", "samuel.eyenga", "rose.abessolo"],
}
PREFIX_POOL = {"INF": "INFO", "RT": "INFO", "MAT": "MATH", "MI": "MATH", "GES": "GEST", "MGT": "GEST", "ECO": "ECON", "ANG": "ECON"}
FIXED = {"INF101": "paul.mbarga", "INF301": "paul.mbarga", "INF303": "paul.mbarga", "INF351": "paul.mbarga", "INF401": "paul.mbarga",
         "INF302": "sandrine.fotso", "INF352": "sandrine.fotso", "MGT301": "sandrine.fotso", "MAT301": "alain.kamdem",
         "MAT101": "alain.kamdem"}
LECTURERS = [name for pool in POOLS.values() for name in pool]

TIMES = [("08:00", "10:00"), ("10:15", "12:15"), ("13:30", "15:30"), ("15:45", "17:45")]
ROOMS = ["Amphi A", "Amphi B", "Amphi C", "Amphi 300", "Salle B12", "Salle B14", "Salle C03", "Salle C05", "Salle D01",
         "Salle D02", "Salle D07", "Labo 1", "Labo 2", "Labo 3", "Salle E10", "Salle E12", "Salle F01", "Salle F04", "Salle G02"]

# --- les étudiants --------------------------------------------------------------------------------

ENTRY, FULL, REG = ["REGISTRATION", "TRANCHE_1"], ["REGISTRATION", "TRANCHE_1", "TRANCHE_2"], ["REGISTRATION"]
NAMED = {  # nom : (filière, niveau, état visé, versements après validation)
    "awa.ndiaye": ("GL", "L3", "ENROLLED", ENTRY), "eric.nkoulou": ("GL", "L3", "ENROLLED", FULL),
    "mireille.abena": ("GL", "L3", "ENROLLED", REG), "serge.manga": ("GL", "L3", "ENROLLED", ENTRY),
    "grace.ewane": ("GL", "L3", "ENROLLED", FULL), "yannick.djomo": ("GL", "L1", "ENROLLED", ENTRY),
    "clarisse.ngono": ("GL", "L1", "ENROLLED", FULL), "boris.talla": ("GES", "L1", "ENROLLED", ENTRY),
    "junior.tchamba": ("GL", "L3", "APPROVED", []), "franck.mvondo": ("GL", "L3", "SUBMITTED", []),
}
MARKER = "linda.ekani"  # son dossier est la toute dernière chose créée : s'il existe, tout est chargé
SIZES = {"L1": 16, "L2": 13, "L3": 11, "M1": 9, "M2": 7}
FIRST = ["Aïcha", "Alain", "Albert", "Alice", "Amina", "André", "Anne", "Arnaud", "Audrey", "Bertrand", "Brice", "Carine",
         "Cédric", "Christian", "Claude", "Danielle", "David", "Diane", "Edith", "Emmanuel", "Estelle", "Fabrice", "Fatima",
         "Félix", "Flore", "Gaëlle", "Gilles", "Hélène", "Ibrahim", "Inès", "Jacques", "Jeanne", "Joël", "Josiane", "Kevin",
         "Larissa", "Laure", "Léon", "Lucie", "Marc", "Marcelle", "Martial", "Michel", "Moussa", "Nathalie", "Noël", "Olive",
         "Pascal", "Patience", "Paulette", "Prisca", "Rachel", "Raoul", "Ruth", "Salomon", "Sandra", "Sylvie", "Thierry",
         "Ulrich", "Valérie", "Vanessa", "Victor", "Yvan", "Yvette", "Zacharie"]
LAST = ["Abanda", "Ateba", "Bassong", "Belinga", "Bella", "Biloa", "Ebode", "Ekoto", "Elomo", "Essomba", "Eto", "Fokou",
        "Fonkou", "Hamadou", "Kamga", "Kemajou", "Kengne", "Mballa", "Mbarga", "Mbida", "Mefire", "Mengue", "Mvogo",
        "Nana", "Ndjock", "Ndongo", "Ngo", "Ngono", "Njoya", "Nkeng", "Noah", "Nyobe", "Obama", "Okala", "Olinga",
        "Ondoa", "Owona", "Sali", "Simo", "Tagne", "Tamba", "Tchinda", "Tchoupo", "Wamba", "Yakana", "Yemdji", "Zambo"]
REASONS = ["Justificatif illisible : merci de joindre un scan net de l'attestation",
           "Le diplôme présenté ne correspond pas à la filière demandée",
           "Capacité d'accueil de la filière atteinte pour cette année"]


def plain(text):
    """« Gaëlle » -> « gaelle », pour l'adresse email."""
    table = str.maketrans("àâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ", "aaaeeeeiioouuucAAAEEEEIIOOUUUC")
    return text.translate(table).lower().replace(" ", "")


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
    raise Failure(f"ÉCHEC : {label}")


def ok(method, path, token=None, body=None):
    status, data = call(method, path, token, body)
    if status >= 300:
        raise Failure(f"ÉCHEC {method} {path} : {status} {data}")
    return data


def login(address, password=PASSWORD):
    return ok("POST", "/api/auth/login", body={"email": address, "password": password})["accessToken"]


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



def person(name):
    return " ".join(part.capitalize() for part in name.split("."))


def account(name, role):
    """Le compte de démonstration, créé s'il n'existe pas encore."""
    found = [u for u in ok("GET", f"/api/auth/users?q={email(name)}", admin)["content"] if u["email"] == email(name)]
    body = {"email": email(name), "password": PASSWORD, "roles": [role]}
    return (found[0] if found else ok("POST", "/api/auth/users", admin, body))["id"]


def ensure(path, code, body):
    """Crée l'élément du référentiel, ou retrouve celui qui porte déjà ce code."""
    found = [i for i in ok("GET", f"{path}?q={code}&size=100", admin)["content"] if i["code"] == code]
    return found[0] if found else ok("POST", path, admin, {"code": code, **body})


def parallel(label, work, items):
    """Fait le travail en parallèle (comme plusieurs personnes devant leur écran) et s'arrête à la première erreur."""
    with ThreadPoolExecutor(WORKERS) as pool:
        for index, _ in enumerate(pool.map(work, items), 1):
            if index % 25 == 0:
                print(f"  {label} : {index}/{len(items)}", flush=True)


def main():
    global admin
    # Rien n'est créé tant que tous les services ne répondent pas : juste après un démarrage, la passerelle
    # met un moment à les découvrir.
    print("Attente des services…", flush=True)
    until("auth-service", lambda: call("GET", "/api/auth/ping")[0] == 200, seconds=900)
    admin = login(os.getenv("ADMIN_EMAIL", f"admin@{DOMAIN}"), os.getenv("ADMIN_PASSWORD", "Admin123!"))
    for path in ("/api/faculties", "/api/students", "/api/courses", "/api/enrollments/mine", "/api/payments/fees",
                 "/api/notifications/mine", "/api/grades/mine", "/api/attendance/mine", "/api/timetable",
                 "/api/reports/summary"):
        until(path, lambda: call("GET", path, admin)[0] == 200, seconds=300)
    if any(a["studentEmail"] == email(MARKER) for a in ok("GET", "/api/enrollments", admin)):
        print("La démonstration est déjà chargée.")
        return

    print("Facultés, départements, filières et cycles…", flush=True)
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
                raise Failure(f"ÉCHEC cycle {cycle} de {code} : {status} {data}")

    def classroom(field, level):
        return {"fieldId": fields[field], "fieldName": FIELDS[field][1], "levelId": levels[level], "levelCode": level}

    print(f"Enseignants ({len(LECTURERS)})…", flush=True)
    ids = {}
    def lecturer(name):
        ids[name] = account(name, "LECTURER")
    parallel("enseignants", lecturer, LECTURERS)

    print("Frais et échéances…", flush=True)
    fees = {f["kind"]: f["amount"] for f in ok("GET", "/api/payments/fees", admin)}
    ok("PUT", "/api/payments/fees", admin, {**fees, "dueDates": {
        "TRANCHE_1": (date.today() + timedelta(days=20)).isoformat(),
        "TRANCHE_2": (date.today() + timedelta(days=70)).isoformat()}})

    print(f"Matières ({sum(len(c) for c in COURSES.values())})…", flush=True)
    load = {name: 0 for name in LECTURERS}
    teacher_of = {}
    for (field, level), rows in COURSES.items():
        for code, *_ in rows:
            teacher = FIXED.get(code) or min(POOLS[PREFIX_POOL[code.rstrip("0123456789")]], key=lambda n: (load[n], n))
            teacher_of[code] = teacher
            load[teacher] += 1
    courses = {c["code"]: c["id"] for c in ok("GET", "/api/courses", admin)}
    todo = [(field, level, i, row) for (field, level), rows in COURSES.items() for i, row in enumerate(rows) if row[0] not in courses]
    def course(item):
        field, level, i, (code, title, credits, semester) = item
        teacher = teacher_of[code]
        courses[code] = ok("POST", "/api/courses", admin, {
            "code": code, "title": title, "description": DESCRIPTIONS[i % len(DESCRIPTIONS)], "semester": semester,
            "credits": credits, "teacherId": ids[teacher], "teacherEmail": email(teacher), **classroom(field, level)})["id"]
    parallel("matières", course, todo)

    print("Emploi du temps du 1er semestre…", flush=True)
    today = date.today()
    year = today.year if today.month >= 8 else today.year - 1
    # La période couvre le 1er semestre et, quelle que soit la date, les semaines autour d'aujourd'hui.
    starts = min(date(year, 10, 5), today - timedelta(weeks=4))
    ends = max(date(year + 1, 1, 29), today + timedelta(weeks=8))
    if (ends - starts).days > 366:
        starts, ends = today - timedelta(weeks=4), today + timedelta(weeks=8)
    busy_teacher, slots = set(), []
    for index, ((field, level), rows) in enumerate(COURSES.items()):
        room, busy_class = ROOMS[index], set()
        cells = [(d, t) for d in range(5) for t in range(len(TIMES))]
        cells = cells[index % len(cells):] + cells[:index % len(cells)]  # chaque classe commence ailleurs dans la semaine
        for rank, (code, *_rest) in enumerate(r for r in rows if r[3] == 1):
            days = set()
            for _ in range(2 if rank < 2 else 1):
                cell = next(c for c in cells if c not in busy_class and c[0] not in days
                            and (teacher_of[code], c) not in busy_teacher)
                busy_class.add(cell)
                busy_teacher.add((teacher_of[code], cell))
                days.add(cell[0])
                slots.append((code, cell[0], *TIMES[cell[1]], room))
    planned = {(s["courseId"], s["weekday"], s["startsAt"]) for s in ok("GET", "/api/timetable", admin)}
    def slot(item):
        code, weekday, start, end, room = item
        if (courses[code], weekday, start) in planned:
            return
        body = {"courseId": courses[code], "weekday": weekday, "startsAt": start, "endsAt": end, "room": room,
                "startsOn": starts.isoformat(), "endsOn": ends.isoformat()}
        until(f"créneau {code}", lambda: call("POST", "/api/timetable", admin, body)[0] == 201)
    parallel("créneaux", slot, slots)

    # --- étudiants ---
    taken = set(NAMED) | {MARKER, "nadia.essomba"}
    def new_name():
        while True:
            first, last = rng.choice(FIRST), rng.choice(LAST)
            name = f"{plain(first)}.{plain(last)}"
            if name not in taken:
                taken.add(name)
                return name, first, last
    display = {}
    plan = dict(NAMED)
    for field, level in COURSES:
        for _ in range(max(4, SIZES[level] + rng.randint(-2, 2))):
            name, first, last = new_name()
            display[name] = (first, last)
            r = rng.random()
            plan[name] = (field, level, "ENROLLED", FULL if r < 0.3 else ENTRY if r < 0.75 else REG)
    candidates = {}
    for field, level in COURSES:
        if level in ("L2",):
            continue
        for target in rng.sample(["SUBMITTED", "SUBMITTED", "APPROVED", "DRAFT", "REJECTED", None, None], 3):
            if target:
                name, first, last = new_name()
                display[name] = (first, last)
                candidates[name] = (field, level, target, [])
    ability = {name: min(18.5, max(4.0, rng.gauss(11.5, 3))) for name in [*plan, *candidates]}
    absent_rate = {name: rng.choice([0.02, 0.04, 0.05, 0.08, 0.12, 0.3]) for name in plan}

    def names_of(name):
        if name in display:
            return display[name]
        first, last = person(name).split(" ", 1)
        return first, last

    def apply(name, field, level, target):
        """Le candidat dépose son dossier (identité, CNI, diplôme et justificatif), s'il n'en a pas déjà un."""
        token = login(email(name))
        for current in ok("GET", "/api/enrollments/mine", token):
            if current["status"] not in ("REJECTED", "CANCELLED") or target == "REJECTED":
                return token, current
        first, last = names_of(name)
        # Le niveau d'entrée vient du diplôme ; la L2 s'obtient par équivalence, accordée à la validation.
        entry = "L1" if level == "L2" else level
        if entry == "L1":
            series = rng.choice("CDETI" if field in ("GL", "RT", "MI") else "ABCDG")
            series = "TI" if series in "TI" else series
            diploma, title = {"diploma": "BAC", "diplomaSeries": series}, f"Baccalauréat série {series}"
        else:
            code, title = {"L3": ("BTS_HND_DUT", "BTS Informatique de gestion"), "M1": ("LICENCE", f"Licence {FIELDS[field][1]}"),
                           "M2": ("MASTER", f"Master 1 {FIELDS[field][1]}")}[entry]
            diploma = {"diploma": code, "diplomaSeries": None}
        document = certificate([
            "Document fictif, créé pour la démonstration de CampusConnect", "", f"Attestation de réussite : {title}",
            f"Titulaire : {last.upper()} {first}", f"Session : juin {date.today().year - 1}",
            f"Mention : {rng.choice(['Passable', 'Assez bien', 'Bien', 'Très bien'])}"])
        rank = sorted(taken).index(name)
        application = ok("POST", "/api/enrollments", token, {
            "firstName": first, "lastName": last, "phone": str(650000000 + 7919 * rank),
            "nationalId": f"CM{110204500 + rank * 13}", **diploma, **classroom(field, entry),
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
                ok("POST", f"/api/payments/{found[kind]['id']}/pay", token, {"method": rng.choice(["MOBILE_MONEY", "MOBILE_MONEY", "CARD"])})

    def latest(token, application):
        return next(a for a in ok("GET", "/api/enrollments/mine", token) if a["id"] == application["id"])

    def journey(item):
        """Tout le parcours d'une personne, jusqu'à l'état voulu."""
        name, (field, level, target, payments) = item
        ids[name] = account(name, "STUDENT")
        token, application = apply(name, field, level, target)
        if target == "DRAFT" or application["status"] == "REJECTED":
            return
        if application["status"] == "DRAFT":
            pay(token, application, ["DOSSIER"])
            until(f"dossier transmis de {name}", lambda: latest(token, application)["status"] != "DRAFT")
        application = latest(token, application)
        if target == "REJECTED" and application["status"] == "SUBMITTED":
            ok("POST", f"/api/enrollments/{application['id']}/reject", admin, {"reason": rng.choice(REASONS)})
            return
        if target in ("APPROVED", "ENROLLED") and application["status"] == "SUBMITTED":
            granted = {"levelId": levels[level], "levelCode": level} if level != application["levelCode"] else {}
            ok("POST", f"/api/enrollments/{application['id']}/approve", admin, {"fieldName": FIELDS[field][1], **granted})
        if payments:
            pay(token, application, payments)
        if target == "ENROLLED":
            until(f"inscription de {name}", lambda: latest(token, application)["status"] == "ENROLLED")

    print(f"Étudiants : {len(plan)} inscriptions (dossier, frais d'étude, validation, paiements)…", flush=True)
    parallel("inscrits", journey, list(plan.items()))

    print("Notes du 1er semestre…", flush=True)
    members = {}
    for name, (field, level, target, _payments) in plan.items():
        if target == "ENROLLED":  # un dossier seulement validé n'est pas encore dans la classe
            members.setdefault((field, level), []).append(name)
    marks = []
    for (field, level), rows in COURSES.items():
        for rank, (code, *_rest) in enumerate(r for r in rows if r[3] == 1):
            difficulty = rng.uniform(-1.5, 1.0)
            for name in members.get((field, level), []):
                if name == "awa.ndiaye" and code == "INF303":
                    marks.append((code, name, 16, None))  # la SN d'Awa en Génie logiciel se saisit pendant la démonstration
                    continue
                if rng.random() < 0.04:
                    continue  # pas encore noté
                note = lambda: round(min(20, max(0, ability[name] + difficulty + rng.gauss(0, 2.2))) * 4) / 4  # noqa: E731
                marks.append((code, name, note(), note() if rank < 2 and rng.random() < 0.96 else None))
    def mark(item):
        code, name, ca, exam = item
        body = {"courseId": courses[code], "studentId": ids[name], "ca": ca, **({"exam": exam} if exam is not None else {})}
        until(f"note {code} de {name}", lambda: call("PUT", "/api/grades", admin, body)[0] == 200)
    parallel("notes", mark, marks)

    print("Appels des trois dernières semaines…", flush=True)
    # Les séances du jour restent à faire pendant la démonstration : l'appel s'ouvre 15 minutes avant le cours.
    since, yesterday = today - timedelta(weeks=3), today - timedelta(days=1)
    expected = sum(1 for s in slots)  # au moins une séance par créneau sur trois semaines
    meetings = until("séances connues du service des présences", lambda: (lambda r: r[1] if r[0] == 200 and len(r[1]) >= expected else None)(
        call("GET", f"/api/attendance/sessions?start={since}&end={yesterday}", admin)), seconds=180)
    by_email = {email(n): n for n in plan}
    def roll(meeting):
        sheet = ok("GET", f"/api/attendance/sessions/{meeting['sessionId']}", admin)
        records = [{"studentId": s["studentId"], "present": rng.random() >= absent_rate.get(by_email.get(s["studentEmail"]), 0.05)}
                   for s in sheet["students"]]
        if records:
            ok("PUT", f"/api/attendance/sessions/{meeting['sessionId']}", admin, {"records": records})
    parallel("appels", roll, meetings)

    print(f"Candidatures en cours ({len(candidates) + 1})…", flush=True)
    parallel("candidats", journey, list(candidates.items()))
    # Le dossier de Linda arrive en dernier : il marque la fin du chargement.
    journey((MARKER, ("GES", "L1", "SUBMITTED", [])))
    print(f"Démonstration prête sur {os.getenv('PUBLIC_URL', BASE)} (mot de passe des comptes : {PASSWORD}).")


if __name__ == "__main__":
    try:
        main()
    except Failure as error:
        sys.exit(str(error))
