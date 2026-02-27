// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import ContractViewer from './ContractViewer';

describe('ContractViewer', () => {
  it('renders iframe with srcDoc', () => {
    const { container } = render(<ContractViewer htmlContent="<p>Contract content</p>" />);
    const iframe = container.querySelector('iframe');
    expect(iframe).toBeInTheDocument();
    expect(iframe?.getAttribute('srcDoc')).toBe('<p>Contract content</p>');
  });

  it('sets iframe title', () => {
    const { container } = render(<ContractViewer htmlContent="<div><strong>Bold text</strong></div>" />);
    const iframe = container.querySelector('iframe');
    expect(iframe?.getAttribute('title')).toBe('Podgląd umowy');
  });

  it('applies custom className', () => {
    const { container } = render(<ContractViewer htmlContent="<p>Test</p>" className="my-class" />);
    expect(container.firstChild).toHaveClass('my-class');
  });

  it('uses sandbox attribute for security', () => {
    const { container } = render(<ContractViewer htmlContent="<p>Test</p>" />);
    const iframe = container.querySelector('iframe');
    expect(iframe?.getAttribute('sandbox')).toBe('allow-same-origin');
  });
});
