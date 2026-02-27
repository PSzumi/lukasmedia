import { supabase } from './supabase';
import { sendWhatsAppMessage } from './whatsapp';
import { parseReservationText } from './reservation-parser';
import { createCalendarEvent } from './google-calendar';
import { createContract } from './create-contract';
import type { Conversation } from './supabase';

// State machine states for contract flow
const CONTRACT_STATES = {
  INIT: {
    message: 'Wpisz: *umowa* lub *rezerwacja*',
    next: null, // determined by input
  },
  CONTRACT_NAME: {
    message: 'Podaj nazwę firmy klienta:',
    field: 'client_name',
    next: 'CONTRACT_EVENT_NAME',
  },
  CONTRACT_EVENT_NAME: {
    message: 'Podaj nazwę wydarzenia:',
    field: 'event_name',
    next: 'CONTRACT_AMOUNT',
  },
  CONTRACT_AMOUNT: {
    message: 'Podaj kwotę netto (PLN):',
    field: 'amount',
    next: 'CONTRACT_DATE_START',
    validate: (input: string) => {
      const num = parseFloat(input.replace(/[^\d.,]/g, '').replace(',', '.'));
      return !isNaN(num) && num > 0 ? String(num) : null;
    },
  },
  CONTRACT_DATE_START: {
    message: 'Data rozpoczęcia najmu (DD.MM.RRRR):',
    field: 'date_start',
    next: 'CONTRACT_TIME_START',
    validate: (input: string) => {
      const match = input.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
      if (!match) return null;
      return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
    },
  },
  CONTRACT_TIME_START: {
    message: 'Godzina rozpoczęcia (HH:MM) lub wpisz *brak*:',
    field: 'time_start',
    next: 'CONTRACT_DATE_END',
    validate: (input: string) => {
      if (input.toLowerCase() === 'brak') return 'brak';
      const match = input.match(/^(\d{1,2}):(\d{2})$/);
      if (!match) return null;
      const h = parseInt(match[1]);
      const m = parseInt(match[2]);
      if (h < 0 || h > 23 || m < 0 || m > 59) return null;
      return `${String(h).padStart(2, '0')}:${match[2]}`;
    },
  },
  CONTRACT_DATE_END: {
    message: 'Data zakończenia najmu (DD.MM.RRRR):',
    field: 'date_end',
    next: 'CONTRACT_TIME_END',
    validate: (input: string) => {
      const match = input.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
      if (!match) return null;
      return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
    },
  },
  CONTRACT_TIME_END: {
    message: 'Godzina zakończenia (HH:MM) lub wpisz *brak*:',
    field: 'time_end',
    next: 'CONTRACT_ADDRESS',
    validate: (input: string) => {
      if (input.toLowerCase() === 'brak') return 'brak';
      const match = input.match(/^(\d{1,2}):(\d{2})$/);
      if (!match) return null;
      const h = parseInt(match[1]);
      const m = parseInt(match[2]);
      if (h < 0 || h > 23 || m < 0 || m > 59) return null;
      return `${String(h).padStart(2, '0')}:${match[2]}`;
    },
  },
  CONTRACT_ADDRESS: {
    message: 'Adres klienta:',
    field: 'client_address',
    next: 'CONTRACT_NIP',
  },
  CONTRACT_NIP: {
    message: 'NIP klienta (opcjonalnie wpisz "brak"):',
    field: 'client_nip',
    next: 'CONTRACT_PHONE',
    validate: (input: string) => {
      if (input.toLowerCase() === 'brak') return 'brak';
      return input.replace(/[^0-9]/g, '') || null;
    },
  },
  CONTRACT_PHONE: {
    message: 'Numer telefonu klienta (opcjonalnie wpisz "brak"):',
    field: 'client_phone',
    next: 'CONTRACT_DELIVERY_ADDRESS',
    validate: (input: string) => {
      if (input.toLowerCase() === 'brak') return 'brak';
      const digits = input.replace(/[^0-9+]/g, '');
      return digits.length >= 9 ? digits : null;
    },
  },
  CONTRACT_DELIVERY_ADDRESS: {
    message: 'Adres dostawy (lub wpisz *brak*):',
    field: 'delivery_address',
    next: 'CONTRACT_CONFIRM',
    validate: (input: string) => {
      if (input.toLowerCase() === 'brak') return 'brak';
      return input;
    },
  },
  CONTRACT_CONFIRM: {
    message: null, // generated dynamically
    next: 'CONTRACT_DONE',
  },
  CONTRACT_DONE: {
    message: null,
    next: 'INIT',
  },
  // Reservation states
  RESERVATION_INPUT: {
    message: 'Podaj dane rezerwacji w formacie:\n*nazwisko DD.MM godzina opis*\n\nPrzyklad: Kowalski 15.03 10:00 sprzatanie biura',
    next: 'RESERVATION_CONFIRM',
  },
  RESERVATION_CONFIRM: {
    message: null,
    next: 'INIT',
  },
} as Record<string, { message: string | null; field?: string; next: string | null; validate?: (input: string) => string | null }>;

async function getOrCreateConversation(phone: string): Promise<Conversation> {
  // Find existing active conversation
  const { data: existing } = await supabase
    .from('conversations')
    .select('*')
    .eq('phone', phone)
    .order('updated_at', { ascending: false })
    .limit(1)
    .single();

  if (existing) return existing as Conversation;

  // Find salesperson by phone
  const { data: salesperson } = await supabase
    .from('salespeople')
    .select('id')
    .eq('phone', phone)
    .single();

  // Create new conversation
  const { data: newConv, error } = await supabase
    .from('conversations')
    .insert({
      phone,
      salesperson_id: salesperson?.id || null,
      state: 'INIT',
      context: {},
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create conversation: ${error.message}`);
  return newConv as Conversation;
}

async function updateConversation(id: string, state: string, context: Record<string, string>, type?: string): Promise<void> {
  const update: Record<string, unknown> = {
    state,
    context,
    updated_at: new Date().toISOString(),
  };
  if (type) update.type = type;

  await supabase.from('conversations').update(update).eq('id', id);
}

function buildConfirmationMessage(context: Record<string, string>): string {
  let msg = `Podsumowanie umowy najmu:\n\n` +
    `*Klient:* ${context.client_name}\n` +
    `*Wydarzenie:* ${context.event_name}\n` +
    `*Kwota netto:* ${context.amount} PLN\n` +
    `*Okres najmu:* ${context.date_start}`;

  if (context.time_start && context.time_start !== 'brak') {
    msg += ` ${context.time_start}`;
  }
  msg += ` - ${context.date_end}`;
  if (context.time_end && context.time_end !== 'brak') {
    msg += ` ${context.time_end}`;
  }

  msg += `\n*Adres:* ${context.client_address}\n` +
    `*NIP:* ${context.client_nip}\n`;

  if (context.client_phone && context.client_phone !== 'brak') {
    msg += `*Telefon klienta:* ${context.client_phone}\n`;
  }

  if (context.delivery_address && context.delivery_address !== 'brak') {
    msg += `*Adres dostawy:* ${context.delivery_address}\n`;
  }

  msg += `\nPo zatwierdzeniu możesz dodać pozycje cennika na stronie podglądu.\n` +
    `Potwierdź: *tak* lub *nie*`;

  return msg;
}

async function createContractFromConversation(context: Record<string, string>, salespersonId: string | null): Promise<string> {
  const timeStart = context.time_start === 'brak' ? null : context.time_start || null;
  const timeEnd = context.time_end === 'brak' ? null : context.time_end || null;
  const deliveryAddress = context.delivery_address === 'brak' ? null : context.delivery_address || null;

  const contract = await createContract({
    client_name: context.client_name,
    event_name: context.event_name,
    amount: parseFloat(context.amount),
    date_start: context.date_start,
    date_end: context.date_end,
    time_start: timeStart,
    time_end: timeEnd,
    client_address: context.client_address === 'brak' ? null : context.client_address,
    client_nip: context.client_nip === 'brak' ? null : context.client_nip,
    client_phone: context.client_phone === 'brak' ? null : context.client_phone || null,
    delivery_address: deliveryAddress,
    salesperson_id: salespersonId,
  });

  return contract.token;
}

async function createReservationFromParsed(
  parsed: { name: string; date: string; time: string; description: string },
  salespersonId: string | null
): Promise<string> {
  // Create reservation in DB
  const { data: reservation, error } = await supabase.from('reservations').insert({
    salesperson_id: salespersonId,
    client_name: parsed.name,
    date: parsed.date,
    time: parsed.time,
    description: parsed.description,
    status: 'active',
  }).select().single();

  if (error) throw new Error(`Failed to create reservation: ${error.message}`);

  // Create Google Calendar event
  try {
    const eventId = await createCalendarEvent({
      summary: `Rezerwacja: ${parsed.name}`,
      description: parsed.description,
      startDate: parsed.date,
      endDate: parsed.date,
      startTime: parsed.time,
      endTime: calculateEndTime(parsed.time),
    });

    await supabase.from('reservations')
      .update({ calendar_event_id: eventId })
      .eq('id', reservation.id);
  } catch (e) {
    console.error('Google Calendar error:', e);
  }

  return reservation.id;
}

function calculateEndTime(startTime: string): string {
  const [hours, minutes] = startTime.split(':').map(Number);
  const endHour = (hours + 1) % 24;
  return `${endHour.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

async function handleReservationCommands(phone: string, text: string, conversation: Conversation): Promise<boolean> {
  const lowerText = text.toLowerCase().trim();

  // Handle "edytuj [nazwisko]"
  if (lowerText.startsWith('edytuj ')) {
    const name = text.substring(7).trim();
    const { data: reservations } = await supabase
      .from('reservations')
      .select('*')
      .ilike('client_name', `%${name}%`)
      .eq('status', 'active')
      .order('date', { ascending: true });

    if (!reservations || reservations.length === 0) {
      await sendWhatsAppMessage(phone, `Nie znaleziono aktywnych rezerwacji dla: ${name}`);
      return true;
    }

    let msg = `Rezerwacje dla *${name}*:\n\n`;
    reservations.forEach((r, i) => {
      msg += `${i + 1}) ${r.date} ${r.time} - ${r.description || 'brak opisu'}\n`;
    });
    msg += '\nWpisz numer do edycji, np: *1 zmien na 16.03 11:00*';

    await updateConversation(conversation.id, 'EDIT_RESERVATION', {
      ...conversation.context,
      edit_name: name,
      edit_reservations: JSON.stringify(reservations.map(r => r.id)),
    });
    await sendWhatsAppMessage(phone, msg);
    return true;
  }

  // Handle "pokaz [nazwisko]"
  if (lowerText.startsWith('pokaz ') || lowerText.startsWith('pokaż ')) {
    const name = text.substring(6).trim();
    const { data: reservations } = await supabase
      .from('reservations')
      .select('*')
      .ilike('client_name', `%${name}%`)
      .eq('status', 'active')
      .order('date', { ascending: true });

    if (!reservations || reservations.length === 0) {
      await sendWhatsAppMessage(phone, `Nie znaleziono aktywnych rezerwacji dla: ${name}`);
      return true;
    }

    let msg = `Rezerwacje dla *${name}*:\n\n`;
    reservations.forEach((r, i) => {
      msg += `${i + 1}) ${r.date} ${r.time} - ${r.description || 'brak opisu'}\n`;
    });
    await sendWhatsAppMessage(phone, msg);
    return true;
  }

  // Handle "usun [nazwisko] [nr]"
  if (lowerText.startsWith('usun ') || lowerText.startsWith('usuń ')) {
    const parts = text.substring(5).trim().split(/\s+/);
    const name = parts[0];
    const num = parseInt(parts[1]);

    if (!name || isNaN(num)) {
      await sendWhatsAppMessage(phone, 'Uzyj formatu: *usun Kowalski 1*');
      return true;
    }

    const { data: reservations } = await supabase
      .from('reservations')
      .select('*')
      .ilike('client_name', `%${name}%`)
      .eq('status', 'active')
      .order('date', { ascending: true });

    if (!reservations || !reservations[num - 1]) {
      await sendWhatsAppMessage(phone, 'Nie znaleziono rezerwacji o podanym numerze.');
      return true;
    }

    const reservation = reservations[num - 1];
    await supabase.from('reservations').update({ status: 'cancelled' }).eq('id', reservation.id);

    if (reservation.calendar_event_id) {
      try {
        const { deleteCalendarEvent: deleteCal } = await import('./google-calendar');
        await deleteCal(reservation.calendar_event_id);
      } catch (e) {
        console.error('Failed to delete calendar event:', e);
      }
    }

    await sendWhatsAppMessage(phone, `Rezerwacja ${name} ${reservation.date} ${reservation.time} zostala usunieta.`);
    return true;
  }

  // Handle "dzis" / "jutro" / "tydzien"
  if (['dzis', 'dziś', 'jutro', 'tydzien', 'tydzień'].includes(lowerText)) {
    const now = new Date();
    let startDate: string;
    let endDate: string;
    let label: string;

    if (lowerText === 'dzis' || lowerText === 'dziś') {
      startDate = now.toISOString().split('T')[0];
      endDate = startDate;
      label = 'dzisiaj';
    } else if (lowerText === 'jutro') {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      startDate = tomorrow.toISOString().split('T')[0];
      endDate = startDate;
      label = 'jutro';
    } else {
      startDate = now.toISOString().split('T')[0];
      const nextWeek = new Date(now);
      nextWeek.setDate(nextWeek.getDate() + 7);
      endDate = nextWeek.toISOString().split('T')[0];
      label = 'ten tydzien';
    }

    const { data: reservations } = await supabase
      .from('reservations')
      .select('*')
      .gte('date', startDate)
      .lte('date', endDate)
      .eq('status', 'active')
      .order('date', { ascending: true })
      .order('time', { ascending: true });

    if (!reservations || reservations.length === 0) {
      await sendWhatsAppMessage(phone, `Brak rezerwacji na ${label}.`);
      return true;
    }

    let msg = `Rezerwacje na *${label}*:\n\n`;
    reservations.forEach((r) => {
      msg += `- ${r.date} ${r.time} | ${r.client_name} - ${r.description || 'brak opisu'}\n`;
    });
    await sendWhatsAppMessage(phone, msg);
    return true;
  }

  return false;
}

export async function processMessage(phone: string, text: string): Promise<void> {
  const conversation = await getOrCreateConversation(phone);
  const lowerText = text.toLowerCase().trim();

  // Check for reservation commands first (works from any state)
  const handled = await handleReservationCommands(phone, text, conversation);
  if (handled) return;

  // Handle edit reservation state
  if (conversation.state === 'EDIT_RESERVATION') {
    const match = text.match(/^(\d+)\s+zmien\s+na\s+(\d{1,2})\.(\d{1,2})\.?\s+(\d{1,2}):(\d{2})/i);
    if (match) {
      const [, numStr, day, month, hour, minute] = match;
      const num = parseInt(numStr);
      const reservationIds = JSON.parse(conversation.context.edit_reservations || '[]');
      const reservationId = reservationIds[num - 1];

      if (reservationId) {
        const year = new Date().getFullYear();
        const newDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
        const newTime = `${hour.padStart(2, '0')}:${minute}`;

        await supabase.from('reservations').update({
          date: newDate,
          time: newTime,
          updated_at: new Date().toISOString(),
        }).eq('id', reservationId);

        // Update Google Calendar
        const { data: reservation } = await supabase
          .from('reservations')
          .select('calendar_event_id')
          .eq('id', reservationId)
          .single();

        if (reservation?.calendar_event_id) {
          try {
            const { updateCalendarEvent: updateCal } = await import('./google-calendar');
            await updateCal(reservation.calendar_event_id, {
              startDate: newDate,
              endDate: newDate,
              startTime: newTime,
              endTime: calculateEndTime(newTime),
            });
          } catch (e) {
            console.error('Failed to update calendar:', e);
          }
        }

        await sendWhatsAppMessage(phone, `Zaktualizowano! Nowy termin: ${day}.${month} ${newTime}`);
      } else {
        await sendWhatsAppMessage(phone, 'Nieprawidlowy numer rezerwacji.');
      }
    } else {
      await sendWhatsAppMessage(phone, 'Uzyj formatu: *1 zmien na DD.MM HH:MM*');
    }
    await updateConversation(conversation.id, 'INIT', {});
    return;
  }

  // State machine processing
  switch (conversation.state) {
    case 'INIT': {
      if (lowerText === 'umowa') {
        await updateConversation(conversation.id, 'CONTRACT_NAME', {}, 'contract');
        await sendWhatsAppMessage(phone, CONTRACT_STATES.CONTRACT_NAME.message!);
      } else if (lowerText === 'rezerwacja') {
        await updateConversation(conversation.id, 'RESERVATION_INPUT', {}, 'reservation');
        await sendWhatsAppMessage(phone, CONTRACT_STATES.RESERVATION_INPUT.message!);
      } else {
        await sendWhatsAppMessage(phone, CONTRACT_STATES.INIT.message!);
      }
      break;
    }

    case 'CONTRACT_NAME':
    case 'CONTRACT_EVENT_NAME':
    case 'CONTRACT_AMOUNT':
    case 'CONTRACT_DATE_START':
    case 'CONTRACT_TIME_START':
    case 'CONTRACT_DATE_END':
    case 'CONTRACT_TIME_END':
    case 'CONTRACT_ADDRESS':
    case 'CONTRACT_NIP':
    case 'CONTRACT_PHONE':
    case 'CONTRACT_DELIVERY_ADDRESS': {
      const stateConfig = CONTRACT_STATES[conversation.state];

      // Validate input if validator exists
      let value = text;
      if (stateConfig.validate) {
        const validated = stateConfig.validate(text);
        if (!validated) {
          await sendWhatsAppMessage(phone, `Nieprawidlowy format. ${stateConfig.message}`);
          return;
        }
        value = validated;
      }

      // Save field value
      const newContext = { ...conversation.context, [stateConfig.field!]: value };
      const nextState = stateConfig.next!;

      await updateConversation(conversation.id, nextState, newContext);

      // If next state is CONFIRM, build summary
      if (nextState === 'CONTRACT_CONFIRM') {
        await sendWhatsAppMessage(phone, buildConfirmationMessage(newContext));
      } else {
        await sendWhatsAppMessage(phone, CONTRACT_STATES[nextState].message!);
      }
      break;
    }

    case 'CONTRACT_CONFIRM': {
      if (lowerText === 'tak') {
        try {
          const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://app.example.com';
          const token = await createContractFromConversation(
            conversation.context,
            conversation.salesperson_id
          );
          const reviewLink = `${appUrl}/contract/${token}/review`;

          await sendWhatsAppMessage(phone,
            `Umowa najmu wygenerowana!\n\n` +
            `Podgląd, edycja i dodawanie pozycji: ${reviewLink}\n\n` +
            `Po zatwierdzeniu otrzymasz link do wysłania klientowi.`
          );
          await updateConversation(conversation.id, 'INIT', {});
        } catch (e) {
          console.error('Contract creation error:', e);
          await sendWhatsAppMessage(phone, 'Wystapil blad podczas tworzenia umowy. Sprobuj ponownie.');
          await updateConversation(conversation.id, 'INIT', {});
        }
      } else if (lowerText === 'nie') {
        await sendWhatsAppMessage(phone, 'Umowa anulowana. Wpisz *umowa* aby rozpoczac od nowa.');
        await updateConversation(conversation.id, 'INIT', {});
      } else {
        await sendWhatsAppMessage(phone, 'Wpisz *tak* aby potwierdzic lub *nie* aby anulowac.');
      }
      break;
    }

    case 'RESERVATION_INPUT': {
      const parsed = parseReservationText(text);

      if (parsed) {
        try {
          await createReservationFromParsed(parsed, conversation.salesperson_id);

          await sendWhatsAppMessage(phone,
            `Rezerwacja zapisana!\n\n` +
            `*Klient:* ${parsed.name}\n` +
            `*Data:* ${parsed.date}\n` +
            `*Godzina:* ${parsed.time}\n` +
            `*Opis:* ${parsed.description}\n\n` +
            `Aby edytowac wpisz: *edytuj ${parsed.name}*`
          );
          await updateConversation(conversation.id, 'INIT', {});
        } catch (e) {
          console.error('Reservation creation error:', e);
          await sendWhatsAppMessage(phone, 'Wystapil blad. Sprobuj ponownie.');
        }
      } else {
        await sendWhatsAppMessage(phone,
          'Nie udalo sie odczytac danych. Podaj w formacie:\n' +
          '*nazwisko DD.MM godzina opis*\n\n' +
          'Przyklad: Kowalski 15.03 10:00 sprzatanie biura'
        );
      }
      break;
    }

    default: {
      // Reset to INIT for unknown states
      await updateConversation(conversation.id, 'INIT', {});
      await sendWhatsAppMessage(phone, CONTRACT_STATES.INIT.message!);
    }
  }
}
