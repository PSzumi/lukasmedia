// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ContractViewer from './ContractViewer';

describe('ContractViewer', () => {
  it('renders HTML content via dangerouslySetInnerHTML', () => {
    render(<ContractViewer htmlContent="<p>Contract content</p>" />);
    expect(screen.getByText('Contract content')).toBeInTheDocument();
  });

  it('renders nested HTML elements', () => {
    render(<ContractViewer htmlContent="<div><strong>Bold text</strong></div>" />);
    expect(screen.getByText('Bold text')).toBeInTheDocument();
  });

  it('applies custom className', () => {
    const { container } = render(<ContractViewer htmlContent="<p>Test</p>" className="custom-class" />);
    expect(container.firstChild).toHaveClass('custom-class');
  });

  it('has default contract-content class', () => {
    const { container } = render(<ContractViewer htmlContent="<p>Test</p>" />);
    expect(container.firstChild).toHaveClass('contract-content');
  });
});
