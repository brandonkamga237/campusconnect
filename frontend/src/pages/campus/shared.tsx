import { useEffect, type ReactNode } from 'react';

const TONES = { good: 'badge-active', wait: 'badge-warning', off: 'badge-disabled', info: 'badge-neutral', late: 'badge-late' };

export const Tag = ({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) =>
  <span className={`badge ${TONES[tone]}`}>{children}</span>;

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="card table-card">
      <div className="table-scroll">
        <table>
          <thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </div>
  );
}

/** Les services se synchronisent par événements : on relit à intervalle régulier pour suivre. */
export function useRefresh(reload: () => void, every = 3000) {
  useEffect(() => {
    const timer = setInterval(reload, every);
    return () => clearInterval(timer);
  }, [reload, every]);
}
