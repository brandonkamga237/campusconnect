<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | [Architecture](../architecture/README.md) | **Données** | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Données](README.md) › enrollment

<sub>DONNÉES</sub> &nbsp; [Vue d’ensemble](README.md) · [auth](auth-service.md) · [student](student-service.md) · [course](course-service.md) · **enrollment** · [payment](payment-service.md) · [notification](notification-service.md) · [grade](grade-service.md) · [attendance](attendance-service.md) · [timetable](timetable-service.md) · [reporting](reporting-service.md)

</div>
<!-- /nav-haut -->

# enrollment-service : modèle de données

Express · base `enrollment_db`

L'inscription annuelle : un dossier de candidature par personne, étudié par l'administration. Règles complètes : [Candidature et inscription](../candidature.md).

![Modèle de données](../images/donnees-enrollment.png)

## Règles

- Un seul dossier en cours par personne et par année universitaire (index unique partiel). L'année commence en août.
- Un nouveau dossier est un **brouillon** (`DRAFT`) : il n'est transmis à l'administration (`SUBMITTED`) qu'une fois les frais d'étude payés.
- Identité séparée (nom, prénom), **CNI** (un seul dossier en cours par CNI et par année), diplôme dans une liste fermée, série pour le Bac.
- Le **niveau d'entrée** se déduit du diplôme : Bac ou A-Level → L1, BTS / HND / DUT → L3, Licence → M1, Master → M2.
- Le **justificatif** (PDF, JPEG ou PNG, 2 Mo au plus, contenu vérifié) est rangé à part, dans `application_documents`.
- L'inscription est confirmée dès que les **frais d'inscription** sont payés ; les tranches n'y changent rien.
- Une fois inscrit, seul l'administration peut annuler.
- Le **matricule** (`2026-0001`) est attribué à la première inscription confirmée, puis conservé les années suivantes.
- La réinscription est un nouveau dossier pour la nouvelle année : identité et diplôme repris, sans justificatif ni frais d'étude, niveau au choix.

![Cycle de vie d'un dossier](../images/cycle-inscription.png)

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `event_id`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Publie `enrollment.created`, `.submitted`, `.approved`, `.rejected`, `.confirmed`, `.cancelled`. Écoute `payment.succeeded` (`DOSSIER` transmet le dossier, `REGISTRATION` inscrit).

<!-- nav-bas -->
<div class="nav-md">

---

[← course](course-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [payment →](payment-service.md)

</div>
<!-- /nav-bas -->
