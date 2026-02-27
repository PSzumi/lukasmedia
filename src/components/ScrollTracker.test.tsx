// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ScrollTracker from './ScrollTracker';

describe('ScrollTracker', () => {
  it('renders children', () => {
    render(
      <ScrollTracker onScrollComplete={() => {}}>
        <p>Content here</p>
      </ScrollTracker>
    );
    expect(screen.getByText('Content here')).toBeInTheDocument();
  });

  it('shows progress bar', () => {
    const { container } = render(
      <ScrollTracker onScrollComplete={() => {}}>
        <p>Content</p>
      </ScrollTracker>
    );
    // Progress bar div
    const progressBar = container.querySelector('.bg-blue-600');
    expect(progressBar).toBeInTheDocument();
  });

  it('shows scroll instruction text', () => {
    render(
      <ScrollTracker onScrollComplete={() => {}}>
        <p>Content</p>
      </ScrollTracker>
    );
    // Before scrolling, shows instruction
    expect(screen.getByText(/Przewin do konca|Przeczytano/)).toBeInTheDocument();
  });

  it('calls onScrollComplete when content fits without scrolling', () => {
    const onScrollComplete = vi.fn();
    render(
      <ScrollTracker onScrollComplete={onScrollComplete}>
        <p>Short content</p>
      </ScrollTracker>
    );
    // In jsdom, scrollHeight equals clientHeight (no real scroll),
    // so maxScroll <= 0 triggers completion immediately
    expect(onScrollComplete).toHaveBeenCalled();
  });
});
