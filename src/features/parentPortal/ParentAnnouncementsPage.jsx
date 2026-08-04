import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchParentAnnouncements } from './api';
import { formatDate } from '../../lib/formatDate';
import { AnnouncementIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

export function ParentAnnouncementsPage() {
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const { data: announcements = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['parent-announcements'],
    queryFn: fetchParentAnnouncements,
  });

  const toggleExpanded = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div>
      <div className="dashboard-hero">
        <div className="dashboard-hero-icon" aria-hidden="true">
          <AnnouncementIcon />
        </div>
        <div className="dashboard-hero-body">
          <h2>Announcements</h2>
          <p className="dashboard-subhead">
            Notices and updates posted by your school.
          </p>
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : announcements.length === 0 ? (
        <div className="announcement-empty">
          <p>No announcements from the school yet.</p>
          <p className="cell-muted">Notices posted by your school will appear here.</p>
        </div>
      ) : (
        <div className="announcement-feed">
          {announcements.map((a) => {
            const isExpanded = expandedIds.has(a.id);
            return (
              <article key={a.id} className="announcement-card">
                <span className="announcement-icon" aria-hidden="true">
                  <AnnouncementIcon />
                </span>
                <div className="announcement-card-main">
                  <div className="announcement-card-head">
                    <h4>{a.title}</h4>
                    <time className="announcement-date">{formatDate(a.createdAt)}</time>
                  </div>
                  <p className={`announcement-body${isExpanded ? '' : ' announcement-body-clamped'}`}>{a.body}</p>
                  <button type="button" className="announcement-view-toggle" onClick={() => toggleExpanded(a.id)}>
                    {isExpanded ? 'Hide' : 'View'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
