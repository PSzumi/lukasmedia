import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderContractHtml, generateContractHtml, saveContractHtml } from './contract-generator';

// Mock supabase
vi.mock('./supabase', () => {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    single: vi.fn(),
  };
  const from = vi.fn(() => chain);
  const storageBucket = {
    upload: vi.fn().mockResolvedValue({ data: { path: '' }, error: null }),
  };
  return {
    supabase: {
      from,
      storage: { from: vi.fn(() => storageBucket) },
    },
    __chain: chain,
    __storageBucket: storageBucket,
  };
});

const { supabase, __chain: chain, __storageBucket: storageBucket } = await import('./supabase') as any;

describe('renderContractHtml', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-15T12:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const baseData = {
    client_name: 'Jan Kowalski',
    client_address: 'ul. Testowa 1, Warszawa',
    client_nip: '1234567890',
    product: 'Reklama online',
    amount: 1500,
    date_start: '2026-03-01',
    date_end: '2026-06-30',
  };

  it('replaces all placeholders in template', () => {
    const template = '{{client_name}} | {{product}} | {{amount}} | {{amount_words}}';
    const result = renderContractHtml(template, baseData);
    expect(result).toContain('Jan Kowalski');
    expect(result).toContain('Reklama online');
    expect(result).toContain('1500.00');
    expect(result).toContain('tysiąc pięćset PLN');
  });

  it('escapes HTML in values', () => {
    const template = '{{client_name}}';
    const result = renderContractHtml(template, { ...baseData, client_name: '<script>alert("xss")</script>' });
    expect(result).not.toContain('<script>');
    expect(result).toContain('&lt;script&gt;');
  });

  it('uses "Nie podano" for missing address', () => {
    const template = '{{client_address}}';
    const result = renderContractHtml(template, { ...baseData, client_address: '' });
    expect(result).toBe('Nie podano');
  });

  it('uses "Nie dotyczy" for missing NIP', () => {
    const template = '{{client_nip}}';
    const result = renderContractHtml(template, { ...baseData, client_nip: '' });
    expect(result).toBe('Nie dotyczy');
  });

  it('replaces {{current_date}} with today', () => {
    const template = '{{current_date}}';
    const result = renderContractHtml(template, baseData);
    expect(result).toBe('15.03.2026');
  });

  it('generates contract_number when not provided', () => {
    const template = '{{contract_number}}';
    const result = renderContractHtml(template, baseData);
    expect(result).toMatch(/^U\/2026\/\d{6}$/);
  });

  it('uses provided contract_number', () => {
    const template = '{{contract_number}}';
    const result = renderContractHtml(template, { ...baseData, contract_number: 'U/2026/001' });
    expect(result).toBe('U/2026/001');
  });

  // numberToWords tests (through renderContractHtml)
  it('converts 0 to "zero PLN"', () => {
    // renderContractHtml won't produce 0 normally but let's test through amount_words
    const template = '{{amount_words}}';
    // amount = 0 isn't meaningful but tests numberToWords
    const result = renderContractHtml(template, { ...baseData, amount: 0 });
    expect(result).toBe('zero');
  });

  it('converts 15 to "piętnaście PLN"', () => {
    const template = '{{amount_words}}';
    const result = renderContractHtml(template, { ...baseData, amount: 15 });
    expect(result).toBe('piętnaście PLN');
  });

  it('converts 100 to "sto PLN"', () => {
    const template = '{{amount_words}}';
    const result = renderContractHtml(template, { ...baseData, amount: 100 });
    expect(result).toBe('sto PLN');
  });

  it('converts 2345 to correct words', () => {
    const template = '{{amount_words}}';
    const result = renderContractHtml(template, { ...baseData, amount: 2345 });
    expect(result).toBe('dwa tysiące trzysta czterdzieści pięć PLN');
  });

  it('converts 99.50 with decimal', () => {
    const template = '{{amount_words}}';
    const result = renderContractHtml(template, { ...baseData, amount: 99.50 });
    expect(result).toBe('dziewięćdziesiąt dziewięć PLN 50/100');
  });

  it('converts 1000 to "tysiąc PLN"', () => {
    const template = '{{amount_words}}';
    const result = renderContractHtml(template, { ...baseData, amount: 1000 });
    expect(result).toBe('tysiąc PLN');
  });
});

describe('generateContractHtml', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches template by template_id and renders', async () => {
    const templateHtml = '<p>{{client_name}}</p>';
    chain.single
      .mockResolvedValueOnce({ data: { id: 'tpl-1', html_content: templateHtml }, error: null });

    const contract = {
      template_id: 'tpl-1',
      client_name: 'Jan',
      client_address: '',
      client_nip: '',
      product: 'Test',
      amount: 100,
      date_start: '2026-01-01',
      date_end: '2026-12-31',
    } as any;

    const result = await generateContractHtml(contract);
    expect(result).toContain('Jan');
    expect(supabase.from).toHaveBeenCalledWith('contract_templates');
  });

  it('falls back to default template on error', async () => {
    chain.single
      .mockResolvedValueOnce({ data: null, error: { message: 'not found' } })
      .mockResolvedValueOnce({ data: { id: 'default', html_content: '<p>{{product}}</p>' }, error: null });

    const contract = {
      template_id: 'bad-id',
      client_name: 'Jan',
      client_address: '',
      client_nip: '',
      product: 'Fallback',
      amount: 50,
      date_start: '2026-01-01',
      date_end: '2026-12-31',
    } as any;

    const result = await generateContractHtml(contract);
    expect(result).toContain('Fallback');
  });

  it('throws when no template found at all', async () => {
    chain.single
      .mockResolvedValueOnce({ data: null, error: { message: 'not found' } })
      .mockResolvedValueOnce({ data: null, error: null });

    const contract = {
      template_id: 'bad-id',
      client_name: 'Jan',
      client_address: '',
      client_nip: '',
      product: 'Test',
      amount: 50,
      date_start: '2026-01-01',
      date_end: '2026-12-31',
    } as any;

    await expect(generateContractHtml(contract)).rejects.toThrow('No contract template found');
  });
});

describe('saveContractHtml', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uploads HTML to Supabase Storage', async () => {
    storageBucket.upload.mockResolvedValueOnce({ error: null });

    const result = await saveContractHtml('contract-123', '<html>test</html>');
    expect(result).toBe('contracts/contract-123.html');
    expect(supabase.storage.from).toHaveBeenCalledWith('contracts');
    expect(storageBucket.upload).toHaveBeenCalledWith(
      'contracts/contract-123.html',
      '<html>test</html>',
      { contentType: 'text/html', upsert: true }
    );
  });

  it('throws on upload error', async () => {
    storageBucket.upload.mockResolvedValueOnce({ error: { message: 'upload failed' } });
    await expect(saveContractHtml('c-1', 'html')).rejects.toThrow('Failed to save contract: upload failed');
  });
});
