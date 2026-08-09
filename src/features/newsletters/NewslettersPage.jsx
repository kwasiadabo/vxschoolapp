import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchNewsletters, createNewsletter, updateNewsletter, deleteNewsletter,
} from './api';
import { Modal } from '../../components/Modal';
import { formatDate } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, TrashIcon, NewsletterIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';
import { DatePicker } from '../../components/DatePicker';

const EMPTY_ARRAY = [];
const todayISO = () => new Date().toISOString().slice(0, 10);
const emptyForm = () => ({ title: '', body: '', publishedAt: todayISO() });

export function NewslettersPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const bodyRef = useRef(null);

  const { data: newsletters = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['newsletters'],
    queryFn: fetchNewsletters,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['newsletters'] });

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setForm(emptyForm());
  };

  const createMutation = useMutation({
    mutationFn: createNewsletter,
    onSuccess: () => {
      invalidate();
      closeModal();
      toast.success('Newsletter published.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to publish newsletter.')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateNewsletter(id, payload),
    onSuccess: () => {
      invalidate();
      closeModal();
      toast.success('Newsletter updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update newsletter.')),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteNewsletter,
    onSuccess: () => {
      invalidate();
      toast.success('Newsletter removed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove newsletter.')),
  });

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (newsletter) => {
    setEditingId(newsletter.id);
    setForm({
      title: newsletter.title,
      body: newsletter.body,
      publishedAt: newsletter.publishedAt ? newsletter.publishedAt.slice(0, 10) : todayISO(),
    });
    setModalOpen(true);
  };

  // Wraps the current selection (or inserts a placeholder if nothing's
  // selected) in Markdown syntax — matches the mini-formatter parentPortal's
  // ParentNewslettersPage renders (see lib/miniMarkdown.jsx): **bold**,
  // _italic_. Selection is restored afterward so repeated clicks (e.g.
  // bold, then italic, on the same text) compose naturally.
  const applyWrap = (marker) => {
    const el = bodyRef.current;
    if (!el) return;
    const { selectionStart, selectionEnd, value } = el;
    const selected = value.slice(selectionStart, selectionEnd) || 'text';
    const newValue = value.slice(0, selectionStart) + marker + selected + marker + value.slice(selectionEnd);
    setForm((prev) => ({ ...prev, body: newValue }));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(selectionStart + marker.length, selectionStart + marker.length + selected.length);
    });
  };

  // Prefixes every line touched by the current selection — bullet ("- ")
  // or numbered ("1. ", "2. ", …) — expanding the selection to whole lines
  // first so a partial selection still lists the entire lines it spans.
  const applyLinePrefix = (prefixForLine) => {
    const el = bodyRef.current;
    if (!el) return;
    const { selectionStart, selectionEnd, value } = el;
    const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
    const nextBreak = value.indexOf('\n', selectionEnd);
    const lineEnd = nextBreak === -1 ? value.length : nextBreak;
    const block = value.slice(lineStart, lineEnd);
    const newBlock = block.split('\n').map((line, i) => `${prefixForLine(i)}${line}`).join('\n');
    const newValue = value.slice(0, lineStart) + newBlock + value.slice(lineEnd);
    setForm((prev) => ({ ...prev, body: newValue }));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(lineStart, lineStart + newBlock.length);
    });
  };

  const handleBold = () => applyWrap('**');
  const handleItalic = () => applyWrap('_');
  const handleBulletList = () => applyLinePrefix(() => '- ');
  const handleNumberedList = () => applyLinePrefix((i) => `${i + 1}. `);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) return;
    const payload = { title: form.title.trim(), body: form.body.trim(), publishedAt: form.publishedAt || undefined };
    if (editingId) {
      updateMutation.mutate({ id: editingId, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleDelete = async (newsletter) => {
    const ok = await confirm({
      title: 'Remove this newsletter?',
      message: `"${newsletter.title}" will no longer be shown to parents.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(newsletter.id);
  };

  const saving = createMutation.isPending || updateMutation.isPending;
  const isFuturePublish = (newsletter) => new Date(newsletter.publishedAt) > new Date();

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><NewsletterIcon /></span>
        <div>
          <h2>Newsletters</h2>
          <p className="page-subhead">
            Newsletters published by the school — visible to every parent on their portal from the publish date.
            Set a future date to schedule one in advance; it stays hidden from parents and marked &quot;scheduled&quot;
            here until that date arrives.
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
          <div className="page-header-actions">
            <button type="button" onClick={openCreate}>Publish newsletter</button>
          </div>
        </PageCard.Header>
        <PageCard.Body flush>
          {isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : newsletters.length === 0 ? (
            <p className="cell-muted" style={{ padding: '24px' }}>No newsletters yet — publish one for parents to see.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Title</th>
                    <th>Published</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {newsletters.map((n, index) => (
                    <tr key={n.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{n.title}</td>
                      <td className="cell-muted">
                        {formatDate(n.publishedAt)}
                        {isFuturePublish(n) ? ' (scheduled)' : ''}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-edit"
                            onClick={() => openEdit(n)}
                            aria-label={`Edit ${n.title}`}
                            title="Edit"
                          >
                            <PencilIcon />
                          </button>
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-delete"
                            onClick={() => handleDelete(n)}
                            aria-label={`Remove ${n.title}`}
                            title="Remove"
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PageCard.Body>
      </PageCard>

      <Modal open={modalOpen} onClose={closeModal} title={editingId ? 'Edit newsletter' : 'Publish newsletter'}>
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="newsletter-title">Title</label>
            <input
              id="newsletter-title"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              disabled={saving}
              autoFocus
            />
          </div>
          <div className="form-field">
            <label htmlFor="newsletter-published-at">Publish date</label>
            <DatePicker
              id="newsletter-published-at"
              value={form.publishedAt}
              onChange={(e) => setForm((prev) => ({ ...prev, publishedAt: e.target.value }))}
              disabled={saving}
            />
          </div>
          <div className="form-field">
            <label htmlFor="newsletter-body">Content</label>
            <div className="button-group">
              <button type="button" onClick={handleBold} disabled={saving} aria-label="Bold"><strong>B</strong></button>
              <button type="button" onClick={handleItalic} disabled={saving} aria-label="Italic"><em>I</em></button>
              <button type="button" onClick={handleBulletList} disabled={saving}>Bullet list</button>
              <button type="button" onClick={handleNumberedList} disabled={saving}>Numbered list</button>
            </div>
            <textarea
              id="newsletter-body"
              ref={bodyRef}
              rows={10}
              value={form.body}
              onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))}
              disabled={saving}
            />
            <p className="form-field-hint">
              Select text and click a button above to format it — bold, italic, and lists show up formatted on
              parents&apos; newsletter view.
            </p>
          </div>
          <div className="modal-actions">
            <button type="button" onClick={closeModal} disabled={saving}>Cancel</button>
            <button type="submit" disabled={saving || !form.title.trim() || !form.body.trim()}>
              {editingId ? 'Save changes' : 'Publish newsletter'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
