import { z } from 'zod';

// --- Reusable field schemas ---

export const dateString = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Oczekiwany format RRRR-MM-DD')
  .refine(v => {
    const d = new Date(v + 'T00:00:00Z');
    return !isNaN(d.getTime()) && d.toISOString().startsWith(v);
  }, 'Nieprawidłowa data');

export const timeString = z.string()
  .regex(/^\d{2}:\d{2}$/, 'Oczekiwany format GG:MM')
  .refine(v => {
    const [h, m] = v.split(':').map(Number);
    return h >= 0 && h <= 23 && m >= 0 && m <= 59;
  }, 'Nieprawidłowa godzina');

export const uuidString = z.string().regex(
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  'Nieprawidłowy format UUID'
);

const contractItemSchema = z.object({
  name: z.string().min(1, 'Nazwa pozycji jest wymagana'),
  category: z.string(),
  type: z.enum(['Rental', 'Sale']),
  quantity: z.number().positive('Ilość musi być dodatnia'),
  days: z.number().positive('Liczba dni musi być dodatnia'),
  unit_price: z.number().min(0, 'Cena nie może być ujemna'),
  total: z.number().min(0, 'Suma nie może być ujemna'),
});

// --- Contract schemas ---

export const createContractSchema = z.object({
  client_name: z.string().min(1, 'Nazwa klienta jest wymagana').max(200),
  event_name: z.string().min(1).max(200).optional(),
  product: z.string().min(1).max(200).optional(),
  date_start: dateString,
  date_end: dateString,
  amount: z.union([z.number().min(0), z.string()]).optional(),
  client_address: z.string().max(500).nullish(),
  client_nip: z.string().max(20).nullish(),
  client_phone: z.string().max(20).nullish(),
  time_start: timeString.nullish(),
  time_end: timeString.nullish(),
  delivery_address: z.string().max(500).nullish(),
  client_designation: z.string().max(200).nullish(),
  offer_valid_until: dateString.nullish(),
  items: z.array(contractItemSchema).max(500).optional(),
  equipment_value: z.number().nullish(),
  equipment_weight: z.number().nullish(),
  net_rental: z.number().nullish(),
  net_sales: z.number().nullish(),
  service_fees: z.number().nullish(),
  net_total: z.number().nullish(),
  tax_total: z.number().nullish(),
  gross_total: z.number().nullish(),
  salesperson_id: uuidString.nullish(),
  template_id: uuidString.nullish(),
}).refine(d => d.event_name || d.product, {
  message: 'event_name lub product jest wymagane',
}).refine(d => d.date_start <= d.date_end, {
  message: 'Data rozpoczęcia musi być przed datą zakończenia',
});

export const patchContractSchema = z.object({
  client_name: z.string().min(1).max(200).optional(),
  event_name: z.string().max(200).optional(),
  product: z.string().max(200).optional(),
  date_start: dateString.optional(),
  date_end: dateString.optional(),
  amount: z.number().positive('Kwota musi być liczbą dodatnią').optional(),
  client_address: z.string().max(500).nullish(),
  client_nip: z.string().max(20).nullish(),
  client_phone: z.string().max(20).nullish(),
  time_start: timeString.nullish(),
  time_end: timeString.nullish(),
  delivery_address: z.string().max(500).nullish(),
  client_designation: z.string().max(200).nullish(),
  offer_valid_until: dateString.nullish(),
  items: z.array(contractItemSchema).max(500).optional(),
  equipment_value: z.number().nullish(),
  equipment_weight: z.number().nullish(),
  net_rental: z.number().nullish(),
  net_sales: z.number().nullish(),
  service_fees: z.number().nullish(),
  net_total: z.number().nullish(),
  tax_total: z.number().nullish(),
  gross_total: z.number().nullish(),
  status: z.enum(['draft', 'sent', 'signed', 'cancelled']).optional(),
}).strict();

// --- Reservation schemas ---

export const createReservationSchema = z.object({
  client_name: z.string().min(1, 'Nazwa klienta jest wymagana').max(200),
  date: dateString,
  time: timeString,
  description: z.string().max(2000).nullish(),
  salesperson_id: uuidString.nullish(),
});

export const patchReservationSchema = z.object({
  id: uuidString,
  date: dateString.optional(),
  time: timeString.optional(),
  description: z.string().max(2000).nullish(),
});

// --- Salesperson schema ---

export const createSalespersonSchema = z.object({
  name: z.string().min(1, 'Nazwa jest wymagana').max(200),
  phone: z.string().min(1, 'Numer telefonu jest wymagany'),
});

// --- Auth schemas ---

export const adminLoginSchema = z.object({
  type: z.literal('admin'),
  password: z.string().min(1, 'Hasło jest wymagane'),
});

export const salesLoginSchema = z.object({
  type: z.literal('sales'),
  phone: z.string().min(1, 'Numer telefonu jest wymagany'),
});

export const loginSchema = z.discriminatedUnion('type', [adminLoginSchema, salesLoginSchema]);

// --- Calendar schema ---

export const calendarQuerySchema = z.object({
  time_min: z.string().min(1, 'time_min jest wymagane'),
  time_max: z.string().min(1, 'time_max jest wymagane'),
});

// --- Sign contract schema ---

export const signContractSchema = z.object({
  signature_image: z.string()
    .refine(v => v.startsWith('data:image/png;base64,'), 'Podpis musi być w formacie PNG base64')
    .refine(v => v.length <= 1_500_000, 'Podpis jest zbyt duży (max ~1MB)'),
  scroll_completed_at: z.string().nullish(),
});

// --- Helper to format Zod errors for API responses ---

export function formatZodError(error: z.ZodError): string {
  return error.issues.map(i => i.message).join(', ');
}
