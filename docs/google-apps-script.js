/**
 * Google Apps Script — automatyczny import umów z arkusza "Nowe umowy"
 *
 * Instalacja:
 * 1. Otwórz arkusz Google Sheets z zakładką "Nowe umowy"
 * 2. Rozszerzenia > Apps Script
 * 3. Wklej ten kod
 * 4. Ustaw IMPORT_URL na adres swojej aplikacji
 * 5. Dodaj trigger czasowy: importNewContracts, co 5 minut
 *    (Triggery > Dodaj trigger > importNewContracts > Oparty na czasie > Co 5 minut)
 *
 * Alternatywnie: trigger onEdit uruchomi import 30s po edycji arkusza.
 */

const IMPORT_URL = 'https://lukasmedia.vercel.app/api/sheets/import';

function importNewContracts() {
  try {
    const response = UrlFetchApp.fetch(IMPORT_URL, {
      method: 'get',
      muteHttpExceptions: true,
    });

    const status = response.getResponseCode();
    const body = response.getContentText();

    if (status === 200) {
      const result = JSON.parse(body);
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

/**
 * Opcjonalny trigger onEdit — uruchamia import 30s po edycji arkusza "Nowe umowy".
 * Debounce: jeśli trigger już czeka, nie tworzy nowego.
 */
function onEdit(e) {
  if (!e || !e.range) return;

  var sheet = e.range.getSheet();
  if (sheet.getName() !== 'Nowe umowy') return;

  var col = e.range.getColumn();
  if (col > 12) return; // Tylko kolumny wejściowe A-L

  // Sprawdź czy nie ma już oczekującego triggera
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'importNewContracts' &&
        triggers[i].getTriggerSource() === ScriptApp.TriggerSource.CLOCK) {
      return; // Już czeka
    }
  }

  // Utwórz jednorazowy trigger z 30s opóźnieniem
  ScriptApp.newTrigger('importNewContracts')
    .timeBased()
    .after(30 * 1000)
    .create();
}
