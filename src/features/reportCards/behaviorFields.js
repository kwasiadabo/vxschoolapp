// Frontend mirror of backend/src/modules/reportCards/behaviorFields.js —
// single source of truth for the report card's fixed-schema sections on
// each side (the two can't literally share a module across the frontend/
// backend boundary), kept in exact sync by hand. Used by RemarksFormPage.jsx
// (the input form), ReportCardDocument.jsx/reportCardPdf.js (the printed
// document), and ExamScorePage.jsx (the Effort select).

export const BEHAVIOR_PROGRESS_FIELDS = [
  { key: 'abilityToCompleteTasks', label: 'Ability to Complete Tasks' },
  { key: 'completesSubmitsHomework', label: 'Completes and Submits Homework' },
  { key: 'endorsementOfSignedPapers', label: 'Endorsement of Signed Papers' },
  { key: 'sharingIdeasContributions', label: 'Sharing Ideas / Contributions' },
  { key: 'respectForOthers', label: 'Respect for Others' },
  { key: 'collaborationInGroups', label: 'Collaboration in Groups' },
  { key: 'organisationAndReliability', label: 'Organisation and Reliability' },
  { key: 'attitudeTowardsLearning', label: 'Attitude towards Learning' },
  { key: 'concentrationInClass', label: 'Concentration in Class' },
  { key: 'courtesyAndEmpathy', label: 'Courtesy and Empathy' },
  { key: 'dependabilityAndResponsibility', label: 'Dependability and Responsibility' },
  { key: 'leadershipAbility', label: 'Leadership Ability' },
];

export const GENERAL_COMMENTS_FIELDS = [
  { key: 'generalPersonality', label: 'General Personality' },
  { key: 'behaviour', label: 'Behaviour' },
  { key: 'friendships', label: 'Friendships' },
  { key: 'workingWithOthers', label: 'Working with Others' },
  { key: 'sharingIdeasAndContributions', label: 'Sharing Ideas and Contributions' },
];

export const LEARNING_BEHAVIOUR_FIELDS = [
  { key: 'beingReflective', label: 'Being Reflective' },
  { key: 'havingGoodRelationships', label: 'Having Good Relationships' },
  { key: 'beingResilient', label: 'Being Resilient' },
  { key: 'beingResourceful', label: 'Being Resourceful' },
  { key: 'takingRisks', label: 'Taking Risks' },
];

export const GROWTH_MINDSET_FIELDS = [
  { key: 'embracingChallenges', label: 'Embracing Challenges' },
  { key: 'persistingInFaceOfDifficulty', label: 'Persisting in the Face of Difficulty' },
  { key: 'seeingEffortAsPathToMastery', label: 'Seeing Effort as a Path to Mastery' },
  { key: 'learningFromCriticism', label: 'Learning from Criticism' },
  { key: 'findingLessonsAndInspiration', label: 'Finding Lessons and Inspiration' },
];

export const EFFORT_SCHEME = [
  { grade: 'A', label: 'Outstanding effort has been made' },
  { grade: 'B', label: 'Has worked very hard' },
  { grade: 'C', label: 'Making a reasonable effort' },
  { grade: 'D', label: 'More effort required' },
  { grade: 'E', label: 'Serious cause for concern, so much effort required' },
];
export const EFFORT_GRADES = EFFORT_SCHEME.map((e) => e.grade);
