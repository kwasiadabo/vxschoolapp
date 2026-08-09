import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchMyAssignments, fetchAssessmentGrid, createAssessmentItem, deleteAssessmentItem, upsertScore,
} from './api';
import { fetchAcademicYears, fetchTerms, fetchClasses } from '../academic/api';
import { fetchSubjects } from '../subjects/api';
import { Modal } from '../../components/Modal';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { PencilIcon, LightbulbIcon, ChevronIcon } from '../../app/AppLayout';

const EMPTY_ARRAY = [];
const EMPTY_OBJECT = {};

function draftKey(studentId, itemId) {
  return `${studentId}:${itemId}`;
}

export function AssessmentGridPage({ type, title, addLabel, description }) {
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const HeaderIcon = type === 'CLASSWORK' ? PencilIcon : LightbulbIcon;
  const [headerExpanded, setHeaderExpanded] = useState(true);

  const [academicYearId, setAcademicYearId] = useState('');
  const [termId, setTermId] = useState('');
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [search, setSearch] = useState('');
  const [scoreDrafts, setScoreDrafts] = useState({});
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemMax, setNewItemMax] = useState('');

  const { data: academicYears = EMPTY_ARRAY } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', academicYearId],
    queryFn: () => fetchTerms(academicYearId),
    enabled: !!academicYearId,
  });
  const { data: myAssignments, isLoading: myAssignmentsLoading } = useQuery({
    queryKey: ['assessment-my-assignments'], queryFn: fetchMyAssignments,
  });
  const { data: allClasses = EMPTY_ARRAY } = useQuery({
    queryKey: ['classes'],
    queryFn: () => fetchClasses(),
    enabled: !!myAssignments?.unrestricted,
  });
  const { data: allSubjects = EMPTY_ARRAY } = useQuery({
    queryKey: ['subjects'],
    queryFn: fetchSubjects,
    enabled: !!myAssignments?.unrestricted,
  });

  useEffect(() => {
    if (!academicYearId && academicYears.length > 0) {
      setAcademicYearId((academicYears.find((y) => y.isCurrent) || academicYears[0]).id);
    }
  }, [academicYears, academicYearId]);

  // A new year's terms aren't the same set as the old year's — drop the
  // stale selection instead of carrying over an id that no longer applies.
  useEffect(() => {
    setTermId('');
  }, [academicYearId]);

  useEffect(() => {
    if (!termId && terms.length > 0) {
      setTermId((terms.find((t) => t.isCurrent) || terms[0]).id);
    }
  }, [terms, termId]);

  const unrestricted = !!myAssignments?.unrestricted;
  const assignments = myAssignments?.assignments || EMPTY_ARRAY;

  const classOptions = unrestricted
    ? allClasses.map((c) => ({ id: c.id, name: c.name }))
    : [...new Map(assignments.map((a) => [a.classId, { id: a.classId, name: a.className }])).values()];

  const subjectOptions = unrestricted
    ? allSubjects.map((s) => ({ id: s.id, name: s.name }))
    : assignments
      .filter((a) => a.classId === classId)
      .map((a) => ({ id: a.subjectId, name: a.subjectName }));

  // Changing class narrows which subjects are valid (for a restricted
  // TEACHER); clear a subject selection that's no longer in scope.
  useEffect(() => {
    if (!unrestricted && subjectId && !subjectOptions.some((s) => s.id === subjectId)) {
      setSubjectId('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, unrestricted]);

  // Guards a stale/leftover class selection for a restricted TEACHER — e.g.
  // their assignments finish loading after a class was already picked, or
  // an assignment was revoked since. The dropdown itself only ever offers
  // in-scope classes, but this is the backstop that keeps state honest.
  useEffect(() => {
    if (!unrestricted && classId && !assignments.some((a) => a.classId === classId)) {
      setClassId('');
      setSubjectId('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignments, unrestricted]);

  const noAssignments = !myAssignmentsLoading && !unrestricted && assignments.length === 0;

  // Locked to the current academic year/term — no picker; this page is for
  // day-to-day mark entry, not historical record-keeping.
  const currentAcademicYear = academicYears.find((y) => y.id === academicYearId);
  const currentTerm = terms.find((t) => t.id === termId);

  const gridEnabled = !!classId && !!subjectId && !!termId;
  const gridQueryKey = ['assessment-grid', classId, subjectId, termId, type];
  // isLoading (not isFetching) — true only before this scope has ever
  // loaded, so saving a cell (which patches the cache below, not
  // invalidates it) never blanks the table back to a "Loading…" flash.
  // retry: false — a 403 (not assigned to this class/subject) won't resolve
  // itself by retrying, so don't delay the access-denied message.
  const { data: grid, isLoading: gridLoading, error: gridError } = useQuery({
    queryKey: gridQueryKey,
    queryFn: () => fetchAssessmentGrid({
      classId, subjectId, termId, type,
    }),
    enabled: gridEnabled,
    retry: false,
  });

  useEffect(() => {
    if (gridError) toast.error(getErrorMessage(gridError, 'You cannot access this class/subject.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridError]);

  const students = grid?.students || EMPTY_ARRAY;
  const items = grid?.items || EMPTY_ARRAY;
  // A stable empty-object fallback matters here, not just style — this feeds
  // a useEffect dependency array below, and a fresh `{}` literal on every
  // render (while `grid` is still undefined, e.g. before scope is selected)
  // never lets that effect's dependency comparison settle, causing a
  // render/effect/setState loop ("Maximum update depth exceeded").
  const savedScores = grid?.scores || EMPTY_OBJECT;

  // The roster is already ordered alphabetically by last name
  // (resolveRoster) — filtering preserves that order, no re-sort needed.
  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return students;
    return students.filter((s) => s.fullName.toLowerCase().includes(query));
  }, [students, search]);

  // Reseed drafts from the server whenever the grid's underlying data
  // changes — a scope switch (or a refetch after saving) is a fresh
  // editing session, same pattern as FeesPage's amount drafts.
  useEffect(() => {
    const next = {};
    students.forEach((student) => {
      items.forEach((item) => {
        const value = savedScores[student.id]?.[item.id];
        if (value !== undefined && value !== null) next[draftKey(student.id, item.id)] = String(value);
      });
    });
    setScoreDrafts(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, items, savedScores]);

  // Every mutation below patches the cached grid directly with the values
  // it already knows, instead of invalidating and refetching — a refetch
  // briefly clears `data`, which blanked the whole table back to a
  // "Loading…" flash on every single cell save.
  const createItemMutation = useMutation({
    mutationFn: createAssessmentItem,
    onSuccess: (item) => {
      queryClient.setQueryData(gridQueryKey, (prev) => (prev ? {
        ...prev,
        items: [...prev.items, {
          id: item.id, name: item.name, maxScore: Number(item.maxScore), type: item.type, createdByName: item.createdByName,
        }],
      } : prev));
      setAddModalOpen(false);
      setNewItemName('');
      setNewItemMax('');
      toast.success(`${type === 'CLASSWORK' ? 'Classwork' : 'Project'} added.`);
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, `Failed to add ${type === 'CLASSWORK' ? 'classwork' : 'project'}.`));
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: deleteAssessmentItem,
    onSuccess: (_data, itemId) => {
      queryClient.setQueryData(gridQueryKey, (prev) => {
        if (!prev) return prev;
        const scores = {};
        Object.entries(prev.scores).forEach(([studentId, byItem]) => {
          const { [itemId]: _removed, ...rest } = byItem;
          scores[studentId] = rest;
        });
        return { ...prev, items: prev.items.filter((i) => i.id !== itemId), scores };
      });
      toast.success('Removed.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to remove.'));
    },
  });

  const upsertScoreMutation = useMutation({
    mutationFn: upsertScore,
    onSuccess: (_data, variables) => {
      queryClient.setQueryData(gridQueryKey, (prev) => {
        if (!prev) return prev;
        const studentScores = { ...(prev.scores[variables.studentId] || {}) };
        studentScores[variables.itemId] = variables.rawScore === null || variables.rawScore === undefined
          ? null
          : Number(variables.rawScore);
        return { ...prev, scores: { ...prev.scores, [variables.studentId]: studentScores } };
      });
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to save score.'));
    },
  });

  const handleAddItem = (e) => {
    e.preventDefault();
    if (!newItemName.trim() || !newItemMax) return;
    createItemMutation.mutate({
      classId, subjectId, termId, type, name: newItemName.trim(), maxScore: Number(newItemMax),
    });
  };

  const handleDeleteItem = async (item) => {
    const ok = await confirm({
      title: 'Remove this item?',
      message: `Remove "${item.name}"? This also removes every student's score for it.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    deleteItemMutation.mutate(item.id);
  };

  const handleScoreBlur = (studentId, item) => {
    const key = draftKey(studentId, item.id);
    const raw = scoreDrafts[key];
    const savedValue = savedScores[studentId]?.[item.id];
    const savedString = savedValue === undefined || savedValue === null ? '' : String(savedValue);
    if ((raw || '') === savedString) return;

    const rawScore = raw === '' || raw === undefined ? null : Number(raw);
    if (rawScore !== null && (Number.isNaN(rawScore) || rawScore < 0 || rawScore > item.maxScore)) {
      toast.error(`Score must be between 0 and ${item.maxScore}.`);
      return;
    }
    upsertScoreMutation.mutate({ itemId: item.id, studentId, rawScore });
  };

  const rowAverage = (studentId) => {
    const percents = items
      .map((item) => {
        const key = draftKey(studentId, item.id);
        const raw = scoreDrafts[key];
        if (raw === undefined || raw === '') return null;
        const numeric = Number(raw);
        if (Number.isNaN(numeric)) return null;
        return (numeric / item.maxScore) * 100;
      })
      .filter((v) => v !== null);
    if (percents.length === 0) return null;
    return percents.reduce((sum, p) => sum + p, 0) / percents.length;
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><HeaderIcon /></span>
        <div className="page-header-text">
          <h2>{title}</h2>
          <p className="page-subhead">{description}</p>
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

      {noAssignments ? (
        <p className="cell-muted">
          You have not been assigned as the teacher for any class or subject yet. Contact your school administrator
          to get assigned before you can record marks.
        </p>
      ) : (
      <PageCard>
        <PageCard.Header>
          <div className="fee-amount-scope-row">
            <div className="form-field">
              <label>Academic year</label>
              <p className="form-field-static">{currentAcademicYear?.name || '—'}</p>
            </div>
            <div className="form-field">
              <label>Term</label>
              <p className="form-field-static">{currentTerm?.name || '—'}</p>
            </div>
            <div className="form-field">
              <label htmlFor="assessment-class">Class</label>
              <select id="assessment-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="" disabled>Select class</option>
                {classOptions.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="assessment-subject">Subject</label>
              <select
                id="assessment-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                disabled={!unrestricted && !classId}
              >
                <option value="" disabled>Select subject</option>
                {subjectOptions.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="assessment-search">Search</label>
              <input
                id="assessment-search"
                className="filter-search"
                placeholder="Search by student name"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </PageCard.Header>

        <PageCard.Body>
          {!gridEnabled ? (
            <p className="cell-muted">Select a term, class, and subject to record scores.</p>
          ) : gridError ? (
            <p className="cell-muted">{getErrorMessage(gridError, 'You cannot access this class/subject.')}</p>
          ) : gridLoading ? (
            <p>Loading…</p>
          ) : (
            <>
              <div className="page-header-row">
                <p className="cell-muted">
                  Teacher: {grid?.assignedTeacher?.fullName || 'Not yet assigned'}
                </p>
                <button type="button" onClick={() => setAddModalOpen(true)}>{addLabel}</button>
              </div>

              {items.length === 0 ? (
                <p className="cell-muted">Nothing recorded yet — add one above.</p>
              ) : (
                <div className="table-scroll">
                  <table className="fee-grid">
                    <thead>
                      <tr>
                        <th>Student</th>
                        {items.map((item) => (
                          <th key={item.id}>
                            {item.name} <span className="cell-muted">/{item.maxScore}</span>
                            {' '}
                            <button type="button" className="fee-amount-clear-btn" onClick={() => handleDeleteItem(item)}>
                              Remove
                            </button>
                            {item.createdByName && (
                              <div className="cell-muted" style={{ fontWeight: 400 }}>by {item.createdByName}</div>
                            )}
                          </th>
                        ))}
                        <th>Average</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudents.map((student) => {
                        const average = rowAverage(student.id);
                        return (
                          <tr key={student.id}>
                            <td>{student.fullName}</td>
                            {items.map((item) => (
                              <td key={item.id}>
                                <input
                                  type="number"
                                  min="0"
                                  max={item.maxScore}
                                  step="0.01"
                                  className="fee-grid-input"
                                  value={scoreDrafts[draftKey(student.id, item.id)] ?? ''}
                                  onChange={(e) => setScoreDrafts((prev) => ({
                                    ...prev, [draftKey(student.id, item.id)]: e.target.value,
                                  }))}
                                  onBlur={() => handleScoreBlur(student.id, item)}
                                />
                              </td>
                            ))}
                            <td className="cell-muted">{average === null ? '—' : `${average.toFixed(1)}%`}</td>
                          </tr>
                        );
                      })}
                      {filteredStudents.length === 0 && (
                        <tr>
                          <td colSpan={items.length + 2} className="cell-muted">No students match this search.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </PageCard.Body>
      </PageCard>
      )}

      <Modal open={addModalOpen} onClose={() => setAddModalOpen(false)} title={addLabel}>
        <form className="modal-form" onSubmit={handleAddItem}>
          <div className="form-field">
            <label htmlFor="new-item-name">Name</label>
            <input
              id="new-item-name"
              placeholder="e.g. Quiz 1"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="form-field">
            <label htmlFor="new-item-max">Max score</label>
            <input
              id="new-item-max"
              type="number"
              min="0.01"
              step="0.01"
              value={newItemMax}
              onChange={(e) => setNewItemMax(e.target.value)}
            />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={() => setAddModalOpen(false)} disabled={createItemMutation.isPending}>
              Cancel
            </button>
            <button type="submit" disabled={createItemMutation.isPending || !newItemName.trim() || !newItemMax}>
              {createItemMutation.isPending ? 'Adding…' : 'Add'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ClassworkScoresPage() {
  return (
    <AssessmentGridPage
      type="CLASSWORK"
      title="Classwork Scores"
      addLabel="Add Classwork"
      description="Record classwork scores per student for your own records — enter the overall classwork mark separately on the Exam Scores page to include it in the term total. Add as many individual classwork items as you like, each out of its own maximum score; each student's average across them all shows in the last column."
    />
  );
}

export function ProjectScoresPage() {
  return (
    <AssessmentGridPage
      type="PROJECT"
      title="Project Scores"
      addLabel="Add Project"
      description="Record project scores per student for your own records — enter the overall classwork mark separately on the Exam Scores page to include it in the term total. Add as many individual projects as you like, each out of its own maximum score; each student's average across them all shows in the last column."
    />
  );
}
