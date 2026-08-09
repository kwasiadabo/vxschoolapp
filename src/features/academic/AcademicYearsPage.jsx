import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createAcademicYear,
  createTerm,
  fetchAcademicYears,
  setCurrentAcademicYear,
  setCurrentTerm,
  updateAcademicYear,
  updateTerm,
} from './api';
import { SetCurrentPeriodModal } from './SetCurrentPeriodModal';
import { CurrentPeriodHistoryModal } from './CurrentPeriodHistoryModal';
import { formatDate } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, StarIcon, CalendarIcon, ChevronIcon } from '../../app/AppLayout';
import { DatePicker } from '../../components/DatePicker';

const emptyYearForm = { name: '', startDate: '', endDate: '', isCurrent: false };
const emptyTermForm = { name: '', sequence: 1, startDate: '', endDate: '', isCurrent: false };

export function AcademicYearsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const [yearForm, setYearForm] = useState(emptyYearForm);
  const [termForms, setTermForms] = useState({});
  const [editingYearId, setEditingYearId] = useState(null);
  const [editYearForm, setEditYearForm] = useState(emptyYearForm);
  const [editingTermId, setEditingTermId] = useState(null);
  const [editTermForm, setEditTermForm] = useState(emptyTermForm);
  const [search, setSearch] = useState('');
  const [setCurrentTarget, setSetCurrentTarget] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const queryClient = useQueryClient();

  const { data: years = [], isLoading } = useQuery({
    queryKey: ['academic-years'],
    queryFn: fetchAcademicYears,
  });

  const filteredYears = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = query ? years.filter((year) => year.name.toLowerCase().includes(query)) : years;
    return [...matches].sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent));
  }, [years, search]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['academic-years'] });

  const createYearMutation = useMutation({
    mutationFn: createAcademicYear,
    onSuccess: () => {
      invalidate();
      setYearForm(emptyYearForm);
      toast.success('Academic year added.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to add academic year.'));
    },
  });

  const updateYearMutation = useMutation({
    mutationFn: ({ academicYearId, payload }) => updateAcademicYear(academicYearId, payload),
    onSuccess: () => {
      invalidate();
      setEditingYearId(null);
      toast.success('Academic year updated.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to update academic year.'));
    },
  });

  const createTermMutation = useMutation({
    mutationFn: ({ academicYearId, payload }) => createTerm(academicYearId, payload),
    onSuccess: () => {
      invalidate();
      toast.success('Term added.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to add term.'));
    },
  });

  const updateTermMutation = useMutation({
    mutationFn: ({ termId, payload }) => updateTerm(termId, payload),
    onSuccess: () => {
      invalidate();
      setEditingTermId(null);
      toast.success('Term updated.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to update term.'));
    },
  });

  const termFormFor = (yearId) => termForms[yearId] || emptyTermForm;
  const updateTermForm = (yearId, patch) =>
    setTermForms((prev) => ({ ...prev, [yearId]: { ...termFormFor(yearId), ...patch } }));

  const startEditingYear = (year) => {
    setEditingYearId(year.id);
    setEditYearForm({
      name: year.name,
      startDate: year.startDate,
      endDate: year.endDate,
      isCurrent: year.isCurrent,
    });
  };

  const startEditingTerm = (term) => {
    setEditingTermId(term.id);
    setEditTermForm({
      name: term.name,
      sequence: term.sequence,
      startDate: term.startDate,
      endDate: term.endDate,
      isCurrent: term.isCurrent,
    });
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><CalendarIcon /></span>
        <div className="page-header-text">
          <h2>Academic Years</h2>
          <p className="page-subhead">
            Set up academic years and their terms, and mark which one is current — attendance, billing, and
            timetables across the app all key off whichever year and term are current here.
          </p>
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

      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          createYearMutation.mutate(yearForm);
        }}
      >
        <div className="form-field">
          <label htmlFor="year-name">Year</label>
          <input
            id="year-name"
            placeholder="e.g. 2025/2026"
            value={yearForm.name}
            onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="year-startDate">Start date</label>
          <DatePicker
            id="year-startDate"
            value={yearForm.startDate}
            onChange={(e) => setYearForm({ ...yearForm, startDate: e.target.value })}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="year-endDate">End date</label>
          <DatePicker
            id="year-endDate"
            value={yearForm.endDate}
            onChange={(e) => setYearForm({ ...yearForm, endDate: e.target.value })}
            required
          />
        </div>
        <label className="form-field-inline-label">
          <input
            type="checkbox"
            checked={yearForm.isCurrent}
            onChange={(e) => setYearForm({ ...yearForm, isCurrent: e.target.checked })}
          />
          Current
        </label>
        <button type="submit" disabled={createYearMutation.isPending}>Add year</button>
      </form>

      <div className="table-toolbar">
        <input
          className="table-search"
          placeholder="Search by year name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button type="button" onClick={() => setSearch('')}>Clear filters</button>
        )}
        <div className="table-toolbar-actions">
          <button type="button" onClick={() => setShowHistory(true)}>History</button>
        </div>
      </div>

      {isLoading ? (
        <p>Loading…</p>
      ) : (
        <>
        {filteredYears.length === 0 && <p className="cell-muted">No academic years match this search.</p>}
        {filteredYears.map((year) => (
          <div className="year-card" key={year.id}>
            {editingYearId === year.id ? (
              <div className="inline-form">
                <div className="form-field">
                  <label htmlFor="edit-year-name">Year</label>
                  <input
                    id="edit-year-name"
                    value={editYearForm.name}
                    onChange={(e) => setEditYearForm({ ...editYearForm, name: e.target.value })}
                    disabled={updateYearMutation.isPending}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="edit-year-startDate">Start date</label>
                  <DatePicker
                    id="edit-year-startDate"
                    value={editYearForm.startDate}
                    onChange={(e) => setEditYearForm({ ...editYearForm, startDate: e.target.value })}
                    disabled={updateYearMutation.isPending}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="edit-year-endDate">End date</label>
                  <DatePicker
                    id="edit-year-endDate"
                    value={editYearForm.endDate}
                    onChange={(e) => setEditYearForm({ ...editYearForm, endDate: e.target.value })}
                    disabled={updateYearMutation.isPending}
                  />
                </div>
                <label className="form-field-inline-label">
                  <input
                    type="checkbox"
                    checked={editYearForm.isCurrent}
                    onChange={(e) => setEditYearForm({ ...editYearForm, isCurrent: e.target.checked })}
                    disabled={updateYearMutation.isPending}
                  />
                  Current
                </label>
                <div className="row-actions">
                  <button
                    type="button"
                    disabled={updateYearMutation.isPending}
                    onClick={() => updateYearMutation.mutate({ academicYearId: year.id, payload: editYearForm })}
                  >
                    Save
                  </button>
                  <button type="button" onClick={() => setEditingYearId(null)}>Cancel</button>
                </div>
              </div>
            ) : (
              <div className="year-card-header">
                <h3>
                  {year.name} {year.isCurrent && <span className="badge">current</span>}
                </h3>
                <div className="row-actions">
                  {!year.isCurrent && (
                    <button
                      type="button"
                      className="row-icon-btn row-icon-btn-approve"
                      onClick={() => setSetCurrentTarget({
                        id: year.id, label: year.name, kind: 'academic year', mutationFn: setCurrentAcademicYear,
                      })}
                      aria-label={`Set ${year.name} as current`}
                      title="Set as current"
                    >
                      <StarIcon />
                    </button>
                  )}
                  <button
                    type="button"
                    className="row-icon-btn row-icon-btn-edit"
                    onClick={() => startEditingYear(year)}
                    aria-label={`Edit ${year.name}`}
                    title="Edit"
                  >
                    <PencilIcon />
                  </button>
                </div>
              </div>
            )}

            <div className="table-scroll">
            <table>
              <thead>
                <tr><th>#</th><th>Term</th><th>Seq</th><th>Start</th><th>End</th><th>Current</th><th></th></tr>
              </thead>
              <tbody>
                {(year.Terms || []).map((term, index) => (
                  <tr key={term.id}>
                    <td className="cell-muted">{index + 1}</td>
                    {editingTermId === term.id ? (
                      <>
                        <td>
                          <input
                            value={editTermForm.name}
                            onChange={(e) => setEditTermForm({ ...editTermForm, name: e.target.value })}
                            disabled={updateTermMutation.isPending}
                          />
                        </td>
                        <td>
                          <select
                            value={editTermForm.sequence}
                            onChange={(e) => setEditTermForm({ ...editTermForm, sequence: Number(e.target.value) })}
                            disabled={updateTermMutation.isPending}
                          >
                            <option value={1}>1</option>
                            <option value={2}>2</option>
                            <option value={3}>3</option>
                          </select>
                        </td>
                        <td>
                          <DatePicker
                            value={editTermForm.startDate}
                            onChange={(e) => setEditTermForm({ ...editTermForm, startDate: e.target.value })}
                            disabled={updateTermMutation.isPending}
                          />
                        </td>
                        <td>
                          <DatePicker
                            value={editTermForm.endDate}
                            onChange={(e) => setEditTermForm({ ...editTermForm, endDate: e.target.value })}
                            disabled={updateTermMutation.isPending}
                          />
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            aria-label="Current term"
                            checked={editTermForm.isCurrent}
                            onChange={(e) => setEditTermForm({ ...editTermForm, isCurrent: e.target.checked })}
                            disabled={updateTermMutation.isPending}
                          />
                        </td>
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              disabled={updateTermMutation.isPending}
                              onClick={() => updateTermMutation.mutate({ termId: term.id, payload: editTermForm })}
                            >
                              Save
                            </button>
                            <button type="button" onClick={() => setEditingTermId(null)}>Cancel</button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td>{term.name}</td>
                        <td>{term.sequence}</td>
                        <td>{formatDate(term.startDate)}</td>
                        <td>{formatDate(term.endDate)}</td>
                        <td>{term.isCurrent && <span className="badge">current</span>}</td>
                        <td>
                          <div className="row-actions">
                            {!term.isCurrent && (
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-approve"
                                onClick={() => setSetCurrentTarget({
                                  id: term.id, label: term.name, kind: 'term', mutationFn: setCurrentTerm,
                                })}
                                aria-label={`Set ${term.name} as current`}
                                title="Set as current"
                              >
                                <StarIcon />
                              </button>
                            )}
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-edit"
                              onClick={() => startEditingTerm(term)}
                              aria-label={`Edit ${term.name}`}
                              title="Edit"
                            >
                              <PencilIcon />
                            </button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            </div>

            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                createTermMutation.mutate({ academicYearId: year.id, payload: termFormFor(year.id) });
              }}
            >
              <div className="form-field">
                <label htmlFor={`term-name-${year.id}`}>Term name</label>
                <input
                  id={`term-name-${year.id}`}
                  placeholder="e.g. Term 1"
                  value={termFormFor(year.id).name}
                  onChange={(e) => updateTermForm(year.id, { name: e.target.value })}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor={`term-sequence-${year.id}`}>Sequence</label>
                <select
                  id={`term-sequence-${year.id}`}
                  value={termFormFor(year.id).sequence}
                  onChange={(e) => updateTermForm(year.id, { sequence: Number(e.target.value) })}
                >
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                  <option value={3}>3</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor={`term-startDate-${year.id}`}>Start date</label>
                <DatePicker
                  id={`term-startDate-${year.id}`}
                  value={termFormFor(year.id).startDate}
                  onChange={(e) => updateTermForm(year.id, { startDate: e.target.value })}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor={`term-endDate-${year.id}`}>End date</label>
                <DatePicker
                  id={`term-endDate-${year.id}`}
                  value={termFormFor(year.id).endDate}
                  onChange={(e) => updateTermForm(year.id, { endDate: e.target.value })}
                  required
                />
              </div>
              <button type="submit" disabled={createTermMutation.isPending}>Add term</button>
            </form>
          </div>
        ))}
        </>
      )}

      <SetCurrentPeriodModal
        target={setCurrentTarget}
        onClose={() => setSetCurrentTarget(null)}
        onDone={() => {
          invalidate();
          setSetCurrentTarget(null);
        }}
      />
      <CurrentPeriodHistoryModal open={showHistory} onClose={() => setShowHistory(false)} />
    </div>
  );
}
