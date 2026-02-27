// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ConsentCheckbox from './ConsentCheckbox';

describe('ConsentCheckbox', () => {
  it('renders label text', () => {
    render(<ConsentCheckbox label="Accept terms" checked={false} onChange={() => {}} />);
    expect(screen.getByText('Accept terms')).toBeInTheDocument();
  });

  it('renders checkbox as unchecked', () => {
    render(<ConsentCheckbox label="Terms" checked={false} onChange={() => {}} />);
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('renders checkbox as checked', () => {
    render(<ConsentCheckbox label="Terms" checked={true} onChange={() => {}} />);
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('shows required asterisk when required', () => {
    render(<ConsentCheckbox label="Terms" checked={false} onChange={() => {}} required />);
    expect(screen.getByText('*')).toBeInTheDocument();
  });

  it('does not show asterisk when not required', () => {
    render(<ConsentCheckbox label="Terms" checked={false} onChange={() => {}} />);
    expect(screen.queryByText('*')).not.toBeInTheDocument();
  });

  it('calls onChange with true when clicked', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ConsentCheckbox label="Terms" checked={false} onChange={onChange} />);

    await user.click(screen.getByRole('checkbox'));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
