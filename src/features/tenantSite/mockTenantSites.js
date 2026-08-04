// Placeholder tenant data — stands in for a future public endpoint
// (e.g. GET /api/public/schools/:code) that returns a school's own public
// site content. Keyed by the school's provisioning `code` (see
// features/platform/SchoolsPage.jsx), which is the closest thing today to
// a URL-safe tenant identifier.
export const MOCK_TENANT_SITES = {
  RFA: {
    code: 'RFA',
    name: 'Radiant Fields Academy',
    tagline: 'Nurturing curious minds, from Creche to JHS.',
    heroSummary:
      'A co-educational day school in East Legon, pairing a structured academic core with room for pupils ' +
      'to ask questions, make things, and be known by name.',
    accentHue: 262,
    founded: 2011,
    studentPopulation: 640,
    motto: 'Every child, every day.',
    highlightStat: { value: '12:1', label: 'pupil-to-teacher ratio' },
    address: 'Plot 14, Adjiringanor Road, East Legon, Accra',
    phone: '+233 24 555 0142',
    email: 'admissions@radiantfields.edu.gh',
    about:
      'Radiant Fields Academy is a co-educational day school serving Creche through Junior High School. ' +
      'We pair a structured academic core with room for pupils to ask questions, make things, and be known ' +
      'by name — small class sizes and a low staff-to-pupil ratio keep it that way as we grow.',
    programs: [
      {
        title: 'Creche & Nursery',
        description: 'Ages 3 months–4 years. Play-based routines that build early language, motor skills, and confidence.',
        icon: 'sprout',
      },
      {
        title: 'Kindergarten',
        description: 'Ages 4–6. Structured pre-literacy and numeracy, alongside creative and social development.',
        icon: 'book',
      },
      {
        title: 'Primary',
        description: 'Basic 1–6. The national curriculum delivered with small classes and continuous assessment.',
        icon: 'users',
      },
      {
        title: 'Junior High',
        description: 'JHS 1–3. Exam-focused preparation for BECE alongside clubs, sports, and leadership roles.',
        icon: 'award',
      },
    ],
    announcements: [
      {
        date: '2026-07-14',
        title: 'Admissions open for the 2026/27 academic year',
        excerpt: 'Applications for Creche through JHS 2 are now open. Places are limited and offered on a rolling basis.',
      },
      {
        date: '2026-06-28',
        title: 'Inter-house sports day results',
        excerpt: 'Congratulations to Amber House for retaining the trophy for a second year running.',
      },
      {
        date: '2026-06-02',
        title: 'New library wing now open',
        excerpt: 'Our expanded library adds 40 reading seats and a dedicated early-years picture book corner.',
      },
    ],
  },
  NCS: {
    code: 'NCS',
    name: 'Nsawam Community School',
    tagline: 'A community school, built around its community.',
    heroSummary:
      'Affordable, quality education for families in and around Nsawam, taught by a staff that mostly ' +
      'grew up in the same community our pupils call home.',
    accentHue: 168,
    founded: 1998,
    studentPopulation: 410,
    motto: 'Together we grow.',
    highlightStat: { value: '95%', label: 'BECE pass rate' },
    address: 'Off Nsawam-Adoagyiri Road, Nsawam, Eastern Region',
    phone: '+233 20 333 7761',
    email: 'office@nsawamcommunity.edu.gh',
    about:
      'For over two decades, Nsawam Community School has offered affordable, quality education to families in ' +
      'and around Nsawam. We keep fees low and standards high, with a teaching staff that mostly grew up in ' +
      'the same community our pupils call home.',
    programs: [
      {
        title: 'Nursery',
        description: 'Ages 2–4. A calm, familiar environment for a child’s first years of school.',
        icon: 'sprout',
      },
      {
        title: 'Primary',
        description: 'Basic 1–6. Core literacy, numeracy, and science, with a strong local-language foundation.',
        icon: 'book',
      },
      {
        title: 'Junior High',
        description: 'JHS 1–3. BECE preparation alongside vocational skills electives.',
        icon: 'award',
      },
    ],
    announcements: [
      {
        date: '2026-07-10',
        title: '2026/27 registration now open',
        excerpt: 'Visit the school office on weekdays, 8am–3pm, to register — no appointment needed.',
      },
      {
        date: '2026-05-20',
        title: 'PTA meeting — 30 May',
        excerpt: 'All parents and guardians are invited to the second-term PTA meeting in the school hall.',
      },
    ],
  },
};

export function getTenantSite(code) {
  if (!code) return null;
  return MOCK_TENANT_SITES[code.toUpperCase()] || null;
}
