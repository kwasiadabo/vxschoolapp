import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ThemeToggle } from '../../app/ThemeToggle';
import { useTheme } from '../../store/ThemeContext';
import { applyTenantAccent } from '../../lib/tenantAccentColor';
import { formatDate } from '../../lib/formatDate';
import { SchoolMarkIcon } from '../auth/icons';
import { getTenantSite } from './mockTenantSites';

const HERO_IMAGE_SRC = '/images/hero-school-children.jpg';

const PROGRAM_ICONS = {
  sprout: SproutIcon,
  book: BookIcon,
  users: UsersIcon,
  award: AwardIcon,
};

function SproutIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 21v-8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M12 13c0-3.5-2.5-6-7-6 0 3.5 2.5 6 7 6Zm0 0c0-4 2.8-7 7-7 0 4-2.8 7-7 7Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 5.5C4 4.7 4.7 4 5.5 4H12v16H5.5A1.5 1.5 0 0 1 4 18.5v-13ZM20 5.5c0-.8-.7-1.5-1.5-1.5H12v16h6.5a1.5 1.5 0 0 0 1.5-1.5v-13Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M15.5 6.2c1.5.4 2.5 1.7 2.5 3.3 0 1.5-1 2.9-2.5 3.3M18.5 20c0-2.8-1.7-5.1-4-5.8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function AwardIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M9 13.5 7.5 21l4.5-2.5 4.5 2.5-1.5-7.5" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function MapPinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 21s7-6.3 7-11.5A7 7 0 0 0 5 9.5C5 14.7 12 21 12 21Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="9.5" r="2.3" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 3.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3c0 1.1-.9 2-2 2C10.5 18.5 5.5 13.5 5.5 6.5c0-1.1.9-2 2-2Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4.5 7 12 12.5 19.5 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function HeroImage() {
  const [errored, setErrored] = useState(false);

  if (errored) {
    return (
      <div className="tenant-hero-image tenant-hero-image-fallback">
        <SchoolMarkIcon />
      </div>
    );
  }

  return (
    <img
      src={HERO_IMAGE_SRC}
      alt=""
      className="tenant-hero-image"
      loading="eager"
      onError={() => setErrored(true)}
    />
  );
}

function TenantSiteNotFound({ code }) {
  return (
    <div className="tenant-not-found">
      <span className="tenant-not-found-mark">
        <SchoolMarkIcon />
      </span>
      <h1>We couldn&apos;t find that school</h1>
      <p>
        There&apos;s no public site for &ldquo;{code}&rdquo;. Check the link you were given, or head back to the
        VX School platform.
      </p>
      <Link to="/" className="landing-btn landing-btn-primary">
        Go to VX School
      </Link>
    </div>
  );
}

export function TenantSitePage() {
  const { schoolCode } = useParams();
  const { theme } = useTheme();
  const site = getTenantSite(schoolCode);
  const year = new Date().getFullYear();

  useEffect(() => {
    applyTenantAccent(site?.accentHue ?? null, theme);
    return () => applyTenantAccent(null, theme);
  }, [site?.accentHue, theme]);

  if (!site) {
    return (
      <div className="landing">
        <ThemeToggle fixed />
        <TenantSiteNotFound code={schoolCode} />
      </div>
    );
  }

  const yearsRunning = year - site.founded;

  return (
    <div className="landing">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      <div className="tenant-utility-bar">
        <div className="tenant-utility-bar-inner">
          <a href={`tel:${site.phone.replace(/\s+/g, '')}`}>
            <PhoneIcon />
            {site.phone}
          </a>
          <a href={`mailto:${site.email}`}>
            <MailIcon />
            {site.email}
          </a>
          <Link to={`/s/${schoolCode}/login`} className="tenant-utility-portal-link">
            Portal login
          </Link>
        </div>
      </div>

      <header className="landing-header tenant-header">
        <div className="landing-header-inner">
          <span className="landing-brand">
            <SchoolMarkIcon />
            {site.name}
          </span>
          <nav className="landing-nav" aria-label="Primary">
            <a href="#about">About</a>
            <a href="#programs">Programs</a>
            <a href="#news">News</a>
            <a href="#contact">Contact</a>
          </nav>
          <div className="landing-header-actions">
            <ThemeToggle />
            <Link to={`/s/${schoolCode}/login`} className="landing-btn tenant-btn-gold">
              Portal login
            </Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="tenant-hero">
          <HeroImage />
          <div className="tenant-hero-scrim" />
          <div className="tenant-hero-content">
            <h1>{site.tagline}</h1>
            <p className="tenant-hero-copy">{site.heroSummary}</p>
            <div className="landing-hero-actions">
              <Link to={`/s/${schoolCode}/apply`} className="landing-btn tenant-btn-gold landing-btn-lg">
                Apply for admission
              </Link>
              <Link to={`/s/${schoolCode}/login`} className="landing-btn tenant-btn-ghost landing-btn-lg">
                Access the portal
              </Link>
            </div>
            <p className="tenant-hero-grades">{site.programs.map((p) => p.title).join(' · ')}</p>
          </div>
        </section>

        <nav className="tenant-quicklinks" aria-label="Quick links">
          <a href="#programs">
            <BookIcon />
            Programs
          </a>
          <Link to={`/s/${schoolCode}/apply`}>
            <SproutIcon />
            Admissions
          </Link>
          <a href="#news">
            <CalendarIcon />
            News
          </a>
          <a href="#contact">
            <MapPinIcon />
            Contact
          </a>
          <Link to={`/s/${schoolCode}/login`}>
            <UsersIcon />
            Portal
          </Link>
        </nav>

        <section className="tenant-stats-section">
          <div className="tenant-stats-backdrop" />
          <div className="tenant-stats-grid">
            <div className="tenant-stat-card">
              <span className="tenant-stat-icon">
                <CalendarIcon />
              </span>
              <span className="tenant-stat-value">{yearsRunning}</span>
              <span className="tenant-stat-label">years serving pupils</span>
            </div>
            <div className="tenant-stat-card">
              <span className="tenant-stat-icon">
                <UsersIcon />
              </span>
              <span className="tenant-stat-value">{site.studentPopulation.toLocaleString()}</span>
              <span className="tenant-stat-label">pupils enrolled</span>
            </div>
            <div className="tenant-stat-card">
              <span className="tenant-stat-icon">
                <BookIcon />
              </span>
              <span className="tenant-stat-value">{site.programs.length}</span>
              <span className="tenant-stat-label">programs offered</span>
            </div>
            <div className="tenant-stat-card">
              <span className="tenant-stat-icon">
                <AwardIcon />
              </span>
              <span className="tenant-stat-value">{site.highlightStat.value}</span>
              <span className="tenant-stat-label">{site.highlightStat.label}</span>
            </div>
          </div>
        </section>

        <section className="landing-section" id="about">
          <div className="landing-section-inner">
            <span className="landing-kicker">About us</span>
            <span className="tenant-gold-rule" />
            <h2>{site.name}</h2>
            <p className="landing-section-subhead">{site.about}</p>
          </div>
        </section>

        <section className="landing-section landing-section-muted" id="programs">
          <div className="landing-section-inner">
            <span className="landing-kicker">Programs</span>
            <h2>From early years through JHS.</h2>
            <div className="landing-feature-grid">
              {site.programs.map((program) => {
                const Icon = PROGRAM_ICONS[program.icon] || BookIcon;
                return (
                  <div className="landing-feature-card" key={program.title}>
                    <span className="landing-feature-icon">
                      <Icon />
                    </span>
                    <h3>{program.title}</h3>
                    <span className="tenant-gold-rule" />
                    <p>{program.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="landing-section" id="news">
          <div className="landing-section-inner">
            <span className="landing-kicker">News</span>
            <h2>What&apos;s happening at {site.name}.</h2>
            <div className="tenant-news-list">
              {site.announcements.map((item) => (
                <article className="tenant-news-item" key={item.title}>
                  <time className="tenant-news-date" dateTime={item.date}>
                    {formatDate(item.date)}
                  </time>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.excerpt}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-cta" id="contact">
          <div className="landing-cta-inner tenant-contact-inner">
            <h2>Get in touch</h2>
            <p>Have a question about admissions, fees, or a pupil already enrolled? Reach us directly.</p>
            <ul className="tenant-contact-list">
              <li>
                <MapPinIcon />
                {site.address}
              </li>
              <li>
                <PhoneIcon />
                <a href={`tel:${site.phone.replace(/\s+/g, '')}`}>{site.phone}</a>
              </li>
              <li>
                <MailIcon />
                <a href={`mailto:${site.email}`}>{site.email}</a>
              </li>
            </ul>
            <Link to="/login" className="landing-btn landing-btn-cta landing-btn-lg">
              Access the portal
            </Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <span className="landing-brand landing-brand-footer">
            <SchoolMarkIcon />
            {site.name}
          </span>
          <nav className="landing-footer-nav" aria-label="Footer">
            <a href="#about">About</a>
            <a href="#programs">Programs</a>
            <Link to="/login">Portal login</Link>
          </nav>
          <span className="landing-footer-copyright">
            &copy; {year} {site.name} &middot; Powered by{' '}
            <Link to="/" className="landing-footer-powered-by">
              VX School
            </Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
