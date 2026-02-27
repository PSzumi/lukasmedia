'use client';

import { useState, useMemo } from 'react';
import ContractViewer from '@/components/ContractViewer';
import ScrollTracker from '@/components/ScrollTracker';
import ConsentCheckbox from '@/components/ConsentCheckbox';
import SignaturePad from '@/components/SignaturePad';

// --- Demo data ---

const DEMO = {
  client_name: 'Eventowy Świat Sp. z o.o.',
  client_address: 'ul. Festiwalowa 15, 00-001 Warszawa',
  client_nip: '521-123-45-67',
  event_name: 'Gala Firmowa 2026',
  date_start: '2026-04-10',
  date_end: '2026-04-12',
  time_start: '08:00',
  time_end: '22:00',
  delivery_address: 'Centrum Kongresowe, ul. Eventowa 1, Warszawa',
  items: [
    { name: 'Ekran LED 6x3m', category: 'Ekrany', type: 'Najem', quantity: 2, days: 3, unit_price: 1500, total: 9000 },
    { name: 'Nagłośnienie JBL VTX', category: 'Nagłośnienie', type: 'Najem', quantity: 1, days: 3, unit_price: 2000, total: 6000 },
    { name: 'Oświetlenie sceniczne', category: 'Oświetlenie', type: 'Najem', quantity: 1, days: 3, unit_price: 800, total: 2400 },
  ],
  net_total: 17400,
  tax_total: 4002,
  gross_total: 21402,
};

const SHEETS_DATA = [
  ['Eventowy Świat Sp. z o.o.', 'Gala Firmowa 2026', '2026-04-10', '2026-04-12', '08:00', '22:00', '17400', 'ul. Festiwalowa 15, Warszawa', '521-123-45-67', 'ul. Eventowa 1, Warszawa', 'Jan Kowalski', '48500123456'],
];

// --- HTML generator (self-contained, no server imports) ---

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtDate(d: string): string {
  const dt = new Date(d);
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${dt.getFullYear()}`;
}

function fmtCur(n: number): string {
  return n.toLocaleString('pl-PL', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + ' zł';
}

function generateDemoHtml(): string {
  const d = DEMO;
  const period = `${fmtDate(d.date_start)} ${esc(d.time_start)} do ${fmtDate(d.date_end)} ${esc(d.time_end)}`;
  const today = fmtDate(new Date().toISOString());
  const contractNum = `CTM/DEMO1`;

  const categories = new Map<string, typeof d.items>();
  for (const item of d.items) {
    if (!categories.has(item.category)) categories.set(item.category, []);
    categories.get(item.category)!.push(item);
  }

  let itemsHtml = '';
  for (const [cat, items] of Array.from(categories.entries())) {
    const catTotal = items.reduce((s, i) => s + i.total, 0);
    itemsHtml += `<tr style="background:#c0392b;color:#fff;font-weight:bold;"><td colspan="6" style="padding:6px 8px;font-size:11px;">${esc(cat)}: ${fmtCur(catTotal)}</td></tr>`;
    for (const item of items) {
      itemsHtml += `<tr style="border-bottom:1px solid #eee;">
        <td style="padding:4px 8px;font-size:11px;">${esc(item.name)}</td>
        <td style="padding:4px 8px;font-size:11px;text-align:center;">${esc(item.type)}</td>
        <td style="padding:4px 8px;font-size:11px;text-align:center;">${item.quantity}</td>
        <td style="padding:4px 8px;font-size:11px;text-align:center;">${item.days}</td>
        <td style="padding:4px 8px;font-size:11px;text-align:right;">${fmtCur(item.unit_price)}</td>
        <td style="padding:4px 8px;font-size:11px;text-align:right;">${fmtCur(item.total)}</td>
      </tr>`;
    }
    itemsHtml += `<tr style="border-bottom:2px solid #c0392b;"><td colspan="5" style="padding:4px 8px;font-size:11px;font-weight:bold;text-align:right;">Suma za ${esc(cat)}:</td><td style="padding:4px 8px;font-size:11px;font-weight:bold;text-align:right;">${fmtCur(catTotal)}</td></tr>`;
  }

  const equipValue = d.items.reduce((s, i) => s + i.quantity * i.unit_price, 0);
  const equipWeight = 185.5;

  return `<!DOCTYPE html><html lang="pl"><head><meta charset="UTF-8"><style>
    *{margin:0;padding:0;box-sizing:border-box}body{font-family:"Helvetica Neue",Arial,sans-serif;font-size:12px;line-height:1.5;color:#333}
    .page{max-width:800px;margin:0 auto;padding:40px}.header{display:flex;justify-content:space-between;margin-bottom:24px}
    .header-left{font-size:11px}.header-left strong{font-size:12px}.header-right{text-align:right;font-size:11px}
    .title{font-size:18px;font-weight:normal;margin-bottom:20px}
    .meta-table{width:100%;margin-bottom:20px}.meta-table td{padding:2px 0;font-size:11px;vertical-align:top}
    .meta-table .label{color:#666;width:180px}.meta-table .value{font-weight:500}
    .items-table{width:100%;border-collapse:collapse;margin-bottom:20px}
    .items-header{background:#c0392b;color:#fff}.items-header th{padding:6px 8px;font-size:11px;font-weight:600;text-align:left}
    .pricing-table{width:100%;margin-bottom:20px}.pricing-table td{padding:3px 0;font-size:11px}.pricing-table .amount{text-align:right;font-weight:500}
    .acceptance{border:1px solid #ccc;padding:12px 16px;margin-bottom:30px;font-size:11px;color:#555}
    .legal{font-size:10px;line-height:1.6;color:#444;margin-bottom:16px}
    .sign-footer{display:flex;justify-content:space-between;border:1px solid #ccc;padding:12px 16px;margin-top:40px}.sign-footer div{font-size:11px}
    .signature-box{border:1px solid #ccc;padding:16px;margin-bottom:20px;min-height:80px}.signature-box .lbl{font-size:11px;color:#666;margin-bottom:4px}
  </style></head><body>
  <div class="page">
    <div class="header">
      <div class="header-left"><strong>${esc(d.client_name)}</strong><br>${esc(d.client_address)}<br>NIP: ${esc(d.client_nip)}</div>
      <div class="header-right"><strong>CT MEDIA GROUP sp. z o.o.</strong><br>ul. Kościerska 8<br>89-600 Chojnice<br>NIP: 555 213 07 72</div>
    </div>
    <h1 class="title">Umowa Najmu: ${esc(d.event_name)}</h1>
    <table class="meta-table">
      <tr><td class="label">Data podpisania umowy</td><td class="value">${today}</td><td class="label" style="padding-left:40px;">Adres dostawy</td><td class="value">${esc(d.delivery_address)}</td></tr>
      <tr><td class="label">Numer umowy</td><td class="value">${contractNum}</td><td></td><td></td></tr>
      <tr><td class="label">Okres najmu</td><td class="value" colspan="3">${period}</td></tr>
    </table>
    <table class="items-table"><thead><tr class="items-header"><th>Element</th><th style="text-align:center">Typ</th><th style="text-align:center">Ilość</th><th style="text-align:center">Dni</th><th style="text-align:right">Cena jedn.</th><th style="text-align:right">Suma</th></tr></thead><tbody>${itemsHtml}</tbody></table>
    <table style="width:100%;margin-bottom:20px"><tr><td style="font-weight:bold;font-size:11px">Łączna wartość wymienionych</td><td style="font-weight:bold;font-size:11px">${fmtCur(equipValue)}</td></tr><tr><td style="font-weight:bold;font-size:11px">Łączna waga</td><td style="font-weight:bold;font-size:11px">${equipWeight.toFixed(2)} kg</td></tr></table>
    <table class="pricing-table">
      <tr><td>Cena netto wynajmu</td><td class="amount">${fmtCur(d.net_total)}</td><td style="padding-left:40px">Cena netto łącznie</td><td class="amount">${fmtCur(d.net_total)}</td></tr>
      <tr><td>Cena netto sprzedaży</td><td class="amount">0 zł</td><td style="padding-left:40px">Podatek łącznie</td><td class="amount">${fmtCur(d.tax_total)}</td></tr>
      <tr><td>Opłaty serwisowe</td><td class="amount">0 zł</td><td style="padding-left:40px;font-weight:bold">Cena brutto łącznie</td><td class="amount" style="font-weight:bold">${fmtCur(d.gross_total)}</td></tr>
    </table>
    <div class="acceptance">Rozumiem i akceptuję niniejsze Zamówienie i OWU.</div>
  </div>
  <div class="page" style="page-break-before:always">
    <div class="header">
      <div class="header-left"><strong>${esc(d.client_name)}</strong><br>${esc(d.client_address)}<br>NIP: ${esc(d.client_nip)}</div>
      <div class="header-right"><strong>CT MEDIA GROUP sp. z o.o.</strong><br>ul. Kościerska 8<br>89-600 Chojnice<br>NIP: 555 213 07 72</div>
    </div>
    <h1 class="title">Umowa Najmu: ${esc(d.event_name)}</h1>
    <div class="signature-box"><div class="lbl">Podpis:</div><div>${esc(d.client_name)}</div></div>
    <div class="legal">
      <p style="margin-bottom:12px">W przypadku zawierania Umowy w formie pisemnej, Umowa zawierana jest poprzez i z chwilą własnoręcznego podpisania i wymiany przez Strony dokumentu Zamówienia.</p>
      <p style="margin-bottom:12px">Integralną część Umowy stanowią Ogólne Warunki Umowy (OWU) obowiązujące u Wynajmującego.</p>
      <p style="margin-bottom:12px">Poprzez podpisanie/akceptację niniejszego Zamówienia, Najemca potwierdza, że OWU otrzymał, zapoznał się z OWU, akceptuje OWU w całości.</p>
      <p style="margin-bottom:12px">Do kwoty netto zostanie dodany podatek od towarów i usług według stawki obowiązującej w dacie powstania obowiązku podatkowego.</p>
    </div>
    <div class="sign-footer"><div><strong>Podpis</strong></div><div><strong>Imię i nazwisko</strong></div><div><strong>Data:</strong></div></div>
  </div>
  </body></html>`;
}

// --- Steps ---

const STEP_LABELS = [
  'Start',
  'Arkusz Google',
  'Przegląd handlowca',
  'Czytanie umowy',
  'Podpis klienta',
  'Sukces',
];

const HEADERS = [
  'Klient', 'Wydarzenie', 'Data od', 'Data do', 'Godz od', 'Godz do',
  'Kwota', 'Adres', 'NIP', 'Adres dostawy', 'Handlowiec', 'Tel. klienta',
];

export default function DemoPage() {
  const [step, setStep] = useState(0);
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState(false);
  const [scrollDone, setScrollDone] = useState(false);
  const [consent1, setConsent1] = useState(false);
  const [consent2, setConsent2] = useState(false);
  const [signatureData, setSignatureData] = useState<string | null>(null);

  const contractHtml = useMemo(() => generateDemoHtml(), []);

  function handleImport() {
    setImporting(true);
    setTimeout(() => {
      setImporting(false);
      setImported(true);
    }, 2000);
  }

  function handleSignatureSave(dataUrl: string) {
    if (!consent1 || !consent2) return;
    setSignatureData(dataUrl);
    setStep(5);
  }

  function resetDemo() {
    setStep(0);
    setImporting(false);
    setImported(false);
    setScrollDone(false);
    setConsent1(false);
    setConsent2(false);
    setSignatureData(null);
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Progress bar */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">Demo — {STEP_LABELS[step]}</span>
            <span className="text-sm text-gray-500">Krok {step + 1} / {STEP_LABELS.length}</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-500"
              style={{ width: `${((step + 1) / STEP_LABELS.length) * 100}%` }}
            />
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* STEP 0: Intro */}
        {step === 0 && (
          <div className="text-center py-16">
            <h1 className="text-3xl font-bold text-gray-900 mb-4">CT Media Group — Demo systemu</h1>
            <p className="text-lg text-gray-600 mb-2">Zobacz jak działa cały proces obsługi umowy najmu:</p>
            <div className="max-w-md mx-auto text-left mb-8">
              <ol className="list-decimal list-inside space-y-2 text-gray-600">
                <li>Handlowiec wpisuje dane do Google Sheets</li>
                <li>System automatycznie tworzy umowę</li>
                <li>Handlowiec przegląda i zatwierdza</li>
                <li>Klient czyta umowę i podpisuje online</li>
                <li>Umowa wraca podpisana, kalendarz się aktualizuje</li>
              </ol>
            </div>
            <button
              onClick={() => setStep(1)}
              className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-lg transition-colors"
            >
              Rozpocznij demo
            </button>
          </div>
        )}

        {/* STEP 1: Google Sheets simulation */}
        {step === 1 && (
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Krok 1: Handlowiec wpisuje dane do Google Sheets</h2>
            <p className="text-gray-600 mb-6">Handlowiec wypełnia wiersz w arkuszu &quot;Nowe umowy&quot;. System automatycznie zaciąga dane.</p>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-x-auto mb-6">
              <table className="min-w-full text-xs">
                <thead>
                  <tr className="bg-green-600 text-white">
                    {HEADERS.map(h => (
                      <th key={h} className="px-3 py-2 text-left font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SHEETS_DATA.map((row, i) => (
                    <tr key={i} className="border-b border-gray-100">
                      {row.map((cell, j) => (
                        <td key={j} className="px-3 py-2 whitespace-nowrap text-gray-900">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!imported ? (
              <button
                onClick={handleImport}
                disabled={importing}
                className="px-6 py-2 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white font-medium rounded-md transition-colors"
              >
                {importing ? 'Importowanie...' : 'Importuj z arkusza'}
              </button>
            ) : (
              <div>
                <div className="p-4 bg-green-50 border border-green-200 rounded-md mb-4">
                  <p className="text-green-800 font-medium">Umowa utworzona! Status: szkic (draft)</p>
                  <p className="text-green-700 text-sm mt-1">WhatsApp do handlowca: &quot;Nowa umowa z arkusza! Klient: {DEMO.client_name}. Link do przeglądu: ...&quot;</p>
                </div>
                <button
                  onClick={() => setStep(2)}
                  className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
                >
                  Dalej — przegląd handlowca
                </button>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Salesperson review */}
        {step === 2 && (
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Krok 2: Handlowiec przegląda umowę</h2>
            <p className="text-gray-600 mb-6">Handlowiec otwiera link, sprawdza treść umowy i zatwierdza.</p>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
              <ContractViewer htmlContent={contractHtml} />
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(1)}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 border border-gray-300 rounded-md transition-colors"
              >
                Wstecz
              </button>
              <button
                onClick={() => setStep(3)}
                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
              >
                Zatwierdź umowę
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Client reading */}
        {step === 3 && (
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Krok 3: Klient czyta umowę</h2>
            <p className="text-gray-600 mb-4">Klient dostaje link i musi przeczytać całą umowę (przewinąć do końca).</p>

            <div className="bg-green-50 border border-green-200 rounded-md p-3 mb-4 text-sm text-green-800">
              WhatsApp do klienta: &quot;Umowa najmu na wydarzenie &apos;{DEMO.event_name}&apos; jest gotowa do podpisu. Link: ...&quot;
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
              <ScrollTracker onScrollComplete={() => setScrollDone(true)}>
                <div dangerouslySetInnerHTML={{ __html: contractHtml }} />
              </ScrollTracker>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(2)}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 border border-gray-300 rounded-md transition-colors"
              >
                Wstecz
              </button>
              <button
                onClick={() => setStep(4)}
                disabled={!scrollDone}
                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:text-gray-500 text-white font-medium rounded-md transition-colors"
              >
                {scrollDone ? 'Dalej — podpis' : 'Przewiń do końca dokumentu'}
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: Consent + Signature */}
        {step === 4 && (
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Krok 4: Zgody i podpis</h2>
            <p className="text-gray-600 mb-6">Klient zaznacza zgody i składa podpis elektroniczny.</p>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
              <div className="space-y-4 mb-8">
                <ConsentCheckbox
                  label="Akceptuję warunki umowy przedstawionej powyżej"
                  checked={consent1}
                  onChange={setConsent1}
                  required
                />
                <ConsentCheckbox
                  label="Potwierdzam poprawność moich danych osobowych zawartych w umowie"
                  checked={consent2}
                  onChange={setConsent2}
                  required
                />
              </div>

              <div className="mb-4">
                <h3 className="text-sm font-medium text-gray-700 mb-2">Podpis:</h3>
                <SignaturePad
                  onSave={handleSignatureSave}
                />
                {(!consent1 || !consent2) && (
                  <p className="text-sm text-red-500 mt-2">Zaznacz obie zgody aby podpisać</p>
                )}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep(3)}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 border border-gray-300 rounded-md transition-colors"
              >
                Wstecz
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: Success */}
        {step === 5 && (
          <div className="text-center py-12">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Umowa podpisana!</h2>
            <p className="text-gray-600 mb-8">Cały proces zakończony. Oto co się wydarzyło automatycznie:</p>

            <div className="max-w-lg mx-auto text-left mb-8">
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 bg-green-50 rounded-lg">
                  <span className="text-green-600 font-bold mt-0.5">1.</span>
                  <div>
                    <p className="font-medium text-gray-900">Google Sheets zaktualizowany</p>
                    <p className="text-sm text-gray-600">Kolumna Status zmieniona na &quot;signed&quot;</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg">
                  <span className="text-blue-600 font-bold mt-0.5">2.</span>
                  <div>
                    <p className="font-medium text-gray-900">Google Calendar — nowy event</p>
                    <p className="text-sm text-gray-600">&quot;Najem: {DEMO.client_name} — {DEMO.event_name}&quot; od {DEMO.date_start} do {DEMO.date_end}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-purple-50 rounded-lg">
                  <span className="text-purple-600 font-bold mt-0.5">3.</span>
                  <div>
                    <p className="font-medium text-gray-900">Podpis zapisany</p>
                    <p className="text-sm text-gray-600">Podpis klienta dołączony do umowy w chmurze</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 bg-yellow-50 rounded-lg">
                  <span className="text-yellow-600 font-bold mt-0.5">4.</span>
                  <div>
                    <p className="font-medium text-gray-900">WhatsApp do handlowca</p>
                    <p className="text-sm text-gray-600">&quot;Klient {DEMO.client_name} podpisał umowę najmu! Wydarzenie dodane do kalendarza.&quot;</p>
                  </div>
                </div>
              </div>
            </div>

            {signatureData && (
              <div className="max-w-xs mx-auto mb-8">
                <p className="text-sm text-gray-500 mb-2">Podpis klienta:</p>
{/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={signatureData} alt="Podpis" className="border border-gray-200 rounded-md" />
              </div>
            )}

            <button
              onClick={resetDemo}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
            >
              Uruchom demo ponownie
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
