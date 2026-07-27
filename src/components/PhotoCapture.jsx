import { useEffect, useRef, useState } from 'react';

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_BYTES = 3 * 1024 * 1024;

function PersonSilhouette() {
  return (
    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M4 20c0-4.4 3.6-7.5 8-7.5s8 3.1 8 7.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1-2h6l1 2h2.5A1.5 1.5 0 0 1 20 8.5v9A1.5 1.5 0 0 1 18.5 19h-13A1.5 1.5 0 0 1 4 17.5v-9Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="3.2" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

// Register the student's photo either by uploading an existing image file or
// capturing one live via the device camera (getUserMedia) — no new
// dependency, just the browser's native camera/canvas APIs.
export function PhotoCapture({ photoFile, existingPhotoUrl, onChange, disabled }) {
  const [preview, setPreview] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    if (!photoFile) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(photoFile);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  useEffect(() => () => stopCamera(), []);

  const openCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      });
    } catch {
      setCameraError("Couldn't access the camera. Check your browser permissions, or upload a photo instead.");
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      onChange(new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      stopCamera();
    }, 'image/jpeg', 0.9);
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setCameraError('Photo must be a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setCameraError('Photo must be smaller than 3MB.');
      return;
    }
    setCameraError(null);
    onChange(file);
  };

  const displayUrl = preview || existingPhotoUrl;

  return (
    <div className="photo-capture">
      <span className="photo-capture-preview">
        {displayUrl ? <img src={displayUrl} alt="" /> : <PersonSilhouette />}
      </span>

      {cameraOpen ? (
        <div className="photo-capture-camera">
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video ref={videoRef} autoPlay playsInline muted className="photo-capture-video" />
          <div className="photo-capture-camera-actions">
            <button type="button" onClick={capturePhoto}>Capture</button>
            <button type="button" onClick={stopCamera}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="photo-capture-controls">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileSelect}
            disabled={disabled}
            hidden
          />
          <button type="button" onClick={() => fileInputRef.current?.click()} disabled={disabled}>
            Upload photo
          </button>
          <button type="button" onClick={openCamera} disabled={disabled}>
            <CameraIcon />
            Use camera
          </button>
          {photoFile && (
            <button type="button" onClick={() => onChange(null)} disabled={disabled}>
              Remove
            </button>
          )}
        </div>
      )}

      {cameraError && <p className="photo-capture-error">{cameraError}</p>}
    </div>
  );
}
