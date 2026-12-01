/* ==========================================================================
   ELDOVANT — Shop · the one file you edit.
   shop.eldovant.com collects every ELDOVANT release (digital only).

   After editing, run:  node tools/build.mjs      (GitHub Actions does it for you on every push)

   Rules the build enforces:
   - every text field exists in English (en) AND Italian (it);
   - a product with status 'available' needs a price and an https checkoutUrl;
   - nothing is invented: an empty `products` list launches the Shop with a designed
     "first release" state, not with placeholder products.
   ========================================================================== */
window.ELDOVANT_SHOP = {

  config: {
    siteUrl:  'https://shop.eldovant.com',
    mainUrl:  'https://www.eldovant.com',
    currency: 'EUR',

    /* Sections appear only when the catalogue is large enough to need them. */
    thresholds: { filters: 3, search: 4, sort: 3 },

    /* Support & legal. Legal pages live on the main site. */
    support: 'contact@eldovant.com',
    refundPolicyUrl: { en: '', it: '' },     // leave empty until a real refund policy exists

    /* Checkout. ELDOVANT does not run its own payment system: browsing, cart, order summary and
       confirmation are ELDOVANT pages; only the payment itself happens in Gumroad's own window. */
    checkout: { mode: 'overlay' },            // 'overlay' (Gumroad window over the page) | 'redirect'

    /* Gumroad → shop. Products are synced automatically (tools/sync-gumroad.mjs, every 6 hours) into
       gumroad-products.json. Gumroad has no "category" field, so categories come from the product TAGS
       you set on Gumroad: a tag listed below puts the product in that category / kind.
       Tags are compared ignoring case and accents. Edit freely; add your own words. */
    gumroad: {
      taxonomy: {
        pillars: {
          'motion-pictures': ['film', 'films', 'cinema', 'motion pictures', 'motion picture', 'short film', 'cortometraggio', 'series', 'serie', 'screenplay', 'sceneggiatura', 'behind the scenes'],
          'music':           ['music', 'musica', 'soundtrack', 'colonna sonora', 'score', 'theme', 'tema', 'album', 'single', 'singolo', 'audio', 'sample pack', 'stems']
        },
        defaultPillar: 'other',                // products with none of the tags above
        kinds: [                               // first match wins; otherwise the category name is shown
          { tags: ['soundtrack', 'colonna sonora'],        en: 'Soundtrack',      it: 'Colonna sonora' },
          { tags: ['score'],                                en: 'Original score',  it: 'Partitura originale' },
          { tags: ['album'],                                en: 'Album',           it: 'Album' },
          { tags: ['single', 'singolo'],                    en: 'Single',          it: 'Singolo' },
          { tags: ['theme', 'tema'],                        en: 'Theme',           it: 'Tema' },
          { tags: ['sample pack', 'stems'],                 en: 'Sample pack',     it: 'Sample pack' },
          { tags: ['short film', 'cortometraggio'],         en: 'Short film',      it: 'Cortometraggio' },
          { tags: ['series', 'serie'],                      en: 'Series',          it: 'Serie' },
          { tags: ['screenplay', 'sceneggiatura'],          en: 'Screenplay',      it: 'Sceneggiatura' },
          { tags: ['behind the scenes'],                    en: 'Behind the scenes', it: 'Dietro le quinte' },
          { tags: ['film', 'films', 'cinema'],              en: 'Film',            it: 'Film' }
        ]
      }
    },
    checkoutLabel: '',                        // optional provider name, e.g. 'Stripe' — shown as "Secure checkout by …"

    /* What happens after payment. Edit to match the provider you actually use. */
    delivery: {
      summary: {
        en: 'After payment, confirmation and access details are sent to the email address used at checkout.',
        it: 'Dopo il pagamento, conferma e dettagli di accesso vengono inviati all’indirizzo email usato al checkout.'
      },
      help: {
        en: 'If nothing arrives within a few minutes, check your spam folder, then write to us with the email you used.',
        it: 'Se non arriva nulla entro pochi minuti, controlla la cartella spam, poi scrivici indicando l’email che hai usato.'
      }
    },

    /* Optional: how you want ELDOVANT credited in structured data. */
    social: [
      'https://www.youtube.com/@eldovant',
      'https://www.instagram.com/eldovant',
      'https://www.tiktok.com/@eldovant',
      'https://www.facebook.com/eldovant',
      'https://x.com/eldovant'
    ]
  },

  /* ----------------------------------------------------------------------
     PRODUCTS — add one object per release. Copy the template below.

     {
       id: 'unique-id',
       slug: { en: 'english-slug', it: 'slug-italiano' },
       pillar: 'motion-pictures' | 'music',
       kind:  { en: 'Soundtrack', it: 'Colonna sonora' },
       status: 'available' | 'soon' | 'unavailable',
       featured: true,                         // one product at most gets the editorial spread
       title:   { en: '…', it: '…' },
       tagline: { en: '…', it: '…' },
       overview:{ en: ['Paragraph', 'Paragraph'], it: ['…'] },
       cover:   { src: 'assets/products/name.jpg', width: 1600, height: 1600, alt: { en: '…', it: '…' } },
       og:      'assets/products/name-og.jpg',  // optional 1200x630
       price:   { amount: 12.00, currency: 'EUR' },
       checkoutUrl: 'https://…',               // direct provider link (used when there is no `gumroad` block)
       gumroad: {                              // ELDOVANT checkout page + Gumroad payment window
         url: 'https://yourname.gumroad.com/l/permalink',
         variants: [ { id: 'Exact Gumroad version name', label: {en:'Standard', it:'Standard'} } ]   // optional
       },
       includes: { en: ['…'], it: ['…'] },
       details:  [ { k: {en:'Format', it:'Formato'}, v: {en:'WAV, 24-bit', it:'WAV, 24 bit'} } ],
       preview:  { type: 'audio'|'video', src: 'assets/products/preview.mp3', poster: '…', label: {en:'…',it:'…'} },
       releaseDate: '2026-12-01',
       production: 'l01',                      // optional: slug of the production on the main site
       credits: { en: ['…'], it: ['…'] }       // optional
     }
     ---------------------------------------------------------------------- */
  products: [],

  /* ----------------------------------------------------------------------
     OVERRIDES — optional. Everything comes from Gumroad automatically; use this only to improve
     or translate ONE product. The key is the Gumroad permalink (the last part of its URL,
     e.g. https://you.gumroad.com/l/permalink). Any field of the product model above can be set;
     only the fields you write replace the Gumroad ones. Examples:

     overrides: {
       'permalink': {
         featured: true,
         pillar: 'music',
         kind: { en: 'Soundtrack', it: 'Colonna sonora' },
         title: { en: 'English title', it: 'Titolo italiano' },
         tagline: { en: '…', it: '…' },
         overview: { en: ['…'], it: ['…'] },
         preview: { type: 'audio', src: 'assets/products/preview.mp3', label: { en: '…', it: '…' } },
         production: 'if-i-forget-you',
         hidden: true                          // keep it on Gumroad but off the shop
       }
     }

     Writing text in ONE place instead: in the Gumroad description, start the Italian part with a line
     containing only [IT] and the English part with a line containing only [EN]. Text before the first
     marker is shared. Without markers the same text appears in both languages.
     ---------------------------------------------------------------------- */
  overrides: {}
};
