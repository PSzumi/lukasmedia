import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockReadInputRows = vi.fn();
const mockWriteImportResult = vi.fn();
const mockCreateContract = vi.fn();
const mockSendWhatsAppMessage = vi.fn();

// Supabase chain mock for salesperson lookup
const singleResults: Array<{ data: unknown; error: unknown }> = [];

function createChainMock() {
  let resolveValue: unknown = { data: null, error: null };

  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  const methods = ['select', 'insert', 'update', 'eq', 'ilike', 'order', 'limit'];

  for (const method of methods) {
    chain[method] = vi.fn().mockImplementation(() => chain);
  }

  chain.single = vi.fn().mockImplementation(() => {
    return singleResults.shift() ?? Promise.resolve(resolveValue);
  });

  chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) => {
    return Promise.resolve(resolveValue).then(resolve);
  });

  const setResult = (data: unknown, error: unknown = null) => {
    resolveValue = { data, error };
  };

  return { chain, setResult };
}

const { chain, setResult } = createChainMock();

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn(() => chain) },
}));

vi.mock('@/lib/google-sheets', () => ({
  readInputRows: (...args: unknown[]) => mockReadInputRows(...args),
  writeImportResult: (...args: unknown[]) => mockWriteImportResult(...args),
}));

vi.mock('@/lib/create-contract', () => ({
  createContract: (...args: unknown[]) => mockCreateContract(...args),
  ContractValidationError: class extends Error {
    constructor(msg: string) { super(msg); this.name = 'ContractValidationError'; }
  },
}));

vi.mock('@/lib/whatsapp', () => ({
  sendWhatsAppMessage: (...args: unknown[]) => mockSendWhatsAppMessage(...args),
}));

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn().mockResolvedValue({ role: 'admin' }),
  requireAdmin: vi.fn().mockResolvedValue({ role: 'admin' }),
  isAuthError: vi.fn().mockReturnValue(false),
}));

const { POST } = await import('./route');

describe('POST /api/sheets/import', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
    mockWriteImportResult.mockResolvedValue(undefined);
    mockSendWhatsAppMessage.mockResolvedValue(undefined);
    process.env.NEXT_PUBLIC_APP_URL = 'https://app.test.com';
  });

  it('zwraca pusty wynik gdy brak wierszy', async () => {
    mockReadInputRows.mockResolvedValueOnce([]);

    const response = await POST();
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.przetworzono).toBe(0);
  });

  it('przetwarza poprawny wiersz i tworzy umowę', async () => {
    mockReadInputRows.mockResolvedValueOnce([{
      rowIndex: 2,
      clientName: 'Jan Kowalski',
      eventName: 'Gala',
      dateStart: '2026-03-01',
      dateEnd: '2026-03-02',
      timeStart: '08:00',
      timeEnd: '20:00',
      amount: 5000,
      clientAddress: 'ul. Test 1',
      clientNip: '1234567890',
      deliveryAddress: null,
      salespersonName: null,
      clientPhone: '48500111222',
      status: null,
    }]);

    mockCreateContract.mockResolvedValueOnce({
      id: 'c-1', token: 'tok-1', client_name: 'Jan Kowalski',
    });

    const response = await POST();
    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.utworzono).toBe(1);
    expect(data.bledy).toBe(0);

    expect(mockCreateContract).toHaveBeenCalledWith(expect.objectContaining({
      client_name: 'Jan Kowalski',
      event_name: 'Gala',
      date_start: '2026-03-01',
      client_phone: '48500111222',
    }));

    expect(mockWriteImportResult).toHaveBeenCalledWith(
      2, 'draft', 'c-1', 'https://app.test.com/contract/tok-1/review'
    );
  });

  it('pomija już przetworzone wiersze', async () => {
    mockReadInputRows.mockResolvedValueOnce([{
      rowIndex: 2,
      clientName: 'Jan',
      eventName: 'Gala',
      dateStart: '2026-03-01',
      dateEnd: '2026-03-02',
      timeStart: null, timeEnd: null, amount: null,
      clientAddress: null, clientNip: null, deliveryAddress: null,
      salespersonName: null, clientPhone: null,
      status: 'draft',
    }]);

    const response = await POST();
    const data = await response.json();
    expect(data.przetworzono).toBe(0);
    expect(mockCreateContract).not.toHaveBeenCalled();
  });

  it('zapisuje błąd dla wierszy z brakującymi polami', async () => {
    mockReadInputRows.mockResolvedValueOnce([{
      rowIndex: 3,
      clientName: 'Jan',
      eventName: '',
      dateStart: '2026-03-01',
      dateEnd: '2026-03-02',
      timeStart: null, timeEnd: null, amount: null,
      clientAddress: null, clientNip: null, deliveryAddress: null,
      salespersonName: null, clientPhone: null,
      status: null,
    }]);

    const response = await POST();
    const data = await response.json();
    expect(data.bledy).toBe(1);

    expect(mockWriteImportResult).toHaveBeenCalledWith(
      3, expect.stringContaining('błąd'), null, null
    );
  });

  it('wyszukuje handlowca po nazwisku i wysyła WhatsApp', async () => {
    mockReadInputRows.mockResolvedValueOnce([{
      rowIndex: 2,
      clientName: 'Jan',
      eventName: 'Gala',
      dateStart: '2026-03-01',
      dateEnd: '2026-03-02',
      timeStart: null, timeEnd: null, amount: null,
      clientAddress: null, clientNip: null, deliveryAddress: null,
      salespersonName: 'Marek',
      clientPhone: null,
      status: null,
    }]);

    // First single() call: salesperson lookup by name (returns id)
    singleResults.push({ data: { id: 'sp-1' }, error: null });
    mockCreateContract.mockResolvedValueOnce({
      id: 'c-1', token: 'tok-1',
    });
    // Second single() call: salesperson phone lookup
    singleResults.push({ data: { phone: '48999888777' }, error: null });

    await POST();

    expect(mockCreateContract).toHaveBeenCalledWith(expect.objectContaining({
      salesperson_id: 'sp-1',
    }));

    expect(mockSendWhatsAppMessage).toHaveBeenCalledWith(
      '48999888777',
      expect.stringContaining('Nowa umowa z arkusza')
    );
  });

  it('obsługuje błędy walidacji per wiersz', async () => {
    const { ContractValidationError } = await import('@/lib/create-contract');

    mockReadInputRows.mockResolvedValueOnce([{
      rowIndex: 4,
      clientName: 'Jan',
      eventName: 'X',
      dateStart: 'bad-date',
      dateEnd: '2026-03-02',
      timeStart: null, timeEnd: null, amount: null,
      clientAddress: null, clientNip: null, deliveryAddress: null,
      salespersonName: null, clientPhone: null,
      status: null,
    }]);

    mockCreateContract.mockRejectedValueOnce(new ContractValidationError('Nieprawidłowy format daty'));

    const response = await POST();
    const data = await response.json();
    expect(data.bledy).toBe(1);

    expect(mockWriteImportResult).toHaveBeenCalledWith(
      4, expect.stringContaining('błąd'), null, null
    );
  });
});
