import { useQuery } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { fetchCurrentPeriodHistory } from './api';
import { formatDate } from '../../lib/formatDate';

const ENTITY_LABELS = { ACADEMIC_YEAR: 'Academic year', TERM: 'Term' };

// Mirrors financials/RevisionHistoryModal.jsx's layout — same ledger-list /
// revision-entry / revision-reason classes — for the CurrentPeriodChange
// audit trail behind "Set as current".
export function CurrentPeriodHistoryModal({ open, onClose }) {
  const { data: history = [], isLoading } = useQuery({
    queryKey: ['current-period-history'],
    queryFn: () => fetchCurrentPeriodHistory(),
    enabled: open,
  });

  return (
    <Modal open={open} onClose={onClose} title="Academic year & term history" wide>
      {isLoading ? (
        <p className="cell-muted">Loading history…</p>
      ) : history.length === 0 ? (
        <p className="cell-muted">No changes recorded yet.</p>
      ) : (
        <div className="ledger-list">
          {history.map((entry) => (
            <div key={entry.id} className="revision-entry">
              <div className="ledger-row">
                <span>{entry.changedByName || '—'}</span>
                <span className="cell-muted">{formatDate(entry.changedAt)}</span>
              </div>
              <p className="revision-reason">&quot;{entry.reason}&quot;</p>
              <div className="ledger-row">
                <span className="cell-muted">{ENTITY_LABELS[entry.entityType] || entry.entityType}</span>
                <span>{entry.previousCurrentLabel || '—'} &rarr; {entry.newCurrentLabel}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
