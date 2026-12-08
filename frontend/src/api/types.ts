// Contrats JSON de auth-service et student-service (voir leurs Swagger).

export type Role = 'STUDENT' | 'LECTURER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'DISABLED';
export type RecordStatus = 'ACTIVE' | 'INACTIVE';

export interface Page<T> {
  content: T[];
  page: { size: number; number: number; totalElements: number; totalPages: number };
}

// --- auth-service ---------------------------------------------------------------------------

export interface UserSummary {
  id: string;
  email: string;
  roles: Role[];
}

export interface User extends UserSummary {
  status: UserStatus;
  emailVerified: boolean;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface Me extends User {
  faceEnrolled: boolean;
  faceTemplates: number;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  user: UserSummary;
}

export interface FaceTemplate {
  id: string;
  model: string;
  createdAt: string;
}

// --- student-service ------------------------------------------------------------------------

export interface Ref {
  id: string;
  code: string;
  name: string;
}

export interface CatalogRecord extends Ref {
  description: string | null;
  status: RecordStatus;
}

export interface Faculty extends CatalogRecord {
  createdAt: string;
  updatedAt: string;
}

export interface Department extends Faculty {
  faculty: Ref;
}

/** Filière. */
export interface Field extends Faculty {
  department: Ref;
  faculty: Ref;
}

export type AcademicCycle = CatalogRecord;

export interface StudyLevel extends Ref {
  academicCycle: Ref;
  position: number;
}

export interface FieldCycle {
  id: string;
  fieldId: string;
  academicCycle: Ref;
  status: RecordStatus;
}
