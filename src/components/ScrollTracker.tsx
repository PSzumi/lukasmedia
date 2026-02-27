'use client';

import { useRef, useEffect, useState, ReactNode } from 'react';

interface ScrollTrackerProps {
  children: ReactNode;
  onScrollComplete: () => void;
  className?: string;
}

export default function ScrollTracker({
  children,
  onScrollComplete,
  className = '',
}: ScrollTrackerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const endMarkerRef = useRef<HTMLDivElement>(null);
  const onScrollCompleteRef = useRef(onScrollComplete);
  const [scrollPercent, setScrollPercent] = useState(0);
  const [hasCompleted, setHasCompleted] = useState(false);

  // Keep ref in sync
  onScrollCompleteRef.current = onScrollComplete;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      const maxScroll = scrollHeight - clientHeight;
      if (maxScroll <= 0) {
        setScrollPercent(100);
        if (!hasCompleted) {
          setHasCompleted(true);
          onScrollCompleteRef.current();
        }
        return;
      }
      const percent = Math.min(100, Math.round((scrollTop / maxScroll) * 100));
      setScrollPercent(percent);
    };

    container.addEventListener('scroll', handleScroll);
    handleScroll(); // Check initial state

    return () => container.removeEventListener('scroll', handleScroll);
  }, [hasCompleted]);

  // IntersectionObserver for end marker
  useEffect(() => {
    const marker = endMarkerRef.current;
    const container = containerRef.current;
    if (!marker || !container) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasCompleted) {
          setHasCompleted(true);
          setScrollPercent(100);
          onScrollCompleteRef.current();
        }
      },
      { root: container, threshold: 0.1 }
    );

    observer.observe(marker);
    return () => observer.disconnect();
  }, [hasCompleted]);

  return (
    <div className="flex flex-col">
      {/* Progress bar */}
      <div className="sticky top-0 z-10 bg-white border-b px-4 py-2">
        <div className="flex items-center gap-3">
          <div className="flex-1 bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${scrollPercent}%` }}
            />
          </div>
          <span className="text-sm text-gray-600 min-w-[3rem] text-right">
            {scrollPercent}%
          </span>
        </div>
        <p className="text-xs text-gray-500 mt-1">
          {hasCompleted
            ? 'Przeczytano calosc dokumentu'
            : 'Przewin do konca, aby kontynuowac'}
        </p>
      </div>

      {/* Scrollable content */}
      <div
        ref={containerRef}
        className={`overflow-y-auto ${className}`}
        style={{ maxHeight: '60vh' }}
      >
        {children}
        <div ref={endMarkerRef} className="h-1" />
      </div>
    </div>
  );
}
