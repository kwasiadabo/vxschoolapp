import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchChildren } from './api';
import { formatDate } from '../../lib/formatDate';
import { formatGHS } from '../../lib/formatCurrency';
import { useState } from 'react';
import { ChevronIcon, StudentIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

export function MyChildrenPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const { data: children = EMPTY_ARRAY, isLoading } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><StudentIcon /></span>
        <div className="page-header-text">
          <h2>My Children</h2>
          <p className="page-subhead">
            Select a child to view their report card, bills, statement and attendance. Everything you see after this
            is specific to that one child — switching between them never mixes up their records.
          </p>
        </div>
        <button
          type="button"
          className="page-header-toggle"
          onClick={() => setHeaderExpanded((v) => !v)}
          aria-expanded={headerExpanded}
          aria-label={headerExpanded ? 'Collapse header' : 'Expand header'}
        >
          <ChevronIcon open={headerExpanded} />
        </button>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : children.length === 0 ? (
        <p className="cell-muted">No children are linked to your account yet. Contact your school if this seems wrong.</p>
      ) : (
        <div className="ward-grid">
          {children.map((child) => (
            <Link key={child.id} to={`/parent/children/${child.id}`} className="ward-tile">
              <div className="ward-tile-head">
                <span className="avatar avatar-md">
                  {child.photoUrl ? <img src={child.photoUrl} alt="" /> : child.fullName.charAt(0)}
                </span>
                <div className="ward-tile-identity">
                  <p className="ward-tile-name">{child.fullName}</p>
                  <p className="ward-tile-class">{child.className || 'No class assigned'}</p>
                </div>
              </div>

              <dl className="ward-tile-stats">
                <div className="ward-tile-stat">
                  <dt>Amount owed</dt>
                  <dd className={child.balancePesewas > 0 ? 'cell-negative' : 'cell-positive'}>
                    {formatGHS(Math.max(child.balancePesewas, 0))}
                  </dd>
                </div>
                <div className="ward-tile-stat">
                  <dt>Last payment</dt>
                  <dd>{child.lastPaymentDate ? formatDate(child.lastPaymentDate) : '—'}</dd>
                </div>
              </dl>

              <span className="ward-tile-link">View profile <span aria-hidden="true">→</span></span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
