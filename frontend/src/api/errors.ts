/** Erreur renvoyée par un service (RFC 9457, application/problem+json). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly detail: string,
    readonly fields: { field: string; message: string }[] = [],
    /** Secondes à attendre (en-tête Retry-After), pour un compte verrouillé. */
    readonly retryAfter: number | null = null,
  ) {
    super(detail || code);
  }
}

const UNAVAILABLE = 'CampusConnect est momentanément indisponible. Réessayez dans un instant.';

// Le champ `code` des services est stable : c'est lui qu'on traduit, pas le texte anglais.
const MESSAGES: Record<string, string> = {
  // connexion, compte
  BAD_CREDENTIALS: 'Email ou mot de passe incorrect.',
  FACE_AUTH_FAILED: 'Visage non reconnu, ou aucun visage enregistré pour cet email.',
  EMAIL_NOT_VERIFIED: 'Confirmez votre adresse email avant de vous connecter.',
  ACCOUNT_DISABLED: 'Ce compte est désactivé. Contactez l’administration.',
  ACCOUNT_LOCKED: 'Trop de tentatives échouées : le compte est verrouillé temporairement.',
  EMAIL_TAKEN: 'Un compte existe déjà avec cet email.',
  INVALID_CURRENT_PASSWORD: 'Le mot de passe actuel est incorrect.',
  SELF_LOCKOUT: 'Vous ne pouvez pas désactiver votre propre compte ni retirer votre rôle Administrateur.',
  USER_NOT_FOUND: 'Ce compte est introuvable.',
  // jetons
  TOKEN_MISSING: 'Connectez-vous pour continuer.',
  TOKEN_INVALID: 'Ce lien ou ce code est invalide, expiré ou déjà utilisé.',
  TOKEN_EXPIRED: 'Votre session a expiré. Reconnectez-vous.',
  TOKEN_REVOKED: 'Votre session a été fermée. Reconnectez-vous.',
  TOKEN_REUSED: 'Session réutilisée : toutes vos sessions ont été fermées par sécurité.',
  SESSION_EXPIRED: 'Votre session a expiré. Reconnectez-vous.',
  FORBIDDEN: 'Votre rôle ne permet pas cette action.',
  // visage
  FACE_LIMIT_REACHED: 'Nombre maximal de captures atteint. Supprimez-les pour recommencer.',
  FACE_MISMATCH: 'Ce visage ne correspond pas à celui déjà enregistré.',
  FACE_UNAVAILABLE: 'La reconnaissance faciale est indisponible pour le moment.',
  NO_FACE_DETECTED: 'Aucun visage détecté. Placez-vous face à la caméra, bien éclairé.',
  MULTIPLE_FACES: 'Plusieurs visages détectés : une seule personne doit être visible.',
  INVALID_IMAGE: 'Image illisible. Utilisez une photo JPEG ou PNG.',
  IMAGE_TOO_LARGE: 'Image trop lourde (5 Mo maximum).',
  // référentiel académique
  CODE_TAKEN: 'Ce code est déjà utilisé.',
  POSITION_TAKEN: 'Un autre niveau de ce cycle occupe déjà cette position.',
  FIELD_CYCLE_EXISTS: 'La filière propose déjà ce cycle.',
  PARENT_INACTIVE: 'Impossible de rattacher à un élément inactif. Activez-le d’abord.',
  RESOURCE_IN_USE:
    'Suppression impossible : d’autres éléments y sont rattachés. Supprimez-les ou passez celui-ci en inactif.',
  CONFLICT: 'Cette opération entre en conflit avec des données existantes.',
  FACULTY_NOT_FOUND: 'Cette faculté est introuvable.',
  DEPARTMENT_NOT_FOUND: 'Ce département est introuvable.',
  FIELD_NOT_FOUND: 'Cette filière est introuvable.',
  ACADEMIC_CYCLE_NOT_FOUND: 'Ce cycle est introuvable.',
  STUDY_LEVEL_NOT_FOUND: 'Ce niveau est introuvable.',
  FIELD_CYCLE_NOT_FOUND: 'Ce cycle n’est pas rattaché à la filière.',
  VALIDATION_FAILED: 'Certains champs sont invalides.',
  INVALID_PARAMETER: 'Un paramètre de la requête est invalide.',
  INVALID_SORT: 'Ce tri n’est pas possible.',
  // campus
  ALREADY_APPLIED: 'Vous avez déjà un dossier pour cette année.',
  LEVEL_NOT_ALLOWED: 'Ce diplôme ne donne pas accès à ce niveau.',
  NATIONAL_ID_TAKEN: 'Un dossier en cours utilise déjà ce numéro de CNI.',
  DOCUMENT_TOO_LARGE: 'Le justificatif ne doit pas dépasser 2 Mo.',
  DOCUMENT_NOT_FOUND: 'Ce dossier n’a pas de justificatif.',
  PAYLOAD_TOO_LARGE: 'Le fichier envoyé est trop lourd.',
  DUE_DATES_ORDER: 'La 2e tranche ne peut pas échoir avant la 1re.',
  ALREADY_DECIDED: 'Ce dossier a déjà été traité.',
  ENROLLMENT_NOT_FOUND: 'Ce dossier est introuvable.',
  ENROLLED_CANNOT_WITHDRAW: 'Seule l’administration peut annuler une inscription confirmée.',
  PREVIOUS_TRANCHE_UNPAID: 'Réglez d’abord la 1re tranche.',
  SESSION_NOT_FOUND: 'Cette séance est introuvable.',
  SESSION_CANCELLED: 'Cette séance a été annulée.',
  SESSION_NOT_STARTED: 'L’appel s’ouvre 15 minutes avant le début de la séance.',
  ROLL_CALL_CLOSED: 'L’appel de cette séance est clos (fin de la journée du cours). Demandez une correction à l’administration.',
  ALREADY_EXISTS: 'Cet élément existe déjà (code déjà utilisé ?).',
  COURSE_NOT_FOUND: 'Cette matière est introuvable. Si elle vient d’être créée, réessayez dans quelques secondes.',
  INVOICE_NOT_PAYABLE: 'Cette facture n’est plus à payer.',
  STUDENT_NOT_ENROLLED: 'Cet étudiant n’est pas dans cette classe.',
  ROOM_CONFLICT: 'La salle est déjà occupée à cet horaire.',
  CLASS_CONFLICT: 'Cette classe a déjà un cours à cet horaire.',
  TEACHER_CONFLICT: 'L’enseignant donne déjà un cours à cet horaire.',
  VALIDATION_ERROR: 'Certains champs sont invalides.',
  // indisponibilité : jamais de détail technique à l'écran
  GATEWAY_UNREACHABLE: UNAVAILABLE,
  SERVICE_UNAVAILABLE: UNAVAILABLE,
};

export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Une erreur inattendue est survenue.';
  if (error.code === 'VALIDATION_FAILED' && error.fields.length > 0) {
    return `Certains champs sont invalides : ${error.fields.map((f) => `${f.field} (${f.message})`).join(', ')}.`;
  }
  if (error.status >= 500) return MESSAGES[error.code] ?? UNAVAILABLE;
  return MESSAGES[error.code] ?? 'Cette action n’a pas pu aboutir.';
}

export function hasCode(error: unknown, code: string): error is ApiError {
  return error instanceof ApiError && error.code === code;
}
