// Centralized Polish strings for the application.
// Usage: import { t } from '@/lib/i18n';

export const t = {
  // --- Errors ---
  'error.internal': 'Wewnętrzny błąd serwera',
  'error.connection': 'Błąd połączenia z serwerem',
  'error.fetchFailed': 'Nie udało się pobrać danych',
  'error.accessDenied': 'Brak dostępu',

  // Auth
  'error.auth.rateLimited': 'Zbyt wiele prób logowania. Spróbuj ponownie później.',
  'error.auth.invalidPassword': 'Nieprawidłowe hasło',
  'error.auth.invalidPhone': 'Nieprawidłowy numer telefonu',
  'error.auth.phoneNotFound': 'Nie znaleziono handlowca z tym numerem',
  'error.auth.invalidLoginType': 'Nieprawidłowy typ logowania',
  'error.auth.loginFailed': 'Błąd logowania',

  // Contracts
  'error.contracts.notFound': 'Nie znaleziono umowy',
  'error.contracts.fetchFailed': 'Nie udało się pobrać umów',
  'error.contracts.createFailed': 'Wewnętrzny błąd serwera',
  'error.contracts.updateFailed': 'Nie udało się zaktualizować umowy',
  'error.contracts.invalidId': 'Nieprawidłowy format ID umowy',
  'error.contracts.editDenied': 'Brak uprawnień do edycji tej umowy',
  'error.contracts.cancelDenied': 'Brak uprawnień do anulowania tej umowy',
  'error.contracts.cannotCancelSigned': 'Nie można anulować podpisanej umowy',
  'error.contracts.cancelFailed': 'Nie udało się anulować umowy',
  'error.contracts.approveFailed': 'Nie udało się zatwierdzić umowy',
  'error.contracts.alreadyProcessed': 'Umowa została już przetworzona przez innego użytkownika',
  'error.contracts.signFailed': 'Nie udało się podpisać umowy',
  'error.contracts.alreadySignedOrCancelled': 'Umowa została już podpisana lub anulowana',
  'error.contracts.notReadyToSign': 'Ta umowa nie jest gotowa do podpisu.',

  // Reservations
  'error.reservations.fetchFailed': 'Nie udało się pobrać rezerwacji',
  'error.reservations.idRequired': 'ID rezerwacji jest wymagane',
  'error.reservations.invalidId': 'Nieprawidłowy format ID rezerwacji',

  // Salespeople
  'error.salespeople.fetchFailed': 'Nie udało się pobrać handlowców',
  'error.salespeople.notFound': 'Nie znaleziono handlowca',
  'error.salespeople.phoneExists': 'Handlowiec z tym numerem telefonu już istnieje',
  'error.salespeople.createFailed': 'Nie udało się dodać handlowca',
  'error.salespeople.updateFailed': 'Nie udało się zaktualizować handlowca',
  'error.salespeople.deleteFailed': 'Nie udało się usunąć handlowca',

  // Validation
  'error.validation.invalidId': 'Nieprawidłowe ID',
  'error.validation.nameRequired': 'Imię nie może być puste',
  'error.validation.invalidPhone': 'Nieprawidłowy numer telefonu',
  'error.validation.noData': 'Brak danych do aktualizacji',
  'error.validation.invalidDate': 'Nieprawidłowy format daty',

  // Calendar
  'error.calendar.paramsRequired': 'Parametry time_min i time_max są wymagane',
  'error.calendar.fetchFailed': 'Nie udało się pobrać wydarzeń kalendarza',
  'error.calendar.requiredFields': 'Wymagane pola: summary, startDate, endDate',
  'error.calendar.createFailed': 'Nie udało się utworzyć wydarzenia w kalendarzu',
  'error.calendar.eventIdRequired': 'Parametr event_id jest wymagany',
  'error.calendar.deleteFailed': 'Nie udało się usunąć wydarzenia z kalendarza',

  // Products
  'error.products.loadFailed': 'Nie udało się załadować produktów',
  'error.products.categoriesFailed': 'Nie udało się załadować kategorii',

  // Sheets
  'error.sheets.missingFields': 'błąd: brakujące pola',
  'error.sheets.importFailed': 'Import nie powiódł się',

  // Save/approve UI errors
  'error.saveFailed': 'Nie udało się zapisać zmian. Spróbuj ponownie.',
  'error.approveFailed': 'Nie udało się zatwierdzić umowy. Spróbuj ponownie.',
  'error.signingFailed': 'Wystąpił błąd podczas podpisywania. Spróbuj ponownie.',
  'error.addFailed': 'Błąd dodawania',
  'error.deleteFailed': 'Błąd usuwania',

  // --- Statuses ---
  'status.draft': 'Szkic',
  'status.sent': 'Wysłana',
  'status.signed': 'Podpisana',
  'status.cancelled': 'Anulowana',
  'status.active': 'Aktywna',
  'status.all': 'Wszystkie',
  'status.synchronized': 'Zsynchronizowana',

  // --- Loading ---
  'loading.generic': 'Ładowanie...',
  'loading.data': 'Ładowanie danych...',
  'loading.contract': 'Ładowanie umowy...',
  'loading.savingSignature': 'Zapisywanie podpisu...',

  // --- Page titles ---
  'page.dashboard': 'Dashboard',
  'page.contracts': 'Umowy',
  'page.reservations': 'Rezerwacje',
  'page.salespeople': 'Handlowcy',
  'page.myPanel': 'Mój panel',
  'page.myContracts': 'Moje umowy',
  'page.myReservations': 'Moje rezerwacje',
  'page.contractReview': 'Podgląd umowy',
  'page.contractSigning': 'Podpisywanie umowy',

  // --- Navigation ---
  'nav.dashboard': 'Dashboard',
  'nav.contracts': 'Umowy',
  'nav.reservations': 'Rezerwacje',
  'nav.salespeople': 'Handlowcy',
  'nav.myContracts': 'Moje umowy',
  'nav.myReservations': 'Moje rezerwacje',

  // --- Buttons ---
  'button.login': 'Zaloguj się',
  'button.loggingIn': 'Logowanie...',
  'button.logout': 'Wyloguj się',
  'button.save': 'Zapisz',
  'button.saving': 'Zapisywanie...',
  'button.cancel': 'Anuluj',
  'button.delete': 'Usuń',
  'button.edit': 'Edytuj',
  'button.add': 'Dodaj',
  'button.close': 'Zamknij',
  'button.back': 'Wstecz',
  'button.next': 'Dalej',
  'button.preview': 'Podgląd',
  'button.clear': 'Wyczyść',
  'button.copyLink': 'Skopiuj link',
  'button.collapse': 'Zwiń',
  'button.expand': 'Rozwiń',
  'button.addItem': '+ Dodaj pozycję',
  'button.addFromCatalog': '+ Dodaj z katalogu',
  'button.addSalesperson': '+ Dodaj handlowca',
  'button.approving': 'Zatwierdzanie...',
  'button.approveAndSend': 'Zatwierdź i wyślij do klienta',
  'button.rejectContract': 'Odrzuć umowę',
  'button.saveAndRegenerate': 'Zapisz zmiany i regeneruj',
  'button.signContract': 'Podpisz umowę',
  'button.goToSignature': 'Przejdź do podpisu',
  'button.scrollToEnd': 'Przewiń do końca dokumentu',
  'button.importFromSheets': 'Import z Sheets',
  'button.importing': 'Importowanie...',
  'button.backToHome': 'Powrót na stronę główną',

  // --- Labels ---
  'label.status': 'Status',
  'label.salesperson': 'Handlowiec',
  'label.dateFrom': 'Data od',
  'label.dateTo': 'Data do',
  'label.client': 'Klient',
  'label.password': 'Hasło',
  'label.phone': 'Numer telefonu',
  'label.clientName': 'Nazwa firmy klienta',
  'label.clientAddress': 'Adres klienta',
  'label.clientNip': 'NIP klienta',
  'label.clientDesignation': 'Oznaczenie klienta',
  'label.clientPhone': 'Telefon klienta',
  'label.eventName': 'Nazwa wydarzenia',
  'label.dateStart': 'Data rozpoczęcia',
  'label.dateEnd': 'Data zakończenia',
  'label.timeStart': 'Godzina rozpoczęcia',
  'label.timeEnd': 'Godzina zakończenia',
  'label.deliveryAddress': 'Adres dostawy',
  'label.offerValidUntil': 'Oferta ważna do',
  'label.category': 'Kategoria',
  'label.quantity': 'Ilość',
  'label.days': 'Dni',
  'label.unitPrice': 'Cena jedn.',
  'label.total': 'Suma',
  'label.equipmentValue': 'Wartość sprzętu (zł)',
  'label.equipmentWeight': 'Waga (kg)',
  'label.netRental': 'Netto wynajem',
  'label.netSales': 'Netto sprzedaż',
  'label.serviceFees': 'Opłaty serwisowe',
  'label.netTotal': 'Netto łącznie',
  'label.taxRate': 'Podatek (23%)',
  'label.grossTotal': 'Brutto łącznie (zł)',

  // --- Roles ---
  'role.admin': 'Administrator',
  'role.sales': 'Handlowiec',

  // --- Placeholders ---
  'placeholder.optional': 'Opcjonalnie',
  'placeholder.searchClient': 'Szukaj klienta...',
  'placeholder.search': 'Szukaj...',
  'placeholder.adminPassword': 'Wpisz hasło administratora',
  'placeholder.phoneExample': 'np. 48500123456',
  'placeholder.itemName': 'Nazwa elementu',
  'placeholder.name': 'Imię i nazwisko',
  'placeholder.phone': 'Numer telefonu',

  // --- Table headers ---
  'table.client': 'Klient',
  'table.event': 'Wydarzenie',
  'table.status': 'Status',
  'table.salesperson': 'Handlowiec',
  'table.amount': 'Kwota',
  'table.date': 'Data',
  'table.time': 'Godzina',
  'table.description': 'Opis',
  'table.actions': 'Akcje',
  'table.calendar': 'Kalendarz',
  'table.name': 'Imię i nazwisko',
  'table.phone': 'Telefon',

  // --- Messages ---
  'message.contractApproved': 'Umowa zatwierdzona!',
  'message.contractSigned': 'Umowa podpisana!',
  'message.contractRejected': 'Umowa została odrzucona',
  'message.signLinkLabel': 'Link do podpisu dla klienta:',
  'message.signingConfirmation': 'Dziękujemy za podpisanie umowy. Kopia zostanie wysłana na podany adres.',
  'message.noContracts': 'Brak umów do wyświetlenia',
  'message.noReservations': 'Brak rezerwacji do wyświetlenia',
  'message.noProducts': 'Brak produktów',
  'message.documentFullyRead': 'Przeczytano całość dokumentu',
  'message.scrollToContinue': 'Przewiń do końca, aby kontynuować',
  'message.allSalespeople': 'Wszyscy',

  // --- Sections ---
  'section.editContract': 'Edycja umowy najmu',
  'section.client': 'Klient',
  'section.event': 'Wydarzenie',
  'section.items': 'Pozycje cennika',
  'section.pricingSummary': 'Podsumowanie cenowe',
  'section.productCatalog': 'Katalog produktów',
  'section.newSalesperson': 'Nowy handlowiec',
  'section.recentContracts': 'Ostatnie umowy',
  'section.consent': 'Zgody',
  'section.signature': 'Podpis',
  'section.allCategories': 'Wszystkie kategorie',

  // --- Stats ---
  'stat.allContracts': 'Wszystkie umowy',
  'stat.myContracts': 'Moje umowy',
  'stat.drafts': 'Szkice',
  'stat.sent': 'Wysłane',
  'stat.signed': 'Podpisane',

  // --- Confirmations ---
  'confirm.rejectContract': 'Czy na pewno chcesz odrzucić tę umowę?',
  'confirm.deleteSalesperson': 'Czy na pewno chcesz usunąć tego handlowca?',

  // --- Consent ---
  'consent.terms': 'Akceptuję warunki umowy przedstawionej powyżej',
  'consent.data': 'Potwierdzam poprawność moich danych osobowych zawartych w umowie',

  // --- Sign flow ---
  'sign.drawInstructions': 'Narysuj swój podpis w polu poniżej',
  'sign.drawBeforeSubmit': 'Narysuj podpis przed zatwierdzeniem',

  // --- Actions ---
  'action.loadMore': 'Pokaż więcej',

  // --- Types ---
  'type.rental': 'Najem',
  'type.sale': 'Sprzedaż',
} as const;

export type TranslationKey = keyof typeof t;
