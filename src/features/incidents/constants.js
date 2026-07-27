export const CATEGORY_LABELS = {
  BULLYING: 'Bullying',
  FIGHTING: 'Fighting',
  PROPERTY_DAMAGE: 'Property damage',
  ACADEMIC_DISHONESTY: 'Academic dishonesty',
  INSUBORDINATION: 'Insubordination',
  ATTENDANCE: 'Attendance',
  MISCONDUCT: 'Misconduct',
  SAFETY: 'Safety',
  OTHER: 'Other',
};

export const SEVERITY_LABELS = { MINOR: 'Minor', MAJOR: 'Major', SEVERE: 'Severe' };

export const STATUS_LABELS = { OPEN: 'Open', RESOLVED: 'Resolved' };

export const ACTION_TYPE_LABELS = {
  VERBAL_WARNING: 'Verbal warning',
  WRITTEN_WARNING: 'Written warning',
  DETENTION: 'Detention',
  SUSPENSION: 'Suspension',
  PARENT_MEETING: 'Parent meeting',
  PROBATION: 'Probation',
  TERMINATION: 'Termination',
  OTHER: 'Other',
};

export const ACTION_STATUS_LABELS = { PENDING: 'Pending', COMPLETED: 'Completed' };

export const CATEGORIES = Object.keys(CATEGORY_LABELS);
export const SEVERITIES = Object.keys(SEVERITY_LABELS);
export const STATUSES = Object.keys(STATUS_LABELS);
export const ACTION_TYPES = Object.keys(ACTION_TYPE_LABELS);
export const ACTION_STATUSES = Object.keys(ACTION_STATUS_LABELS);
