import { useEffect, useState } from 'react';
import { Modal } from '../../components/Modal';
import { fetchBillPaymentReceipt } from './api';
import { useToast } from '../../store/ToastContext';
import { getErrorMessage } from '../../lib/errorMessage';

// Shared by the payments list ("View receipt") and both payment modals'
// confirmation views — a single place that fetches the PDF blob, renders it
// inline for review, and offers the actual download.
export function ReceiptPreviewModal({ paymentId, receiptNumber, onClose }) {
  const toast = useToast();
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!paymentId) return undefined;
    let cancelled = false;
    let objectUrl = null;

    setLoading(true);
    fetchBillPaymentReceipt(paymentId)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch((err) => {
        if (!cancelled) toast.error(getErrorMessage(err, 'Failed to load receipt.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentId]);

  const handleDownload = () => {
    if (!blobUrl) return;
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `receipt-${receiptNumber || paymentId}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <Modal open={!!paymentId} onClose={onClose} title={receiptNumber ? `Receipt ${receiptNumber}` : 'Receipt'} wide>
      {loading ? (
        <p className="cell-muted">Loading receipt…</p>
      ) : blobUrl ? (
        <>
          <iframe src={blobUrl} title="Receipt preview" className="receipt-preview-frame" />
          <div className="modal-actions">
            <button type="button" onClick={handleDownload}>Download</button>
          </div>
        </>
      ) : (
        <p className="cell-muted">Receipt could not be loaded.</p>
      )}
    </Modal>
  );
}
