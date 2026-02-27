# Instrukcja konfiguracji — CT Media Group System

## Spis treści

1. [Pełna lista rzeczy do skonfigurowania](#pełna-lista)
2. [Krok 1: Google Cloud — Service Account](#krok-1)
3. [Krok 2: Google Sheets — arkusz](#krok-2)
4. [Krok 3: Google Calendar — kalendarz](#krok-3)
5. [Krok 4: Google Apps Script — automatyczny import](#krok-4)
6. [Krok 5: Supabase — baza danych](#krok-5)
7. [Krok 6: WhatsApp Business API (opcjonalne)](#krok-6)
8. [Podsumowanie — co wysłać](#podsumowanie)
9. [Jak działa cały flow](#flow)
10. [Wariant bez WhatsApp](#wariant-bez-whatsapp)

---

<a id="pełna-lista"></a>
## Pełna lista — co trzeba skonfigurować

| # | Co | Kto robi | Wymagane? |
|---|---|----------|-----------|
| 1 | Google Cloud — Service Account (klucz JSON) | Klient | TAK |
| 2 | Google Sheets — arkusz z zakładką "Nowe umowy" | Klient | TAK |
| 3 | Google Calendar — kalendarz + udostępnienie | Klient | TAK |
| 4 | Google Apps Script — auto-import z arkusza | Klient (wklejenie skryptu) | TAK |
| 5 | Supabase — migracja bazy + bucket + szablon umowy | My (zespół techniczny) | TAK |
| 6 | WhatsApp Business API — powiadomienia | Klient + My | OPCJONALNE |

Punkty 1-4 robi klient wg instrukcji poniżej.
Punkt 5 robimy my po otrzymaniu danych.
Punkt 6 jest opcjonalny — system działa też bez WhatsApp (patrz: wariant bez WhatsApp na końcu).

---

<a id="krok-1"></a>
## Krok 1: Google Cloud — Service Account (klucz API)

To jednorazowa konfiguracja. Tworzy "konto robota" które pozwoli systemowi automatycznie czytać/pisać w arkuszu i kalendarzu.

1. Wejdź na https://console.cloud.google.com
2. Zaloguj się kontem Google które używasz do Sheets/Calendar
3. U góry kliknij **"Select a project"** → **"New Project"**
   - Nazwa: `CT Media`
   - Kliknij **Create**
4. Poczekaj aż projekt się utworzy, upewnij się że jest wybrany u góry

### Włącz API:

5. W menu bocznym: **APIs & Services** → **Library**
6. Wyszukaj **"Google Sheets API"** → kliknij → **Enable**
7. Wróć do Library, wyszukaj **"Google Calendar API"** → kliknij → **Enable**

### Utwórz Service Account:

8. W menu bocznym: **IAM & Admin** → **Service Accounts**
9. Kliknij **"+ Create Service Account"**
   - Nazwa: `lukasmedia`
   - Kliknij **Create and Continue**
   - Pomiń role (kliknij **Continue**)
   - Kliknij **Done**
10. Na liście kliknij na nowo utworzony service account (email np. `lukasmedia@ct-media.iam.gserviceaccount.com`)
11. Zakładka **Keys** → **Add Key** → **Create new key** → typ **JSON** → **Create**
12. Plik `.json` automatycznie się pobierze — **wyślij go nam**

> **WAŻNE:** Zanotuj email service account (np. `lukasmedia@ct-media.iam.gserviceaccount.com`) — będzie potrzebny w krokach 2, 3 i 4.

---

<a id="krok-2"></a>
## Krok 2: Google Sheets — przygotowanie arkusza

### Utwórz arkusz:

1. Wejdź na https://sheets.google.com
2. Utwórz nowy arkusz (lub użyj istniejącego)
3. **Udostępnij arkusz** dla email service account z Kroku 1:
   - Kliknij **"Udostępnij"** (prawy górny róg)
   - Wpisz email service account (np. `lukasmedia@ct-media.iam.gserviceaccount.com`)
   - Ustaw rolę: **Edytor**
   - Kliknij **Wyślij**

### Skopiuj ID arkusza:

4. Z paska adresu skopiuj ID — to jest ciąg znaków między `/d/` a `/edit`:
   ```
   https://docs.google.com/spreadsheets/d/TUTAJ_JEST_ID/edit
   ```
   **Wyślij nam ten ID.**

### Utwórz zakładkę "Nowe umowy":

5. Na dole arkusza kliknij **"+"** aby dodać nową zakładkę
6. Nazwij ją dokładnie: **Nowe umowy** (wielkość liter ma znaczenie!)
7. W wierszu 1 wpisz nagłówki (każdy w osobnej kolumnie A-O):

| Kolumna | Nagłówek | Kto wypełnia |
|---------|----------|--------------|
| A | Klient | Handlowiec |
| B | Wydarzenie | Handlowiec |
| C | Data od | Handlowiec (format: 2026-03-15) |
| D | Data do | Handlowiec (format: 2026-03-16) |
| E | Godz od | Handlowiec (format: 08:00) |
| F | Godz do | Handlowiec (format: 20:00) |
| G | Kwota | Handlowiec (netto, np. 5000) |
| H | Adres | Handlowiec |
| I | NIP | Handlowiec |
| J | Adres dostawy | Handlowiec |
| K | Handlowiec | Handlowiec (imię i nazwisko) |
| L | Tel. klienta | Handlowiec (np. 48500123456) |
| M | Status | SYSTEM (nie wypełniać!) |
| N | ID umowy | SYSTEM (nie wypełniać!) |
| O | Link | SYSTEM (nie wypełniać!) |

> Kolumny A-L wypełnia handlowiec. Kolumny M-O system wypełni automatycznie po imporcie.

### (Opcjonalnie) Zakładka "Produkty":

8. Dodaj kolejną zakładkę o nazwie: **Produkty**
9. Nagłówki w wierszu 1:

| Kolumna | Nagłówek |
|---------|----------|
| A | Nazwa |
| B | Kategoria |
| C | Typ (Rental lub Sale) |
| D | Cena netto |
| E | Waga (kg) |

---

<a id="krok-3"></a>
## Krok 3: Google Calendar — przygotowanie kalendarza

1. Wejdź na https://calendar.google.com
2. W lewym panelu przy "Inne kalendarze" kliknij **"+"** → **"Utwórz nowy kalendarz"**
   - Nazwa: np. `CT Media — Umowy`
   - Kliknij **Utwórz kalendarz**
3. **Udostępnij kalendarz** dla service account:
   - Kliknij ikonę **...** (trzy kropki) przy kalendarzu → **Ustawienia i udostępnianie**
   - Sekcja **"Udostępnij określonym osobom lub grupom"** → **"+ Dodaj osoby i grupy"**
   - Wpisz email service account (ten sam co w Kroku 1)
   - Uprawnienia: **Wprowadzanie zmian w wydarzeniach**
   - Kliknij **Wyślij**
4. Skopiuj **ID kalendarza**:
   - W ustawieniach kalendarza przewiń do **"Integracja kalendarza"**
   - Skopiuj **Identyfikator kalendarza** (wygląda np. tak: `abc123xyz@group.calendar.google.com`)
   - **Wyślij nam ten ID.**

---

<a id="krok-4"></a>
## Krok 4: Google Apps Script — automatyczny import

Ten skrypt sprawia, że po wpisaniu danych do arkusza system automatycznie je zaciąga i tworzy umowę.

1. Otwórz arkusz Google Sheets (ten z Kroku 2)
2. Menu: **Rozszerzenia** → **Apps Script**
3. Usuń domyślny kod i wklej poniższy:

```javascript
const IMPORT_URL = 'https://lukasmedia.vercel.app/api/sheets/import';

function importNewContracts() {
  try {
    var response = UrlFetchApp.fetch(IMPORT_URL, {
      method: 'get',
      muteHttpExceptions: true,
    });

    var status = response.getResponseCode();
    var body = response.getContentText();

    if (status === 200) {
      var result = JSON.parse(body);
      if (result.utworzono > 0) {
        Logger.log('Zaimportowano ' + result.utworzono + ' umów');
      }
    } else {
      Logger.log('Import nie powiódł się: ' + status + ' - ' + body);
    }
  } catch (e) {
    Logger.log('Błąd importu: ' + e.toString());
  }
}

function onEdit(e) {
  if (!e || !e.range) return;

  var sheet = e.range.getSheet();
  if (sheet.getName() !== 'Nowe umowy') return;

  var col = e.range.getColumn();
  if (col > 12) return;

  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'importNewContracts' &&
        triggers[i].getTriggerSource() === ScriptApp.TriggerSource.CLOCK) {
      return;
    }
  }

  ScriptApp.newTrigger('importNewContracts')
    .timeBased()
    .after(30 * 1000)
    .create();
}
```

4. Kliknij **Zapisz** (ikona dyskietki lub Ctrl+S)
5. Nadaj projektowi nazwę: `CT Media Import`

### Ustaw trigger czasowy (jako backup):

6. W lewym panelu Apps Script kliknij ikonę **zegara** (Triggery)
7. Kliknij **"+ Dodaj trigger"**:
   - Funkcja: `importNewContracts`
   - Źródło: **Oparty na czasie**
   - Typ: **Minutowy**
   - Interwał: **Co 5 minut**
   - Kliknij **Zapisz**
8. Google poprosi o autoryzację — zatwierdź dostęp

> Teraz system będzie automatycznie sprawdzał arkusz co 5 minut ORAZ 30 sekund po każdej edycji w zakładce "Nowe umowy".

---

<a id="krok-5"></a>
## Krok 5: Supabase — konfiguracja bazy (robimy my)

To robimy my (zespół techniczny) po otrzymaniu danych z Kroków 1-3:

- Uruchomimy migrację SQL (dodanie pola `client_phone`)
- Utworzymy bucket `contracts` w Supabase Storage (na pliki umów i podpisy)
- Dodamy szablon umowy do bazy
- Ustawimy klucze Google w środowisku Vercel
- Zrobimy test całego flow

---

<a id="krok-6"></a>
## Krok 6: WhatsApp Business API (OPCJONALNE)

> **Ten krok nie jest wymagany do działania systemu.** Bez WhatsApp system działa w pełni — linki do umów są dostępne w panelu admina. Patrz: [Wariant bez WhatsApp](#wariant-bez-whatsapp).

Jeśli chcesz automatyczne powiadomienia WhatsApp (link do przeglądu, link do podpisu):

1. Załóż konto na https://business.facebook.com (jeśli nie masz)
2. Zweryfikuj firmę (Meta wymaga dokumentów — może trwać kilka dni)
3. Wejdź na https://developers.facebook.com → utwórz aplikację → typ **Business**
4. Dodaj produkt **WhatsApp**
5. Zarejestruj numer telefonu firmowego
6. **Wyślij nam:**
   - **WhatsApp Token** (z Meta Developer Dashboard)
   - **Phone Number ID** (ID numeru telefonu)
   - **Verify Token** (dowolny ciąg znaków, np. `ctmedia2026`)
7. My ustawimy webhook URL: `https://lukasmedia.vercel.app/api/webhook/whatsapp`

---

<a id="podsumowanie"></a>
## Podsumowanie — co wysłać

### Wymagane (Google):

| # | Co | Skąd | Przykład |
|---|---|------|---------|
| 1 | **Plik JSON** (klucz service account) | Krok 1, punkt 12 | Plik `.json` pobrany z Google Cloud |
| 2 | **ID arkusza Google Sheets** | Krok 2, punkt 4 | `1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms` |
| 3 | **ID kalendarza Google** | Krok 3, punkt 4 | `abc123@group.calendar.google.com` |

### Opcjonalne (WhatsApp):

| # | Co | Skąd |
|---|---|------|
| 4 | WhatsApp Token | Meta Developer Dashboard |
| 5 | Phone Number ID | Meta Developer Dashboard |
| 6 | Verify Token | Dowolny ciąg znaków |

### Klient robi sam:

| # | Co | Instrukcja |
|---|---|-----------|
| 7 | Utworzenie zakładki "Nowe umowy" z nagłówkami | Krok 2, punkt 5-7 |
| 8 | Zainstalowanie Google Apps Script | Krok 4 (cały) |

---

<a id="flow"></a>
## Jak działa cały flow po skonfigurowaniu

```
HANDLOWIEC                          SYSTEM                              KLIENT
    |                                   |                                   |
    |  1. Wpisuje dane do               |                                   |
    |     Google Sheets                  |                                   |
    |  --------------------------------->|                                   |
    |                                   |                                   |
    |                  2. Auto-import    |                                   |
    |                     (Apps Script)  |                                   |
    |                     Tworzy umowę   |                                   |
    |                     (status: draft)|                                   |
    |                                   |                                   |
    |  3. WhatsApp: "Nowa umowa,        |                                   |
    |     link do przeglądu"            |                                   |
    |  <---------------------------------|                                   |
    |                                   |                                   |
    |  4. Otwiera link, sprawdza,       |                                   |
    |     edytuje jeśli trzeba          |                                   |
    |                                   |                                   |
    |  5. Klika "Zatwierdź"             |                                   |
    |  --------------------------------->|                                   |
    |                                   |                                   |
    |                  6. Status: sent   |                                   |
    |                     Generuje link  |                                   |
    |                     do podpisu     |                                   |
    |                                   |                                   |
    |  7. WhatsApp: "Link do            |  8. WhatsApp: "Umowa gotowa       |
    |     podpisu dla klienta"          |     do podpisu, link"             |
    |  <---------------------------------|  -------------------------------->|
    |                                   |                                   |
    |                                   |  9. Klient otwiera link           |
    |                                   |     - czyta umowę (scroll)        |
    |                                   |     - zaznacza checkboxy          |
    |                                   |     - składa podpis               |
    |                                   |  <---------------------------------|
    |                                   |                                   |
    |                 10. Status: signed |                                   |
    |                     Zapisuje podpis|                                   |
    |                     Google Calendar|                                   |
    |                     -> nowy event  |                                   |
    |                     Google Sheets  |                                   |
    |                     -> status OK   |                                   |
    |                                   |                                   |
    | 11. WhatsApp: "Klient podpisał!"  |                                   |
    |  <---------------------------------|                                   |
```

---

<a id="wariant-bez-whatsapp"></a>
## Wariant bez WhatsApp

Jeśli nie chcesz konfigurować WhatsApp Business API, system działa w pełni bez niego. Jedyna różnica — linki nie są wysyłane automatycznie na WhatsApp, ale są dostępne w panelu.

### Jak to działa bez WhatsApp:

| Krok | Z WhatsApp | Bez WhatsApp |
|------|-----------|--------------|
| Handlowiec wpisuje dane do Sheets | Tak samo | Tak samo |
| System tworzy umowę | Tak samo | Tak samo |
| Handlowiec dostaje link do przeglądu | WhatsApp automatycznie | Wchodzi na **panel admina** → Umowy → klika "Podgląd" |
| Handlowiec zatwierdza | Tak samo (strona przeglądu) | Tak samo |
| Klient dostaje link do podpisu | WhatsApp automatycznie | Handlowiec **kopiuje link** z panelu i sam wysyła klientowi (mailem, SMSem, ręcznie na WhatsApp) |
| Klient podpisuje | Tak samo | Tak samo |
| Calendar + Sheets się aktualizują | Tak samo | Tak samo |

### Dostęp do panelu:

- **Admin:** https://lukasmedia.vercel.app/login → hasło administratora
- **Handlowiec:** https://lukasmedia.vercel.app/login → zakładka "Handlowiec" → numer telefonu

W panelu admina:
- **Umowy** — lista wszystkich umów z linkami do przeglądu
- **Rezerwacje** — lista rezerwacji
- **Handlowcy** — zarządzanie handlowcami
- **Import z Sheets** — ręczny przycisk importu (backup jeśli auto-import nie zadziała)

### Podsumowanie wariantu bez WhatsApp:

Potrzebne tylko **3 rzeczy od klienta** (Google) + **2 rzeczy do zrobienia w arkuszu** (zakładka + skrypt):
1. Plik JSON (klucz service account)
2. ID arkusza Google Sheets
3. ID kalendarza Google
4. Zakładka "Nowe umowy" z nagłówkami (Krok 2)
5. Google Apps Script (Krok 4)

Wszystko inne robimy my.

---

*W razie pytań: kontakt z zespołem technicznym.*
