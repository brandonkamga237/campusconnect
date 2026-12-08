<!-- nav-haut -->
<div class="nav-md">

| [Accueil](../../README.md) | [Sommaire](../README.md) | [Présentation](../presentation.md) | [Installation](../installation/README.md) | [Architecture](../architecture/README.md) | **Données** | [API](../api.md) | [Démonstration](../demonstration.md) | [Tests](../tests-et-ci.md) | [Contribuer](../contribuer.md) |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|

[CampusConnect](../../README.md) › [Documentation](../README.md) › [Données](README.md) › payment

<sub>DONNÉES</sub> &nbsp; [Vue d’ensemble](README.md) · [auth](auth-service.md) · [student](student-service.md) · [course](course-service.md) · [enrollment](enrollment-service.md) · **payment** · [notification](notification-service.md) · [grade](grade-service.md) · [attendance](attendance-service.md) · [timetable](timetable-service.md) · [reporting](reporting-service.md)

</div>
<!-- /nav-haut -->

# payment-service : modèle de données

Express · base `payment_db`

Les tarifs, les frais d'étude de chaque dossier et les trois versements de chaque dossier validé.

![Modèle de données](../images/donnees-payment.png)

## Tarifs par défaut

| Versement | Montant | Quand |
|---|---|---|
| Frais d'étude de dossier | 2 000 FCFA | dès le dépôt, pour transmettre le dossier ; jamais remboursés |
| Frais d'inscription | 50 000 FCFA | après validation, pour ouvrir l'espace étudiant |
| 1re tranche de la pension | 100 000 FCFA | avant son échéance |
| 2e tranche de la pension | 100 000 FCFA | après la 1re, avant son échéance |

L'administration peut changer les montants ; les versements déjà créés gardent le leur. Elle fixe aussi l'**échéance** des deux tranches (`fee_settings.due_date`), recopiée sur chaque facture (`bills.due_date`) et appliquée aux tranches impayées quand elle change. Une tranche n'est due qu'à son échéance **et** 30 jours au moins après l'inscription confirmée (`bills.grace_until`, posé à la réception de `enrollment.confirmed`). Une tranche impayée après cette date est **en retard** : une tâche périodique publie `payment.overdue`, une seule fois par échéance (`bills.reminded_at`). La 2e tranche ne se paie qu'après la 1re.

## États

![Cycle de vie d'un versement](../images/cycle-facture.png)

## Tables techniques

| Table | Colonnes | Rôle |
|---|---|---|
| `outbox` | `seq`, `event_id`, `type`, `body`, `sent_at` | événements à publier |
| `processed_events` | `event_id` | événements déjà traités |

## Événements

Publie `payment.succeeded`, `payment.overdue`. Écoute `enrollment.created` (brouillon : frais d'étude), `enrollment.approved`, `enrollment.confirmed` (début du délai de grâce), `enrollment.cancelled`.

<!-- nav-bas -->
<div class="nav-md">

---

[← enrollment](enrollment-service.md) &nbsp;·&nbsp; [↑ Haut de page](#) &nbsp;·&nbsp; [Sommaire](../README.md) &nbsp;·&nbsp; [notification →](notification-service.md)

</div>
<!-- /nav-bas -->
