import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// --- Chain mock with thenable support ---
const singleResults: Array<{ data: unknown; error: unknown }> = [];
let queryResult: { data: unknown; error: unknown } = { data: [], error: null };

const chain: Record<string, ReturnType<typeof vi.fn>> = {};
const methods = ['select', 'insert', 'update', 'eq', 'or', 'ilike', 'gte', 'lte', 'order', 'limit'];
for (const m of methods) {
  chain[m] = vi.fn().mockImplementation(() => chain);
}
chain.single = vi.fn().mockImplementation(() => {
  return singleResults.shift() ?? Promise.resolve({ data: null, error: null });
});
chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => unknown) => {
  return Promise.resolve(queryResult).then(resolve);
});

vi.mock('./supabase', () => ({
  supabase: { from: vi.fn(() => chain) },
}));

vi.mock('./whatsapp', () => ({
  sendWhatsAppMessage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('./reservation-parser', async (importOriginal) => importOriginal());

vi.mock('./google-calendar', () => ({
  createCalendarEvent: vi.fn().mockResolvedValue('cal-event-1'),
  deleteCalendarEvent: vi.fn().mockResolvedValue(undefined),
  updateCalendarEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('./google-sheets', () => ({
  appendContractRow: vi.fn(),
}));

vi.mock('uuid', () => ({
  v4: vi.fn().mockReturnValue('mock-contract-token'),
}));

const { sendWhatsAppMessage } = await import('./whatsapp') as any;
const { processMessage } = await import('./conversation-engine');

const phone = '48123456789';

// Helper: set up an existing conversation via single() result
function mockConversation(state: string, context: Record<string, string> = {}, salesperson_id: string | null = 's-1') {
  singleResults.push({
    data: { id: 'conv-1', phone, state, context, salesperson_id, type: null },
    error: null,
  });
}

describe('processMessage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    singleResults.length = 0;
    queryResult = { data: [], error: null };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // --- INIT state ---
  describe('INIT state', () => {
    it('routes to CONTRACT_NAME when user types "umowa"', async () => {
      mockConversation('INIT');
      await processMessage(phone, 'umowa');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('imie i nazwisko'));
    });

    it('routes to RESERVATION_INPUT when user types "rezerwacja"', async () => {
      mockConversation('INIT');
      await processMessage(phone, 'rezerwacja');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('nazwisko'));
    });

    it('re-prompts for unknown input', async () => {
      mockConversation('INIT');
      await processMessage(phone, 'hello');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('umowa'));
    });
  });

  // --- Contract flow ---
  describe('Contract flow', () => {
    it('saves client_name and moves to CONTRACT_PRODUCT', async () => {
      mockConversation('CONTRACT_NAME');
      await processMessage(phone, 'Jan Kowalski');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('produkt'));
    });

    it('validates and saves amount', async () => {
      mockConversation('CONTRACT_AMOUNT', { client_name: 'Jan', product: 'X' });
      await processMessage(phone, '1 500 zl');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('Data rozpoczecia'));
    });

    it('rejects invalid amount', async () => {
      mockConversation('CONTRACT_AMOUNT', { client_name: 'Jan', product: 'X' });
      await processMessage(phone, 'abc');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('Nieprawidlowy'));
    });

    it('validates date format DD.MM.YYYY', async () => {
      mockConversation('CONTRACT_DATE_START', { client_name: 'Jan', product: 'X', amount: '1500' });
      await processMessage(phone, '01.03.2026');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('zakonczenia'));
    });

    it('rejects invalid date format', async () => {
      mockConversation('CONTRACT_DATE_START', { client_name: 'Jan', product: 'X', amount: '1500' });
      await processMessage(phone, '2026-03-01');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('Nieprawidlowy'));
    });

    it('handles NIP with "brak"', async () => {
      mockConversation('CONTRACT_NIP', {
        client_name: 'Jan', product: 'X', amount: '1500',
        date_start: '2026-01-01', date_end: '2026-12-31', client_address: 'Testowa',
      });
      await processMessage(phone, 'brak');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('Podsumowanie'));
    });

    it('strips NIP to digits only', async () => {
      mockConversation('CONTRACT_NIP', {
        client_name: 'Jan', product: 'X', amount: '1500',
        date_start: '2026-01-01', date_end: '2026-12-31', client_address: 'Testowa',
      });
      await processMessage(phone, '123-456-78-90');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('Podsumowanie'));
    });
  });

  // --- CONTRACT_CONFIRM ---
  describe('CONTRACT_CONFIRM', () => {
    const fullContext = {
      client_name: 'Jan', product: 'Reklama', amount: '1500',
      date_start: '2026-01-01', date_end: '2026-12-31',
      client_address: 'Testowa 1', client_nip: '1234567890',
    };

    it('creates contract on "tak"', async () => {
      mockConversation('CONTRACT_CONFIRM', fullContext);
      // createContractFromConversation needs:
      singleResults.push({ data: { id: 'tpl-1' }, error: null }); // template
      singleResults.push({
        data: { id: 'c-new', client_name: 'Jan', product: 'Reklama', amount: 1500,
                date_start: '2026-01-01', date_end: '2026-12-31', client_address: 'Testowa 1',
                client_nip: '1234567890', created_at: '2026-01-01' },
        error: null,
      }); // contract insert
      singleResults.push({ data: { name: 'Marek' }, error: null }); // salesperson

      await processMessage(phone, 'tak');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('wygenerowana'));
    });

    it('cancels contract on "nie"', async () => {
      mockConversation('CONTRACT_CONFIRM', fullContext);
      await processMessage(phone, 'nie');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('anulowana'));
    });

    it('re-prompts on invalid response', async () => {
      mockConversation('CONTRACT_CONFIRM', fullContext);
      await processMessage(phone, 'maybe');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('tak'));
    });
  });

  // --- RESERVATION_INPUT ---
  describe('RESERVATION_INPUT', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-03-15T12:00:00Z'));
    });

    it('creates reservation from valid input', async () => {
      mockConversation('RESERVATION_INPUT');
      // createReservationFromParsed: reservation insert
      singleResults.push({ data: { id: 'r-new' }, error: null });

      await processMessage(phone, 'Kowalski 20.03 10:00 sprzatanie');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('Rezerwacja zapisana'));
    });

    it('shows error for unparseable input', async () => {
      mockConversation('RESERVATION_INPUT');
      await processMessage(phone, 'invalid text');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('Nie udalo sie'));
    });
  });

  // --- Reservation commands (from any state) ---
  describe('Reservation commands', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-03-15T12:00:00Z'));
    });

    it('handles "pokaz" command', async () => {
      mockConversation('INIT');
      // handleReservationCommands: search query (thenable, not .single())
      queryResult = {
        data: [{ id: 'r-1', date: '2026-03-20', time: '10:00', description: 'test' }],
        error: null,
      };

      await processMessage(phone, 'pokaz Kowalski');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('Kowalski'));
    });

    it('handles "pokaz" with no results', async () => {
      mockConversation('INIT');
      queryResult = { data: [], error: null };

      await processMessage(phone, 'pokaz Kowalski');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('Nie znaleziono'));
    });

    it('handles "dzis" command', async () => {
      mockConversation('INIT');
      queryResult = {
        data: [{ date: '2026-03-15', time: '10:00', client_name: 'Jan', description: 'test' }],
        error: null,
      };

      await processMessage(phone, 'dzis');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('dzisiaj'));
    });

    it('handles "jutro" command', async () => {
      mockConversation('INIT');
      queryResult = { data: [], error: null };

      await processMessage(phone, 'jutro');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('jutro'));
    });

    it('handles "usun" with valid reservation', async () => {
      mockConversation('INIT');
      queryResult = {
        data: [{ id: 'r-1', date: '2026-03-20', time: '10:00', calendar_event_id: 'cal-1' }],
        error: null,
      };

      await processMessage(phone, 'usun Kowalski 1');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('usunieta'));
    });

    it('handles "usun" with missing number', async () => {
      mockConversation('INIT');
      await processMessage(phone, 'usun Kowalski');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('usun'));
    });

    it('handles "edytuj" command', async () => {
      mockConversation('INIT');
      queryResult = {
        data: [{ id: 'r-1', date: '2026-03-20', time: '10:00', description: 'test' }],
        error: null,
      };

      await processMessage(phone, 'edytuj Kowalski');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('Kowalski'));
    });
  });

  // --- EDIT_RESERVATION ---
  describe('EDIT_RESERVATION state', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-03-15T12:00:00Z'));
    });

    it('updates reservation date/time on valid edit command', async () => {
      mockConversation('EDIT_RESERVATION', {
        edit_name: 'Kowalski',
        edit_reservations: JSON.stringify(['r-1', 'r-2']),
      });
      // After update: reservation lookup for calendar_event_id
      singleResults.push({ data: { calendar_event_id: null }, error: null });

      await processMessage(phone, '1 zmien na 20.03 14:00');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('Zaktualizowano'));
    });

    it('shows error for invalid edit format', async () => {
      mockConversation('EDIT_RESERVATION', {
        edit_name: 'Kowalski',
        edit_reservations: JSON.stringify(['r-1']),
      });

      await processMessage(phone, 'invalid input');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('zmien na'));
    });
  });

  // --- Unknown state ---
  describe('Unknown state', () => {
    it('resets to INIT', async () => {
      mockConversation('UNKNOWN_STATE');
      await processMessage(phone, 'hello');
      expect(sendWhatsAppMessage).toHaveBeenCalledWith(phone, expect.stringContaining('umowa'));
    });
  });

  // --- New conversation ---
  describe('New conversation', () => {
    it('creates new conversation when none exists', async () => {
      // getOrCreateConversation: existing not found, salesperson lookup, new conversation
      singleResults.push({ data: null, error: null });
      singleResults.push({ data: { id: 's-1' }, error: null });
      singleResults.push({
        data: { id: 'conv-new', phone, state: 'INIT', context: {}, salesperson_id: 's-1', type: null },
        error: null,
      });

      await processMessage(phone, 'hello');
      expect(sendWhatsAppMessage).toHaveBeenCalled();
    });
  });
});
