import { Camera, CameraOff, ImageUp } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '.';

interface Props {
  label: string;
  busy: boolean;
  disabled?: boolean;
  onCapture: (image: Blob) => void;
}

const MAX_SIDE = 1280; // le service réduit de toute façon à 800 px ; on reste loin des 5 Mo

function toJpeg(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('capture'))), 'image/jpeg', 0.92),
  );
}

/** Webcam avec cadrage, et import d'une photo en secours (pas de webcam, accès refusé). */
export function FaceCapture({ label, busy, disabled, onCapture }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'starting' | 'ready' | 'unavailable'>('starting');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    async function start() {
      try {
        if (!navigator.mediaDevices) throw new Error('contexte non sécurisé');
        const opened = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (cancelled) return opened.getTracks().forEach((t) => t.stop());
        stream = opened;
        video.current!.srcObject = opened;
        await video.current!.play();
        if (!cancelled) setState('ready');
      } catch {
        if (!cancelled) setState('unavailable');
      }
    }
    start();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop()); // éteint le voyant de la webcam
    };
  }, []);

  async function captureVideo() {
    const v = video.current!;
    onCapture(await toJpeg(v, v.videoWidth, v.videoHeight));
  }

  async function captureFile(chosen: File | undefined) {
    if (!chosen) return;
    try {
      const bitmap = await createImageBitmap(chosen);
      onCapture(await toJpeg(bitmap, bitmap.width, bitmap.height));
    } catch {
      onCapture(chosen); // image illisible ici : le service répondra INVALID_IMAGE
    }
    if (file.current) file.current.value = '';
  }

  return (
    <div className="face">
      <div className={`face-frame ${busy ? 'face-busy' : ''}`}>
        <video ref={video} muted playsInline aria-label="Aperçu de la caméra" className={state === 'ready' ? '' : 'hidden'} />
        {state === 'ready' && <div className="face-oval" aria-hidden="true" />}
        {state === 'starting' && <p className="face-message"><span className="spinner" aria-hidden="true" />Ouverture de la caméra…</p>}
        {state === 'unavailable' && (
          <p className="face-message"><CameraOff aria-hidden="true" />Caméra indisponible. Autorisez-la dans le navigateur ou importez une photo.</p>
        )}
      </div>
      <div className="face-actions">
        {state !== 'unavailable' && (
          <Button icon={<Camera />} busy={busy} disabled={disabled || state !== 'ready'} onClick={captureVideo}>{label}</Button>
        )}
        <Button
          variant={state === 'unavailable' ? 'primary' : 'secondary'} icon={<ImageUp />} busy={state === 'unavailable' && busy}
          disabled={disabled || busy} onClick={() => file.current!.click()}
        >
          Importer une photo
        </Button>
        <input ref={file} type="file" accept="image/jpeg,image/png" hidden aria-label="Photo du visage" onChange={(e) => captureFile(e.target.files?.[0])} />
      </div>
    </div>
  );
}
