# Pergamena del giocatore

La scheda del personaggio per i giocatori, sul telefono. Ha la stessa grafica del
**Grimorio del Master**, identica, e usa le sue stesse regole: classi, razze, incantesimi,
equipaggiamento e scheda 5e. Funziona offline e salva le schede sul telefono.

## Schermate
- **Menu**: cartelli di legno come nel Grimorio, con il personaggio in uso. Toccandolo si cambia personaggio, se ne crea uno nuovo o si importa da file.
- **Gioco**: punti ferita con danno e cura (i PF temporanei si consumano per primi), CA, velocità, ispirazione, tiri contro morte a 0 PF, iniziativa, tiri salvezza e prove di abilità con vantaggio o svantaggio, condizioni con la loro spiegazione, concentrazione, attacchi, slot e risorse, incantesimi con "Lancia" (consuma lo slot), abilità con i tiri letti dal testo, riposo breve, riposo lungo e dadi vita.
- **Scheda**: la scheda completa del Grimorio, per il personaggio in uso.
- **Ricerca**: incantesimi e oggetti del Grimorio, da aggiungere alla scheda.
- **Appunti** e **Dadi** (con i dadi 3D) come nel Grimorio.
- **Impostazioni**: importa un personaggio o tutto il party da un backup del Grimorio, esporta il personaggio o tutti i dati.

## Passare le schede senza file
Il pulsante **Invia** (nella Scheda e in "I tuoi personaggi") mette tutta la scheda dentro un link,
compressa (`…#pg1=<scheda>`), e apre il menu Condividi: WhatsApp, Telegram, Quick Share, email.
- **Al master**: il link apre il Grimorio, che aggiunge o aggiorna il personaggio nel party.
  Il Grimorio deve avere il codice di `strumenti/per-il-grimorio.js`.
- **A un altro telefono**: chi ha l'APK tocca il link e la scheda entra direttamente nell'app; senza APK
  si apre la Pergamena web. Perché Android apra l'app senza passare dal browser serve il file
  `strumenti/assetlinks.json` pubblicato come `https://wolve666.github.io/.well-known/assetlinks.json`
  (repository pubblico `wolve666.github.io` con GitHub Pages attivo).
- Nell'APK si può anche tenere premuto il messaggio in WhatsApp → Condividi → **Pergamena**, oppure aprire
  con la Pergamena un file di scheda ricevuto come allegato.
- **Incolla**: per un link copiato da qualunque parte.

Il link alla Pergamena funziona quando GitHub Pages è attivo (vedi in fondo).

## Come è fatta
- `index.html`, `css/pergamena.css`, `js/pergamena.js`: le parti solo del giocatore.
- `css/grimorio.css`, `js/grimorio.js`: grafica e codice del Grimorio, copiati con
  `python3 strumenti/aggiorna-base.py`. Non si modificano a mano: quando il Grimorio cambia
  si rilancia lo script e la Pergamena prende le stesse novità. Le poche modifiche applicate
  sono elencate nello script.
- `js/lib/three.min.js` e `fonts/`: dadi 3D e caratteri inclusi, così l'app funziona anche senza rete.
- Le schede si salvano nel browser (localStorage, chiave `pergamena-giocatore-v1`) nello stesso
  formato del Grimorio, quindi un file esportato si apre in tutte e due le app.

Provarla sul computer: `python3 -m http.server` nella cartella e apri `http://localhost:8000`.

## App Android (APK)
La cartella `android/` contiene un'app che apre la Pergamena a tutto schermo, senza browser.
Ogni modifica pubblicata su GitHub costruisce l'APK da sola (`.github/workflows/apk.yml`):
- dal ramo principale (`main`) l'APK finisce nelle **Releases** del repository: il link da dare ai giocatori è
  `https://github.com/wolve666/Pergamena-del-giocatore/releases/latest`;
- da qualunque ramo si scarica da **Actions → APK Android → l'ultima esecuzione → Artifacts**.

Per installarlo: apri il file `.apk` sul telefono e consenti l'installazione da quella fonte quando Android lo chiede.
Una nuova versione si installa sopra la precedente e le schede restano. Per far uscire una
nuova versione basta aumentare il numero in `version.json`.

Dalla 0.2.0 gli aggiornamenti si scaricano **dentro l'app** (`js/aggiorna.js`, identico nel Grimorio):
l'app confronta l'impronta git di ogni file con quella installata e scarica solo i file cambiati
(nell'APK finiscono nella memoria dell'app e hanno la precedenza su quelli inclusi). Serve un APK nuovo
solo quando cambia la parte Android: in quel caso si alza `GUSCIO` in `MainActivity.java` e `"guscio"`
in `version.json`, e l'app propone di scaricare l'APK.

L'APK è firmato con una chiave di prova inclusa nel repository (`android/firma/`), che va bene
per distribuirlo agli amici. Per pubblicarlo sul Play Store serve una chiave privata, da tenere fuori dal repository.

## Versione web
Si può pubblicare anche su GitHub Pages (Settings → Pages → ramo `main`, cartella principale):
l'app si apre da `https://wolve666.github.io/Pergamena-del-giocatore/` e si installa dal browser.
