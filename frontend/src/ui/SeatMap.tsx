/**
 * Les places d'un cours, dessinées comme des sièges : occupées, libres, et la vôtre.
 * Au-delà de 40 places, chaque siège en représente plusieurs.
 */
export function SeatMap({ taken, capacity, mine = false }: { taken: number; capacity: number; mine?: boolean }) {
  const shown = Math.min(capacity, 40);
  const filled = capacity === 0 ? 0 : Math.max(taken > 0 ? 1 : 0, Math.round((taken / capacity) * shown));
  const left = Math.max(capacity - taken, 0);
  const label = left === 0 ? 'Complet' : `${left} place${left > 1 ? 's' : ''} libre${left > 1 ? 's' : ''} sur ${capacity}`;
  return (
    <div className="seatmap">
      <div className="seatmap-grid" aria-hidden="true">
        {Array.from({ length: shown }, (_, i) => (
          <span key={i} className={mine && i === 0 ? 'is-mine' : i < filled ? 'is-taken' : undefined} />
        ))}
      </div>
      <small>{label}</small>
    </div>
  );
}
