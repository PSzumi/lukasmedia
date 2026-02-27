import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockAppend = vi.fn();
const mockGet = vi.fn();
const mockBatchUpdate = vi.fn();

vi.mock('googleapis', () => ({
  google: {
    auth: {
      GoogleAuth: vi.fn().mockImplementation(function(this: object) { return this; }),
    },
    sheets: vi.fn(() => ({
      spreadsheets: {
        values: {
          append: mockAppend,
          get: mockGet,
          batchUpdate: mockBatchUpdate,
        },
      },
    })),
  },
}));

const { appendContractRow, updateContractRow } = await import('./google-sheets');

describe('appendContractRow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('appends row with 17 columns (A:Q)', async () => {
    mockAppend.mockResolvedValueOnce({});

    await appendContractRow({
      id: 'c-1',
      clientName: 'Jan',
      eventName: 'Tetka',
      amount: 1500,
      dateStart: '2026-01-01',
      dateEnd: '2026-06-30',
      timeStart: '08:00',
      timeEnd: '20:00',
      clientAddress: 'ul. Testowa',
      clientNip: '1234567890',
      deliveryAddress: 'Hala Gdynia',
      salespersonName: 'Marek',
      status: 'draft',
      reviewLink: 'https://app.test.com/contract/abc/review',
      signLink: null,
      createdAt: '2026-01-01T00:00:00Z',
      signedAt: null,
    });

    expect(mockAppend).toHaveBeenCalledWith(expect.objectContaining({
      spreadsheetId: 'test-spreadsheet-id',
      range: 'A:Q',
      requestBody: {
        values: [[
          'c-1', 'Jan', 'Tetka', 1500, '2026-01-01', '2026-06-30',
          'ul. Testowa', '1234567890', 'Marek', 'draft',
          'https://app.test.com/contract/abc/review', '',
          '2026-01-01T00:00:00Z', '', '08:00', '20:00', 'Hala Gdynia',
        ]],
      },
    }));
  });

  it('replaces null values with empty strings', async () => {
    mockAppend.mockResolvedValueOnce({});

    await appendContractRow({
      id: 'c-2',
      clientName: 'Jan',
      eventName: 'X',
      amount: 100,
      dateStart: '2026-01-01',
      dateEnd: '2026-12-31',
      timeStart: null,
      timeEnd: null,
      clientAddress: null,
      clientNip: null,
      deliveryAddress: null,
      salespersonName: null,
      status: 'draft',
      reviewLink: 'https://link',
      signLink: null,
      createdAt: '2026-01-01',
      signedAt: null,
    });

    const row = mockAppend.mock.calls[0][0].requestBody.values[0];
    expect(row[6]).toBe('');  // clientAddress
    expect(row[7]).toBe('');  // clientNip
    expect(row[8]).toBe('');  // salespersonName
    expect(row[11]).toBe(''); // signLink
    expect(row[13]).toBe(''); // signedAt
    expect(row[14]).toBe(''); // timeStart
    expect(row[15]).toBe(''); // timeEnd
    expect(row[16]).toBe(''); // deliveryAddress
  });

  it('catches and logs errors without throwing', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockAppend.mockRejectedValueOnce(new Error('Sheets error'));

    await appendContractRow({
      id: 'c-3', clientName: 'X', eventName: 'Y', amount: 1,
      dateStart: 'd', dateEnd: 'd', timeStart: null, timeEnd: null,
      clientAddress: null, clientNip: null, deliveryAddress: null,
      salespersonName: null, status: 's', reviewLink: 'r',
      signLink: null, createdAt: 'c', signedAt: null,
    });

    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});

describe('updateContractRow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('finds row by ID and batch updates status', async () => {
    mockGet.mockResolvedValueOnce({
      data: { values: [['header'], ['c-1'], ['c-2']] },
    });
    mockBatchUpdate.mockResolvedValueOnce({});

    await updateContractRow('c-2', { status: 'sent' });

    expect(mockGet).toHaveBeenCalledWith(expect.objectContaining({ range: 'A:A' }));
    expect(mockBatchUpdate).toHaveBeenCalledWith(expect.objectContaining({
      requestBody: expect.objectContaining({
        data: [{ range: 'J3', values: [['sent']] }],
      }),
    }));
  });

  it('updates signLink and signedAt columns', async () => {
    mockGet.mockResolvedValueOnce({
      data: { values: [['c-1']] },
    });
    mockBatchUpdate.mockResolvedValueOnce({});

    await updateContractRow('c-1', { signLink: 'https://sign', signedAt: '2026-03-15' });

    const data = mockBatchUpdate.mock.calls[0][0].requestBody.data;
    expect(data).toEqual(expect.arrayContaining([
      { range: 'L1', values: [['https://sign']] },
      { range: 'N1', values: [['2026-03-15']] },
    ]));
  });

  it('logs error when row not found', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockGet.mockResolvedValueOnce({ data: { values: [['other-id']] } });

    await updateContractRow('nonexistent', { status: 'signed' });

    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('row not found'));
    expect(mockBatchUpdate).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('catches and logs errors without throwing', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockGet.mockRejectedValueOnce(new Error('API error'));

    await updateContractRow('c-1', { status: 'sent' });

    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});
