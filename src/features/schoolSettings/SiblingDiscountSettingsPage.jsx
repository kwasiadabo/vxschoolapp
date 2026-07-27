import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchSchoolSettings, updateSchoolSettings } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

const emptyForm = { thirdChildDiscountPercent: '0', fourthChildAndAboveDiscountPercent: '0' };

export function SiblingDiscountSettingsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState(emptyForm);

  const { data, isLoading } = useQuery({ queryKey: ['school-settings'], queryFn: fetchSchoolSettings });

  useEffect(() => {
    if (data) {
      setForm({
        thirdChildDiscountPercent: String(data.thirdChildDiscountPercent ?? 0),
        fourthChildAndAboveDiscountPercent: String(data.fourthChildAndAboveDiscountPercent ?? 0),
      });
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: updateSchoolSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['school-settings'] });
      toast.success('Sibling discount settings saved.');
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, 'Failed to save settings.'));
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    saveMutation.mutate({
      thirdChildDiscountPercent: Number(form.thirdChildDiscountPercent) || 0,
      fourthChildAndAboveDiscountPercent: Number(form.fourthChildAndAboveDiscountPercent) || 0,
    });
  };

  if (isLoading) return <p>Loading…</p>;

  return (
    <div>
      <div className="page-header-row">
        <h2>Sibling Discount</h2>
      </div>
      <p className="dashboard-subhead">
        Families with more than 2 active children enrolled get a discount on the term fees of their 3rd child, and
        an additional discount from the 4th child onward. Child order is based on admission date — whoever enrolled
        first counts as the 1st child. Only term fees are discounted; admission, books, uniform, and other one-off
        fees are unaffected. Set both to 0 to turn this off.
      </p>

      <form className="modal-form" style={{ maxWidth: 480 }} onSubmit={handleSubmit}>
        <div className="fee-amount-scope-row">
          <div className="form-field">
            <label htmlFor="third-child-discount">3rd child discount (%)</label>
            <input
              id="third-child-discount"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={form.thirdChildDiscountPercent}
              onChange={(e) => setForm((prev) => ({ ...prev, thirdChildDiscountPercent: e.target.value }))}
            />
          </div>
          <div className="form-field">
            <label htmlFor="fourth-child-discount">4th child &amp; above discount (%)</label>
            <input
              id="fourth-child-discount"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={form.fourthChildAndAboveDiscountPercent}
              onChange={(e) => setForm((prev) => ({ ...prev, fourthChildAndAboveDiscountPercent: e.target.value }))}
            />
          </div>
        </div>
        <p className="form-field-hint">
          Applied automatically the next time bills are generated for a term — existing provisional bills are
          updated too, but confirmed bills are not changed retroactively.
        </p>
        <div className="modal-actions">
          <button type="submit" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? 'Saving…' : 'Save discount settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
