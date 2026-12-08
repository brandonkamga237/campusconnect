import { createContext, useContext } from 'react';

/**
 * L'espace de l'utilisateur. Un compte étudiant reste « candidat » tant qu'aucune inscription
 * n'est confirmée ; l'accès au campus s'ouvre ensuite. Les enseignants sont créés par l'administration.
 */
export type Space = 'loading' | 'candidate' | 'student' | 'lecturer' | 'admin';

export const SpaceContext = createContext<Space>('loading');
export const useSpace = () => useContext(SpaceContext);

export const SPACE_LABELS: Record<Space, string> = {
  loading: '', candidate: 'Espace candidat', student: 'Espace étudiant', lecturer: 'Espace enseignant', admin: 'Administration',
};
