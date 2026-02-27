export default function Home() {
  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto py-12 px-4">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            LukasMedia
          </h1>
          <p className="text-lg text-gray-600">
            System Automatyzacji Umow i Rezerwacji
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="bg-white rounded-lg shadow-md p-8">
            <div className="text-3xl mb-4">📝</div>
            <h2 className="text-xl font-semibold mb-3">Umowy</h2>
            <p className="text-gray-600 mb-4">
              Generuj umowy przez WhatsApp bota. Handlowiec podaje dane klienta,
              system generuje umowe z szablonu, klient podpisuje online.
            </p>
            <ul className="text-sm text-gray-500 space-y-2">
              <li>Generowanie umow z szablonow</li>
              <li>Podglad i edycja przed wyslaniem</li>
              <li>Podpis elektroniczny klienta</li>
              <li>Automatyczny zapis do Google Calendar</li>
            </ul>
          </div>

          <div className="bg-white rounded-lg shadow-md p-8">
            <div className="text-3xl mb-4">📅</div>
            <h2 className="text-xl font-semibold mb-3">Rezerwacje</h2>
            <p className="text-gray-600 mb-4">
              Zarzadzaj rezerwacjami przez WhatsApp. Wpisz dane rezerwacji
              tekstem, bot zapisze w Google Calendar.
            </p>
            <ul className="text-sm text-gray-500 space-y-2">
              <li>Szybkie dodawanie rezerwacji</li>
              <li>Edycja po imieniu/nazwisku</li>
              <li>Podglad rezerwacji na dzis/jutro/tydzien</li>
              <li>Synchronizacja z Google Calendar</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 bg-white rounded-lg shadow-md p-8">
          <h2 className="text-xl font-semibold mb-4">Komendy WhatsApp</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <h3 className="font-medium text-gray-800 mb-2">Umowy</h3>
              <div className="space-y-1 text-sm text-gray-600">
                <p><code className="bg-gray-100 px-2 py-0.5 rounded">umowa</code> - Nowa umowa (krok po kroku)</p>
              </div>
            </div>
            <div>
              <h3 className="font-medium text-gray-800 mb-2">Rezerwacje</h3>
              <div className="space-y-1 text-sm text-gray-600">
                <p><code className="bg-gray-100 px-2 py-0.5 rounded">rezerwacja</code> - Nowa rezerwacja</p>
                <p><code className="bg-gray-100 px-2 py-0.5 rounded">edytuj [nazwisko]</code> - Edytuj rezerwacje</p>
                <p><code className="bg-gray-100 px-2 py-0.5 rounded">pokaz [nazwisko]</code> - Pokaz rezerwacje</p>
                <p><code className="bg-gray-100 px-2 py-0.5 rounded">usun [nazwisko] [nr]</code> - Usun rezerwacje</p>
                <p><code className="bg-gray-100 px-2 py-0.5 rounded">dzis</code> / <code className="bg-gray-100 px-2 py-0.5 rounded">jutro</code> / <code className="bg-gray-100 px-2 py-0.5 rounded">tydzien</code> - Pokaz rezerwacje</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
