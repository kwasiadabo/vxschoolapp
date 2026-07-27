import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchChildren, fetchParentAnnouncements, fetchParentNewsletters } from './api';
import { fetchAcademicYears, fetchTerms } from '../academic/api';
import { useAuth } from '../../store/AuthContext';
import { formatDate } from '../../lib/formatDate';
import { renderMiniMarkdown } from '../../lib/miniMarkdown';

const EMPTY_ARRAY = [];
const ACCENTS = ['blue', 'violet', 'amber', 'green'];
const RECENT_COUNT = 2;

function firstName(fullName) {
  return (fullName || '').trim().split(/\s+/)[0] || '';
}

function AnnouncementIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 10v4a1 1 0 0 0 1 1h2l4.5 4V5L6 9H4a1 1 0 0 0-1 1Zm14.5-3a5 5 0 0 1 0 10M15 9.5a2.5 2.5 0 0 1 0 5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ParentHomePage() {
  const [showOlder, setShowOlder] = useState(false);
  const { user } = useAuth();
  const { data: children = EMPTY_ARRAY } = useQuery({ queryKey: ['parent-children'], queryFn: fetchChildren });
  const { data: announcements = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['parent-announcements'],
    queryFn: fetchParentAnnouncements,
  });

  const { data: newsletters = EMPTY_ARRAY } = useQuery({
    queryKey: ['parent-newsletters'],
    queryFn: fetchParentNewsletters,
  });
  const latestNewsletter = newsletters[0];

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const currentYear = academicYears.find((y) => y.isCurrent);
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', currentYear?.id],
    queryFn: () => fetchTerms(currentYear.id),
    enabled: !!currentYear,
  });
  const currentTerm = terms.find((t) => t.isCurrent);

  const recentAnnouncements = announcements.slice(0, RECENT_COUNT);
  const olderAnnouncements = announcements.slice(RECENT_COUNT);

  return (
    <div>
      <div className="parent-hero">
        <div className="parent-hero-decor" aria-hidden="true" />
        <div className="parent-hero-content">
          <div className="parent-hero-copy">
            <h2 className="parent-hero-title">Welcome back{user?.fullName ? `, ${firstName(user.fullName)}` : ''}</h2>
            <p className="parent-hero-subtitle">
              Stay up to date with {user?.schoolName || 'your school'}.
            </p>
            {(currentYear || currentTerm) && (
              <div className="parent-hero-term">
                {currentTerm && <span className="chip chip-blue">{currentTerm.name}</span>}
                {currentYear && <span className="chip chip-violet">{currentYear.name}</span>}
              </div>
            )}
          </div>
          <Link to="/parent/children" className="parent-hero-cta">
            My Children
            {children.length > 0 && <span className="parent-hero-cta-count">{children.length}</span>}
          </Link>
        </div>
      </div>

      {latestNewsletter && (
        <>
          <div className="page-header-row parent-section-header">
            <h3>Newsletter</h3>
            <Link to="/parent/newsletters">View all</Link>
          </div>
          <article className="announcement-card announcement-card-violet">
            <div className="announcement-card-main">
              <div className="announcement-card-head">
                <h4>{latestNewsletter.title}</h4>
                <time className="announcement-date">{formatDate(latestNewsletter.publishedAt)}</time>
              </div>
              <div className="announcement-body">{renderMiniMarkdown(latestNewsletter.body)}</div>
            </div>
          </article>
        </>
      )}

      <div className="page-header-row parent-section-header">
        <h3>Announcements</h3>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : announcements.length === 0 ? (
        <div className="announcement-empty">
          <p>No announcements from the school yet.</p>
          <p className="cell-muted">Newsletters and notices posted by your school will appear here.</p>
        </div>
      ) : (
        <>
          <div className="announcement-feed">
            {recentAnnouncements.map((a, index) => {
              const accent = ACCENTS[index % ACCENTS.length];
              return (
                <article key={a.id} className={`announcement-card announcement-card-${accent}`}>
                  <span className={`announcement-icon chip chip-${accent}`}>
                    <AnnouncementIcon />
                  </span>
                  <div className="announcement-card-main">
                    <div className="announcement-card-head">
                      <h4>{a.title}</h4>
                      <time className="announcement-date">{formatDate(a.createdAt)}</time>
                    </div>
                    <p className="announcement-body">{a.body}</p>
                  </div>
                </article>
              );
            })}
          </div>

          {olderAnnouncements.length > 0 && (
            <>
              <button
                type="button"
                className={`announcement-older-toggle${showOlder ? ' open' : ''}`}
                onClick={() => setShowOlder((v) => !v)}
              >
                {showOlder ? 'Hide' : `Show ${olderAnnouncements.length} earlier`} announcement{olderAnnouncements.length === 1 ? '' : 's'}
                <ChevronIcon />
              </button>

              {showOlder && (
                <div className="announcement-older-list">
                  {olderAnnouncements.map((a) => (
                    <div key={a.id} className="announcement-older-row">
                      <h5>{a.title}</h5>
                      <time className="announcement-date">{formatDate(a.createdAt)}</time>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
