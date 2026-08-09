import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchAnnouncements, createAnnouncement, updateAnnouncement, deleteAnnouncement,
} from './api';
import { Modal } from '../../components/Modal';
import { formatDate } from '../../lib/formatDate';
import { useToast } from '../../store/ToastContext';
import { useConfirm } from '../../store/ConfirmContext';
import { getErrorMessage } from '../../lib/errorMessage';
import { PencilIcon, TrashIcon, AnnouncementIcon, ChevronIcon } from '../../app/AppLayout';
import { PageCard } from '../../components/PageCard';

const EMPTY_ARRAY = [];
const emptyForm = { title: '', body: '' };

export function AnnouncementsPage() {
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const { data: announcements = EMPTY_ARRAY, isLoading } = useQuery({
    queryKey: ['announcements'],
    queryFn: fetchAnnouncements,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['announcements'] });

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const createMutation = useMutation({
    mutationFn: createAnnouncement,
    onSuccess: () => {
      invalidate();
      closeModal();
      toast.success('Announcement posted.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to post announcement.')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateAnnouncement(id, payload),
    onSuccess: () => {
      invalidate();
      closeModal();
      toast.success('Announcement updated.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to update announcement.')),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAnnouncement,
    onSuccess: () => {
      invalidate();
      toast.success('Announcement removed.');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to remove announcement.')),
  });

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (announcement) => {
    setEditingId(announcement.id);
    setForm({ title: announcement.title, body: announcement.body });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) return;
    if (editingId) {
      updateMutation.mutate({ id: editingId, title: form.title.trim(), body: form.body.trim() });
    } else {
      createMutation.mutate({ title: form.title.trim(), body: form.body.trim() });
    }
  };

  const handleDelete = async (announcement) => {
    const ok = await confirm({
      title: 'Remove this announcement?',
      message: `"${announcement.title}" will no longer be shown to parents.`,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    deleteMutation.mutate(announcement.id);
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <div>
      <div className={`page-header-card${headerExpanded ? '' : ' collapsed'}`}>
        <span className="page-header-icon" aria-hidden="true"><AnnouncementIcon /></span>
        <div>
          <h2>Announcements</h2>
          <p className="page-subhead">
            General information — newsletters, notices, reminders — shown to every parent on their dashboard. Post one and
            it appears immediately for every parent; edit or delete it any time afterward.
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
            <button type="button" onClick={openCreate}>Post announcement</button>
          </div>
        </PageCard.Header>
        <PageCard.Body flush>
          {isLoading ? (
            <p style={{ padding: '24px' }}>Loading…</p>
          ) : announcements.length === 0 ? (
            <p className="cell-muted" style={{ padding: '24px' }}>No announcements yet — post one for parents to see.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Title</th>
                    <th>Posted</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {announcements.map((a, index) => (
                    <tr key={a.id}>
                      <td className="cell-muted">{index + 1}</td>
                      <td>{a.title}</td>
                      <td className="cell-muted">{formatDate(a.createdAt)}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-edit"
                            onClick={() => openEdit(a)}
                            aria-label={`Edit ${a.title}`}
                            title="Edit"
                          >
                            <PencilIcon />
                          </button>
                          <button
                            type="button"
                            className="row-icon-btn row-icon-btn-delete"
                            onClick={() => handleDelete(a)}
                            aria-label={`Remove ${a.title}`}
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

      <Modal open={modalOpen} onClose={closeModal} title={editingId ? 'Edit announcement' : 'Post announcement'}>
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="announcement-title">Title</label>
            <input
              id="announcement-title"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              disabled={saving}
              autoFocus
            />
          </div>
          <div className="form-field">
            <label htmlFor="announcement-body">Message</label>
            <textarea
              id="announcement-body"
              rows={6}
              value={form.body}
              onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))}
              disabled={saving}
            />
          </div>
          <div className="modal-actions">
            <button type="button" onClick={closeModal} disabled={saving}>Cancel</button>
            <button type="submit" disabled={saving || !form.title.trim() || !form.body.trim()}>
              {editingId ? 'Save changes' : 'Post announcement'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
