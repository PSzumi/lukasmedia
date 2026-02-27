-- =============================================
-- Schema: System Automatyzacji Umow + Rezerwacji
-- =============================================

-- Handlowcy (salespeople)
CREATE TABLE salespeople (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Stan konwersacji WhatsApp
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  salesperson_id UUID REFERENCES salespeople(id),
  phone TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'INIT',
  context JSONB DEFAULT '{}',
  type TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Szablony umow
CREATE TABLE contract_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  html_content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Umowy
CREATE TABLE contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT UNIQUE NOT NULL,
  salesperson_id UUID REFERENCES salespeople(id),
  template_id UUID REFERENCES contract_templates(id),
  client_name TEXT NOT NULL,
  client_address TEXT,
  client_nip TEXT,
  product TEXT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  date_start DATE NOT NULL,
  date_end DATE NOT NULL,
  status TEXT DEFAULT 'draft',
  pdf_path TEXT,
  signed_pdf_path TEXT,
  signature_image TEXT,
  scroll_completed_at TIMESTAMPTZ,
  signed_at TIMESTAMPTZ,
  calendar_event_id TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Rezerwacje
CREATE TABLE reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  salesperson_id UUID REFERENCES salespeople(id),
  client_name TEXT NOT NULL,
  date DATE NOT NULL,
  time TIME NOT NULL,
  description TEXT,
  calendar_event_id TEXT,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indeksy
CREATE INDEX idx_conversations_phone ON conversations(phone);
CREATE INDEX idx_conversations_state ON conversations(state);
CREATE INDEX idx_contracts_token ON contracts(token);
CREATE INDEX idx_contracts_status ON contracts(status);
CREATE INDEX idx_contracts_salesperson ON contracts(salesperson_id);
CREATE INDEX idx_reservations_client ON reservations(client_name);
CREATE INDEX idx_reservations_date ON reservations(date);
CREATE INDEX idx_reservations_salesperson ON reservations(salesperson_id);

-- Domyslny szablon umowy
INSERT INTO contract_templates (name, html_content) VALUES (
  'Umowa standardowa',
  '<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: "Helvetica Neue", Arial, sans-serif; font-size: 12px; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; padding: 40px; }
    h1 { text-align: center; font-size: 18px; margin-bottom: 30px; }
    .header { text-align: center; margin-bottom: 40px; }
    .parties { margin-bottom: 30px; }
    .section { margin-bottom: 20px; }
    .section-title { font-weight: bold; margin-bottom: 10px; }
    .signature-area { margin-top: 60px; display: flex; justify-content: space-between; }
    .signature-box { width: 45%; text-align: center; }
    .signature-line { border-top: 1px solid #333; margin-top: 80px; padding-top: 5px; }
    .amount { font-weight: bold; font-size: 14px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>UMOWA O SWIADCZENIE USLUG</h1>
    <p>Nr {{contract_number}}</p>
    <p>zawarta w dniu {{current_date}}</p>
  </div>

  <div class="parties">
    <div class="section">
      <p class="section-title">Zleceniodawca:</p>
      <p>{{client_name}}</p>
      <p>Adres: {{client_address}}</p>
      <p>NIP: {{client_nip}}</p>
    </div>
    <div class="section">
      <p class="section-title">Zleceniobiorca:</p>
      <p>LukasMedia Sp. z o.o.</p>
      <p>Adres: ul. Przykladowa 1, 00-001 Warszawa</p>
      <p>NIP: 0000000000</p>
    </div>
  </div>

  <div class="section">
    <p class="section-title">&sect; 1. Przedmiot umowy</p>
    <p>Zleceniodawca zleca, a Zleceniobiorca zobowiazuje sie do wykonania nastepujacej uslugi:</p>
    <p><strong>{{product}}</strong></p>
  </div>

  <div class="section">
    <p class="section-title">&sect; 2. Okres obowiazywania</p>
    <p>Umowa obowiazuje od dnia <strong>{{date_start}}</strong> do dnia <strong>{{date_end}}</strong>.</p>
  </div>

  <div class="section">
    <p class="section-title">&sect; 3. Wynagrodzenie</p>
    <p>Za wykonanie przedmiotu umowy Zleceniodawca zobowiazuje sie zaplacic Zleceniobiorcy wynagrodzenie w wysokosci:</p>
    <p class="amount">{{amount}} PLN netto</p>
    <p>(slownie: {{amount_words}})</p>
    <p>Platnosc nastapi przelewem na rachunek bankowy Zleceniobiorcy w terminie 14 dni od daty wystawienia faktury.</p>
  </div>

  <div class="section">
    <p class="section-title">&sect; 4. Postanowienia koncowe</p>
    <p>1. Wszelkie zmiany niniejszej umowy wymagaja formy pisemnej pod rygorem niewaznosci.</p>
    <p>2. W sprawach nieuregulowanych niniejsza umowa stosuje sie przepisy Kodeksu Cywilnego.</p>
    <p>3. Umowe sporzadzono w dwoch jednobrzmiacych egzemplarzach, po jednym dla kazdej ze stron.</p>
  </div>

  <div class="signature-area">
    <div class="signature-box">
      <div class="signature-line">Zleceniodawca</div>
    </div>
    <div class="signature-box">
      <div class="signature-line">Zleceniobiorca</div>
    </div>
  </div>
</body>
</html>'
);
