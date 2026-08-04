import { Fragment, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  generateBills, fetchBills, confirmBills, addBillItem, removeBillItem,
} from './api';
import { Modal } from '../../components/Modal';
import { fetchAcademicYears, fetchTerms, fetchLevels, fetchClasses } from '../academic/api';
import { fetchFeeTypes } from '../fees/api';
import { fetchStudents } from '../students/api';
import { fetchPaymentAccounts } from '../schoolSettings/api';
import { SearchableSelect } from '../../components/SearchableSelect';
import { MultiSelect } from '../../components/MultiSelect';
import { formatGHS } from '../../lib/formatCurrency';
import { formatDate } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { useAuth } from '../../store/AuthContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { generateClassBillsPdf, loadImageAsDataUrl } from './billPdf';
import { BillDocument } from './BillDocument';
import {
  FeesIcon, ReceiptIcon, CheckIcon, PrinterIcon, InboxDownIcon,
} from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';
import { RequireCurrentPeriod } from '../../components/RequireCurrentPeriod';

const TARGET_TYPES = [
  { value: 'LEVEL', label: 'Levels' },
  { value: 'CLASS', label: 'Classes' },
  { value: 'STUDENT', label: 'Individual student' },
];

const STATUS_LABELS = { PROVISIONAL: 'Provisional', CONFIRMED: 'Confirmed' };

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const emptyScope = { academicYearId: '', termId: '' };
const emptyGenerateForm = { targetType: 'LEVEL', targetIds: [], feeTypeIds: [] };
const emptyListFilters = { levelId: 'all', classId: 'all', search: '' };
const emptyMonthlyPeriod = { month: String(new Date().getMonth() + 1), year: String(new Date().getFullYear()) };

// Backs both /admin/financials/billing (full bulk generation + management)
// and /admin/financials/bills (view/confirm/export already-generated bills
// only, no generation) — allowBulkGenerate toggles the level/class
// bulk-generate form; everything else (table, confirm, preview) is shared.
export function BillingWorkspace({ allowBulkGenerate }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [scope, setScope] = useState(emptyScope);
  const [billingCycle, setBillingCycle] = useState('TERMLY');
  const [monthlyPeriod, setMonthlyPeriod] = useState(emptyMonthlyPeriod);
  const [generateForm, setGenerateForm] = useState(emptyGenerateForm);
  const [statusFilter, setStatusFilter] = useState('all');
  const [listFilters, setListFilters] = useState(emptyListFilters);
  const [expandedBillId, setExpandedBillId] = useState(null);
  const [selectedBillIds, setSelectedBillIds] = useState([]);
  const [specialItemForm, setSpecialItemForm] = useState({ feeTypeId: '', amount: '' });
  const [confirmRequest, setConfirmRequest] = useState(null);
  const [showBillPreview, setShowBillPreview] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [singlePreviewBill, setSinglePreviewBill] = useState(null);
  const [exportingSinglePdf, setExportingSinglePdf] = useState(false);

  const { data: academicYears = [] } = useQuery({ queryKey: ['academic-years'], queryFn: fetchAcademicYears });
  const { data: levels = [] } = useQuery({ queryKey: ['levels'], queryFn: fetchLevels });
  const { data: classes = [] } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });
  const { data: students = [] } = useQuery({ queryKey: ['students', 'ACTIVE'], queryFn: () => fetchStudents('ACTIVE') });
  const { data: feeTypes = [] } = useQuery({ queryKey: ['fee-types'], queryFn: fetchFeeTypes });
  const { data: paymentAccounts = [] } = useQuery({
    queryKey: ['payment-accounts', 'active'],
    queryFn: () => fetchPaymentAccounts({ isActive: true }),
  });
  const billableFeeTypes = useMemo(() => feeTypes.filter((ft) => ft.category !== 'ADMISSION'), [feeTypes]);

  const { data: terms = [] } = useQuery({
    queryKey: ['terms', scope.academicYearId],
    queryFn: () => fetchTerms(scope.academicYearId),
    enabled: !!scope.academicYearId,
  });

  // "View bills" only ever shows already-confirmed bills — provisional ones
  // (still editable/confirmable) belong on the full Billing page.
  const effectiveStatusFilter = allowBulkGenerate ? statusFilter : 'CONFIRMED';

  // MONTHLY bills carry no termId (see models/bill.js) — they're scoped by
  // billingCycle + periodMonth/periodYear instead, but the academic year is
  // still required for the level/class filter and classInfo lookup
  // (financials/service.js#listBills), so it stays picked above either way.
  const monthlyPeriodReady = !!monthlyPeriod.month && !!monthlyPeriod.year;
  const periodReady = billingCycle === 'MONTHLY' ? monthlyPeriodReady : !!scope.termId;

  const { data: bills = [], isLoading: billsLoading } = useQuery({
    queryKey: [
      'bills', scope.academicYearId, billingCycle, scope.termId, monthlyPeriod.month, monthlyPeriod.year,
      effectiveStatusFilter, listFilters.levelId, listFilters.classId,
    ],
    queryFn: () => fetchBills({
      academicYearId: scope.academicYearId,
      billingCycle,
      termId: billingCycle === 'TERMLY' ? scope.termId : undefined,
      periodMonth: billingCycle === 'MONTHLY' ? monthlyPeriod.month : undefined,
      periodYear: billingCycle === 'MONTHLY' ? monthlyPeriod.year : undefined,
      status: effectiveStatusFilter !== 'all' ? effectiveStatusFilter : undefined,
      levelId: listFilters.levelId !== 'all' ? listFilters.levelId : undefined,
      classId: listFilters.classId !== 'all' ? listFilters.classId : undefined,
    }),
    enabled: !!scope.academicYearId && periodReady,
  });

  // Default to the current year, then (once its terms load) the current term.
  useEffect(() => {
    if (!scope.academicYearId && academicYears.length > 0) {
      setScope((prev) => ({ ...prev, academicYearId: (academicYears.find((y) => y.isCurrent) || academicYears[0]).id }));
    }
  }, [academicYears, scope.academicYearId]);

  useEffect(() => {
    setScope((prev) => ({ ...prev, termId: '' }));
  }, [scope.academicYearId]);

  useEffect(() => {
    if (!scope.termId && terms.length > 0) {
      setScope((prev) => ({ ...prev, termId: (terms.find((t) => t.isCurrent) || terms[0]).id }));
    }
  }, [terms, scope.termId]);

  // resolveBillPeriod (backend) rejects a MONTHLY run unless some academic
  // year's date range covers the chosen month — a plain free-form month/
  // year picker lets an admin pick a month nobody set up for (e.g. the gap
  // between two academic years over summer break) and only finds out after
  // submitting. Instead, derive the actual set of billable months from the
  // academic years on file, and constrain the picker to those so an invalid
  // combination can't be selected in the first place.
  const monthlyCoverage = useMemo(() => {
    const ranges = academicYears
      .map((y) => ({ start: new Date(y.startDate), end: new Date(y.endDate) }))
      .filter((r) => !Number.isNaN(r.start.getTime()) && !Number.isNaN(r.end.getTime()));

    const covered = [];
    ranges.forEach((r) => {
      const cursor = new Date(r.start.getFullYear(), r.start.getMonth(), 1);
      while (cursor <= r.end) {
        covered.push({ year: cursor.getFullYear(), month: cursor.getMonth() + 1 });
        cursor.setMonth(cursor.getMonth() + 1);
      }
    });

    const isCovered = (year, month) => covered.some((c) => c.year === year && c.month === month);
    const years = [...new Set(covered.map((c) => c.year))].sort((a, b) => a - b);
    return { covered, isCovered, years };
  }, [academicYears]);

  const monthlyMonthOptions = useMemo(() => {
    const year = Number(monthlyPeriod.year);
    return MONTHS
      .map((name, i) => ({ value: i + 1, name }))
      .filter(({ value }) => monthlyCoverage.isCovered(year, value));
  }, [monthlyCoverage, monthlyPeriod.year]);

  // Nearest covered month within a specific year (falling back to that
  // year's first covered month) — used when the year picker changes, so the
  // selection stays in the year the admin just chose instead of the
  // closest-to-today correction effect below jumping it to a different one.
  const pickMonthForYear = (year, preferredMonth) => {
    const monthsForYear = MONTHS.map((name, i) => i + 1).filter((m) => monthlyCoverage.isCovered(year, m));
    if (monthsForYear.includes(preferredMonth)) return preferredMonth;
    return monthsForYear.reduce(
      (best, m) => (Math.abs(m - preferredMonth) < Math.abs(best - preferredMonth) ? m : best),
      monthsForYear[0],
    );
  };

  // Keep the selection valid whenever it drifts out of coverage (first
  // load, or the set of academic years changes) — snap to whichever
  // covered month sits closest to today, rather than leaving a stale
  // default that's guaranteed to fail on submit.
  useEffect(() => {
    if (monthlyCoverage.isCovered(Number(monthlyPeriod.year), Number(monthlyPeriod.month))) return;
    if (monthlyCoverage.covered.length === 0) return;

    const todayKey = new Date().getFullYear() * 12 + new Date().getMonth();
    const closest = monthlyCoverage.covered.reduce((best, c) => {
      const key = c.year * 12 + (c.month - 1);
      const bestKey = best.year * 12 + (best.month - 1);
      return Math.abs(key - todayKey) < Math.abs(bestKey - todayKey) ? c : best;
    });
    setMonthlyPeriod({ month: String(closest.month), year: String(closest.year) });
  }, [monthlyCoverage, monthlyPeriod]);

  // Switching cycle changes what a "target" even means (a MONTHLY run only
  // ever bills MONTHLY-flagged classes) — clear any in-progress selection
  // rather than silently carrying over a stale one.
  useEffect(() => {
    setGenerateForm((prev) => ({
      ...prev, targetType: billingCycle === 'MONTHLY' ? 'CLASS' : prev.targetType, targetIds: [],
    }));
  }, [billingCycle]);

  useEffect(() => {
    setExpandedBillId(null);
    setSelectedBillIds([]);
  }, [scope.academicYearId, scope.termId, statusFilter, listFilters.levelId, listFilters.classId]);

  const studentOptions = useMemo(
    () => students.map((s) => ({ value: s.id, label: `${s.fullName} (${s.studentNumber})` })),
    [students],
  );

  const classFilterOptions = useMemo(
    () => (listFilters.levelId === 'all' ? classes : classes.filter((c) => c.levelId === listFilters.levelId)),
    [classes, listFilters.levelId],
  );

  const filteredBills = useMemo(() => {
    const query = listFilters.search.trim().toLowerCase();
    if (!query) return bills;
    return bills.filter((b) => {
      const name = b.Student?.fullName?.toLowerCase() || '';
      const studentNumber = b.Student?.studentNumber?.toLowerCase() || '';
      return name.includes(query) || studentNumber.includes(query);
    });
  }, [bills, listFilters.search]);

  const billDocumentContext = useMemo(() => {
    const selectedClass = classes.find((c) => c.id === listFilters.classId);
    const level = levels.find((l) => l.id === selectedClass?.levelId);
    const academicYear = academicYears.find((y) => y.id === scope.academicYearId);
    const term = terms.find((t) => t.id === scope.termId);
    return {
      levelName: level?.name,
      className: selectedClass?.name,
      academicYearName: academicYear?.name,
      termName: term?.name,
    };
  }, [classes, levels, academicYears, terms, listFilters.classId, scope.academicYearId, scope.termId]);

  const logoUrl = user?.schoolLogoUrl || null;
  const signatureUrl = user?.schoolHeadteacherSignatureUrl || null;
  const paymentInstructions = user?.schoolPaymentInstructions || null;

  const handleDownloadClassBillsPdf = async () => {
    setExportingPdf(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateClassBillsPdf({
        bills,
        schoolName: user?.schoolName,
        logoDataUrl,
        paymentAccounts,
        ...billDocumentContext,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExportingPdf(false);
    }
  };

  // A single bill's own class/level (not the table's class filter, which may
  // not match — any row can be opened regardless of the current filter).
  const singlePreviewContext = useMemo(() => {
    const academicYear = academicYears.find((y) => y.id === scope.academicYearId);
    const term = terms.find((t) => t.id === scope.termId);
    return {
      levelName: singlePreviewBill?.classInfo?.levelName,
      className: singlePreviewBill?.classInfo?.className,
      academicYearName: academicYear?.name,
      termName: term?.name,
    };
  }, [singlePreviewBill, academicYears, terms, scope.academicYearId, scope.termId]);

  const handleDownloadSingleBillPdf = async () => {
    if (!singlePreviewBill) return;
    setExportingSinglePdf(true);
    try {
      const logoDataUrl = await loadImageAsDataUrl(logoUrl);
      generateClassBillsPdf({
        bills: [singlePreviewBill],
        schoolName: user?.schoolName,
        logoDataUrl,
        paymentAccounts,
        ...singlePreviewContext,
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF.'));
    } finally {
      setExportingSinglePdf(false);
    }
  };

  // Printing a bill preview: hide the app chrome (nav/topbar) and modal
  // controls via a body class picked up by the @media print rules, so only
  // the bill document itself ends up on the page.
  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);

  const handlePrint = () => {
    document.body.classList.add('printing-document');
    window.print();
  };

  const handleLevelFilterChange = (levelId) => {
    setListFilters((prev) => ({ ...prev, levelId, classId: 'all' }));
  };

  const invalidateBills = () => queryClient.invalidateQueries({ queryKey: ['bills'] });

  const generateMutation = useMutation({
    mutationFn: generateBills,
    onSuccess: (result) => {
      invalidateBills();
      const transport = result.transport;
      const transportSummary = transport && !transport.error
        ? ` Transport: ${transport.invoicesCreated} invoice${transport.invoicesCreated === 1 ? '' : 's'} created`
          + `${transport.invoicesSkipped > 0 ? `, ${transport.invoicesSkipped} already existed` : ''}`
          + `${transport.studentsWithNoRate > 0 ? `, ${transport.studentsWithNoRate} skipped (no rate set)` : ''}.`
        : transport?.error ? ` Transport invoices could not be generated: ${transport.error}` : '';
      toast.success(
        `${result.billsCreated} created, ${result.billsUpdated} updated, `
        + `${result.billsSkipped} skipped (already confirmed), ${result.studentsWithNoAmount} had nothing to bill`
        + `${result.studentsSkippedWrongCycle > 0
          ? `, ${result.studentsSkippedWrongCycle} skipped (their class isn't set up for this billing cycle)`
          : ''}.`
        + transportSummary,
      );
      setGenerateForm((prev) => ({ ...prev, targetIds: [] }));
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to generate bills.'));
    },
  });

  const confirmBatchMutation = useMutation({
    mutationFn: confirmBills,
    onSuccess: (result) => {
      invalidateBills();
      setSelectedBillIds([]);
      setConfirmRequest(null);
      const suffix = result.alreadyConfirmed.length > 0 ? `, ${result.alreadyConfirmed.length} were already confirmed` : '';
      toast.success(`${result.confirmed.length} bill(s) confirmed${suffix}.`);
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to confirm bills.'));
    },
  });

  const addItemMutation = useMutation({
    mutationFn: ({ billId, feeTypeId, amountPesewas }) => addBillItem(billId, { feeTypeId, amountPesewas }),
    onSuccess: () => {
      invalidateBills();
      setSpecialItemForm({ feeTypeId: '', amount: '' });
      toast.success('Item added to the bill.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to add item.'));
    },
  });

  const removeItemMutation = useMutation({
    mutationFn: removeBillItem,
    onSuccess: () => invalidateBills(),
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to remove item.'));
    },
  });

  const toggleFeeType = (feeTypeId) => {
    setGenerateForm((prev) => ({
      ...prev,
      feeTypeIds: prev.feeTypeIds.includes(feeTypeId)
        ? prev.feeTypeIds.filter((id) => id !== feeTypeId)
        : [...prev.feeTypeIds, feeTypeId],
    }));
  };

  const generatePayload = billingCycle === 'MONTHLY'
    ? {
      billingCycle: 'MONTHLY',
      month: monthlyPeriod.month,
      year: monthlyPeriod.year,
      targetType: generateForm.targetType,
      targetIds: generateForm.targetIds,
      feeTypeIds: generateForm.feeTypeIds,
    }
    : {
      billingCycle: 'TERMLY',
      academicYearId: scope.academicYearId,
      termId: scope.termId,
      targetType: generateForm.targetType,
      targetIds: generateForm.targetIds,
      feeTypeIds: generateForm.feeTypeIds,
    };

  const canGenerate = periodReady && generateForm.targetIds.length > 0 && generateForm.feeTypeIds.length > 0
    && (billingCycle === 'TERMLY'
      ? !!scope.academicYearId
      : monthlyCoverage.isCovered(Number(monthlyPeriod.year), Number(monthlyPeriod.month)));

  const handleGenerate = (e) => {
    e.preventDefault();
    if (!canGenerate) return;
    generateMutation.mutate(generatePayload);
  };

  const toggleBillSelected = (billId) => {
    setSelectedBillIds((prev) => (prev.includes(billId) ? prev.filter((id) => id !== billId) : [...prev, billId]));
  };

  const confirmAnalytics = useMemo(() => {
    if (!confirmRequest) return null;
    const idSet = new Set(confirmRequest.billIds);
    const targetBills = bills.filter((b) => idSet.has(b.id));

    const totalPesewas = targetBills.reduce((sum, b) => sum + b.totalPesewas, 0);
    const byFeeType = new Map();
    let arrearsPesewas = 0;
    let discountPesewas = 0;
    for (const bill of targetBills) {
      for (const item of bill.items) {
        if (item.source === 'ARREARS') {
          arrearsPesewas += item.amountPesewas;
          continue;
        }
        if (item.source === 'DISCOUNT' || item.source === 'INDIVIDUAL_DISCOUNT') {
          discountPesewas += item.amountPesewas;
          continue;
        }
        const key = item.FeeType?.name || 'Other';
        byFeeType.set(key, (byFeeType.get(key) || 0) + item.amountPesewas);
      }
    }

    const byClass = new Map();
    for (const bill of targetBills) {
      const key = bill.classInfo
        ? `${bill.classInfo.levelName ? `${bill.classInfo.levelName} — ` : ''}${bill.classInfo.className}`
        : 'No class assigned';
      const entry = byClass.get(key) || { count: 0, totalPesewas: 0 };
      entry.count += 1;
      entry.totalPesewas += bill.totalPesewas;
      byClass.set(key, entry);
    }

    return {
      count: targetBills.length,
      totalPesewas,
      arrearsPesewas,
      discountPesewas,
      byFeeType: [...byFeeType.entries()].sort((a, b) => b[1] - a[1]),
      byClass: [...byClass.entries()].sort((a, b) => b[1].totalPesewas - a[1].totalPesewas),
    };
  }, [confirmRequest, bills]);

  const billStats = useMemo(() => {
    const totalPesewas = filteredBills.reduce((sum, b) => sum + b.totalPesewas, 0);
    return {
      count: filteredBills.length,
      provisionalCount: filteredBills.filter((b) => b.status === 'PROVISIONAL').length,
      confirmedCount: filteredBills.filter((b) => b.status === 'CONFIRMED').length,
      totalPesewas,
    };
  }, [filteredBills]);

  const provisionalVisibleIds = filteredBills.filter((b) => b.status === 'PROVISIONAL').map((b) => b.id);
  const allProvisionalSelected = provisionalVisibleIds.length > 0
    && provisionalVisibleIds.every((id) => selectedBillIds.includes(id));

  const handleToggleSelectAll = () => {
    setSelectedBillIds(allProvisionalSelected ? [] : provisionalVisibleIds);
  };

  const handleAddSpecialItem = (billId) => {
    if (!specialItemForm.feeTypeId || !specialItemForm.amount) return;
    const amountPesewas = Math.round(Number(specialItemForm.amount) * 100);
    if (Number.isNaN(amountPesewas) || amountPesewas <= 0) return;
    addItemMutation.mutate({ billId, feeTypeId: specialItemForm.feeTypeId, amountPesewas });
  };

  // A MONTHLY run only ever bills MONTHLY-flagged classes (see
  // academic/ClassesPage.jsx) — narrow the class picker so an admin can't
  // select a termly class into a monthly run (it'd just be silently skipped
  // server-side, but this is clearer upfront).
  const cycleFilteredClasses = billingCycle === 'MONTHLY'
    ? classes.filter((c) => c.feeBillingCycle === 'MONTHLY')
    : classes;
  const targetOptions = generateForm.targetType === 'LEVEL' ? levels : cycleFilteredClasses;

  const HeroIcon = allowBulkGenerate ? FeesIcon : ReceiptIcon;

  return (
    <div>
      <div className="dashboard-hero">
        <div className="dashboard-hero-icon" aria-hidden="true">
          <HeroIcon />
        </div>
        <div className="dashboard-hero-body">
          <h2>{allowBulkGenerate ? 'Billing' : 'View bills'}</h2>
          <p className="dashboard-subhead">
            {allowBulkGenerate
              ? 'Generate termly bills for one or more levels, classes, or an individual student, then confirm them to '
                + 'post to student ledgers. A provisional bill can still be edited; confirming locks it in and makes '
                + 'it visible to the parent.'
              : 'Review already-generated bills, confirm them to post to student ledgers, and preview or export them. '
                + 'A provisional bill can still be edited; confirming locks it in and makes it visible to the parent.'}
          </p>
        </div>
      </div>

      <div className="fee-amount-scope-row">
        <div className="form-field">
          <label htmlFor="billing-cycle">Billing cycle</label>
          <select id="billing-cycle" value={billingCycle} onChange={(e) => setBillingCycle(e.target.value)}>
            <option value="TERMLY">Termly</option>
            <option value="MONTHLY">Monthly</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="billing-year">Academic year</label>
          <select id="billing-year" value={scope.academicYearId} onChange={(e) => setScope({ ...scope, academicYearId: e.target.value })}>
            <option value="" disabled>Select year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>
            ))}
          </select>
        </div>
        {billingCycle === 'TERMLY' ? (
          <div className="form-field">
            <label htmlFor="billing-term">Term</label>
            <select
              id="billing-term"
              value={scope.termId}
              onChange={(e) => setScope({ ...scope, termId: e.target.value })}
              disabled={!scope.academicYearId}
            >
              <option value="" disabled>Select term</option>
              {terms.map((t) => (
                <option key={t.id} value={t.id}>{t.name}{t.isCurrent ? ' (current)' : ''}</option>
              ))}
            </select>
          </div>
        ) : monthlyCoverage.years.length === 0 ? (
          <p className="form-field-hint fee-amount-admission-hint">
            No academic year is set up yet — add one under Academic Years before generating monthly bills.
          </p>
        ) : (
          <>
            <div className="form-field">
              <label htmlFor="billing-month">Month</label>
              <select
                id="billing-month"
                value={monthlyPeriod.month}
                onChange={(e) => setMonthlyPeriod((prev) => ({ ...prev, month: e.target.value }))}
              >
                {monthlyMonthOptions.map(({ value, name }) => (
                  <option key={value} value={value}>{name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="billing-month-year">Year</label>
              <select
                id="billing-month-year"
                value={monthlyPeriod.year}
                onChange={(e) => {
                  const year = Number(e.target.value);
                  setMonthlyPeriod((prev) => ({ month: String(pickMonthForYear(year, Number(prev.month))), year: e.target.value }));
                }}
              >
                {monthlyCoverage.years.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>

      {allowBulkGenerate ? (
        <PageCard>
          <PageCard.Header>
            <h3>Generate bills</h3>
          </PageCard.Header>

          <RequireCurrentPeriod action="generating bills">
            <form onSubmit={handleGenerate}>
              <PageCard.Body>
              <div className="modal-form-grid">
                <div className="form-field">
                  <label htmlFor="billing-target-type">Bill</label>
                  <select
                    id="billing-target-type"
                    value={generateForm.targetType}
                    onChange={(e) => setGenerateForm({ ...generateForm, targetType: e.target.value, targetIds: [] })}
                  >
                    {TARGET_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label id="billing-target-label">
                    {generateForm.targetType === 'LEVEL' && 'Levels'}
                    {generateForm.targetType === 'CLASS' && 'Classes'}
                    {generateForm.targetType === 'STUDENT' && 'Student'}
                  </label>
                  {generateForm.targetType === 'STUDENT' ? (
                    <SearchableSelect
                      options={studentOptions}
                      value={generateForm.targetIds[0] || ''}
                      onChange={(studentId) => setGenerateForm({ ...generateForm, targetIds: studentId ? [studentId] : [] })}
                      placeholder="Select student…"
                      disabled={generateMutation.isPending}
                      ariaLabelledBy="billing-target-label"
                    />
                  ) : (
                    <MultiSelect
                      options={targetOptions.map((opt) => ({
                        value: opt.id,
                        label: generateForm.targetType === 'CLASS' && opt.Level ? `${opt.name} (${opt.Level.name})` : opt.name,
                      }))}
                      values={generateForm.targetIds}
                      onChange={(targetIds) => setGenerateForm({ ...generateForm, targetIds })}
                      placeholder={generateForm.targetType === 'LEVEL' ? 'Select levels…' : 'Select classes…'}
                      disabled={generateMutation.isPending}
                      ariaLabelledBy="billing-target-label"
                    />
                  )}
                </div>

                <div className="form-field form-field-span-2">
                  <label>Fee items to bill</label>
                  {billableFeeTypes.length === 0 ? (
                    <p className="form-field-hint">
                      No non-admission fee items are configured under Setup → Fee Item yet.
                    </p>
                  ) : (
                    <div className="fee-item-list fee-item-list-3col">
                      {billableFeeTypes.map((feeType) => (
                        <div key={feeType.id} className="fee-item-row">
                          <label className="form-field-inline-label fee-item-checkbox">
                            <input
                              type="checkbox"
                              checked={generateForm.feeTypeIds.includes(feeType.id)}
                              onChange={() => toggleFeeType(feeType.id)}
                              disabled={generateMutation.isPending}
                            />
                            {feeType.name}
                          </label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              </PageCard.Body>

              <PageCard.Footer>
                <div className="modal-actions" style={{ marginLeft: 'auto' }}>
                  <button type="submit" disabled={generateMutation.isPending || !canGenerate}>
                    {generateMutation.isPending ? 'Generating…' : 'Generate provisional bills'}
                  </button>
                </div>
              </PageCard.Footer>
            </form>
          </RequireCurrentPeriod>
        </PageCard>
      ) : null}

      {scope.academicYearId && periodReady && !billsLoading && (
        <div className="report-summary-grid">
          <div className="report-stat">
            <span className="report-stat-label">Bills in view</span>
            <span className="report-stat-value">{billStats.count}</span>
          </div>
          {allowBulkGenerate && (
            <>
              <div className="report-stat">
                <span className="report-stat-label">Provisional</span>
                <span className="report-stat-value">{billStats.provisionalCount}</span>
              </div>
              <div className="report-stat">
                <span className="report-stat-label">Confirmed</span>
                <span className="report-stat-value">{billStats.confirmedCount}</span>
              </div>
            </>
          )}
          <div className="report-stat">
            <span className="report-stat-label">Total billed</span>
            <span className="report-stat-value">{formatGHS(billStats.totalPesewas)}</span>
          </div>
        </div>
      )}

      <PageCard>
        <PageCard.Header>
          <div className="page-header-row" style={{ margin: 0, width: '100%' }}>
            <h3>Bills</h3>
          </div>
          <div className="table-toolbar" style={{ marginBottom: 0, width: '100%' }}>
            <input
              type="text"
              className="table-search"
              placeholder="Search by name or student number"
              value={listFilters.search}
              onChange={(e) => setListFilters((prev) => ({ ...prev, search: e.target.value }))}
            />
            <select value={listFilters.levelId} onChange={(e) => handleLevelFilterChange(e.target.value)}>
              <option value="all">All levels</option>
              {levels.map((level) => (
                <option key={level.id} value={level.id}>{level.name}</option>
              ))}
            </select>
            <select value={listFilters.classId} onChange={(e) => setListFilters((prev) => ({ ...prev, classId: e.target.value }))}>
              <option value="all">All classes</option>
              {classFilterOptions.map((klass) => (
                <option key={klass.id} value={klass.id}>{klass.name}</option>
              ))}
            </select>
            {allowBulkGenerate && (
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">All statuses</option>
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            )}
            {(
              (listFilters.classId !== 'all' && bills.length > 0)
              || (allowBulkGenerate && (selectedBillIds.length > 0 || provisionalVisibleIds.length > 0))
            ) && (
              <div className="table-toolbar-actions">
                {listFilters.classId !== 'all' && bills.length > 0 && (
                  <button type="button" onClick={() => setShowBillPreview(true)}>
                    Preview class bills
                  </button>
                )}
                {allowBulkGenerate && selectedBillIds.length > 0 && (
                  <button type="button" onClick={() => setConfirmRequest({ billIds: selectedBillIds })}>
                    Confirm selected ({selectedBillIds.length})
                  </button>
                )}
                {allowBulkGenerate && provisionalVisibleIds.length > 0 && (
                  <button type="button" onClick={() => setConfirmRequest({ billIds: provisionalVisibleIds })}>
                    Confirm all ({provisionalVisibleIds.length})
                  </button>
                )}
              </div>
            )}
          </div>
        </PageCard.Header>

        <PageCard.Body flush>
          {!scope.academicYearId || !periodReady ? (
            <p style={{ padding: '24px' }} className="cell-muted">
              Select an academic year and {billingCycle === 'MONTHLY' ? 'month' : 'term'} above to see bills.
            </p>
          ) : billsLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    {allowBulkGenerate && (
                      <th>
                        <input
                          type="checkbox"
                          checked={allProvisionalSelected}
                          onChange={handleToggleSelectAll}
                          disabled={provisionalVisibleIds.length === 0}
                          aria-label="Select all provisional bills"
                        />
                      </th>
                    )}
                    <th>Student</th>
                    <th className="cell-amount">Total</th>
                    <th>Status</th>
                    <th></th>
                    {allowBulkGenerate && <th></th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredBills.map((bill, index) => (
                    <Fragment key={bill.id}>
                      <tr>
                        <td className="cell-muted">{index + 1}</td>
                        {allowBulkGenerate && (
                          <td>
                            {bill.status === 'PROVISIONAL' && (
                              <input
                                type="checkbox"
                                checked={selectedBillIds.includes(bill.id)}
                                onChange={() => toggleBillSelected(bill.id)}
                                aria-label={`Select ${bill.Student?.fullName}'s bill`}
                              />
                            )}
                          </td>
                        )}
                        <td>
                          <button type="button" className="link-button" onClick={() => setSinglePreviewBill(bill)}>
                            {bill.Student?.fullName}
                          </button>{' '}
                          <span className="cell-muted">({bill.Student?.studentNumber})</span>
                        </td>
                        <td className="cell-amount">{formatGHS(bill.totalPesewas)}</td>
                        <td><span className={`badge badge-bill-${bill.status.toLowerCase()}`}>{STATUS_LABELS[bill.status]}</span></td>
                        <td>
                          <div className="row-actions">
                            <button type="button" onClick={() => setExpandedBillId((prev) => (prev === bill.id ? null : bill.id))}>
                              {expandedBillId === bill.id ? 'Hide items' : 'View items'}
                            </button>
                          </div>
                        </td>
                        {allowBulkGenerate && (
                          <td>
                            {bill.status === 'PROVISIONAL' && (
                              <div className="row-actions">
                                <button
                                  type="button"
                                  className="row-icon-btn row-icon-btn-approve"
                                  onClick={() => setConfirmRequest({ billIds: [bill.id] })}
                                  aria-label={`Confirm ${bill.Student?.fullName}'s bill`}
                                  title="Confirm"
                                >
                                  <CheckIcon />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                      {expandedBillId === bill.id && (
                        <tr>
                          <td colSpan={allowBulkGenerate ? 7 : 5}>
                            <div className="billing-item-panel">
                              {bill.items.map((item) => (
                                <div key={item.id} className="billing-item-row">
                                  <span>
                                    {item.source === 'ARREARS' && 'Arrears (balance brought forward)'}
                                    {item.source === 'DISCOUNT' && 'Sibling discount'}
                                    {item.source === 'INDIVIDUAL_DISCOUNT' && 'Individual discount'}
                                    {!['ARREARS', 'DISCOUNT', 'INDIVIDUAL_DISCOUNT'].includes(item.source) && item.FeeType?.name}
                                  </span>
                                  <span className="fee-grid-category-badge">
                                    {item.source === 'ARREARS' && 'Arrears'}
                                    {(item.source === 'DISCOUNT' || item.source === 'INDIVIDUAL_DISCOUNT') && 'Discount'}
                                    {item.source === 'SPECIAL' && 'Special'}
                                    {item.source === 'STANDARD' && 'Standard'}
                                  </span>
                                  <span className="fee-item-amount">{formatGHS(item.amountPesewas)}</span>
                                  {allowBulkGenerate && bill.status === 'PROVISIONAL' && (
                                    <button
                                      type="button"
                                      className="fee-amount-clear-btn"
                                      onClick={() => removeItemMutation.mutate(item.id)}
                                      disabled={removeItemMutation.isPending}
                                    >
                                      Remove
                                    </button>
                                  )}
                                </div>
                              ))}
                              {allowBulkGenerate && bill.status === 'PROVISIONAL' && (
                                <div className="billing-item-row billing-add-item-row">
                                  <select
                                    value={specialItemForm.feeTypeId}
                                    onChange={(e) => setSpecialItemForm({ ...specialItemForm, feeTypeId: e.target.value })}
                                  >
                                    <option value="" disabled>Add fee item…</option>
                                    {billableFeeTypes.map((ft) => (
                                      <option key={ft.id} value={ft.id}>{ft.name}</option>
                                    ))}
                                  </select>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    placeholder="GH₵"
                                    className="fee-grid-input"
                                    value={specialItemForm.amount}
                                    onChange={(e) => setSpecialItemForm({ ...specialItemForm, amount: e.target.value })}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleAddSpecialItem(bill.id)}
                                    disabled={addItemMutation.isPending || !specialItemForm.feeTypeId || !specialItemForm.amount}
                                  >
                                    Add
                                  </button>
                                </div>
                              )}
                              {bill.confirmedAt && (
                                <p className="cell-muted">Confirmed {formatDate(bill.confirmedAt)}</p>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                  {filteredBills.length === 0 && (
                    <tr>
                      <td colSpan={allowBulkGenerate ? 7 : 5} className="cell-muted">
                        {bills.length === 0
                          ? (allowBulkGenerate ? 'No bills for this year/term yet — generate some above.' : 'No confirmed bills for this year/term yet.')
                          : 'No bills match the current filters.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal
        open={!!confirmRequest}
        onClose={() => setConfirmRequest(null)}
        title={confirmAnalytics ? `Confirm ${confirmAnalytics.count} bill${confirmAnalytics.count === 1 ? '' : 's'}` : 'Confirm bills'}
      >
        {confirmAnalytics && (
          <form
            className="modal-form"
            onSubmit={(e) => {
              e.preventDefault();
              confirmBatchMutation.mutate(confirmRequest.billIds);
            }}
          >
            <p>
              Confirming posts these bills to each student&apos;s ledger. This can&apos;t be undone from here.
            </p>

            <div className="ledger-list">
              <div className="ledger-row">
                <span className="cell-muted">Total to post</span>
                <strong>{formatGHS(confirmAnalytics.totalPesewas)}</strong>
              </div>
              {confirmAnalytics.arrearsPesewas > 0 && (
                <div className="ledger-row">
                  <span className="cell-muted">Includes arrears carried forward</span>
                  <span>{formatGHS(confirmAnalytics.arrearsPesewas)}</span>
                </div>
              )}
              {confirmAnalytics.discountPesewas < 0 && (
                <div className="ledger-row">
                  <span className="cell-muted">Includes discounts (sibling / individual)</span>
                  <span>{formatGHS(confirmAnalytics.discountPesewas)}</span>
                </div>
              )}
            </div>

            {confirmAnalytics.byFeeType.length > 0 && (
              <>
                <h4>By fee item</h4>
                <div className="ledger-list">
                  {confirmAnalytics.byFeeType.map(([name, amountPesewas]) => (
                    <div key={name} className="ledger-row">
                      <span>{name}</span>
                      <span>{formatGHS(amountPesewas)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {confirmAnalytics.byClass.length > 0 && (
              <>
                <h4>By level / class</h4>
                <div className="ledger-list">
                  {confirmAnalytics.byClass.map(([name, entry]) => (
                    <div key={name} className="ledger-row">
                      <span>{name} <span className="cell-muted">({entry.count})</span></span>
                      <span>{formatGHS(entry.totalPesewas)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            <div className="modal-actions">
              <button type="button" onClick={() => setConfirmRequest(null)} disabled={confirmBatchMutation.isPending}>
                Cancel
              </button>
              <button type="submit" disabled={confirmBatchMutation.isPending}>
                {confirmBatchMutation.isPending ? 'Confirming…' : `Confirm ${confirmAnalytics.count} bill${confirmAnalytics.count === 1 ? '' : 's'}`}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={showBillPreview}
        onClose={() => setShowBillPreview(false)}
        title={billDocumentContext.className ? `${billDocumentContext.className} bills` : 'Bills'}
        wide
        top
      >
        <div className="bill-preview-toolbar">
          <p className="cell-muted">
            {bills.length} bill{bills.length === 1 ? '' : 's'}
            {billDocumentContext.academicYearName ? ` — ${billDocumentContext.academicYearName}` : ''}
            {billDocumentContext.termName ? ` — ${billDocumentContext.termName}` : ''}
          </p>
          <button type="button" onClick={handlePrint} disabled={bills.length === 0}>
            Print
          </button>
          <button type="button" onClick={handleDownloadClassBillsPdf} disabled={exportingPdf || bills.length === 0}>
            {exportingPdf ? 'Preparing PDF…' : 'Download PDF'}
          </button>
        </div>
        {billsLoading ? (
          <p className="cell-muted">Loading bills…</p>
        ) : bills.length === 0 ? (
          <p className="cell-muted">No bills to preview yet — pick a year/term (and optionally a class) with bills above.</p>
        ) : (
          <div className="bill-preview-list">
            {bills.map((bill) => (
              <BillDocument
                key={bill.id}
                bill={bill}
                schoolName={user?.schoolName}
                logoSrc={logoUrl}
                schoolAddress={user?.schoolAddress}
                schoolPhone={user?.schoolPhone}
                schoolEmail={user?.schoolEmail}
                levelName={billDocumentContext.levelName}
                className={billDocumentContext.className}
                academicYearName={billDocumentContext.academicYearName}
                termName={billDocumentContext.termName}
                paymentAccounts={paymentAccounts}
                headteacherSignatureUrl={signatureUrl}
                paymentInstructions={paymentInstructions}
              />
            ))}
          </div>
        )}
      </Modal>

      <Modal
        open={!!singlePreviewBill}
        onClose={() => setSinglePreviewBill(null)}
        title={singlePreviewBill?.Student?.fullName ? `${singlePreviewBill.Student.fullName}'s bill` : 'Bill'}
        wide
        top
      >
        {singlePreviewBill && (
          <>
            <div className="bill-preview-toolbar">
              <p className="cell-muted">
                {singlePreviewContext.academicYearName}
                {singlePreviewContext.termName ? ` — ${singlePreviewContext.termName}` : ''}
              </p>
              <div className="row-actions">
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-print"
                  onClick={handlePrint}
                  aria-label={`Print ${singlePreviewBill?.Student?.fullName}'s bill`}
                  title="Print"
                >
                  <PrinterIcon />
                </button>
                <button
                  type="button"
                  className="row-icon-btn row-icon-btn-download"
                  onClick={handleDownloadSingleBillPdf}
                  disabled={exportingSinglePdf}
                  aria-label={`Download ${singlePreviewBill?.Student?.fullName}'s bill`}
                  title={exportingSinglePdf ? 'Preparing PDF…' : 'Download PDF'}
                >
                  <InboxDownIcon />
                </button>
              </div>
            </div>
            <div className="bill-preview-list">
              <BillDocument
                bill={singlePreviewBill}
                schoolName={user?.schoolName}
                logoSrc={logoUrl}
                schoolAddress={user?.schoolAddress}
                schoolPhone={user?.schoolPhone}
                schoolEmail={user?.schoolEmail}
                levelName={singlePreviewContext.levelName}
                className={singlePreviewContext.className}
                academicYearName={singlePreviewContext.academicYearName}
                termName={singlePreviewContext.termName}
                paymentAccounts={paymentAccounts}
                headteacherSignatureUrl={signatureUrl}
                paymentInstructions={paymentInstructions}
              />
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
