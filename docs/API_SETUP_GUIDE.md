# LukasMedia — Konfiguracja API (Instrukcja krok po kroku)

System wymaga podłączenia 3 zewnętrznych usług. Poniżej znajduje się instrukcja konfiguracji każdej z nich.

---

## 1. WhatsApp Cloud API (Meta)

WhatsApp służy do automatycznej komunikacji z handlowcami — wysyłanie powiadomień o umowach, rezerwacjach, itp.

### Co potrzebujemy od Ciebie:
| Wartość | Opis |
|---|---|
| **WHATSAPP_TOKEN** | Token dostępu do API (Permanent Token) |
| **WHATSAPP_PHONE_ID** | ID numeru telefonu WhatsApp Business |
| **WHATSAPP_VERIFY_TOKEN** | Dowolny tekst do weryfikacji webhooka (np. `lukasmedia2026`) |

### Instrukcja krok po kroku:

#### Krok 1: Utwórz konto Meta Business
1. Wejdź na https://business.facebook.com/
2. Kliknij **Utwórz konto** (jeśli jeszcze nie masz)
3. Podaj nazwę firmy, dane kontaktowe

#### Krok 2: Utwórz aplikację Meta Developer
1. Wejdź na https://developers.facebook.com/
2. Kliknij **Moje aplikacje** → **Utwórz aplikację**
3. Wybierz typ: **Firma** (Business)
4. Podaj nazwę aplikacji (np. `LukasMedia`)
5. Wybierz konto Business utworzone w kroku 1

#### Krok 3: Dodaj produkt WhatsApp
1. W panelu aplikacji kliknij **Dodaj produkt** na stronie głównej
2. Znajdź **WhatsApp** i kliknij **Konfiguruj**
3. Wybierz swoje konto Business

#### Krok 4: Pobierz Phone Number ID
1. W menu bocznym: **WhatsApp** → **Konfiguracja API**
2. W sekcji **Od** zobaczysz numer testowy i jego **Phone Number ID**
3. Skopiuj **Phone Number ID** — to jest wartość `WHATSAPP_PHONE_ID`

> Aby użyć własnego numeru telefonu (nie testowego): **WhatsApp** → **Konfiguracja** → **Dodaj numer telefonu** i przejdź proces weryfikacji.

#### Krok 5: Wygeneruj Permanent Token
1. Wejdź na https://developers.facebook.com/tools/explorer/
2. Wybierz swoją aplikację z listy
3. Kliknij **Generate Access Token**
4. Zaznacz uprawnienia: `whatsapp_business_messaging`, `whatsapp_business_management`
5. Skopiuj wygenerowany token

> **Ważne:** Token z Graph API Explorera wygasa po ~1 godzinie. Aby uzyskać **Permanent Token**:
> 1. Wejdź w **Ustawienia aplikacji** → **Podstawowe**
> 2. Skopiuj **App Secret**
> 3. W terminalu wykonaj:
> ```
> curl -X GET "https://graph.facebook.com/v18.0/oauth/access_token?grant_type=fb_exchange_token&client_id=APP_ID&client_secret=APP_SECRET&fb_exchange_token=SHORT_LIVED_TOKEN"
> ```
> 4. Odpowiedź zawiera `access_token` — to jest Twój **WHATSAPP_TOKEN**

Alternatywnie: W panelu Meta → **Ustawienia Business** → **Użytkownicy systemowi** → utwórz użytkownika systemowego → wygeneruj token z uprawnieniami `whatsapp_business_messaging`.

#### Krok 6: Skonfiguruj Webhook
1. W panelu aplikacji: **WhatsApp** → **Konfiguracja**
2. W sekcji **Webhook** kliknij **Edytuj**
3. Podaj:
   - **URL callback:** `https://lukasmedia.vercel.app/api/webhook/whatsapp`
   - **Token weryfikacji:** dowolny tekst (np. `lukasmedia2026`) — ten sam, który podasz jako `WHATSAPP_VERIFY_TOKEN`
4. Kliknij **Weryfikuj i zapisz**
5. W sekcji **Pola Webhook** zasubskrybuj: `messages`

---

## 2. Google Calendar API

Kalendarz Google służy do automatycznego tworzenia wydarzeń z rezerwacji i podpisanych umów.

### Co potrzebujemy od Ciebie:
| Wartość | Opis |
|---|---|
| **GOOGLE_SERVICE_ACCOUNT_KEY** | JSON z kluczem konta usługowego (service account) |
| **GOOGLE_CALENDAR_ID** | ID kalendarza Google (np. `abc123@group.calendar.google.com`) |

### Instrukcja krok po kroku:

#### Krok 1: Utwórz projekt Google Cloud
1. Wejdź na https://console.cloud.google.com/
2. Kliknij **Wybierz projekt** (u góry) → **Nowy projekt**
3. Nazwa: `LukasMedia` → kliknij **Utwórz**
4. Poczekaj aż projekt się utworzy, a potem go wybierz

#### Krok 2: Włącz API
1. W menu bocznym: **API i usługi** → **Biblioteka**
2. Wyszukaj **Google Calendar API** → kliknij → **Włącz**
3. Wyszukaj **Google Sheets API** → kliknij → **Włącz** (potrzebne w następnej sekcji)

#### Krok 3: Utwórz konto usługowe (Service Account)
1. W menu bocznym: **API i usługi** → **Dane logowania**
2. Kliknij **Utwórz dane logowania** → **Konto usługowe**
3. Podaj nazwę: `lukasmedia-api`
4. Kliknij **Utwórz i kontynuuj** → **Gotowe**

#### Krok 4: Pobierz klucz JSON
1. Na liście kont usługowych kliknij na `lukasmedia-api`
2. Zakładka **Klucze** → **Dodaj klucz** → **Utwórz nowy klucz**
3. Format: **JSON** → **Utwórz**
4. Plik JSON zostanie pobrany automatycznie
5. **Zawartość tego pliku to wartość `GOOGLE_SERVICE_ACCOUNT_KEY`** — wklej cały JSON

> Plik wygląda mniej więcej tak:
> ```json
> {
>   "type": "service_account",
>   "project_id": "lukasmedia",
>   "private_key_id": "abc123...",
>   "private_key": "-----BEGIN PRIVATE KEY-----\n...",
>   "client_email": "lukasmedia-api@lukasmedia.iam.gserviceaccount.com",
>   ...
> }
> ```

#### Krok 5: Utwórz kalendarz i udostępnij go
1. Wejdź na https://calendar.google.com/
2. Po lewej stronie: **Inne kalendarze** → kliknij **+** → **Utwórz nowy kalendarz**
3. Nazwa: `LukasMedia Rezerwacje` → **Utwórz kalendarz**
4. Kliknij na nowy kalendarz → **Ustawienia i udostępnianie**
5. Sekcja **Udostępnianie konkretnym osobom lub grupom** → **Dodaj osoby i grupy**
6. Wklej adres email konta usługowego (z pliku JSON, pole `client_email`, np. `lukasmedia-api@lukasmedia.iam.gserviceaccount.com`)
7. Uprawnienia: **Wprowadzanie zmian w wydarzeniach** → **Wyślij**
8. Przewiń do sekcji **Integracja kalendarza** → skopiuj **Identyfikator kalendarza** — to jest wartość `GOOGLE_CALENDAR_ID`

> ID kalendarza wygląda tak: `a1b2c3d4e5@group.calendar.google.com`

---

## 3. Google Sheets API

Google Sheets służy jako rejestr umów — automatycznie loguje tworzenie, zatwierdzanie i podpisywanie umów.

### Co potrzebujemy od Ciebie:
| Wartość | Opis |
|---|---|
| **GOOGLE_SHEETS_SPREADSHEET_ID** | ID arkusza Google Sheets |

> **Uwaga:** Google Sheets korzysta z tego samego konta usługowego co Calendar (krok 2, sekcja powyżej). Nie trzeba tworzyć nowego.

### Instrukcja krok po kroku:

#### Krok 1: Utwórz arkusz
1. Wejdź na https://sheets.google.com/
2. Kliknij **Pusty arkusz** (nowy)
3. Nadaj nazwę: `LukasMedia - Rejestr Umów`

#### Krok 2: Dodaj nagłówki kolumn
W pierwszym wierszu (A1:N1) wpisz te nagłówki:

| A | B | C | D | E | F | G | H | I | J | K | L | M | N |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ID | Klient | Produkt | Kwota | Data od | Data do | Adres | NIP | Handlowiec | Status | Link review | Link podpisu | Utworzono | Podpisano |

#### Krok 3: Udostępnij arkusz kontu usługowemu
1. Kliknij **Udostępnij** (prawy górny róg)
2. Wklej adres email konta usługowego (np. `lukasmedia-api@lukasmedia.iam.gserviceaccount.com`)
3. Uprawnienia: **Edytujący** → **Wyślij**

#### Krok 4: Skopiuj ID arkusza
1. Spójrz na URL arkusza w przeglądarce:
   ```
   https://docs.google.com/spreadsheets/d/1aBcDeFgHiJkLmNoPqRsTuVwXyZ/edit
   ```
2. Fragment pomiędzy `/d/` a `/edit` to **GOOGLE_SHEETS_SPREADSHEET_ID**
3. W tym przykładzie: `1aBcDeFgHiJkLmNoPqRsTuVwXyZ`

---

## Podsumowanie — co przekazać

Po wykonaniu powyższych kroków, przekaż nam te wartości:

```
# WhatsApp
WHATSAPP_TOKEN=<token z Meta>
WHATSAPP_PHONE_ID=<Phone Number ID>
WHATSAPP_VERIFY_TOKEN=<dowolny tekst, np. lukasmedia2026>

# Google (jeden plik JSON dla obu usług)
GOOGLE_SERVICE_ACCOUNT_KEY=<cała zawartość pliku JSON konta usługowego>
GOOGLE_CALENDAR_ID=<ID kalendarza, np. abc123@group.calendar.google.com>
GOOGLE_SHEETS_SPREADSHEET_ID=<ID arkusza z URL-a>
```

> **Bezpieczeństwo:** Te dane są poufne. Przekaż je bezpiecznie (np. osobiście, przez szyfrowany komunikator). Nigdy nie wysyłaj ich mailem ani nie umieszczaj w publicznych repozytoriach.
