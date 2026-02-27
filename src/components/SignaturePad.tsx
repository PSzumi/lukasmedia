'use client';

import { useRef, useEffect, useCallback } from 'react';
import SignaturePadLib from 'signature_pad';

interface SignaturePadProps {
  onSignatureChange?: (isEmpty: boolean) => void;
  onSave?: (dataUrl: string) => void;
}

export default function SignaturePad({
  onSignatureChange,
  onSave,
}: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const signaturePadRef = useRef<SignaturePadLib | null>(null);
  const onSignatureChangeRef = useRef(onSignatureChange);
  const onSaveRef = useRef(onSave);

  // Keep refs in sync
  onSignatureChangeRef.current = onSignatureChange;
  onSaveRef.current = onSave;

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;

    function resizeCanvas() {
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      canvas.width = canvas.offsetWidth * ratio;
      canvas.height = canvas.offsetHeight * ratio;
      canvas.getContext('2d')?.scale(ratio, ratio);
      // Re-render existing signature data after resize
      signaturePadRef.current?.clear();
    }

    resizeCanvas();

    signaturePadRef.current = new SignaturePadLib(canvas, {
      backgroundColor: 'rgb(255, 255, 255)',
      penColor: 'rgb(0, 0, 0)',
    });

    signaturePadRef.current.addEventListener('endStroke', () => {
      onSignatureChangeRef.current?.(signaturePadRef.current?.isEmpty() ?? true);
    });

    window.addEventListener('resize', resizeCanvas);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      signaturePadRef.current?.off();
    };
  }, []);

  const clear = useCallback(() => {
    signaturePadRef.current?.clear();
    onSignatureChangeRef.current?.(true);
  }, []);

  const save = useCallback(() => {
    if (signaturePadRef.current && !signaturePadRef.current.isEmpty()) {
      const dataUrl = signaturePadRef.current.toDataURL('image/png');
      onSaveRef.current?.(dataUrl);
    }
  }, []);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="border-2 border-gray-300 rounded-lg overflow-hidden bg-white w-full" style={{ maxWidth: '500px' }}>
        <canvas
          ref={canvasRef}
          className="touch-none w-full"
          style={{ height: '200px' }}
        />
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={clear}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
        >
          Wyczysc
        </button>
        <button
          type="button"
          onClick={save}
          className="px-6 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
        >
          Podpisz umowe
        </button>
      </div>
    </div>
  );
}
