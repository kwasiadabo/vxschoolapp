import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchParentAnnouncements } from './api';
import { formatDate } from '../../lib/formatDate';
import { AnnouncementIcon, ChevronIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

export function ParentAnnouncementsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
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
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><AnnouncementIcon /></span>
        <div className="page-header-text">
          <h2>Announcements</h2>
          <p className="page-subhead">Notices and updates posted by your school.</p>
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
