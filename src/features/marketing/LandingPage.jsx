import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ThemeToggle } from '../../app/ThemeToggle';
import { SchoolMarkIcon } from '../auth/icons';

const HERO_IMAGE_SRC = '/images/hero-school-children.jpg';

// Each card gets its own hue from the app's existing token family (green,
// gold, violet, sky) — deliberately more varied than the rest of the app's
// one-accent rule, since this page's whole point is to read as warm and
// alive rather than a product-chrome screen.
const FEATURES = [
  {
    title: 'Multi-tenant by design',
    description:
      'Every school’s data is fully isolated, managed from one platform login for your administration team.',
    icon: TenantIcon,
    tone: 'green',
  },
  {
    title: 'Academic structure built in',
    description:
      'Academic years, terms, and levels — Pre-school through JHS — modeled the way Ghanaian schools actually run.',
    icon: CalendarIcon,
    tone: 'gold',
  },
  {
    title: 'Role-based access',
    description:
      'Platform admins, school admins, and staff each see exactly what they need — nothing more.',
    icon: ShieldIcon,
    tone: 'violet',
  },
  {
    title: 'Built for Ghana’s schools',
    description:
      'Level categories, terms, and workflows designed around the pre-tertiary system, not adapted from elsewhere.',
    icon: GlobeIcon,
    tone: 'sky',
  },
];

// A light-to-deep green progression across the three steps — doubles as a
// visual metaphor for moving further into the journey, and matches this
// page's deep-green accent (see .landing-marketing in index.css).
const STEPS = [
  {
    title: 'Set up your school',
    description: 'Tell us about your school and create your administrator account — takes a few minutes.',
    color: '#34d399',
  },
  {
    title: 'Choose a plan & pay',
    description: 'Select a subscription plan and complete payment to activate your school.',
    color: '#059669',
  },
  {
    title: 'Manage day to day',
    description: 'Administrators sign in to manage records, staff access, and academic operations.',
    color: '#065f46',
  },
];

const FAQS = [
  {
    question: 'How is our school’s data kept separate from others?',
    answer:
      'VX School is multi-tenant by design — every school is scoped to its own data at the platform level, so administrators only ever see their own school’s records.',
  },
  {
    question: 'Who can set up a new school?',
    answer:
      'Anyone can get started — use the “Create your school” button in the top navigation to fill in your school’s details and create your administrator account. No platform admin needed to begin.',
  },
  {
    question: 'Can we structure academic years the way our school already works?',
    answer:
      'Yes — academic years, terms, and levels (Pre-school through JHS) are configurable per school to match your existing calendar and structure.',
  },
  {
    question: 'How does pricing work?',
    answer:
      'Once your school details are submitted, you’ll choose a subscription plan and complete payment as part of onboarding — your school is activated right after.',
  },
];

function TenantIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="9" width="7" height="12" rx="1" stroke="currentColor" strokeWidth="1.6" />
      <rect x="14" y="3" width="7" height="18" rx="1" stroke="currentColor" strokeWidth="1.6" />
      <path d="M6 13h1M6 17h1M17 7h1M17 11h1M17 15h1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="16" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3l7 3v5.5c0 4.5-3 7.7-7 9.5-4-1.8-7-5-7-9.5V6l7-3Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9 12.2l2 2 4-4.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M3.5 12h17M12 3.5c2.2 2.3 3.4 5.2 3.4 8.5s-1.2 6.2-3.4 8.5c-2.2-2.3-3.4-5.2-3.4-8.5S9.8 5.8 12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function HeroImage() {
  const [errored, setErrored] = useState(false);

  if (errored) {
    return (
      <div className="landing-hero-image-fallback">
        <SchoolMarkIcon />
        <p>Add hero-school-children.jpg to frontend/public/images</p>
      </div>
    );
  }

  return (
    <img
      src={HERO_IMAGE_SRC}
      alt="Schoolchildren at a Ghanaian pre-tertiary school"
      className="landing-hero-image"
      loading="eager"
      onError={() => setErrored(true)}
    />
  );
}

export function LandingPage() {
  const year = new Date().getFullYear();

  return (
    <div className="landing landing-marketing">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      <header className="landing-header">
        <div className="landing-header-inner">
          <span className="landing-brand">
            <SchoolMarkIcon />
            VX School
          </span>
          <nav className="landing-nav" aria-label="Primary">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="landing-header-actions">
            <ThemeToggle />
            <Link to="/onboarding" className="landing-btn landing-btn-secondary">
              Create your school
            </Link>
            <Link to="/login" className="landing-btn landing-btn-primary">
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="landing-hero">
          <div className="landing-hero-inner">
            <div className="landing-hero-content">
              <span className="landing-eyebrow">Built for Ghana&apos;s pre-tertiary schools</span>
              <h1>School management, without the spreadsheets.</h1>
              <p className="landing-hero-copy">
                VX School gives platform administrators one place to provision schools, and gives
                each school&apos;s own administrators one place to run academic years, terms,
                levels, and staff access &mdash; with every school&apos;s data kept fully separate.
              </p>
              <div className="landing-hero-actions">
                <Link to="/login" className="landing-btn landing-btn-secondary landing-btn-lg">
                  Sign in
                </Link>
              </div>
              <ul className="landing-trust-row">
                <li>Multi-tenant by design</li>
                <li>Role-based access</li>
                <li>Academic year &amp; term management</li>
              </ul>
            </div>
            <div className="landing-hero-image-frame">
              <HeroImage />
            </div>
          </div>
        </section>

        <section className="landing-section" id="features">
          <div className="landing-section-inner">
            <span className="landing-kicker">Features</span>
            <h2>Everything a school office needs, in one login.</h2>
            <div className="landing-feature-grid">
              {FEATURES.map(({ title, description, icon: Icon, tone }) => (
                <div className="landing-feature-card" key={title}>
                  <span className={`landing-feature-icon landing-feature-icon-${tone}`}>
                    <Icon />
                  </span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section landing-section-muted" id="how-it-works">
          <div className="landing-section-inner">
            <span className="landing-kicker">How it works</span>
            <h2>From provisioning to day-to-day admin, in three steps.</h2>
            <ol className="landing-steps">
              {STEPS.map((step, index) => (
                <li className="landing-step" key={step.title}>
                  <span className="landing-step-number" style={{ '--step-color': step.color }}>
                    {index + 1}
                  </span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="landing-section landing-section-muted" id="faq">
          <div className="landing-section-inner landing-section-inner-narrow">
            <span className="landing-kicker">FAQ</span>
            <h2>Common questions</h2>
            <div className="landing-faq-list">
              {FAQS.map((faq) => (
                <details className="landing-faq-item" key={faq.question}>
                  <summary>{faq.question}</summary>
                  <p>{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-cta">
          <div className="landing-cta-inner">
            <h2>Ready to modernize your school&apos;s administration?</h2>
            <p>Sign in to manage your school, or use the button in the top navigation to create a new one.</p>
            <Link to="/login" className="landing-btn landing-btn-cta landing-btn-lg">
              Sign in
            </Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <span className="landing-brand landing-brand-footer">
            <SchoolMarkIcon />
            VX School
          </span>
          <nav className="landing-footer-nav" aria-label="Footer">
            <a href="#features">Features</a>
            <a href="#faq">FAQ</a>
            <Link to="/login">Sign in</Link>
          </nav>
          <span className="landing-footer-copyright">&copy; {year} VX School</span>
        </div>
      </footer>
    </div>
  );
}
