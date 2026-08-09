import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { SearchableSelect } from '../../components/SearchableSelect';
import { fetchStaff } from '../staff/api';
import { fetchSalaryStructure, setSalaryStructure } from './api';
import { formatGHS } from '../../lib/formatCurrency';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';
import { ChevronIcon, PayrollIcon } from '../../app/AppLayout';

const emptyComponent = { name: '', componentType: 'ALLOWANCE', calcMethod: 'FIXED', amountPesewas: '', percent: '', taxable: true };

// Compensation setup, one staff member at a time — SCHOOL_ADMIN only (see
// payroll/routes.js). Setting a new structure here deactivates whatever was
// active before; the old one stays in history for past payroll runs.
export function StaffSalaryPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [staffId, setStaffId] = useState('');
  const [basicSalary, setBasicSalary] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [components, setComponents] = useState([]);

  const { data: staffList = [] } = useQuery({ queryKey: ['staff', 'ACTIVE'], queryFn: () => fetchStaff('ACTIVE') });
  const { data: structure } = useQuery({
    queryKey: ['salary-structure', staffId],
    queryFn: () => fetchSalaryStructure(staffId),
    enabled: !!staffId,
  });

  useEffect(() => {
    if (structure) {
      setBasicSalary((structure.basicSalaryPesewas / 100).toString());
      setComponents(structure.components.map((c) => ({
        name: c.name,
        componentType: c.componentType,
        calcMethod: c.calcMethod,
        amountPesewas: c.amountPesewas ? (c.amountPesewas / 100).toString() : '',
        percent: c.percent || '',
        taxable: c.componentType === 'OTHER_DEDUCTION' ? false : c.taxable,
      })));
    } else if (staffId) {
      setBasicSalary('');
      setComponents([]);
    }
  }, [structure, staffId]);

  const staffOptions = useMemo(
    () => staffList.map((s) => ({ value: s.id, label: s.fullName })),
    [staffList],
  );

  const mutation = useMutation({
    mutationFn: (payload) => setSalaryStructure(staffId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['salary-structure', staffId] });
      toast.success('Salary structure saved.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to save salary structure.')),
  });

  const addComponent = () => setComponents((prev) => [...prev, { ...emptyComponent }]);
  const updateComponent = (index, patch) => setComponents((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  const removeComponent = (index) => setComponents((prev) => prev.filter((_, i) => i !== index));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!staffId || !basicSalary) return;
    mutation.mutate({
      basicSalaryPesewas: Math.round(Number(basicSalary) * 100),
      effectiveDate,
      components: components
        .filter((c) => c.name.trim())
        .map((c) => ({
          name: c.name,
          componentType: c.componentType,
          calcMethod: c.calcMethod,
          amountPesewas: c.calcMethod === 'FIXED' ? Math.round(Number(c.amountPesewas) * 100) : undefined,
          percent: c.calcMethod === 'PERCENT_OF_BASIC' ? Number(c.percent) : undefined,
          taxable: c.taxable,
        })),
    });
  };

  return (
    <div className="accounting-page">
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><PayrollIcon /></span>
        <div className="page-header-text">
          <h2>Staff Salary</h2>
          <p className="page-subhead">
            Set each staff member&apos;s basic salary plus any allowances or other deductions — this is what a payroll
            run computes from. A change here only affects payroll runs created after it &mdash; runs already in
            progress keep the figures they started with.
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
          <div className="form-field new-payment-student-search">
            <label id="salary-staff-label">Staff member</label>
            <SearchableSelect
              options={staffOptions}
              value={staffId}
              onChange={setStaffId}
              placeholder="Search by name…"
              ariaLabelledBy="salary-staff-label"
            />
          </div>
        </PageCard.Header>

        {staffId && (
          <form className="modal-form" onSubmit={handleSubmit}>
            <PageCard.Body>
              <div className="modal-form-grid">
                <div className="form-field">
                  <label htmlFor="salary-basic">Basic salary (GH₵/month)</label>
                  <input
                    id="salary-basic"
                    type="number"
                    min="0"
                    step="0.01"
                    value={basicSalary}
                    onChange={(e) => setBasicSalary(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="salary-effective-date">Effective date</label>
                  <DatePicker
                    id="salary-effective-date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>#</th><th>Name</th><th>Type</th><th>Calc</th><th>Amount / %</th><th>Taxable</th><th></th></tr>
                  </thead>
                  <tbody>
                    {components.map((c, index) => (
                      // eslint-disable-next-line react/no-array-index-key
                      <tr key={index}>
                        <td className="cell-muted">{index + 1}</td>
                        <td>
                          <input value={c.name} onChange={(e) => updateComponent(index, { name: e.target.value })} />
                        </td>
                        <td>
                          <select
                            value={c.componentType}
                            onChange={(e) => {
                              const componentType = e.target.value;
                              updateComponent(index, { componentType, taxable: componentType !== 'OTHER_DEDUCTION' });
                            }}
                          >
                            <option value="ALLOWANCE">Allowance</option>
                            <option value="OTHER_DEDUCTION">Other deduction</option>
                          </select>
                        </td>
                        <td>
                          <select value={c.calcMethod} onChange={(e) => updateComponent(index, { calcMethod: e.target.value })}>
                            <option value="FIXED">Fixed</option>
                            <option value="PERCENT_OF_BASIC">% of basic</option>
                          </select>
                        </td>
                        <td>
                          {c.calcMethod === 'FIXED' ? (
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="GH₵"
                              value={c.amountPesewas}
                              onChange={(e) => updateComponent(index, { amountPesewas: e.target.value })}
                            />
                          ) : (
                            <input
                              type="number"
                              min="0"
                              step="0.1"
                              placeholder="%"
                              value={c.percent}
                              onChange={(e) => updateComponent(index, { percent: e.target.value })}
                            />
                          )}
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            checked={c.componentType === 'OTHER_DEDUCTION' ? false : c.taxable}
                            disabled={c.componentType === 'OTHER_DEDUCTION'}
                            onChange={(e) => updateComponent(index, { taxable: e.target.checked })}
                          />
                        </td>
                        <td>
                          <button type="button" onClick={() => removeComponent(index)}>Remove</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </PageCard.Body>

            <PageCard.Footer>
              <button type="button" onClick={addComponent}>Add component</button>
              {basicSalary && (
                <span className="cell-muted">
                  Gross: {formatGHS(Math.round(Number(basicSalary) * 100)
                    + components.filter((c) => c.componentType === 'ALLOWANCE').reduce((sum, c) => sum + (
                      c.calcMethod === 'FIXED'
                        ? Math.round(Number(c.amountPesewas || 0) * 100)
                        : Math.round((Number(basicSalary) * 100 * Number(c.percent || 0)) / 100)
                    ), 0))}
                </span>
              )}
              <button type="submit" disabled={mutation.isPending || !basicSalary}>
                {mutation.isPending ? 'Saving…' : 'Save salary structure'}
              </button>
            </PageCard.Footer>
          </form>
        )}
      </PageCard>
    </div>
  );
}
