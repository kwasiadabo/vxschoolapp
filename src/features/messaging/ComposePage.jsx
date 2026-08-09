import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { previewParentRecipients, previewTeacherRecipients, sendMessage } from './api';
import { fetchLevels, fetchClasses } from '../academic/api';
import { Modal } from '../../components/Modal';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { ChevronIcon, PencilIcon } from '../../app/AppLayout';

const emptyParentFilters = { levelId: 'all', classId: 'all' };

// A concatenated SMS reserves ~7 chars per segment for headers once it
// spans more than one — 153 (not 160) is the correct per-segment budget
// from the second segment onward, so this stays accurate for longer texts.
function smsSegmentCount(length) {
  if (length === 0) return 0;
  return length <= 160 ? 1 : Math.ceil(length / 153);
}

export function ComposePage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const queryClient = useQueryClient();

  const [audience, setAudience] = useState('PARENTS');
  const [parentFilters, setParentFilters] = useState(emptyParentFilters);
  const [staffTypeFilter, setStaffTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [smsRequested, setSmsRequested] = useState(true);
  const [emailRequested, setEmailRequested] = useState(true);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [confirmRequest, setConfirmRequest] = useState(null);

  const { data: levels = [] } = useQuery({ queryKey: ['levels'], queryFn: fetchLevels });
  const { data: classes = [] } = useQuery({ queryKey: ['classes'], queryFn: () => fetchClasses() });

  const classFilterOptions = parentFilters.levelId === 'all'
    ? classes
    : classes.filter((c) => c.levelId === parentFilters.levelId);

  const { data: parentPreview, isFetching: parentPreviewLoading } = useQuery({
    queryKey: ['messaging-recipients', 'parents', parentFilters.levelId, parentFilters.classId],
    queryFn: () => previewParentRecipients({
      levelId: parentFilters.levelId !== 'all' ? parentFilters.levelId : undefined,
      classId: parentFilters.classId !== 'all' ? parentFilters.classId : undefined,
    }),
    enabled: audience === 'PARENTS',
  });
  const { data: teacherPreview, isFetching: teacherPreviewLoading } = useQuery({
    queryKey: ['messaging-recipients', 'teachers', staffTypeFilter],
    queryFn: () => previewTeacherRecipients({
      staffType: staffTypeFilter !== 'all' ? staffTypeFilter : undefined,
    }),
    enabled: audience === 'TEACHERS',
  });

  const preview = audience === 'PARENTS' ? parentPreview : teacherPreview;
  const previewLoading = audience === 'PARENTS' ? parentPreviewLoading : teacherPreviewLoading;
  const recipients = useMemo(() => preview?.recipients || [], [preview]);

  // Search only narrows what's shown in the table below — the checkboxes,
  // not the search box, decide who actually gets the message.
  const filteredRecipients = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return recipients;
    return recipients.filter((r) => (
      (r.name || '').toLowerCase().includes(query)
      || (r.phone || '').toLowerCase().includes(query)
      || (r.email || '').toLowerCase().includes(query)
    ));
  }, [recipients, search]);

  // Default to "everyone currently in view selected" whenever the filtered
  // list changes (audience/level/class/staff/search), so sending is a
  // one-click action; individual rows can still be unchecked below.
  useEffect(() => {
    setSelectedKeys(filteredRecipients.map((r) => r.key));
  }, [filteredRecipients]);

  const allSelected = filteredRecipients.length > 0 && filteredRecipients.every((r) => selectedKeys.includes(r.key));
  const toggleSelectAll = () => setSelectedKeys(allSelected ? [] : filteredRecipients.map((r) => r.key));
  const toggleOne = (key) => setSelectedKeys((prev) => (
    prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
  ));

  const segmentCount = useMemo(() => smsSegmentCount(message.length), [message]);

  const sendMutation = useMutation({
    mutationFn: sendMessage,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['message-batches'] });
      setConfirmRequest(null);
      setMessage('');
      setSubject('');
      const { sms, email } = result.summary;
      toast.success(
        `Sent: ${sms.sent} SMS, ${email.sent} email${email.sent === 1 ? '' : 's'}`
        + (result.summary.skippedNoContact > 0 ? ` · ${result.summary.skippedNoContact} skipped, no contact info` : ''),
      );
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to send message.'));
    },
  });

  const canSend = message.trim() && (smsRequested || emailRequested) && (!emailRequested || subject.trim())
    && selectedKeys.length > 0;

  const handleSend = () => {
    setConfirmRequest({
      audience,
      levelId: audience === 'PARENTS' && parentFilters.levelId !== 'all' ? parentFilters.levelId : undefined,
      classId: audience === 'PARENTS' && parentFilters.classId !== 'all' ? parentFilters.classId : undefined,
      staffType: audience === 'TEACHERS' && staffTypeFilter !== 'all' ? staffTypeFilter : undefined,
      smsRequested,
      emailRequested,
      subject,
      message,
      selectedKeys,
      count: selectedKeys.length,
    });
  };

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><PencilIcon /></span>
        <div className="page-header-text">
          <h2>Compose Message</h2>
          <p className="page-subhead">
            Send an SMS and/or email to parents or teachers. Switch the tab below to change audience, then narrow
            parents by level/class or teachers by staff type before sending — a preview shows exactly who&apos;ll
            receive it.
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

      <div className="tabs">
        <button type="button" className={`tab-button${audience === 'PARENTS' ? ' active' : ''}`} onClick={() => setAudience('PARENTS')}>
          Parents
        </button>
        <button type="button" className={`tab-button${audience === 'TEACHERS' ? ' active' : ''}`} onClick={() => setAudience('TEACHERS')}>
          Teachers
        </button>
      </div>

      <div className="fee-amount-scope-row" style={{ marginTop: '1rem' }}>
        {audience === 'PARENTS' ? (
          <>
            <div className="form-field">
              <label htmlFor="compose-level">Level</label>
              <select
                id="compose-level"
                value={parentFilters.levelId}
                onChange={(e) => setParentFilters({ levelId: e.target.value, classId: 'all' })}
              >
                <option value="all">All levels</option>
                {levels.map((level) => (
                  <option key={level.id} value={level.id}>{level.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="compose-class">Class</label>
              <select
                id="compose-class"
                value={parentFilters.classId}
                onChange={(e) => setParentFilters({ ...parentFilters, classId: e.target.value })}
              >
                <option value="all">All classes</option>
                {classFilterOptions.map((klass) => (
                  <option key={klass.id} value={klass.id}>{klass.name}</option>
                ))}
              </select>
            </div>
          </>
        ) : (
          <div className="form-field">
            <label htmlFor="compose-staff-type">Staff</label>
            <select id="compose-staff-type" value={staffTypeFilter} onChange={(e) => setStaffTypeFilter(e.target.value)}>
              <option value="all">All staff</option>
              <option value="TEACHING">Teaching staff only</option>
              <option value="NON_TEACHING">Non-teaching staff only</option>
            </select>
          </div>
        )}
        <div className="form-field">
          <label htmlFor="compose-search">Search</label>
          <input
            id="compose-search"
            className="filter-search"
            placeholder="Search by name, phone, or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="compose-layout">
        <div className="compose-message-column">
          <h3 className="dashboard-section-title" style={{ marginTop: 0 }}>Message</h3>

          <div className="modal-form">
            <div className="form-field">
              <label>Channels</label>
              <div className="checkbox-row">
                <label>
                  <input type="checkbox" checked={smsRequested} onChange={(e) => setSmsRequested(e.target.checked)} /> SMS
                </label>
                <label>
                  <input type="checkbox" checked={emailRequested} onChange={(e) => setEmailRequested(e.target.checked)} /> Email
                </label>
              </div>
            </div>

            {emailRequested && (
              <div className="form-field">
                <label htmlFor="compose-subject">Subject</label>
                <input id="compose-subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
              </div>
            )}

            <div className="form-field">
              <label htmlFor="compose-message">Message</label>
              <textarea
                id="compose-message"
                rows={8}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
              {smsRequested && (
                <p className="form-field-hint">
                  {message.length} characters{segmentCount > 1 ? ` · ${segmentCount} SMS segments` : ''}
                </p>
              )}
            </div>

            <div className="modal-actions">
              <button type="button" onClick={handleSend} disabled={!canSend}>
                Send message
              </button>
            </div>
          </div>
        </div>

        <div className="compose-recipients-column">
          <h3 className="dashboard-section-title" style={{ marginTop: 0 }}>Recipients</h3>

          <p className="cell-muted">
            {previewLoading
              ? 'Loading recipients…'
              : `${selectedKeys.length} of ${filteredRecipients.length} selected${search.trim() ? ` (filtered from ${preview?.count || 0})` : ''}`}
          </p>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th><input type="checkbox" checked={allSelected} onChange={toggleSelectAll} disabled={filteredRecipients.length === 0} /></th>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Email</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecipients.map((r, index) => (
                  <tr key={r.key}>
                    <td className="cell-muted">{index + 1}</td>
                    <td>
                      <input type="checkbox" checked={selectedKeys.includes(r.key)} onChange={() => toggleOne(r.key)} />
                    </td>
                    <td>{r.name}</td>
                    <td className="cell-muted">{r.phone || '—'}</td>
                    <td className="cell-muted">{r.email || '—'}</td>
                  </tr>
                ))}
                {!previewLoading && filteredRecipients.length === 0 && (
                  <tr>
                    <td colSpan={5} className="cell-muted">
                      {recipients.length === 0 ? 'No recipients match this filter.' : 'No recipients match this search.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Modal open={!!confirmRequest} onClose={() => setConfirmRequest(null)} title="Confirm send">
        {confirmRequest && (
          <div className="modal-form">
            <p>
              This will send to <strong>{confirmRequest.count}</strong> {confirmRequest.audience === 'PARENTS' ? 'parent(s)' : 'staff member(s)'} via{' '}
              {[confirmRequest.smsRequested && 'SMS', confirmRequest.emailRequested && 'Email'].filter(Boolean).join(' + ')}.
            </p>
            {confirmRequest.subject && <p><strong>Subject:</strong> {confirmRequest.subject}</p>}
            <p style={{ whiteSpace: 'pre-wrap' }}>{confirmRequest.message}</p>
            <div className="modal-actions">
              <button type="button" onClick={() => setConfirmRequest(null)} disabled={sendMutation.isPending}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => sendMutation.mutate({
                  audience: confirmRequest.audience,
                  levelId: confirmRequest.levelId,
                  classId: confirmRequest.classId,
                  staffType: confirmRequest.staffType,
                  smsRequested: confirmRequest.smsRequested,
                  emailRequested: confirmRequest.emailRequested,
                  subject: confirmRequest.subject,
                  message: confirmRequest.message,
                  selectedKeys: confirmRequest.selectedKeys,
                })}
                disabled={sendMutation.isPending}
              >
                {sendMutation.isPending ? 'Sending…' : `Send to ${confirmRequest.count}`}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
