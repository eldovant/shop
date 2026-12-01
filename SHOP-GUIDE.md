# ELDOVANT Shop — guida (shop.eldovant.com)

Lo Shop è un **sito separato** dal sito principale: stesso design system, repository diverso, sottodominio `shop.eldovant.com`.
Raccoglie tutte le uscite ELDOVANT (solo prodotti digitali), in inglese e italiano.

## 1. Pubblicazione (una sola volta)

1. **Repo**: su GitHub crea un repository `eldovant-shop` (pubblico) e carica *tutto* il contenuto di questa cartella (compresa `.github/` e il file `CNAME`).
2. **Pages**: Settings → Pages → *Deploy from a branch* → `main` / `(root)`. In *Custom domain* scrivi `shop.eldovant.com` → Save → spunta **Enforce HTTPS** (appare dopo qualche minuto).
3. **DNS** (dove gestisci `eldovant.com`): aggiungi un record
   `CNAME` — nome `shop` — valore `eldovant.github.io`
   (non toccare i record già esistenti per `www`). Attendi la propagazione (da minuti a qualche ora).
4. **Actions**: Settings → Actions → General → Workflow permissions → *Read and write permissions*.
5. **Search Console**: aggiungi la proprietà `https://shop.eldovant.com/` (oppure la proprietà *Dominio* se `eldovant.com` è già verificato via DNS: copre anche i sottodomini) e invia `https://shop.eldovant.com/sitemap.xml`.
6. **Sito principale**: carica lo ZIP aggiornato di `eldovant.com` (contiene il link *Shop* nel menu e nel footer di ogni pagina).

## 2. Come funzionano le lingue

| URL | Cosa succede |
| --- | --- |
| `shop.eldovant.com/` | Unico punto d'ingresso intelligente: scelta manuale salvata → lingua del browser → inglese. Poi un solo salto a `/en/` o `/it/`. |
| `/en/…` e `/it/…` | Pagine reali e stabili: **mai** reindirizzate, mostrano sempre la propria lingua (per persone, Google e link condivisi). |
| Selettore EN/IT | Sempre visibile; porta alla pagina equivalente e ricorda la scelta. |

SEO: canonical su ogni pagina, hreflang `en` / `it` reciproci + `x-default` sulla root, sitemap con alternative, JSON-LD (Organization, WebSite, BreadcrumbList, ItemList, Product). La pagina `/en/order/` / `/it/ordine/` è `noindex`.
Il localStorage non è condiviso tra `www.eldovant.com` e `shop.eldovant.com`: per questo i link dal sito principale portano già alla lingua giusta (`/en/` o `/it/`).

## 3. Catalogo: arriva da Gumroad, da solo

Non ricrei più i prodotti a mano. Il workflow **Sync Gumroad catalogue** (ogni 6 ore, oppure Actions → *Sync Gumroad catalogue* → *Run workflow* per l'aggiornamento immediato) legge dall'API ufficiale di Gumroad i prodotti **pubblicati** del tuo account, copia le copertine nel sito, ricostruisce tutte le pagine e fa il commit.

**Configurazione una tantum**
1. Gumroad → Settings → Advanced → *Applications* → crea un'applicazione → *Generate access token*.
2. GitHub → repository → Settings → Secrets and variables → Actions → *New repository secret* → nome `GUMROAD_ACCESS_TOKEN`, valore = il token. (Non va mai scritto in un file né in chat.)
3. Settings → Actions → General → Workflow permissions → *Read and write*.
4. Lancia il workflow la prima volta a mano. Il riepilogo della run elenca prodotti nuovi/aggiornati/rimossi, quelli non mostrati e cosa sistemare su Gumroad.

**Cosa viene letto (API Gumroad `GET /v2/products`)**: nome, descrizione, prezzo e valuta, copertina, tag, versioni (con differenza di prezzo), "paga quanto vuoi", dettagli del file, pubblicato/non pubblicato, esaurito (se imposti un limite di vendite), link di acquisto. Un prodotto non pubblicato non compare; uno rimosso o depubblicato sparisce al sync successivo.
**Cosa Gumroad non fornisce**: categorie (usiamo i **tag**, vedi `config.gumroad.taxonomy` in `shop-data.js`), testi in italiano, immagini multiple, membership/abbonamenti (non mostrati). Vendite e incassi non vengono mai scritti nel repository.

**Testi EN/IT scritti su Gumroad**: nella descrizione metti una riga con solo `[IT]` prima del testo italiano e una con solo `[EN]` prima di quello inglese (il testo prima del primo marcatore vale per entrambe). Senza marcatori lo stesso testo appare in entrambe le lingue. Il primo paragrafo breve diventa il sottotitolo; le righe elenco diventano "Cosa include"; solo testo semplice, nessun HTML esterno entra nelle pagine.
**Correzioni su un singolo prodotto**: `overrides` in `shop-data.js` (chiave = permalink Gumroad): titolo, sottotitolo, categoria, anteprima, `featured`, `hidden`.
**Prodotti non su Gumroad** (es. "in arrivo"): restano in `products` come prima.
**Sicurezza del sync**: errore API o token scaduto → la run si ferma e non cambia nulla; account vuoto mentre lo shop aveva prodotti → rifiuta (serve `--allow-empty` a mano). Se per 60 giorni il repository non ha alcuna attività GitHub può sospendere i workflow pianificati (si riattiva con un clic nella scheda Actions).

## 4. Carrello, riepilogo, pagamento e conferma

Tutta l'esperienza è su shop.eldovant.com: catalogo (ricerca, categorie, ordinamento, "solo disponibili"), scheda prodotto con versioni e prezzo che si aggiorna, **carrello** (icona nell'header con contatore, pannello laterale e pagina `/en/cart/` `/it/carrello/`, salvato nel browser), **riepilogo ordine** (`/en/checkout/` `/it/pagamento/`) e **conferma** (`/en/order/` `/it/ordine/`). Prezzi, copertine e disponibilità del carrello si leggono sempre da `/catalog.json`: se cambi un prezzo su Gumroad il carrello si adegua al sync successivo; un prodotto tolto viene tolto anche dal carrello, con avviso.

**Gumroad interviene solo per il pagamento.** Dal riepilogo, "Continua al pagamento" apre la finestra Gumroad *sopra* la pagina (con velo, stati di caricamento/lentezza/blocco/offline e link di riserva).

**Limiti tecnici di Gumroad (dalla documentazione ufficiale)**
- Non esiste un carrello multi-prodotto via URL né un'API per creare un pagamento: ogni uscita si paga **nella sua finestra, una dopo l'altra**; il carrello ricorda a che punto sei. Con un solo prodotto è un solo passaggio.
- Carta ed email si inseriscono **nella finestra Gumroad**; ELDOVANT non vede né salva alcun dato di pagamento.
- Gumroad non avvisa il sito a pagamento concluso e non documenta un redirect automatico: finito il pagamento l'utente preme "Ho completato l'acquisto" e arriva alla conferma ELDOVANT; in più, nella **ricevuta Gumroad** metti il link di ritorno (sotto) per chi chiude la finestra o torna dopo. Chiunque apra la pagina di conferma non ottiene nulla: file e ricevuta arrivano sempre da Gumroad.
- Un avviso automatico server-to-server (Gumroad "Ping") richiederebbe un piccolo servizio esterno: non possibile su GitHub Pages, eventuale step successivo.

**Su Gumroad, per ogni prodotto**: nel testo della ricevuta (custom receipt) aggiungi `Grazie! Torna a ELDOVANT: https://shop.eldovant.com/it/ordine/?status=success&p=<permalink>` (EN: `/en/order/…`). Il riepilogo di ogni sync stampa la riga pronta per ogni prodotto che ne è privo. Con `p=` la conferma mostra il prodotto acquistato.
**Modalità** `config.checkout.mode`: `'overlay'` (finestra sopra la pagina) oppure `'redirect'` (si va su Gumroad).
**Privacy**: `gumroad.js` si carica **solo** quando l'utente preme "Continua al pagamento". Il carrello usa il localStorage del browser (nessun cookie, nessun server). Aggiorna Informativa privacy/cookie citando Gumroad come fornitore di pagamento e consegna.
**Prova obbligatoria**: fai un acquisto di prova reale (prodotto a 0 € o con codice sconto 100%) prima di lanciare: la finestra Gumroad non è testabile da qui.

Altro: `config.delivery` = testo "cosa succede dopo il pagamento"; `config.refundPolicyUrl` resta vuota finché non esiste una vera politica di rimborso.

## 5. Cose da fare prima di vendere (non le ho inventate io)

- Termini di vendita / diritto di recesso per contenuti digitali, informativa privacy che citi il provider di pagamento, imposta (IVA): servono testi legali reali, da far verificare.
- Il sito principale ha Privacy, Cookie e Termini: lo Shop li linka, non li duplica.

## 6. Eventi per l'analisi (opzionali, senza provider)

Lo Shop emette l'evento DOM `eld:shop` (e `dataLayer.push` se presente): `view_product`, `select_product`, `add_to_cart`, `remove_from_cart`, `open_cart`, `sort_use`, `order_complete`, `begin_checkout`, `checkout_blocked`, `language_change`, `theme_change`, `filter_use`, `search`, `preview_play`, `order_status`. Nessuno script di terzi è caricato.

## 7. Struttura del repository

    shop-data.js         ← impostazioni (tag→categorie, testi consegna, overrides)
    gumroad-products.json ← catalogo sincronizzato (generato, non modificarlo)
    tools/sync-gumroad.mjs  lettura dei prodotti da Gumroad
    shop.css / shop.js   design system e comportamento (stessi di eldovant.com)
    tools/build.mjs      build a zero dipendenze (+ --check: link, hreflang, canonical, sitemap)
    assets/              font (self-hosted), loghi originali, prodotti
    en/ it/              pagine generate  ·  index.html = router  ·  404.html
    CNAME                shop.eldovant.com

## 8. Root `/`, crawler e link esterni

- GitHub Pages è statico: non può leggere `Accept-Language`, l'IP o lo User-Agent lato server. La root `/` è l'unico punto con rilevamento (scelta salvata → lingua del browser → inglese) fatto nel browser; i crawler riconosciuti dallo User-Agent (Googlebot, Bingbot, anteprime social…) **non vengono mai reindirizzati**: leggono la root statica con i link reali a `/en/` e `/it/`. Gli URL `/en/` e `/it/` non reindirizzano mai.
- Geolocalizzazione IP: non attivata (servirebbe un servizio terzo o Cloudflare Workers; la lingua del browser è più affidabile e rispetta la privacy). Se un giorno userete Cloudflare davanti al dominio, si può aggiungere sull'edge senza toccare le pagine.
- - Link esterni (canali): nel footer compare solo il nome della piattaforma (YouTube, Instagram…) come link cliccabile, mai l'URL; i link restano in `config.social` e nel JSON-LD `sameAs`.

## 9. Come appaiono i risultati su Google

Titoli nel formato "ELDOVANT Shop — Nome pagina/prodotto", breadcrumb (BreadcrumbList) su ogni pagina e `WebSite` con nome "ELDOVANT Shop" sono i segnali che controlliamo. Google decide da solo cosa mostrare (nome del sito sopra l'URL, percorso a briciole, titolo): i cambiamenti compaiono dopo una nuova scansione, in genere giorni o settimane. Dopo la pubblicazione: Search Console → Controllo URL → "Richiedi indicizzazione" per la home e le pagine principali.

## 10. "Errore di reindirizzamento" e nome del sito su Google

**Corretto nel codice**: la root aveva, oltre al redirect JavaScript, un `<noscript>` con meta refresh che qualunque crawler leggeva come redirect per tutti; rimosso (senza JavaScript restano i link reali a English/Italiano). L'esclusione dei crawler ora copre anche Google-InspectionTool, Bing, Yandex, ecc. La root non è più nella sitemap (è solo il punto d'ingresso/x-default; la sitemap elenca solo le pagine reali /en/ e /it/). La build si ferma se il problema si ripresenta.

**Fuori dal codice**: ciclo di redirect di hosting/DNS. Controlla:

    curl -sIL -A "Googlebot" http://shop.eldovant.com/ | grep -iE "^HTTP|^location"
    curl -sIL -A "Googlebot" https://shop.eldovant.com/en/ | grep -iE "^HTTP|^location"

Corretto: al massimo `301 → https://shop.eldovant.com/…` e poi `200`. Nel DNS `shop` deve essere un CNAME verso `eldovant.github.io` (senza proxy Cloudflare in modalità "Flexible"), nessun inoltro del registrar, e in GitHub → Settings → Pages dominio `shop.eldovant.com` con **Enforce HTTPS**. Poi, in Search Console, "Convalida correzione".

**Nome del sito** ("ELDOVANT Shop" al posto di "shop.eldovant.com"): viene dal markup `WebSite` della home dello Shop (già presente, coerente con titolo e `og:site_name`). Google lo applica quando la home è scansionabile senza errori; richiede settimane e non è forzabile.
