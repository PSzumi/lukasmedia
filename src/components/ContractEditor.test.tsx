// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ContractEditor from './ContractEditor';
import type { Contract } from '@/lib/supabase';

const mockContract: Contract = {
  id: 'c-1',
  token: 'tok-1',
  salesperson_id: 's-1',
  template_id: 't-1',
  client_name: 'Jan Kowalski',
  client_address: 'ul. Testowa 1',
  client_nip: '1234567890',
  product: 'Reklama online',
  amount: 1500,
  date_start: '2026-01-01',
  date_end: '2026-06-30',
  status: 'draft',
  pdf_path: null,
  signed_pdf_path: null,
  signature_image: null,
  scroll_completed_at: null,
  signed_at: null,
  calendar_event_id: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('ContractEditor', () => {
  const defaultProps = {
    contract: mockContract,
    onSave: vi.fn().mockResolvedValue(undefined),
    onApprove: vi.fn().mockResolvedValue(undefined),
    onReject: vi.fn().mockResolvedValue(undefined),
  };

  it('pre-fills form with contract data', () => {
    render(<ContractEditor {...defaultProps} />);
    expect(screen.getByDisplayValue('Jan Kowalski')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Reklama online')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1500')).toBeInTheDocument();
    expect(screen.getByDisplayValue('ul. Testowa 1')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1234567890')).toBeInTheDocument();
  });

  it('allows editing client name', async () => {
    const user = userEvent.setup();
    render(<ContractEditor {...defaultProps} />);
    const input = screen.getByDisplayValue('Jan Kowalski');
    await user.clear(input);
    await user.type(input, 'Adam Nowak');
    expect(input).toHaveValue('Adam Nowak');
  });

  it('calls onSave with updated data on save click', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<ContractEditor {...defaultProps} onSave={onSave} />);

    await user.click(screen.getByText('Zapisz zmiany i regeneruj'));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      client_name: 'Jan Kowalski',
      product: 'Reklama online',
      amount: 1500,
    }));
  });

  it('calls onApprove on approve click', async () => {
    const user = userEvent.setup();
    const onApprove = vi.fn().mockResolvedValue(undefined);
    render(<ContractEditor {...defaultProps} onApprove={onApprove} />);

    await user.click(screen.getByText('Zatwierdz i wyslij do klienta'));
    expect(onApprove).toHaveBeenCalled();
  });

  it('calls onReject on reject click', async () => {
    const user = userEvent.setup();
    const onReject = vi.fn();
    render(<ContractEditor {...defaultProps} onReject={onReject} />);

    await user.click(screen.getByText('Odrzuc umowe'));
    expect(onReject).toHaveBeenCalled();
  });

  it('shows saving state during save', async () => {
    const user = userEvent.setup();
    let resolve: () => void;
    const onSave = vi.fn().mockReturnValue(new Promise<void>(r => { resolve = r; }));
    render(<ContractEditor {...defaultProps} onSave={onSave} />);

    await user.click(screen.getByText('Zapisz zmiany i regeneruj'));
    expect(screen.getByText('Zapisywanie...')).toBeInTheDocument();

    resolve!();
  });

  it('shows approving state during approve', async () => {
    const user = userEvent.setup();
    let resolve: () => void;
    const onApprove = vi.fn().mockReturnValue(new Promise<void>(r => { resolve = r; }));
    render(<ContractEditor {...defaultProps} onApprove={onApprove} />);

    await user.click(screen.getByText('Zatwierdz i wyslij do klienta'));
    expect(screen.getByText('Zatwierdzanie...')).toBeInTheDocument();

    resolve!();
  });
});
