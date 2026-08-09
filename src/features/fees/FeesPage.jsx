import { Fragment, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchFeeTypes, createFeeType, updateFeeType, deleteFeeType, fetchFeeAmounts, setFeeAmount, deleteFeeAmount,
} from './api';
import { fetchAcademicYears, fetchTerms, fetchLevels, fetchClasses } from '../academic/api';
import { formatGHS } from '../../lib/formatCurrency';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, TrashIcon, TagIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];

const FEE_CATEGORIES = ['ADMISSION', 'TERM', 'BOOKS', 'UNIFORM', 'OTHER'];
const FEE_CATEGORY_LABELS = {
  ADMISSION: 'Admission',
  TERM: 'Term',
  BOOKS: 'Books',
  UNIFORM: 'Uniform',
  OTHER: 'Other',
};

export function FeesPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  // ---- Fee items (name + category, no amount) ----
  const [newFeeTypeName, setNewFeeTypeName] = useState('');
  const [newFeeTypeCategory, setNewFeeTypeCategory] = useState('OTHER');
  const [editingFeeTypeId, setEditingFeeTypeId] = useState(null);
  const [editFeeTypeForm, setEditFeeTypeForm] = useState({ name: '', category: 'OTHER' });

  const { data: feeTypes = EMPTY_ARRAY, isLoading: feeTypesLoading } = useQuery({
    queryKey: ['fee-types'],
    queryFn: fetchFeeTypes,
  });

  const invalidateFeeTypes = () => queryClient.invalidateQueries({ queryKey: ['fee-types'] });

  const createFeeTypeMutation = useMutation({
    mutationFn: createFeeType,
    onSuccess: () => {
      invalidateFeeTypes();
      setNewFeeTypeName('');
      setNewFeeTypeCategory('OTHER');
      toast.success('Fee item added.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to add fee item.'));
    },
  });

  const updateFeeTypeMutation = useMutation({
    mutationFn: ({ id, name, category }) => updateFeeType(id, { name, category }),
    onSuccess: () => {
      invalidateFeeTypes();
      setEditingFeeTypeId(null);
      toast.success('Fee item updated.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to update fee item.'));
    },
  });

  const deleteFeeTypeMutation = useMutation({
    mutationFn: deleteFeeType,
    onSuccess: () => {
      invalidateFeeTypes();
      queryClient.invalidateQueries({ queryKey: ['fee-amounts'] });
      toast.success('Fee item removed.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to remove fee item.'));
    },
  });

  const handleAddFeeType = (e) => {
    e.preventDefault();
    if (!newFeeTypeName.trim()) return;
    createFeeTypeMutation.mutate({ name: newFeeTypeName.trim(), category: newFeeTypeCategory });
  };

  const handleStartEditFeeType = (feeType) => {
    setEditingFeeTypeId(feeType.id);
    setEditFeeTypeForm({ name: feeType.name, category: feeType.category });
  };

  const handleCancelEditFeeType = () => {
    setEditingFeeTypeId(null);
  };

  const handleSaveEditFeeType = (e, feeTypeId) => {
    e.preventDefault();
    if (!editFeeTypeForm.name.trim()) return;
    updateFeeTypeMutation.mutate({ id: feeTypeId, name: editFeeTypeForm.name.trim(), category: editFeeTypeForm.category });
  };

  const handleDeleteFeeType = async (feeType) => {
    const ok = await confirm({
      title: 'Remove this fee item?',
      message: `Remove the "${feeType.name}" fee item? This also removes any amounts set for it.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    deleteFeeTypeMutation.mutate(feeType.id);
  };

  // ---- Fee amounts (year + term + level, with optional per-class override) ----
  const [selectedYearId, setSelectedYearId] = useState('');
  const [selectedFeeTypeId, setSelectedFeeTypeId] = useState('');
  const [selectedTermId, setSelectedTermId] = useState('');
  const [applyAllValue, setApplyAllValue] = useState('');
  const [levelAmountDrafts, setLevelAmountDrafts] = useState({});
  const [expandedLevelId, setExpandedLevelId] = useState(null);
  const [classOverrideDrafts, setClassOverrideDrafts] = useState({});

  const { data: academicYears = EMPTY_ARRAY } = useQuery({
    queryKey: ['academic-years'],
    queryFn: fetchAcademicYears,
  });

  const { data: levels = EMPTY_ARRAY } = useQuery({
    queryKey: ['levels'],
    queryFn: fetchLevels,
  });

  const { data: terms = EMPTY_ARRAY } = useQuery({
    queryKey: ['terms', selectedYearId],
    queryFn: () => fetchTerms(selectedYearId),
    enabled: !!selectedYearId,
  });

  const { data: feeAmounts = EMPTY_ARRAY } = useQuery({
    queryKey: ['fee-amounts', selectedYearId],
    queryFn: () => fetchFeeAmounts({ academicYearId: selectedYearId }),
    enabled: !!selectedYearId,
  });

  const { data: expandedLevelClasses = EMPTY_ARRAY } = useQuery({
    queryKey: ['classes', expandedLevelId],
    queryFn: () => fetchClasses(expandedLevelId),
    enabled: !!expandedLevelId,
  });

  // Default to the current year, then (once its terms load) the current term.
  useEffect(() => {
    if (!selectedYearId && academicYears.length > 0) {
      setSelectedYearId((academicYears.find((y) => y.isCurrent) || academicYears[0]).id);
    }
  }, [academicYears, selectedYearId]);

  useEffect(() => {
    setSelectedTermId('');
  }, [selectedYearId]);

  useEffect(() => {
    if (!selectedTermId && terms.length > 0) {
      setSelectedTermId((terms.find((t) => t.isCurrent) || terms[0]).id);
    }
  }, [terms, selectedTermId]);

  useEffect(() => {
    setExpandedLevelId(null);
  }, [selectedYearId, selectedTermId, selectedFeeTypeId]);

  const selectedFeeType = feeTypes.find((ft) => ft.id === selectedFeeTypeId);
  const isAdmissionFeeType = selectedFeeType?.category === 'ADMISSION';
  const effectiveTermId = isAdmissionFeeType ? '' : selectedTermId;
  const readyToEditAmounts = !!selectedYearId && !!selectedFeeTypeId && (isAdmissionFeeType || !!effectiveTermId);

  const relevantAmounts = useMemo(
    () => feeAmounts.filter((fa) => fa.feeTypeId === selectedFeeTypeId && (fa.termId || null) === (effectiveTermId || null)),
    [feeAmounts, selectedFeeTypeId, effectiveTermId],
  );
  const levelDefaultByLevelId = useMemo(() => {
    const map = new Map();
    relevantAmounts.filter((fa) => !fa.classId).forEach((fa) => map.set(fa.levelId, fa));
    return map;
  }, [relevantAmounts]);
  const overrideByClassId = useMemo(() => {
    const map = new Map();
    relevantAmounts.filter((fa) => fa.classId).forEach((fa) => map.set(fa.classId, fa));
    return map;
  }, [relevantAmounts]);

  // A class billed MONTHLY (see academic/ClassesPage.jsx) has a single
  // recurring rate — always termId=null — independent of whichever term is
  // selected above, so it's looked up separately from the term-scoped
  // overrideByClassId. There's no level-wide monthly default (MONTHLY is
  // always a per-class opt-in), so this only ever holds class overrides.
  const monthlyOverrideByClassId = useMemo(() => {
    const map = new Map();
    feeAmounts
      .filter((fa) => fa.feeTypeId === selectedFeeTypeId && fa.classId && !fa.termId)
      .forEach((fa) => map.set(fa.classId, fa));
    return map;
  }, [feeAmounts, selectedFeeTypeId]);

  const isMonthlyClass = (klass) => !isAdmissionFeeType && klass?.feeBillingCycle === 'MONTHLY';
  const overrideForClass = (klass) => (
    isMonthlyClass(klass) ? monthlyOverrideByClassId.get(klass.id) : overrideByClassId.get(klass.id)
  );

  // Reseed the editable drafts whenever the selected scope (or its saved
  // data) changes — a context switch is a fresh editing session.
  useEffect(() => {
    const next = {};
    levelDefaultByLevelId.forEach((fa, levelId) => { next[levelId] = (fa.amountPesewas / 100).toString(); });
    setLevelAmountDrafts(next);
  }, [levelDefaultByLevelId]);

  useEffect(() => {
    const next = {};
    expandedLevelClasses.forEach((klass) => {
      const fa = overrideForClass(klass);
      if (fa) next[klass.id] = (fa.amountPesewas / 100).toString();
    });
    setClassOverrideDrafts(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expandedLevelClasses, overrideByClassId, monthlyOverrideByClassId, isAdmissionFeeType]);

  const invalidateFeeAmounts = () => queryClient.invalidateQueries({ queryKey: ['fee-amounts', selectedYearId] });

  const setFeeAmountMutation = useMutation({
    mutationFn: setFeeAmount,
    onSuccess: () => invalidateFeeAmounts(),
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to save fee amount.'));
    },
  });

  const deleteFeeAmountMutation = useMutation({
    mutationFn: deleteFeeAmount,
    onSuccess: () => invalidateFeeAmounts(),
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to clear override.'));
    },
  });

  const applyToAllMutation = useMutation({
    mutationFn: async (amountPesewas) => {
      await Promise.all(levels.map((level) => setFeeAmount({
        academicYearId: selectedYearId,
        termId: effectiveTermId || undefined,
        levelId: level.id,
        feeTypeId: selectedFeeTypeId,
        amountPesewas,
      })));
    },
    onSuccess: () => {
      invalidateFeeAmounts();
      setApplyAllValue('');
      toast.success('Applied to all levels.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to apply fee to all levels.'));
    },
  });

  const handleApplyToAll = async () => {
    if (!applyAllValue) return;
    const amountPesewas = Math.round(Number(applyAllValue) * 100);
    if (Number.isNaN(amountPesewas) || amountPesewas < 0) return;
    if (levels.length === 0) return;
    const ok = await confirm({
      title: 'Apply to all levels?',
      message: `Set this amount for all ${levels.length} levels? This overwrites any existing amount.`,
      confirmLabel: 'Apply',
    });
    if (!ok) return;
    applyToAllMutation.mutate(amountPesewas);
  };

  const handleLevelAmountBlur = (levelId) => {
    const raw = levelAmountDrafts[levelId];
    if (raw === undefined || raw === '') return;
    const amountPesewas = Math.round(Number(raw) * 100);
    if (Number.isNaN(amountPesewas) || amountPesewas < 0) return;
    const existing = levelDefaultByLevelId.get(levelId);
    if (existing && existing.amountPesewas === amountPesewas) return;

    setFeeAmountMutation.mutate({
      academicYearId: selectedYearId,
      termId: effectiveTermId || undefined,
      levelId,
      feeTypeId: selectedFeeTypeId,
      amountPesewas,
    });
  };

  const handleClassOverrideBlur = (classId, levelId) => {
    const raw = classOverrideDrafts[classId];
    if (raw === undefined || raw === '') return;
    const amountPesewas = Math.round(Number(raw) * 100);
    if (Number.isNaN(amountPesewas) || amountPesewas < 0) return;

    const klass = expandedLevelClasses.find((c) => c.id === classId);
    const monthly = isMonthlyClass(klass);
    const existing = monthly ? monthlyOverrideByClassId.get(classId) : overrideByClassId.get(classId);
    if (existing && existing.amountPesewas === amountPesewas) return;

    setFeeAmountMutation.mutate({
      academicYearId: selectedYearId,
      termId: monthly ? undefined : (effectiveTermId || undefined),
      levelId,
      classId,
      feeTypeId: selectedFeeTypeId,
      amountPesewas,
    });
  };

  const handleClearOverride = (classId) => {
    const klass = expandedLevelClasses.find((c) => c.id === classId);
    const existing = isMonthlyClass(klass) ? monthlyOverrideByClassId.get(classId) : overrideByClassId.get(classId);
    if (!existing) return;
    deleteFeeAmountMutation.mutate(existing.id);
    setClassOverrideDrafts((prev) => {
      const next = { ...prev };
      delete next[classId];
      return next;
    });
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><TagIcon /></span>
        <div className="page-header-text">
          <h2>Fee Item</h2>
          <p className="page-subhead">
            Define the fee items your school charges — admission, term fees, books, uniforms, and anything else. Set
            each item&apos;s actual amount per academic year and term further down, or under the Billing section.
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

      <PageCard>
        <PageCard.Header>
          <form className="inline-form" onSubmit={handleAddFeeType}>
            <div className="form-field">
              <label htmlFor="fee-type-name">Add a fee item</label>
              <input
                id="fee-type-name"
                placeholder="e.g. PTA Dues, Feeding Fee"
                value={newFeeTypeName}
                onChange={(e) => setNewFeeTypeName(e.target.value)}
                disabled={createFeeTypeMutation.isPending}
              />
            </div>
            <div className="form-field">
              <label htmlFor="fee-type-category">Category</label>
              <select
                id="fee-type-category"
                value={newFeeTypeCategory}
                onChange={(e) => setNewFeeTypeCategory(e.target.value)}
                disabled={createFeeTypeMutation.isPending}
              >
                {FEE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{FEE_CATEGORY_LABELS[c]}</option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={createFeeTypeMutation.isPending || !newFeeTypeName.trim()}>
              Add fee item
            </button>
          </form>
        </PageCard.Header>

        <PageCard.Body flush>
          {feeTypesLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>#</th><th>Name</th><th>Category</th><th></th></tr>
                </thead>
                <tbody>
                  {feeTypes.map((feeType, index) => (
                    <tr key={feeType.id}>
                      <td className="cell-muted">{index + 1}</td>
                      {editingFeeTypeId === feeType.id ? (
                        <td colSpan={3}>
                          <form className="inline-form" onSubmit={(e) => handleSaveEditFeeType(e, feeType.id)}>
                            <input
                              value={editFeeTypeForm.name}
                              onChange={(e) => setEditFeeTypeForm((prev) => ({ ...prev, name: e.target.value }))}
                              disabled={updateFeeTypeMutation.isPending}
                              autoFocus
                            />
                            <select
                              value={editFeeTypeForm.category}
                              onChange={(e) => setEditFeeTypeForm((prev) => ({ ...prev, category: e.target.value }))}
                              disabled={updateFeeTypeMutation.isPending}
                            >
                              {FEE_CATEGORIES.map((c) => (
                                <option key={c} value={c}>{FEE_CATEGORY_LABELS[c]}</option>
                              ))}
                            </select>
                            <button type="submit" disabled={updateFeeTypeMutation.isPending || !editFeeTypeForm.name.trim()}>
                              Save
                            </button>
                            <button type="button" onClick={handleCancelEditFeeType} disabled={updateFeeTypeMutation.isPending}>
                              Cancel
                            </button>
                          </form>
                        </td>
                      ) : (
                        <>
                          <td>{feeType.name}</td>
                          <td><span className="fee-grid-category-badge">{FEE_CATEGORY_LABELS[feeType.category]}</span></td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-edit"
                                onClick={() => handleStartEditFeeType(feeType)}
                                aria-label={`Edit ${feeType.name}`}
                                title="Edit"
                              >
                                <PencilIcon />
                              </button>
                              <button
                                type="button"
                                className="row-icon-btn row-icon-btn-delete"
                                onClick={() => handleDeleteFeeType(feeType)}
                                aria-label={`Remove ${feeType.name}`}
                                title="Remove"
                              >
                                <TrashIcon />
                              </button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                  {feeTypes.length === 0 && (
                    <tr>
                      <td colSpan={4} className="cell-muted">No fee items yet — add one above.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <PageCard>
        <PageCard.Header>
          <div className="page-header-row">
            <h3>Fee Amounts</h3>
          </div>
          <p className="dashboard-subhead">
            Set how much each fee item costs, per academic year and term — with an optional override for a specific class.
            Bills generated for that period use the class override if one exists, otherwise the general amount.
          </p>

          <div className="fee-amount-scope-row">
            <div className="form-field">
              <label htmlFor="fee-amount-year">Academic year</label>
              <select id="fee-amount-year" value={selectedYearId} onChange={(e) => setSelectedYearId(e.target.value)}>
                <option value="" disabled>Select year</option>
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="fee-amount-fee-type">Fee item</label>
              <select id="fee-amount-fee-type" value={selectedFeeTypeId} onChange={(e) => setSelectedFeeTypeId(e.target.value)}>
                <option value="" disabled>Select fee item</option>
                {feeTypes.map((ft) => (
                  <option key={ft.id} value={ft.id}>{ft.name}</option>
                ))}
              </select>
            </div>
            {selectedFeeTypeId && (
              isAdmissionFeeType ? (
                <p className="form-field-hint fee-amount-admission-hint">
                  Admission fees are set once per academic year — no term needed.
                </p>
              ) : (
                <div className="form-field">
                  <label htmlFor="fee-amount-term">Term</label>
                  <select
                    id="fee-amount-term"
                    value={selectedTermId}
                    onChange={(e) => setSelectedTermId(e.target.value)}
                    disabled={!selectedYearId}
                  >
                    <option value="" disabled>Select term</option>
                    {terms.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}{t.isCurrent ? ' (current)' : ''}</option>
                    ))}
                  </select>
                </div>
              )
            )}
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
          {!readyToEditAmounts ? (
            <p className="cell-muted" style={{ padding: '24px' }}>
              Select an academic year, fee item{!isAdmissionFeeType && selectedFeeTypeId ? ', and term' : ''} to set amounts.
            </p>
          ) : (
            <div className="table-scroll">
              <table className="fee-grid">
            <thead>
              <tr className="fee-grid-apply-row">
                <th>#</th>
                <th>Apply to all levels</th>
                <th>
                  <div className="fee-grid-apply-cell">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="fee-grid-input"
                      placeholder="0.00"
                      value={applyAllValue}
                      onChange={(e) => setApplyAllValue(e.target.value)}
                      disabled={applyToAllMutation.isPending || levels.length === 0}
                    />
                    <button
                      type="button"
                      className="fee-grid-apply-btn"
                      onClick={handleApplyToAll}
                      disabled={applyToAllMutation.isPending || levels.length === 0 || !applyAllValue}
                    >
                      Apply
                    </button>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {levels.map((level, index) => (
                <Fragment key={level.id}>
                  <tr>
                    <td className="cell-muted">{index + 1}</td>
                    <td>{level.name}</td>
                    <td>
                      <div className="fee-amount-level-row">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="fee-grid-input"
                          placeholder="0.00"
                          value={levelAmountDrafts[level.id] ?? ''}
                          onChange={(e) => setLevelAmountDrafts((prev) => ({ ...prev, [level.id]: e.target.value }))}
                          onBlur={() => handleLevelAmountBlur(level.id)}
                        />
                        <button
                          type="button"
                          className="fee-amount-toggle"
                          onClick={() => setExpandedLevelId((prev) => (prev === level.id ? null : level.id))}
                        >
                          {expandedLevelId === level.id ? '▾' : '▸'} Class overrides
                        </button>
                      </div>
                    </td>
                  </tr>
                  {expandedLevelId === level.id && (
                    <tr className="fee-amount-class-panel-row">
                      <td colSpan={3}>
                        <div className="fee-amount-class-panel">
                          {expandedLevelClasses.length === 0 ? (
                            <p className="cell-muted">No classes in this level yet.</p>
                          ) : (
                            expandedLevelClasses.map((klass) => {
                              const monthly = isMonthlyClass(klass);
                              const override = overrideForClass(klass);
                              const levelDefault = levelDefaultByLevelId.get(level.id);
                              const placeholder = monthly
                                ? 'No monthly rate set'
                                : (levelDefault ? `Inherits ${formatGHS(levelDefault.amountPesewas)}` : 'No level amount');
                              return (
                                <div key={klass.id} className="fee-amount-class-row">
                                  <span className="fee-amount-class-name">
                                    {klass.name}
                                    {monthly && <span className="fee-grid-category-badge"> Monthly</span>}
                                  </span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    className="fee-grid-input"
                                    placeholder={placeholder}
                                    value={classOverrideDrafts[klass.id] ?? ''}
                                    onChange={(e) => setClassOverrideDrafts((prev) => ({ ...prev, [klass.id]: e.target.value }))}
                                    onBlur={() => handleClassOverrideBlur(klass.id, level.id)}
                                  />
                                  {override && (
                                    <button
                                      type="button"
                                      className="fee-amount-clear-btn"
                                      onClick={() => handleClearOverride(klass.id)}
                                      disabled={deleteFeeAmountMutation.isPending}
                                    >
                                      {monthly ? 'Clear rate' : 'Clear override'}
                                    </button>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {levels.length === 0 && (
                <tr>
                  <td colSpan={3} className="cell-muted">No levels configured yet.</td>
                </tr>
              )}
            </tbody>
          </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>
    </div>
  );
}
