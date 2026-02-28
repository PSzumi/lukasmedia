import { describe, it, expect, vi, beforeEach } from 'vitest';

// Supabase chain mock
function createChainMock() {
  let resolveValue: unknown = { data: null, error: null };

  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  const methods = ['select', 'insert', 'update', 'eq', 'order', 'limit', 'single'];

  for (const method of methods) {
    chain[method] = vi.fn().mockImplementation(() => chain);
  }

  chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) => {
    return Promise.resolve(resolveValue).then(resolve);
  });

  const setResult = (data: unknown, error: unknown = null) => {
    resolveValue = { data, error };
  };

  return { chain, setResult };
}

const { chain, setResult } = createChainMock();

vi.mock('./supabase', () => ({
  supabase: { from: vi.fn(() => chain) },
}));

vi.mock('./contract-generator', () => ({
  generateContractHtml: vi.fn().mockResolvedValue('<html>test</html>'),
  saveContractHtml: vi.fn().mockResolvedValue('contracts/c-1.html'),
}));

vi.mock('./validation', async (importOriginal) => importOriginal());

vi.mock('./google-sheets', () => ({
  appendContractRow: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('uuid', () => ({
  v4: vi.fn().mockReturnValue('mock-token'),
}));

const { createContract, ContractValidationError } = await import('./create-contract');

describe('createContract', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a contract with required fields', async () => {
    const mockContract = {
      id: 'c-1', token: 'mock-token', client_name: 'Jan',
      event_name: 'Tetka', product: 'Tetka', amount: 1500,
      date_start: '2026-01-01', date_end: '2026-06-30',
      status: 'draft', salesperson_id: null,
      created_at: '2026-01-01T00:00:00Z',
    };

    chain.single
      .mockResolvedValueOnce({ data: { id: 'tpl-1' }, error: null })
      .mockResolvedValueOnce({ data: mockContract, error: null });

    const result = await createContract({
      client_name: 'Jan',
      event_name: 'Tetka',
      amount: 1500,
      date_start: '2026-01-01',
      date_end: '2026-06-30',
    });

    expect(result.client_name).toBe('Jan');
    expect(result.event_name).toBe('Tetka');
  });

  it('throws ContractValidationError for missing required fields', async () => {
    await expect(createContract({
      client_name: '',
      event_name: 'X',
      date_start: '2026-01-01',
      date_end: '2026-06-30',
    })).rejects.toThrow(ContractValidationError);
  });

  it('throws ContractValidationError for invalid date', async () => {
    await expect(createContract({
      client_name: 'Jan',
      event_name: 'X',
      date_start: 'bad-date',
      date_end: '2026-06-30',
    })).rejects.toThrow(ContractValidationError);
  });

  it('throws ContractValidationError for invalid amount', async () => {
    await expect(createContract({
      client_name: 'Jan',
      event_name: 'X',
      amount: -10,
      date_start: '2026-01-01',
      date_end: '2026-06-30',
    })).rejects.toThrow(ContractValidationError);
  });

  it('throws ContractValidationError for invalid time', async () => {
    await expect(createContract({
      client_name: 'Jan',
      event_name: 'X',
      date_start: '2026-01-01',
      date_end: '2026-06-30',
      time_start: '25:00',
    })).rejects.toThrow(ContractValidationError);
  });

  it('throws ContractValidationError for invalid items', async () => {
    await expect(createContract({
      client_name: 'Jan',
      event_name: 'X',
      date_start: '2026-01-01',
      date_end: '2026-06-30',
      items: [{ name: '' }],
    })).rejects.toThrow(ContractValidationError);
  });

  it('auto-calculates amount from items if not provided', async () => {
    const mockContract = {
      id: 'c-2', token: 'mock-token', client_name: 'Jan',
      event_name: 'Event', product: 'Event', amount: 300,
      date_start: '2026-01-01', date_end: '2026-06-30',
      status: 'draft', salesperson_id: null,
      created_at: '2026-01-01T00:00:00Z',
    };

    chain.single
      .mockResolvedValueOnce({ data: { id: 'tpl-1' }, error: null })
      .mockResolvedValueOnce({ data: mockContract, error: null });

    const items = [
      { name: 'Item A', category: 'Cat', type: 'Rental', quantity: 1, days: 1, unit_price: 100, total: 100 },
      { name: 'Item B', category: 'Cat', type: 'Rental', quantity: 1, days: 1, unit_price: 200, total: 200 },
    ];

    const result = await createContract({
      client_name: 'Jan',
      event_name: 'Event',
      date_start: '2026-01-01',
      date_end: '2026-06-30',
      items,
    });

    // Verify insert was called with calculated amount
    const insertCall = chain.insert.mock.calls[0][0];
    expect(insertCall.amount).toBe(300);
    expect(result).toBeDefined();
  });

  it('generates HTML and saves to storage', async () => {
    const mockContract = {
      id: 'c-3', token: 'mock-token', client_name: 'Jan',
      event_name: 'X', product: 'X', amount: 100,
      date_start: '2026-01-01', date_end: '2026-06-30',
      status: 'draft', salesperson_id: null,
      created_at: '2026-01-01T00:00:00Z',
    };

    chain.single
      .mockResolvedValueOnce({ data: { id: 'tpl-1' }, error: null })
      .mockResolvedValueOnce({ data: mockContract, error: null });

    const result = await createContract({
      client_name: 'Jan',
      event_name: 'X',
      amount: 100,
      date_start: '2026-01-01',
      date_end: '2026-06-30',
    });

    const { generateContractHtml, saveContractHtml } = await import('./contract-generator');
    expect(generateContractHtml).toHaveBeenCalled();
    expect(saveContractHtml).toHaveBeenCalledWith('c-3', '<html>test</html>');
    expect(result.pdf_path).toBe('contracts/c-1.html');
  });

  it('logs to Google Sheets', async () => {
    const mockContract = {
      id: 'c-4', token: 'mock-token', client_name: 'Jan',
      event_name: 'Y', product: 'Y', amount: 100,
      date_start: '2026-01-01', date_end: '2026-06-30',
      status: 'draft', salesperson_id: null,
      created_at: '2026-01-01T00:00:00Z',
    };

    chain.single
      .mockResolvedValueOnce({ data: { id: 'tpl-1' }, error: null })
      .mockResolvedValueOnce({ data: mockContract, error: null });

    await createContract({
      client_name: 'Jan',
      event_name: 'Y',
      amount: 100,
      date_start: '2026-01-01',
      date_end: '2026-06-30',
    });

    const { appendContractRow } = await import('./google-sheets');
    expect(appendContractRow).toHaveBeenCalledWith(expect.objectContaining({
      id: 'c-4',
      clientName: 'Jan',
      eventName: 'Y',
      status: 'draft',
    }));
  });
});
