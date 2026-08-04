import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchParentNewsletters } from './api';
import { formatDate } from '../../lib/formatDate';
import { renderMiniMarkdown } from '../../lib/miniMarkdown';
import { NewsletterIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];

function NewsletterCard({ newsletter }) {
  return (
    <article className="announcement-card">
      <div className="announcement-card-main">
        <div className="announcement-card-head">
          <h4>{newsletter.title}</h4>
          <time className="announcement-date">{formatDate(newsletter.publishedAt)}</time>
        </div>
        <div className="announcement-body">{renderMiniMarkdown(newsletter.body)}</div>
      </div>
    </article>
  );
}

// Backend already returns newsletters newest-first (see
// newsletters/service.js's publishedAt DESC ordering) — the most recent one
// gets shown in full by default, everything before it is tucked behind a
// "View past newsletters" link so the page opens on what's current instead
// of a long scroll of history.
export function ParentNewslettersPage() {
  const { data: newsletters = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['parent-newsletters'],
    queryFn: fetchParentNewsletters,
  });
  const [showPast, setShowPast] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const [latest, ...past] = newsletters;

  return (
    <div>
      <div className="dashboard-hero">
        <div className="dashboard-hero-icon" aria-hidden="true">
          <NewsletterIcon />
        </div>
        <div className="dashboard-hero-body">
          <h2>Newsletters</h2>
          <p className="dashboard-subhead">
            Newsletters published by the school. New ones appear here as soon as the school publishes them, newest
            first.
          </p>
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : newsletters.length === 0 ? (
        <p className="cell-muted">No newsletters have been published yet.</p>
      ) : (
        <div className="announcement-feed">
          <NewsletterCard newsletter={latest} />

          {past.length > 0 && (
            <>
              <button type="button" className="link-button" onClick={() => setShowPast((v) => !v)}>
                {showPast ? 'Hide past newsletters' : `View past newsletters (${past.length})`}
              </button>

              {showPast && past.map((n) => (
                <div key={n.id}>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => setExpandedId((id) => (id === n.id ? null : n.id))}
                  >
                    {n.title} — {formatDate(n.publishedAt)}
                  </button>
                  {expandedId === n.id && <NewsletterCard newsletter={n} />}
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
