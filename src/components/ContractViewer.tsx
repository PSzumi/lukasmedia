'use client';

import { useRef, useEffect, useState } from 'react';

interface ContractViewerProps {
  htmlContent: string;
  className?: string;
}

export default function ContractViewer({ htmlContent, className = '' }: ContractViewerProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(600);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    const updateHeight = () => {
      try {
        const doc = iframe.contentDocument || iframe.contentWindow?.document;
        if (doc?.body) {
          const h = doc.body.scrollHeight;
          if (h > 0) setHeight(h + 40);
        }
      } catch {
        // cross-origin safety
      }
    };

    iframe.addEventListener('load', updateHeight);
    return () => iframe.removeEventListener('load', updateHeight);
  }, [htmlContent]);

  return (
    <div className={`bg-white shadow-lg rounded-lg overflow-hidden ${className}`}>
      <iframe
        ref={iframeRef}
        srcDoc={htmlContent}
        style={{ width: '100%', height: `${height}px`, border: 'none' }}
        title="Podgląd umowy"
        sandbox="allow-same-origin"
      />
    </div>
  );
}
