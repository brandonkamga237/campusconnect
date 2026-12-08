import { Link } from 'react-router';
import { EmptyState } from '../ui';
import { useTitle } from '../ui/hooks';

const home = <Link className="btn btn-primary" to="/">Retour au tableau de bord</Link>;

export function NotFoundPage() {
  useTitle('Page introuvable');
  return <EmptyState title="Cette page n’existe pas" action={home}>Le lien est peut-être incomplet, ou l’élément a été supprimé.</EmptyState>;
}

export function ForbiddenPage() {
  useTitle('Accès refusé');
  return <EmptyState title="Accès réservé" action={home}>Cette page est réservée aux administrateurs.</EmptyState>;
}
