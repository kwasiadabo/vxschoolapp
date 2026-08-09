import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createDutyRosterEntry, deleteDutyRosterEntry, fetchDutyRoster, fetchStaffDuties } from './api';
import { fetchStaff } from '../staff/api';
import { formatDate, formatMonthYear } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { SearchableSelect } from '../../components/SearchableSelect';
import { DatePicker } from '../../components/DatePicker';
import { TrashIcon, RosterIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const emptyForm = { date: '', dutyId: '', staffId: '' };
const emptyFilters = { search: '', dutyId: 'all', dateFrom: '', dateTo: '' };
const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toISODate(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function DutyRosterPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [view, setView] = useState('list');
  const [form, setForm] = useState(emptyForm);
  const [filters, setFilters] = useState(emptyFilters);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const { data: roster = [], isLoading } = useQuery({
    queryKey: ['duty-roster'],
    queryFn: fetchDutyRoster,
  });

  const { data: duties = [] } = useQuery({
    queryKey: ['staff-duties'],
    queryFn: fetchStaffDuties,
  });

  const { data: staff = [] } = useQuery({
    queryKey: ['staff', 'ACTIVE'],
    queryFn: () => fetchStaff('ACTIVE'),
  });

  const dutyOptions = useMemo(() => duties.map((duty) => ({ value: duty.id, label: duty.name })), [duties]);
  const staffOptions = useMemo(() => staff.map((member) => ({ value: member.id, label: member.fullName })), [staff]);

  const filteredRoster = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return roster.filter((entry) => {
      if (query && !(entry.Staff?.fullName || '').toLowerCase().includes(query)) return false;
      if (filters.dutyId !== 'all' && entry.dutyId !== filters.dutyId) return false;
      if (filters.dateFrom && entry.date < filters.dateFrom) return false;
      if (filters.dateTo && entry.date > filters.dateTo) return false;
      return true;
    });
  }, [roster, filters]);

  const hasActiveFilters = filters.search || filters.dutyId !== 'all' || filters.dateFrom || filters.dateTo;

  const calendarRoster = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return roster.filter((entry) => {
      if (query && !(entry.Staff?.fullName || '').toLowerCase().includes(query)) return false;
      if (filters.dutyId !== 'all' && entry.dutyId !== filters.dutyId) return false;
      return true;
    });
  }, [roster, filters.search, filters.dutyId]);

  const entriesByDate = useMemo(() => {
    const map = {};
    calendarRoster.forEach((entry) => {
      if (!map[entry.date]) map[entry.date] = [];
      map[entry.date].push(entry);
    });
    return map;
  }, [calendarRoster]);

  const calendarDays = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstOfMonth = new Date(year, month, 1);
    const gridStart = new Date(year, month, 1 - firstOfMonth.getDay());
    const now = new Date();
    const todayIso = toISODate(now.getFullYear(), now.getMonth(), now.getDate());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const iso = toISODate(d.getFullYear(), d.getMonth(), d.getDate());
      return {
        iso,
        day: d.getDate(),
        isCurrentMonth: d.getMonth() === month,
        isToday: iso === todayIso,
      };
    });
  }, [calendarMonth]);

  const calendarLabel = formatMonthYear(new Date(calendarMonth.year, calendarMonth.month, 1));

  const goToPrevMonth = () =>
    setCalendarMonth(({ year, month }) => (month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 }));
  const goToNextMonth = () =>
    setCalendarMonth(({ year, month }) => (month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 }));
  const goToToday = () => {
    const now = new Date();
    setCalendarMonth({ year: now.getFullYear(), month: now.getMonth() });
  };

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['duty-roster'] });

  const createMutation = useMutation({
    mutationFn: createDutyRosterEntry,
    onSuccess: () => {
      invalidate();
      setForm(emptyForm);
      toast.success('Duty assigned.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to assign duty.'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDutyRosterEntry,
    onSuccess: () => {
      invalidate();
      toast.success('Assignment removed.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to remove assignment.'));
    },
  });

  const handleRemove = async (entry) => {
    const ok = await confirm({
      title: 'Remove this duty assignment?',
      message: `Remove ${entry.Staff?.fullName || 'this staff member'} from ${entry.duty?.name} on ${formatDate(entry.date)}?`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(entry.id);
  };

  const viewTabs = (
    <div className="page-header-actions">
      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'list'}
          className={`tab-button${view === 'list' ? ' active' : ''}`}
          onClick={() => setView('list')}
        >
          List
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'calendar'}
          className={`tab-button${view === 'calendar' ? ' active' : ''}`}
          onClick={() => setView('calendar')}
        >
          Calendar
        </button>
      </div>
    </div>
  );

  return (
    <div>
      <div className={`page-header-card page-header-card-compact${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><RosterIcon /></span>
        <div className="page-header-text">
          <h2>Duty Roster</h2>
          <p className="page-subhead">
            Assign staff to duties on specific dates, in list or calendar view. Set up the duties themselves
            (gate duty, supervision, and so on) on the Staff Duty page first.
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

      {view === 'list' ? (
        <PageCard>
          <PageCard.Header>
            <form
              className="inline-form roster-assign-form"
              onSubmit={(e) => {
                e.preventDefault();
                createMutation.mutate(form);
              }}
            >
              <div className="form-field">
                <label htmlFor="roster-date">Date</label>
                <DatePicker
                  id="roster-date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  required
                />
              </div>
              <div className="form-field wide-select">
                <label id="roster-duty-label">Duty</label>
                <SearchableSelect
                  options={dutyOptions}
                  value={form.dutyId}
                  onChange={(dutyId) => setForm({ ...form, dutyId })}
                  placeholder="Select duty"
                  disabled={createMutation.isPending}
                  ariaLabelledBy="roster-duty-label"
                />
              </div>
              <div className="form-field wide-select roster-staff-field">
                <label id="roster-staff-label">Staff</label>
                <SearchableSelect
                  options={staffOptions}
                  value={form.staffId}
                  onChange={(staffId) => setForm({ ...form, staffId })}
                  placeholder="Select staff"
                  disabled={createMutation.isPending}
                  ariaLabelledBy="roster-staff-label"
                />
              </div>
              <button
                type="submit"
                className="roster-assign-btn"
                disabled={createMutation.isPending || !form.date || !form.dutyId || !form.staffId}
              >
                Assign
              </button>
            </form>

            <div className="table-toolbar">
              <input
                className="table-search"
                placeholder="Search by staff name"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              />
              <select
                value={filters.dutyId}
                onChange={(e) => setFilters({ ...filters, dutyId: e.target.value })}
              >
                <option value="all">All duties</option>
                {duties.map((duty) => (
                  <option key={duty.id} value={duty.id}>{duty.name}</option>
                ))}
              </select>
              <label className="form-field-inline-label">
                From
                <DatePicker
                  value={filters.dateFrom}
                  onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
                />
              </label>
              <label className="form-field-inline-label">
                To
                <DatePicker
                  value={filters.dateTo}
                  onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
                />
              </label>
              {hasActiveFilters && (
                <button type="button" onClick={() => setFilters(emptyFilters)}>Clear filters</button>
              )}
              {viewTabs}
            </div>
          </PageCard.Header>

          <PageCard.Body flush>
            {isLoading ? (
              <p style={{ padding: '24px' }}>Loading…</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>#</th><th>Date</th><th>Duty</th><th>Staff</th><th></th></tr>
                  </thead>
                  <tbody>
                    {filteredRoster.map((entry, index) => (
                      <tr key={entry.id}>
                        <td className="cell-muted">{index + 1}</td>
                        <td className="cell-muted">{formatDate(entry.date)}</td>
                        <td>{entry.duty?.name || '—'}</td>
                        <td>{entry.Staff?.fullName || '—'}</td>
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="row-icon-btn row-icon-btn-delete"
                              onClick={() => handleRemove(entry)}
                              aria-label={`Remove ${entry.Staff?.fullName || 'staff member'}`}
                              title="Remove"
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredRoster.length === 0 && (
                      <tr>
                        <td colSpan={5} className="cell-muted">No roster entries match these filters.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </PageCard.Body>
        </PageCard>
      ) : (
        <PageCard>
          <PageCard.Header>
            <div className="calendar-toolbar">
              <div className="calendar-nav">
                <button type="button" onClick={goToPrevMonth} aria-label="Previous month">‹</button>
                <h3 className="calendar-label">{calendarLabel}</h3>
                <button type="button" onClick={goToNextMonth} aria-label="Next month">›</button>
              </div>
              <button type="button" onClick={goToToday}>Today</button>
              <select
                value={filters.dutyId}
                onChange={(e) => setFilters({ ...filters, dutyId: e.target.value })}
              >
                <option value="all">All duties</option>
                {duties.map((duty) => (
                  <option key={duty.id} value={duty.id}>{duty.name}</option>
                ))}
              </select>
              <input
                className="table-search"
                placeholder="Search by staff name"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              />
              {viewTabs}
            </div>
          </PageCard.Header>

          <PageCard.Body>
            {isLoading ? (
              <p>Loading…</p>
            ) : (
              <div className="calendar-scroll">
                <div className="calendar-grid">
                  {WEEKDAY_LABELS.map((label) => (
                    <div className="calendar-weekday" key={label}>{label}</div>
                  ))}
                  {calendarDays.map((cell) => (
                    <div
                      key={cell.iso}
                      className={[
                        'calendar-day',
                        !cell.isCurrentMonth && 'calendar-day-outside',
                        cell.isToday && 'calendar-day-today',
                      ].filter(Boolean).join(' ')}
                    >
                      <span className="calendar-day-number">{cell.day}</span>
                      <div className="calendar-day-entries">
                        {(entriesByDate[cell.iso] || []).map((entry) => (
                          <div
                            className="calendar-entry"
                            key={entry.id}
                            title={`${entry.duty?.name || ''} — ${entry.Staff?.fullName || ''}`}
                          >
                            <span className="calendar-entry-duty">{entry.duty?.name || '—'}</span>
                            <span className="calendar-entry-staff">{entry.Staff?.fullName || '—'}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </PageCard.Body>
        </PageCard>
      )}
    </div>
  );
}
