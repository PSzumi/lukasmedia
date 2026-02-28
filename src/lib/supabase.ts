import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { requireEnv } from './env';

let _supabase: SupabaseClient | null = null;

// Server-side client with service role key (full access) - lazy initialized
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    if (!_supabase) {
      _supabase = createClient(
        requireEnv('NEXT_PUBLIC_SUPABASE_URL'),
        requireEnv('SUPABASE_SERVICE_ROLE_KEY')
      );
    }
    return (_supabase as unknown as Record<string, unknown>)[prop as string];
  },
});

// Public client for client-side operations (limited access)
export function createPublicClient() {
  return createClient(
    requireEnv('NEXT_PUBLIC_SUPABASE_URL'),
    requireEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY')
  );
}

// Database types
export interface Salesperson {
  id: string;
  name: string;
  phone: string;
  created_at: string;
}

export interface Conversation {
  id: string;
  salesperson_id: string;
  phone: string;
  state: string;
  context: Record<string, string>;
  type: 'contract' | 'reservation' | null;
  created_at: string;
  updated_at: string;
}

export interface ContractTemplate {
  id: string;
  name: string;
  html_content: string;
  created_at: string;
}

export interface ContractItem {
  name: string;
  category: string;
  type: 'Rental' | 'Sale';
  quantity: number;
  days: number;
  unit_price: number;
  total: number;
}

export interface Contract {
  id: string;
  token: string;
  salesperson_id: string;
  template_id: string;
  client_name: string;
  client_address: string | null;
  client_nip: string | null;
  client_phone: string | null;
  product: string;
  amount: number;
  date_start: string;
  date_end: string;
  status: 'draft' | 'sent' | 'signed' | 'cancelled';
  pdf_path: string | null;
  signed_pdf_path: string | null;
  signature_image: string | null;
  scroll_completed_at: string | null;
  signed_at: string | null;
  calendar_event_id: string | null;
  created_at: string;
  updated_at: string;
  // Rental contract fields
  event_name: string | null;
  time_start: string | null;
  time_end: string | null;
  delivery_address: string | null;
  client_designation: string | null;
  offer_valid_until: string | null;
  items: ContractItem[];
  equipment_value: number | null;
  equipment_weight: number | null;
  net_rental: number | null;
  net_sales: number | null;
  service_fees: number | null;
  net_total: number | null;
  tax_total: number | null;
  gross_total: number | null;
}

export interface Reservation {
  id: string;
  salesperson_id: string;
  client_name: string;
  date: string;
  time: string;
  description: string | null;
  calendar_event_id: string | null;
  status: 'active' | 'cancelled';
  created_at: string;
  updated_at: string;
}
