// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Mock signature_pad library (must use function, not arrow, for `new`)
vi.mock('signature_pad', () => {
  return {
    default: vi.fn().mockImplementation(function(this: Record<string, unknown>) {
      this.clear = vi.fn();
      this.isEmpty = vi.fn().mockReturnValue(true);
      this.toDataURL = vi.fn().mockReturnValue('data:image/png;base64,abc');
      this.addEventListener = vi.fn();
      this.off = vi.fn();
    }),
  };
});

const { default: SignaturePad } = await import('./SignaturePad');

describe('SignaturePad', () => {
  it('renders canvas element', () => {
    const { container } = render(<SignaturePad />);
    expect(container.querySelector('canvas')).toBeInTheDocument();
  });

  it('renders clear button', () => {
    render(<SignaturePad />);
    expect(screen.getByText('Wyczysc')).toBeInTheDocument();
  });

  it('renders save button', () => {
    render(<SignaturePad />);
    expect(screen.getByText('Podpisz umowe')).toBeInTheDocument();
  });

  it('calls onSignatureChange(true) when clear clicked', async () => {
    const user = userEvent.setup();
    const onSignatureChange = vi.fn();
    render(<SignaturePad onSignatureChange={onSignatureChange} />);

    await user.click(screen.getByText('Wyczysc'));
    expect(onSignatureChange).toHaveBeenCalledWith(true);
  });
});
