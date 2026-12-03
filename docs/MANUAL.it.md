<div align="center">

<img src="../public/markasso-logo-icon.svg" width="80" height="80" alt="Markasso logo" />

<h2>Markasso: Manuale utente</h2>

<p>Una lavagna dark-canvas per diagrammi, appunti e disegno a mano libera.<br/>
<a href="https://markasso.it">Apri l'app</a> · <a href="../README.md">Torna al README</a></p>

</div>

---

## Per iniziare

Su una lavagna vuota Markasso ti mostra dove sono le cose: le frecce indicano il menu (in alto a sinistra), la toolbar e il pulsante della sessione live (in alto a destra). Al centro trovi alcuni modi per partire: apri un file, collega un agente AI oppure apri scorciatoie e aiuto (anche con `?`). Se hai salvato una licenza Markasso Cloud, lì compaiono anche le tue lavagne cloud. I suggerimenti non bloccano mai la lavagna: spariscono appena disegni o scegli uno strumento, e tornano quando la lavagna è di nuovo vuota con lo strumento Selezione attivo.

---

## Strumenti

Seleziona uno strumento dalla toolbar o premi la sua scorciatoia da tastiera.

| Strumento   | Tasto | Descrizione |
|-------------|-----|-------------|
| Mano        | `H` o `Spazio` | Sposta la vista (pan) |
| Selezione   | `V` o `1` | Seleziona, sposta, ridimensiona, ruota gli elementi |
| Rettangolo  | `R` o `2` | Disegna rettangoli |
| Rombo       | `D` o `3` | Disegna forme a rombo/diamante |
| Ellisse     | `E` o `4` | Disegna ellissi e cerchi |
| Linea       | `A` / `L` o `5` | Disegna linee rette e linee con punte di freccia |
| Penna       | `P` o `6` | Disegno a mano libera |
| Testo       | `T` o `7` | Aggiungi testo |
| Nota adesiva | `N` | Aggiungi note adesive (disponibile anche dal riquadro comandi) |
| Forma flowchart | `S` | Disegna l'ultimo simbolo flowchart scelto nella Libreria |
| Libreria    | `I` | Apri la Libreria: forme flowchart e icone (vedi sotto) |
| Gomma       | `0` | Cancella elementi cliccando o trascinando sopra di essi |
| Puntatore laser | `K` | Indica le cose con una scia rossa che svanisce (**⋯ Altri strumenti**) |

Non esiste uno strumento curva separato: trascina la maniglia del punto medio di una linea dopo averla tracciata per piegarla in una curva di Bézier quadratica (vedi Modifica dei connettori più sotto).

Premi `Esc` per tornare in qualsiasi momento allo strumento Selezione.

### Modifica dei connettori

Il connettore **Freccia / Linea** ha un pulsante dedicato con la freccia nella toolbar (`5`), fuori dal menu delle forme.

- `A`, `L` e `5` selezionano tutti lo stesso strumento connettore.
- Le punte di freccia sono uno stile delle linee, configurabile dal pannello proprietà.
- Trascina la maniglia di controllo del punto medio dopo averla tracciata per piegare una linea in una curva di Bézier quadratica.
- Le etichette sui connettori curvi ora riservano il proprio spazio lungo la curva effettiva, non lungo la corda diritta.
- **Percorso:** passa un connettore da **Dritto** a **A gomito** (ortogonale) nel pannello proprietà. Vedi Smart Arrow Link più sotto.
- **Stili delle punte:** ogni estremità può avere una punta aperta, un triangolo vuoto o pieno, un rombo vuoto o pieno, oppure un cerchio.

La toolbar è dedicata al disegno. Nelle finestre strette penna, testo, nota e gomma confluiscono progressivamente nel menu **⋯ Altri strumenti**; mano, selezione, forme base e connettore restano visibili. Il menu contiene, in ordine, **Modelli**, **Libreria**, **Importa Mermaid** e **Inserisci immagine**. I Modelli inseriscono un diagramma già raggruppato al centro della vista. I controlli di zoom, minimappa e annulla/ripristina stanno nell’angolo in basso a sinistra.

### Spostare la toolbar

La toolbar parte in alto al centro. **Menu → Preferenze → Barra strumenti: In alto / In basso** la aggancia nell’una o nell’altra banda, al centro (o il più vicino possibile al centro, se menu, minimappa o pannelli aperti occupano lo spazio).

La posizione viene ricordata tra le sessioni e si adatta agli ingombri di menu, minimappa, pannelli e controlli visibili. I suggerimenti seguono la toolbar: sopra quando è in basso, sotto quando è in alto; i menu degli strumenti si aprono verso l’interno dello schermo.

Su desktop l’angolo in basso a destra mostra due piccoli pannelli (si possono nascondere da **Menu → Preferenze**: **Mostra controlli zoom**, **Mostra annulla e ripeti**; **Controlli in basso: Sinistra / Destra** li sposta nell’altro angolo). Il primo contiene la percentuale di zoom corrente e il pulsante della minimappa; accanto ci sono **Annulla** e **Ripristina**. Fai clic sulla percentuale per aprire il menu dello zoom:

| Voce | Scorciatoia |
|------|-------------|
| Aumenta zoom | `Ctrl+Più` / `⌘+` |
| Riduci zoom | `Ctrl+Meno` / `⌘-` |
| Adatta al contenuto | `Shift+1` (oppure `F`) |
| Zoom sulla selezione | `Shift+2` |
| Reimposta zoom | `Shift+0` |

Il pulsante della mappa mostra o nasconde la minimappa (anche con `M`), che si apre in una scheda sopra questi pannelli. Sui dispositivi touch i pannelli non compaiono: annulla/ripristina è nella barra in basso e lo zoom si fa con le dita.

Apri direttamente le Preferenze con **⌘,** su macOS o **Ctrl+,** sugli altri sistemi, anche mentre stai scrivendo.

### Blocco strumento

Il **pulsante a puntina** (icona puntina da disegno) all’inizio della toolbar, **Menu → Preferenze → Blocca strumento** o `Q` controllano cosa succede dopo aver finito di disegnare una forma:

- **Non fissato (predefinito):** lo strumento torna a Selezione e il nuovo elemento viene selezionato: il pannello proprietà si apre automaticamente per poterlo stilizzare subito.
- **Fissato:** lo strumento di disegno resta attivo così puoi posizionare la forma successiva senza riselezionarlo. Utile per disegnare più forme dello stesso tipo di seguito.

> **Nota:** l'icona puntina (blocco strumento) è intenzionalmente diversa dall'icona lucchetto (blocco elemento) per evitare confusione: puntina = mantieni lo strumento attivo, lucchetto = l'elemento non può essere modificato.

---

## Disegno

### Forme (Rettangolo / Ellisse)
Clicca e trascina per disegnare. Tieni premuto `Shift` durante il trascinamento per vincolare a un quadrato o un cerchio.

### Rombo (Diamante)
Clicca e trascina per disegnare una forma a rombo. Tieni premuto `Shift` per vincolare a un rombo equilatero. Supporta riempimento, tratto, opacità e imprecisione come le altre forme.

### Linea / Punte di freccia
Clicca per impostare il punto di partenza, trascina fino al punto finale, rilascia per confermare.
Tieni premuto `Shift` per vincolare l'angolo a incrementi di 45°.

**Collegare linee a forme (Smart Link):** passa con lo strumento linea sopra una forma qualsiasi: appare un'evidenziazione con un anello ciano sul punto del bordo più vicino. Clicca e trascina per iniziare da quel punto. Sposta l'estremità vicino a un'altra forma per collegarla. Il connettore si aggancia al bordo (non al centro) e segue le forme quando si spostano. Se abiliti le punte di freccia, la punta segue la tangente finale della curva.

### Curve
Non esiste uno strumento curva separato. Disegna una linea, poi trascina il punto di controllo (maniglia a diamante) al suo punto medio per piegarla in una curva di Bézier quadratica. Seleziona la curva e trascina una delle tre maniglie per rimodellarla.

### Penna (disegno a mano libera)
Tieni premuto e trascina per disegnare. Il tratto viene smussato automaticamente al rilascio. Lo strumento penna resta attivo dopo ogni tratto così puoi continuare a disegnare senza riselezionarlo. La pressione dello stilo viene registrata quando disponibile.

### Puntatore laser

Scegli **⋯ Altri strumenti → Puntatore laser** o premi `K`, poi trascina: una scia rossa segue il puntatore e svanisce in un secondo, così puoi indicare le cose mentre parli senza disegnare nulla. Non crea elementi, non entra nella cronologia e non si salva. In una sessione live tutti vedono la scia, nel colore di chi la sta usando.

### Gomma
Seleziona lo strumento Gomma (`0`) poi clicca o trascina sopra gli elementi per eliminarli. Viene cancellato per primo l'elemento più in alto sotto il cursore. Gli elementi bloccati vengono saltati. Una scia luminosa segue il cursore come feedback visivo. Gli elementi si evidenziano al passaggio della gomma.

### Testo
Clicca in un punto qualsiasi per posizionare una casella di testo e iniziare a scrivere. Premi `Invio` per confermare, `Esc` per annullare. Fai doppio clic su un testo esistente per modificarlo.

**Formattazione:** con un elemento testo selezionato, il pannello proprietà espone gli interruttori **Grassetto**, **Corsivo**, **Sottolineato** e **Barrato**.

**Modalità codice:** attiva la modalità Codice nel pannello proprietà per creare un blocco monospace con sfondo scuro. Usa `Tab` per l'indentazione e `Shift+Invio` per confermare.

**Allineamento del testo:** imposta l'allineamento a sinistra, al centro o a destra per ogni elemento dal pannello proprietà.

### Note adesive

Scegli la **nota adesiva** dalla toolbar (o da **⋯ Altri strumenti** nelle finestre strette), oppure premi `N`, poi fai clic sulla lavagna. Lo sfondo giallo compare subito mentre scrivi, con 12 px di spazio interno. La nota mantiene la sua larghezza, manda a capo il testo e cresce in altezza quando serve. `Invio` aggiunge una riga; clic fuori dalla nota o `Esc` conferma il testo. Fai doppio clic per modificarla di nuovo. Una nota lasciata vuota viene rimossa.

### Etichette sulle forme
Fai doppio clic su un rettangolo o un'ellisse per aggiungere un'etichetta di testo al suo interno. L'etichetta viene ritagliata ai confini della forma.

### Etichette sui connettori
Fai doppio clic su una linea con punte di freccia per aggiungere un'etichetta lungo il suo percorso. Sui connettori curvi, lo spazio vuoto segue la curvatura della Bézier.

---

## Libreria: forme flowchart e icone

Apri la **Libreria** con `I` o da **⋯ Altri strumenti → Libreria**. È un pannello laterale con ricerca, come quello di Excalidraw:

- **Clic** su un elemento per inserirlo al centro della vista, oppure **trascinalo** sul canvas per posizionarlo dove vuoi.
- La **ricerca** filtra tutte le sezioni insieme. Gli elementi usati di recente compaiono per primi.
- Le sezioni si possono chiudere; i pacchetti di icone partono chiusi per tenere l'elenco corto.
- Sui dispositivi touch la Libreria si apre come foglio dal basso, dal menu degli strumenti.

### Forme flowchart
Diciassette simboli standard (ISO 5807): **Inizio / Fine**, **Dati (I/O)**, **Documento**, **Database**, **Processo predefinito**, **Preparazione**, **Input manuale**, **Attesa**, **Operazione manuale**, **Visualizzazione**, **Connettore fuori pagina**, **Dati memorizzati**, **Memoria interna**, **Documenti multipli**, **Unione**, **Inizio ciclo** e **Fine ciclo**. Per il resto usa le forme base: rettangolo per un passo del processo, rombo per una decisione, ellisse per un connettore nella pagina.

- Inseriscili dalla Libreria, oppure premi `S` e trascina per disegnare l'ultimo simbolo scelto.
- Doppio clic su una forma per scrivere un'etichetta, che si dispone nell'area di testo del simbolo.
- Con delle forme selezionate, la riga **Forma** del pannello proprietà cambia il simbolo sul posto (si può annullare).
- Supportano riempimento, stili del tratto, imprecisione, rotazione, export PNG/SVG e sessioni live; i connettori si agganciano al loro contorno reale. Più frecce elbow sullo stesso lato si distribuiscono invece di partire tutte dallo stesso punto.
- Un simbolo di una versione più recente di Markasso compare come rettangolo con il nome "Simbolo di una versione più recente" e viene conservato così com'è quando salvi.

### Icone
La sezione **Icone** contiene le icone di architettura di Markasso: server, database, cache, coda, storage, load balancer, firewall, router, rete, API, container, funzione, browser, app mobile e desktop, utente, utenti, sistema esterno, segreto e documento.

- Seguono i colori del tratto e del riempimento, il tema e l'imprecisione, e mantengono le proporzioni quando le ridimensioni.
- Ogni icona ha un'etichetta sotto (doppio clic per modificarla). I connettori agganciati dal basso si fermano sotto l'etichetta.
- Sono disponibili anche dal riquadro comandi (`Ctrl+K`, "Icona: ...").

### Icone Kubernetes
La sezione **Kubernetes** contiene il set ufficiale di icone Kubernetes (control plane, nodi, workload, rete, storage, configurazione, controllo accessi). Si carica la prima volta che apri la sezione o cerchi nella Libreria. Le icone sono incluse sotto licenza Apache-2.0.

### Importare le icone AWS, Azure e Google Cloud
I fornitori cloud consentono di usare le loro icone nei diagrammi ma non di ridistribuirle dentro uno strumento, quindi Markasso non le include. Scarichi tu il pacchetto ufficiale e lo importi:

Dove scaricare lo ZIP ufficiale:

- **AWS:** [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/) ("Icon package")
- **Azure:** [Azure architecture icons](https://learn.microsoft.com/azure/architecture/icons/) (accetta i termini, poi "Download SVG icons")
- **Google Cloud:** [Google Cloud icons](https://cloud.google.com/icons) (icone dei prodotti principali e/o delle categorie)

Poi:

1. Nella Libreria clicca **Importa pacchetto di icone (ZIP)** in fondo e scegli il file. Gli stessi link di download sono indicati anche lì.
2. Il pacchetto compare come nuova sezione, con il nome del fornitore e diviso nelle sue categorie. Ogni icona è presente una sola volta, alla dimensione più grande.
3. Per eliminare un pacchetto clicca la **✕** accanto al suo nome.

Da sapere:
- I pacchetti restano **solo in questo browser** e non vengono mai caricati online. I diagrammi contengono le icone che usano, quindi diagrammi condivisi ed export le mostrano a tutti.
- Le icone dei fornitori non si ricolorano e non si ruotano, come richiedono i loro termini; puoi comunque ridimensionarle e cambiarne opacità e colore dell'etichetta.
- Usale nel rispetto dei termini di ciascun fornitore.

---

## Selezione

### Selezionare gli elementi
- **Clic** su un elemento per selezionarlo.
- **Shift+clic** per aggiungere o rimuovere un elemento dalla selezione corrente.
- **Clic e trascinamento** sul canvas vuoto per una selezione a rettangolo (marquee).
- **Ctrl+A** per selezionare tutti gli elementi.

### Azioni rapide

**Clic destro** su un elemento (o su una selezione) per le sue azioni rapide: taglia, copia, aggiungi testo, copia e incolla lo stile, cambia livello, raggruppa, blocca. Il clic destro su una freccia dentro un riquadro seleziona la freccia, non il riquadro.

### Spostare
Trascina un elemento selezionato per spostarlo. Quando sono selezionati più elementi si spostano tutti insieme.

**Aggancia agli oggetti:** mentre trascini, gli angoli e il centro della selezione (i punti medi dei lati per ellissi e rombi) si agganciano a quelli degli altri elementi sullo schermo quando arrivano entro 8 pixel, e una linea sottile con piccole croci mostra l'allineamento. È attivo di default: si accende e spegne con `Alt+S` (`⌥S` su Mac) o da **Menu → Preferenze → Aggancia agli oggetti**, e tenendo `Ctrl` (`Cmd` su Mac) durante un trascinamento lo inverti per quel trascinamento. I connettori collegati alle forme o con percorso a gomito non si agganciano. `Esc` durante un trascinamento lo annulla e rimette gli elementi al loro posto.

**Shift+trascina o Alt+trascina per clonare:** tieni premuto `Shift` o `Alt` (`⌥` su Mac) e trascina un elemento selezionato per lasciare l'originale al suo posto e trascinarne una copia. Se sono selezionati più elementi, vengono clonati tutti tranne quelli bloccati.

### Ridimensionare
Seleziona un elemento: appaiono otto maniglie attorno al riquadro di selezione. Trascina una maniglia qualsiasi per ridimensionare. Tieni premuto `Shift` mentre trascini una maniglia d'angolo per mantenere le proporzioni.

### Ruotare
Trascina la maniglia circolare sopra il riquadro di selezione per ruotare. Solo per elementi singoli.

### Spostamento fine (nudge)
Con elementi selezionati, usa le **frecce direzionali** per spostare di 1px. Tieni premuto `Shift` per passi da 10px.

### Eliminare
Premi `Canc` o `Backspace` per rimuovere gli elementi selezionati. Gli elementi bloccati vengono saltati.

---

## Gruppi

Raggruppa gli elementi perché si comportino come un'unica unità.

| Azione | Come |
|--------|-----|
| Raggruppa | Seleziona 2+ elementi → `Ctrl+G` o clicca il pulsante gruppo nella toolbar |
| Separa gruppo | Seleziona elementi raggruppati → `Ctrl+Shift+G` o clicca il pulsante separa |
| Seleziona l'intero gruppo | Clicca un membro qualsiasi |
| Entra nel gruppo (seleziona il singolo) | Clicca un membro una seconda volta mentre il gruppo è già selezionato |
| Esci dal gruppo | Premi `Esc` per tornare alla selezione dell'intero gruppo |

---

## Allineamento

Con due o più elementi selezionati, appare la **toolbar di allineamento** sopra la selezione. Permette di allineare e distribuire gli elementi con un clic.

| Azione | Descrizione |
|--------|-------------|
| Allinea a sinistra | Allinea i bordi sinistri all'elemento più a sinistra |
| Allinea al centro (O) | Centra orizzontalmente |
| Allinea a destra | Allinea i bordi destri all'elemento più a destra |
| Allinea in alto | Allinea i bordi superiori all'elemento più in alto |
| Allinea al centro (V) | Centra verticalmente |
| Allinea in basso | Allinea i bordi inferiori all'elemento più in basso |
| Distribuisci orizzontalmente | Spazia gli elementi uniformemente sull'asse orizzontale |
| Distribuisci verticalmente | Spazia gli elementi uniformemente sull'asse verticale |

---

## Blocco

Blocca gli elementi per proteggerli da modifiche accidentali.

- **Blocca:** seleziona gli elementi → clicca il pulsante lucchetto nella toolbar contestuale, oppure premi `Ctrl+Shift+L` (`⌘⇧L` su Mac).
- **Sblocca:** seleziona l'elemento bloccato → clicca il pulsante sblocca, oppure premi di nuovo `Ctrl+Shift+L`.

Quando la selezione contiene elementi bloccati, appare un **indicatore lucchetto** all'estremità destra della pillola della toolbar. Cliccandolo si sbloccano direttamente gli elementi bloccati nella selezione.

Gli elementi bloccati:
- Restano pienamente visibili
- Possono essere cliccati per essere selezionati (utile per ispezionarne lo stile o sbloccarli)
- Non possono essere spostati, ridimensionati, eliminati o collegati

---

## Smart Arrow Link

Le linee, con o senza punte di freccia, possono essere collegate in modo permanente alle forme.

**Creare un collegamento:**
1. Seleziona lo strumento linea con `A`, `L` o `5`.
2. Passa sopra una forma: si evidenzia e mostra un anello ciano sul bordo. Clicca per iniziare da quel punto del bordo.
3. Trascina verso un'altra forma: anche il suo bordo si evidenzia. Rilascia per collegare.
4. Il connettore ora è live: sposta una delle due forme e la linea segue, agganciandosi sempre al punto corretto del bordo.
5. Dopo aver posizionato il connettore, lo strumento torna automaticamente a Selezione.

**Modificare un collegamento:**
Seleziona la freccia → trascina una delle due maniglie ciano alle estremità. Trascina vicino a una forma per ricollegare, oppure trascina lontano da tutte le forme per scollegare.

**Scollegare:** trascina una maniglia di estremità lontano dalla forma collegata e rilascia nello spazio vuoto.

**Eliminare una forma collegata:** eliminando una forma vengono automaticamente rimosse tutte le frecce e le linee ad essa collegate.

**Porte di connessione:** mentre disegni un connettore o ne trascini un'estremità vicino a una forma compaiono quattro porte (sopra, destra, sotto, sinistra). Rilascia l'estremità su una porta per **fissarla** lì: resta su quel punto quando la forma viene spostata, ridimensionata o ruotata. Rilasciala in un altro punto del bordo e resta **libera**, scorrendo lungo il bordo verso l'altra estremità.

**Connettori a gomito:** imposta **Percorso → A gomito** nel pannello proprietà (con lo strumento linea attivo vale per i connettori che disegni dopo). Il percorso ortogonale si ricalcola dalle due estremità: esce da ogni forma con un breve tratto dritto, le estremità libere si spostano al centro del lato rivolto verso l'altra forma, e l'etichetta sta a metà del percorso.

**Stili delle punte:** con un connettore selezionato scegli lo stile di **Punta iniziale** e **Punta finale**: aperta, triangolo, triangolo pieno, rombo, rombo pieno o cerchio (ereditarietà, aggregazione e composizione UML). Le punte chiuse restano vuote su qualsiasi sfondo, export compresi.

---

## Ordine dei livelli

Controlla quali elementi appaiono in primo piano.

| Azione | Tastiera | Toolbar |
|--------|----------|---------|
| Porta in primo piano | `Ctrl+Shift+]` | pulsante primo piano |
| Sposta avanti di uno | - | pulsante avanti |
| Sposta indietro di uno | - | pulsante indietro |
| Manda sullo sfondo | `Ctrl+Shift+[` | pulsante sfondo |

---

## Modifica e cronologia

| Azione | Scorciatoia |
|--------|----------|
| Annulla | `Ctrl+Z` |
| Ripristina | `Ctrl+Y` o `Ctrl+Shift+Z` |
| Copia | `Ctrl+C` |
| Incolla | `Ctrl+V` |
| Duplica | `Ctrl+D` |
| Elimina | `Canc` / `Backspace` |
| Seleziona tutto | `Ctrl+A` |
| Blocca / sblocca elementi | `Ctrl+Shift+L` (`⌘⇧L`) |
| Raggruppa | `Ctrl+G` (`⌘G`) |
| Separa gruppo | `Ctrl+Shift+G` (`⌘⇧G`) |

---

## Proprietà di stile

Con un elemento selezionato, il **pannello Proprietà** (icona a cursori nella toolbar contestuale) permette di modificare:

- **Colore tratto** e **colore riempimento**
- **Spessore del tratto**
- **Stile del tratto:** solido, tratteggiato, punteggiato
- **Terminazione linea:** piatta / arrotondata / quadrata (linee, frecce, curve, disegno a mano libera)
- **Opacità** (0-100%)
- **Imprecisione**: 0 = nitido, valori più alti = aspetto disegnato a mano / abbozzato
- **Ombra**: sfocatura, colore e offset per un'ombra portata
- **Bordi**: Squadrati o Arrotondati (solo rettangoli)
- **Font** e **dimensione font** (elementi testo)
- **Formattazione**: Grassetto, Corsivo, Sottolineato, Barrato (elementi testo)
- **Allineamento**: sinistra / centro / destra (elementi testo)
- **Modalità codice**: blocco monospace con sfondo scuro (elementi testo)
- **Colore nota**: palette predefinita (note adesive)

**Barra di stile flottante:** in **Menu → Preferenze → Controlli di stile** scegli **Barra di stile flottante** per mostrare gli stili principali subito sopra la selezione o lo strumento che stai usando, senza aprire il pannello. **Altri stili** nella barra apre comunque il pannello completo.

---

## Griglia

| Azione | Scorciatoia |
|--------|----------|
| Attiva/disattiva griglia | `G` |
| Tipi di griglia | Punti / Linee / Millimetrata (dalle Impostazioni) |

---

## Navigazione

| Azione | Come |
|--------|-----|
| Pan | Trascinamento con clic centrale, oppure tieni premuto `Spazio` e trascina |
| Zoom | Rotella del mouse, oppure pizzico su trackpad/touch |
| Adatta tutti gli elementi | `Shift+1` oppure `F` |
| Zoom sulla selezione | `Shift+2` |
| Zoom avanti / indietro | `Ctrl+Più` / `Ctrl+Meno` |
| Reimposta zoom al 100% | `Shift+0` |
| Mostra/nascondi tutti i pannelli | `\` (backslash) |
| Modalità zen | `Alt+Z` (`⌥Z` su Mac), oppure **⋯ Altri strumenti → Modalità zen**: pannelli laterali, controlli live, controlli di zoom, minimappa e annulla / ripeti e i suggerimenti della lavagna vuota spariscono; resta la toolbar. **Esci dalla modalità zen** in basso li riporta |
| Minimappa | Pulsante della mappa nell’angolo in basso a destra (o a sinistra, dalle Preferenze), oppure `M`: clicca o trascina la minimappa per spostare la vista |

---

## Riquadro comandi

Premi `Ctrl+K` per aprire il riquadro comandi. Digita per cercare con ricerca fuzzy tutte le azioni disponibili: formati di esportazione, cambio strumento, livelli di zoom, cambio tema, impostazioni di lingua e operazioni di allineamento. Usa `↑` / `↓` per navigare ed `Invio` per eseguire. Premi `Esc` per chiudere.

---

## Ricerca elementi

Premi `Ctrl+F` per cercare elementi sul canvas in base alla loro etichetta o al contenuto testuale. Seleziona un risultato per spostare la vista su quell'elemento e selezionarlo. Premi `Esc` per chiudere. Nascosta su dispositivi touch/mobile.

---

## Minimappa

Una piccola scheda panoramica sopra i controlli in basso mostra tutti gli elementi in scala ridotta. Il rettangolo blu rappresenta la vista corrente. Clicca in un punto qualsiasi della minimappa per spostarti lì; trascina per fare pan in continuo. Fai clic sul pulsante della mappa accanto alla percentuale di zoom, premi `M`, oppure usa **Mostra minimappa** nelle Preferenze del menu principale, per mostrarla o nasconderla.

---

## Suggerimenti

Dopo circa 20 secondi senza attività compare sopra la toolbar un breve suggerimento: una scorciatoia o una funzione che non hai ancora usato, scelta in base a cosa c’è sulla lavagna (per esempio `⌘F` per cercare quando ci sono diversi elementi, `⌘D` per duplicare quando hai una selezione). Un clic, un tasto o lo scorrimento lo nascondono. Un suggerimento smette di comparire quando usi ciò che propone, oppure dopo tre volte, e ne compare al massimo uno al minuto. Non appare mentre scrivi o con un menu o una finestra aperti, né sui dispositivi touch. Puoi disattivarli con **Mostra suggerimenti** in **Menu → Preferenze**.

---

## Link di condivisione

Scegli **Menu → Condividi** per pubblicare un'istantanea della lavagna e copiare negli appunti un link breve. Chiunque lo apra vede lo stesso canvas, pronto per continuare a modificare la propria copia. I link di condivisione restano su markasso.it per 90 giorni; se il server non è raggiungibile, l'intera scena viene codificata nel link.

---

## Sessioni live

Scegli **Avvia sessione live**, il bottone in alto a destra, per aprire una lavagna condivisa. Il link viene copiato negli appunti; le persone che lo aprono possono disegnare insieme a te. Mentre la stanza si connette il bottone pulsa al suo posto, poi lo sostituiscono **Persone** e il tuo nome. Per uscire, apri **Persone** e scegli **Esci dalla sessione live**. Il nome salvato compare nell’angolo superiore, oppure un nome di animale casuale se non ne hai impostato uno: fai clic per cambiarlo. Un pallino rosso lampeggiante accanto al nome indica la connessione attiva; resta fisso con la preferenza di movimento ridotto. Una stanza viene conservata per 7 giorni dall'ultima attività.

---

## Agenti AI (MCP)

Claude, Codex, Gemini e i modelli locali (per esempio Gemma in LM Studio) possono creare, leggere e modificare diagrammi Markasso tramite il server [MCP](https://modelcontextprotocol.io) di Markasso, pubblicato su npm come `@markasso/mcp` (Node 22+).

Scegli **Menu → Collega un agente AI**, oppure `⌘K` e poi **Collega un agente AI**, per la configurazione di ogni client con il pulsante di copia. Per Claude Code e Codex basta un comando:

- **Claude Code:** `claude mcp add markasso -- npx -y @markasso/mcp@latest`
- **Codex:** `codex mcp add markasso -- npx -y @markasso/mcp@latest`

Claude Desktop, Gemini CLI e LM Studio usano lo stesso comando `npx -y @markasso/mcp@latest` nella configurazione `mcpServers`. Poi chiedi all’agente di disegnare, per esempio "Disegna l’architettura di un servizio di checkout con le icone e dammi un link di condivisione".

**Disegnare insieme a un agente:** avvia una sessione live, poi apri **Persone** in alto a destra e scegli **Invita agente AI**. Viene copiato un prompt con il link della sessione: incollalo nel tuo agente e l’agente entra nella lavagna, visibile nell’elenco dei partecipanti. Chiunque abbia un link live può modificare la lavagna, agente compreso, e le etichette scritte da altri sono contenuto che l’agente legge: tienilo presente se l’agente ha altri strumenti potenti. Elenco completo degli strumenti e note di sicurezza: [mcp/README.md](https://github.com/AlbertoBarrago/markasso/blob/main/mcp/README.md).

**Chiedere all'agente dalla stanza:** con una licenza Markasso Cloud salvata nell'app, chi è nella stanza vede il pulsante **Chiedi** accanto all'agente in **Persone**. Scrivi la richiesta e premi `Invio` (`Shift+Invio` per andare a capo): lo stato passa da Inviata a Vista dall'agente a Risposta, e la risposta dell'agente compare sotto il suo nome. Ognuno può inviare fino a 6 richieste al minuto, di 2000 caratteri al massimo.

Invitare un agente in una sessione live richiede Markasso Cloud; gli agenti che disegnano sulle tue lavagne fuori dalle sessioni live sono gratis. Altro su [markasso.it/agents](https://markasso.it/agents/).

---

## Markasso Cloud

Markasso Cloud tiene le tue lavagne sincronizzate tra browser e dispositivi diversi, e ti permette di invitare agenti AI nelle sessioni live. Costa 5 € al mese o 48 € all'anno, senza account: ricevi una chiave di licenza. Dettagli su [markasso.it/cloud](https://markasso.it/cloud/).

- **Licenza:** incolla la chiave in **Menu → Cloud → Licenza cloud**. La trovi nel portale clienti Polar, raggiungibile dall'email di acquisto.
- **Salva nel cloud:** **Menu → Cloud → Salva nel cloud** trasforma la lavagna corrente in una lavagna cloud. Da lì le modifiche si salvano da sole; un pulsante di stato in alto a destra dice se è tutto salvato, in sincronizzazione, offline o in conflitto.
- **Link:** **Copia link di lettura** mostra la lavagna a chi ha il link; **Copia link di modifica** permette a chi lo ha di modificarla. Le lavagne cloud sono pubbliche tramite link: tieni privato il link di modifica.
- **Altri dispositivi:** apri il link di modifica in un altro browser o su un altro dispositivo. Un link di lettura apre la lavagna in sola lettura: **Duplica come nuova lavagna** ne crea una copia tua.
- **Conflitti:** se la lavagna è cambiata su un altro dispositivo mentre la modificavi, scegli **Mantieni la mia**, **Usa la loro** o **Salva una copia**.
- **Lavagne:** **Menu → Cloud → Le mie board** elenca le lavagne cloud aperte in questo browser. Scorciatoia: `Ctrl+Shift+O` (`⌘⇧O` su Mac), attiva quando hai salvato una chiave di licenza; compare anche tra i suggerimenti della lavagna vuota.
- **Limiti:** una lavagna cloud può arrivare a 10 MB e viene cancellata dopo un anno senza modifiche.

---

## Segnala un problema

**Menu → Segnala un problema** apre un breve modulo (titolo, categoria, descrizione, passaggi). Inviandolo si apre una issue pubblica su GitHub e ti viene mostrato il link.

---

## Tema

Passa tra i temi **Scuro**, **Chiaro** e **Sistema** da **Menu → Preferenze → Tema**. La tua preferenza viene salvata tra una sessione e l'altra.

---

## Nuova lavagna

**⋯ Altri strumenti → Nuova lavagna** nella toolbar (anche nella palette comandi) inizia una lavagna nuova e vuota al 100%, con la sua cronologia. Prima di sostituire qualcosa chiede cosa tenere:

- **Un disegno locale**: scaricalo prima (`.markasso` per modificarlo ancora, oppure un'immagine PNG o SVG), salvalo nel cloud (con una licenza Markasso Cloud) oppure scartalo.
- **Una lavagna cloud**: resta nel cloud; le modifiche non ancora salvate si salvano, si scaricano o si scartano. Se questo browser conserva anche un disegno suo, scegli se scaricarlo o sostituirlo.
- **Una sessione live**: prima ne esci, così la lavagna non viene cancellata per tutti.

**Cancella tela** resta il modo rapido, e annullabile, per svuotare la lavagna attuale.

## Importa ed esporta

- **Importa immagine:** scegli **⋯ Altri strumenti → Inserisci immagine** (oppure trascina e rilascia sul canvas, o `Ctrl+V` per incollare dagli appunti).
- **Apri .markasso:** trascina e rilascia un file `.markasso` sul canvas, oppure usa File → Apri nel menu Impostazioni.
- **Salva .markasso:** File → Salva nel menu Impostazioni. Salva l'intera scena incluse le immagini.
- **Importa diagramma Mermaid:** trascina e rilascia un file `.mmd` o `.mermaid` sul canvas, scegli **⋯ Altri strumenti → Importa Mermaid**, oppure incolla testo Mermaid con `Ctrl+V`. Tipi di diagramma supportati:
  - Parsing e disposizione usano il motore ufficiale Mermaid, caricato alla prima importazione.
  - Flowchart (inclusi i sottografi), diagrammi di sequenza, classi, stati ed entità-relazioni vengono convertiti in elementi nativi modificabili.
  - Gli altri tipi di diagramma, come gantt, pie, gitGraph e mindmap, vengono importati come immagine SVG; i singoli nodi non sono modificabili.
  - Dopo la conversione la vista si adatta automaticamente al diagramma importato.
- **Importa pacchetto di icone (ZIP):** i pacchetti di icone AWS, Azure e Google Cloud si importano dalla Libreria. Vedi *Importare le icone AWS, Azure e Google Cloud*.
- **Esporta PNG:** scarica un PNG a 2× ritagliato al riquadro che racchiude tutti gli elementi.
- **Esporta SVG:** scarica un SVG pulito ritagliato al riquadro che racchiude gli elementi.
- **Esporta HTML:** scarica un file `.html` autonomo con il canvas incorporato come immagine.
- **Salvataggio automatico:** il canvas si salva automaticamente in `localStorage`: il tuo lavoro sopravvive ai refresh della pagina.

---

## Riferimento scorciatoie da tastiera

| Scorciatoia | Azione |
|----------|--------|
| `H` / `Spazio` | Mano (pan) |
| `V` / `1` | Strumento Selezione |
| `R` / `2` | Rettangolo |
| `D` / `3` | Rombo (Diamante) |
| `E` / `4` | Ellisse |
| `A` / `L` / `5` | Linea + punte di freccia |
| `P` / `6` | Penna |
| `T` / `7` | Testo |
| `N` | Nota adesiva |
| `S` | Forma flowchart (ultimo simbolo scelto) |
| `I` | Apri / chiudi la Libreria |
| `0` | Gomma |
| `K` | Puntatore laser |
| `?` | Apri la finestra di aiuto scorciatoie |
| `Esc` | Torna a Selezione / esci dal gruppo / deseleziona |
| `G` | Attiva/disattiva griglia |
| `Q` | Blocca strumento |
| `Alt+Z` | Modalità zen |
| `Alt+S` | Aggancia agli oggetti sì / no |
| `M` | Mostra/nascondi la minimappa |
| `Shift+1` / `F` | Adatta il canvas agli elementi |
| `Shift+2` | Zoom sulla selezione |
| `Ctrl+Più` | Zoom avanti |
| `Ctrl+Meno` | Zoom indietro |
| `Shift+0` | Reimposta zoom al 100% |
| `\` | Mostra/nascondi tutti i pannelli UI |
| `⌘,` / `Ctrl+,` | Apri direttamente le Preferenze |
| `Ctrl+K` | Apri il riquadro comandi |
| `Ctrl+F` | Apri la ricerca elementi |
| `Ctrl+Shift+O` | Apri le tue board cloud (Markasso Cloud) |
| `Ctrl+Z` | Annulla |
| `Ctrl+Y` | Ripristina |
| `Ctrl+A` | Seleziona tutto |
| `Ctrl+C` | Copia selezione |
| `Ctrl+V` | Incolla (elementi o immagine dagli appunti) |
| `Ctrl+D` | Duplica selezione |
| `Ctrl+G` | Raggruppa selezione |
| `Ctrl+Shift+G` | Separa gruppo |
| `Ctrl+Shift+]` | Porta in primo piano |
| `Ctrl+Shift+[` | Manda sullo sfondo |
| `Frecce direzionali` | Sposta di 1px |
| `Shift+Freccia` | Sposta di 10px |
| `Canc` / `Backspace` | Elimina selezione |
| `Shift+clic` | Aggiungi/rimuovi dalla selezione |
| `Shift+trascina` o `Alt+trascina` | Clona e trascina (lascia l'originale al suo posto) |
| `Ctrl+trascina` / `Cmd+trascina` | Sposta con l'aggancio agli oggetti invertito |
