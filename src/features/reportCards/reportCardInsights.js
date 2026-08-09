// Derives "Areas of Strength" / "Areas Developing" from a student's own
// subject grades this term — shared by ReportCardDocument.jsx (screen) and
// reportCardPdf.js so both render the exact same grouping. Deliberately a
// *relative* distinction (this student's own best-achieved grade this term
// vs everything else), not a fixed absolute cutoff — a student whose best
// grade this term is a middling band still gets a meaningful "strength"
// list instead of an empty one, and the grouping never depends on a
// separately-configured threshold that could drift from the grade scale
// actually in use.
export function deriveStrengthsAndDeveloping(subjects) {
  const confirmed = (subjects || []).filter((s) => !s.pending && s.grade && s.totalScore !== null);
  if (confirmed.length === 0) return { strengths: [], developing: [] };

  const bestScore = Math.max(...confirmed.map((s) => s.totalScore));
  const bestGrade = confirmed.find((s) => s.totalScore === bestScore).grade;

  return {
    strengths: confirmed.filter((s) => s.grade === bestGrade).map((s) => s.subjectName),
    developing: confirmed.filter((s) => s.grade !== bestGrade).map((s) => s.subjectName),
  };
}

// Mirrors the backend's resolveGrade() (reportCards/service.js) — duplicated
// here rather than shared across the frontend/backend boundary, same as
// every other small helper this feature keeps per-side. Needed so the
// document's own "Average Scores" row (a client-side aggregate, not
// something the backend computes) can grade itself against the school's
// real configured bands instead of a hardcoded scale.
export function resolveGradeFromBands(totalScore, gradeBands) {
  if (!gradeBands || gradeBands.length === 0 || totalScore === null || totalScore === undefined) {
    return { grade: null, remark: null };
  }
  const sorted = [...gradeBands].sort((a, b) => a.minScore - b.minScore);
  let matched = null;
  for (const band of sorted) {
    if (totalScore >= band.minScore) matched = band;
    else break;
  }
  return matched ? { grade: matched.grade, remark: matched.remark } : { grade: null, remark: null };
}

// The subject table's summary row — averages of the confirmed rows' own
// CA/exam/total/class-average figures, the grade that average total falls
// into, and the most common (mode) effort grade among them. Purely a
// client-side aggregate of data already on the payload, not a separate
// backend computation.
export function deriveSubjectsAverageRow(subjects, gradeBands) {
  const confirmed = (subjects || []).filter((s) => !s.pending);
  if (confirmed.length === 0) return null;

  const avg = (key) => confirmed.reduce((sum, s) => sum + (s[key] ?? 0), 0) / confirmed.length;
  const totalScore = avg('totalScore');
  const { grade, remark } = resolveGradeFromBands(totalScore, gradeBands);

  const effortCounts = new Map();
  confirmed.forEach((s) => {
    if (s.effort) effortCounts.set(s.effort, (effortCounts.get(s.effort) || 0) + 1);
  });
  let effort = null;
  let effortCount = 0;
  effortCounts.forEach((count, effortGrade) => {
    if (count > effortCount) { effortCount = count; effort = effortGrade; }
  });

  const withClassAverage = confirmed.filter((s) => s.classAverage !== null && s.classAverage !== undefined);

  return {
    caScaled: avg('caScaled'),
    examScaled: avg('examScaled'),
    totalScore,
    grade,
    remark,
    effort,
    classAverage: withClassAverage.length > 0 ? withClassAverage.reduce((sum, s) => sum + s.classAverage, 0) / withClassAverage.length : null,
  };
}

// "3rd", "21st" — used by the promotion bar's position figure.
export function ordinal(n) {
  if (n === null || n === undefined) return '—';
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1: return `${n}st`;
    case 2: return `${n}nd`;
    case 3: return `${n}rd`;
    default: return `${n}th`;
  }
}
