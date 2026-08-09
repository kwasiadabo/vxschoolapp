import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { verifyGateLogScan } from './api';
import { Modal } from '../../components/Modal';
import { getErrorMessage } from '../../lib/errorMessage';

// Scans a printed student ID card's QR code via the device camera and
// resolves it to a live gate-status row through /gate-log/verify-scan —
// same shape as one row of getStudentsWithGateStatus, so the caller
// (GateLogWorkingPage) can hand the result straight to its existing
// check-in/check-out UI rather than this modal owning that flow itself.
export function ScanIdModal({ open, onClose, onScanned }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const frameRef = useRef(null);
  const busyRef = useRef(false);

  const [cameraError, setCameraError] = useState(null);
  const [scanError, setScanError] = useState(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!open) return undefined;

    setCameraError(null);
    setScanError(null);
    busyRef.current = false;

    let cancelled = false;

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        tick();
      } catch {
        if (!cancelled) setCameraError('Could not access the camera. Check your browser/site camera permission and try again.');
      }
    }

    function tick() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
        frameRef.current = requestAnimationFrame(tick);
        return;
      }
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height);

      if (code?.data && !busyRef.current) {
        handleDecoded(code.data);
      } else {
        frameRef.current = requestAnimationFrame(tick);
      }
    }

    async function handleDecoded(raw) {
      let payload;
      try {
        payload = JSON.parse(raw);
      } catch {
        payload = null;
      }
      if (!payload || payload.type !== 'VX_STUDENT_ID' || !payload.studentId) {
        setScanError("That QR code isn't a recognized student ID card.");
        frameRef.current = requestAnimationFrame(tick);
        return;
      }

      busyRef.current = true;
      setScanError(null);
      setVerifying(true);
      try {
        const student = await verifyGateLogScan({ studentId: payload.studentId, studentNumber: payload.studentNumber });
        if (!cancelled) onScanned(student);
      } catch (err) {
        if (!cancelled) {
          setScanError(getErrorMessage(err, 'Could not verify this ID card.'));
          busyRef.current = false;
          setVerifying(false);
          frameRef.current = requestAnimationFrame(tick);
        }
      }
    }

    start();

    return () => {
      cancelled = true;
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [open, onScanned]);

  return (
    <Modal open={open} onClose={onClose} title="Scan student ID card">
      <div className="modal-form">
        <p className="form-field-hint">Hold the card&apos;s QR code up to the camera.</p>
        <div className="gate-log-scan-viewport">
          <video ref={videoRef} muted playsInline className="gate-log-scan-video" />
          <canvas ref={canvasRef} style={{ display: 'none' }} />
          {verifying && <div className="gate-log-scan-overlay">Verifying…</div>}
        </div>
        {cameraError && <p className="auth-field-error" role="alert">{cameraError}</p>}
        {scanError && <p className="auth-field-error" role="alert">{scanError}</p>}
        <div className="modal-actions">
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Modal>
  );
}
