# Stanza dei giocatori nel Grimorio

Il Grimorio apre la stanza, la Pergamena entra con il codice di 4 lettere.

Da copiare nel repo del Grimorio:

- `js/lib/peerjs.min.js` (da questo repo, `js/lib/peerjs.min.js`)
- `js/stanza.js` (da questo repo, `js/stanza.js`, identico nelle tre app)
- `js/stanza-grimorio.js` (questa cartella)

e in fondo a `index.html`, subito prima di `</body>`:

```html
<script src="js/lib/peerjs.min.js"></script>
<script src="js/stanza.js"></script>
<script src="js/stanza-grimorio.js"></script>
```

Il codice del Grimorio non cambia: il file si aggancia a `r()`, `vPcs()` e `vCombat()`.
Nel Party compare la scheda "Stanza dei giocatori": Apri la stanza → codice → i giocatori entrano,
la loro scheda arriva nel Party, "Avvia la partita" li porta nel Combattimento, e i telefoni ricevono
la mappa del Grimorio (ostacoli e creature, gli invisibili no) a ogni cambiamento. In combattimento
il giocatore si muove solo nel suo turno.
