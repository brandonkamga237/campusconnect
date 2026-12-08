import { createContext, useContext } from 'react';

/**
 * L'espace de l'utilisateur. Un compte reste « visiteur » (candidat) tant que l'inscription annuelle n'est pas
 * faite : dossier validé, puis frais d'inscription réglés (les tranches de la pension n'y changent rien). Le personnel est créé par l'administration.
 */
export type Space = 'loading' | 'candidate' | 'student' | 'lecturer' | 'admin';

export const SpaceContext = createContext<Space>('loading');
export const useSpace = () => useContext(SpaceContext);

export const SPACE_LABELS: Record<Space, string> = {
  loading: '', candidate: 'Espace visiteur', student: 'Espace étudiant', lecturer: 'Espace enseignant', admin: 'Administration',
};
