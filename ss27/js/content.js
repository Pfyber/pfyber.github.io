// Vsa vsebina igre na enem mestu. Spreminjaj tukaj.

export const TITLE_YEAR = new Date().getFullYear() + 1;

// Šolsko leto (september–avgust), npr. 26/27
export function season() {
  const d = new Date();
  const y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1;
  return `${String(y).slice(2)}/${String(y + 1).slice(2)}`;
}

export const TAGLINE = `Leto ${TITLE_YEAR}. Kodo piše AI. Dobri problemi so postali redkost.`;

// Trajanje v sekundah
export const DURATION = {
  scenes: 90,
  hate: 180,
  pains: 240,
  worst_write: 150,
  worst_vote: 90,
  vibe: 30,
  g_prob: 150,
  g_seed: 330,
  g_canvas: 90,
  g_name: 120,
  shark: 240,
};

// Nivoji (za trak na vrhu in lobby)
export const LEVELS = [
  { id: 'scenes', n: '01', t: 'SCENE', d: 'Kaj te zanima. Vsaj tri stvari.' },
  { id: 'hate', n: '02', t: 'TE JEZI?', d: 'Petnajst kart. Ja ali ne.' },
  { id: 'pains', n: '03', t: 'TVOJ PROBLEM', d: 'Dokončaš en stavek.' },
  { id: 'worst', n: '04', t: 'NAJSLABŠA IDEJA', d: 'Grozna aplikacija. Namenoma.' },
  { id: 'vibe', n: '05', t: 'VIBE CHECK', d: 'Šest vprašanj. Iskreno.' },
  { id: 'groups', n: '06', t: 'STARTUP V EKIPI', d: 'Problem, ideja, kartice, ime.' },
  { id: 'shark', n: '07', t: 'SHARK TANK', d: 'Razred vlaga v vaše startupe.' },
  { id: 'reveal', n: '08', t: 'RAZKRITJE', d: 'Dobiš številko. Najdeš ekipo.' },
];
export function levelIndex(phase) {
  return ({ lobby: 0, scenes: 1, hate: 2, pains: 3, worst: 4, vibe: 5, match: 6, g_prob: 6, g_seed: 6, g_canvas: 6, g_name: 6, shark: 7, reveal: 8, done: 8 })[phase] ?? 0;
}
// Vsak nivo ima svojo barvo (0 lobby … 8 razkritje)
export const LEVEL_COLORS = ['#C6F432', '#6EA8FF', '#FF7A4D', '#FF6FB5', '#FFD23F', '#3DDC97', '#B69CFF', '#4FE3DD', '#C6F432'];
// temnejša različica barve za besedilo na belih karticah
export const LEVEL_INK = ['#4C6B00', '#1E4FCC', '#C23A0E', '#C2186E', '#8A6500', '#0E7A4C', '#5B3CC4', '#0B7F7A', '#4C6B00'];
export const LEVEL_NAME = { scenes: 'SCENE', hate: 'TE JEZI?', pains: 'TVOJ PROBLEM', worst: 'NAJSLABŠA IDEJA', vibe: 'VIBE CHECK', match: 'KOVANJE EKIP', g_prob: 'PROBLEM', g_seed: 'IDEJA', g_canvas: 'KARTICE', g_name: 'IME', shark: 'SHARK TANK', reveal: 'RAZKRITJE', done: 'KONEC' };

// Scene (strasti). Vsaj 3 na osebo, brez zgornje meje.
export const SCENES = [
  { id: 'gaming', label: 'Gaming' },
  { id: 'sport', label: 'Šport in fitnes' },
  { id: 'music', label: 'Glasba' },
  { id: 'cars', label: 'Avti in moto' },
  { id: 'books', label: 'Knjige in zgodbe' },
  { id: 'nature', label: 'Narava' },
  { id: 'mountains', label: 'Gore in pohodi' },
  { id: 'winter', label: 'Smučanje in zima' },
  { id: 'bikes', label: 'Kolesa' },
  { id: 'travel', label: 'Potovanja' },
  { id: 'animals', label: 'Živali' },
  { id: 'plants', label: 'Vrt in rastline' },
  { id: 'food', label: 'Hrana in kuhanje' },
  { id: 'health', label: 'Zdravje in počutje' },
  { id: 'fashion', label: 'Moda in lepota' },
  { id: 'anime', label: 'Anime in manga' },
  { id: 'film', label: 'Filmi in serije' },
  { id: 'social', label: 'Družbena omrežja' },
  { id: 'photo', label: 'Foto in video' },
  { id: 'art', label: 'Umetnost in dizajn' },
  { id: 'dance', label: 'Ples' },
  { id: 'boardgames', label: 'Družabne igre' },
  { id: 'tech', label: 'Tech in hardware' },
  { id: 'diy', label: 'Naredi sam' },
  { id: 'money', label: 'Denar in posel' },
  { id: 'school', label: 'Šola in učenje' },
  { id: 'planet', label: 'Okolje in podnebje' },
  { id: 'helping', label: 'Pomoč drugim' },
  { id: 'home', label: 'Dom in družina' },
  { id: 'village', label: 'Kmetija in podeželje' },
];
export const sceneById = Object.fromEntries(SCENES.map((s) => [s.id, s]));

// Pripravljeni problemi za »Te jezi?«. s = scena ('' = za vse). Vsak se začne s »Ko …«.
export const BANK = [
  { id: 'b-vsi-1', s: '', body: 'Ko nihče v skupinskem klepetu ne odgovori.' },
  { id: 'b-vsi-2', s: '', body: 'Ko aplikacija zahteva registracijo za eno samo stvar.' },
  { id: 'b-vsi-3', s: '', body: 'Ko brezplačni preizkus postane naročnina.' },
  { id: 'b-vsi-4', s: '', body: 'Ko 20 minut izbiraš, kaj bi gledal, in potem ne gledaš ničesar.' },
  { id: 'b-vsi-5', s: '', body: 'Ko telefon sredi dneva ostane brez baterije.' },
  { id: 'b-vsi-6', s: '', body: 'Ko se nihče ne zmeni, kdo komu dolguje denar.' },
  { id: 'b-vsi-7', s: '', body: 'Ko avtobus zamuja in nihče ne ve, koliko.' },
  { id: 'b-vsi-8', s: '', body: 'Ko dogovor za petek propade v petek.' },
  { id: 'b-gaming-1', s: 'gaming', body: 'Ko dobiš soigralce, ki po prvi rundi odnehajo.' },
  { id: 'b-gaming-2', s: 'gaming', body: 'Ko igra stane 80 € in ob izidu ne deluje.' },
  { id: 'b-sport-1', s: 'sport', body: 'Ko ne veš, ali v fitnesu sploh napreduješ.' },
  { id: 'b-sport-2', s: 'sport', body: 'Ko za ekipni šport vedno manjka en človek.' },
  { id: 'b-music-1', s: 'music', body: 'Ko bend nima kje vaditi.' },
  { id: 'b-music-2', s: 'music', body: 'Ko za dober lokalni koncert izveš dan prepozno.' },
  { id: 'b-cars-1', s: 'cars', body: 'Ko ne veš, ali je rabljen avto na oglasu v redu.' },
  { id: 'b-cars-2', s: 'cars', body: 'Ko ti mehanik pove ceno šele na koncu.' },
  { id: 'b-books-1', s: 'books', body: 'Ko knjige za domače branje v knjižnici zmanjka.' },
  { id: 'b-books-2', s: 'books', body: 'Ko pozabiš, kaj se je zgodilo v prejšnjem delu serije.' },
  { id: 'b-nature-1', s: 'nature', body: 'Ko ne veš, ali je goba užitna.' },
  { id: 'b-nature-2', s: 'nature', body: 'Ko na lepem kraju najdeš kup smeti.' },
  { id: 'b-mountains-1', s: 'mountains', body: 'Ko je pot zaprta, izveš pa šele na izhodišču.' },
  { id: 'b-mountains-2', s: 'mountains', body: 'Ko ne veš, ali je koča odprta.' },
  { id: 'b-winter-1', s: 'winter', body: 'Ko na smučišču pol dneva stojiš v vrsti.' },
  { id: 'b-winter-2', s: 'winter', body: 'Ko smučarska oprema stane več kot smučanje.' },
  { id: 'b-bikes-1', s: 'bikes', body: 'Ko kolesarska steza se kar konča.' },
  { id: 'b-bikes-2', s: 'bikes', body: 'Ko kolesa v mestu nimaš kje varno pustiti.' },
  { id: 'b-travel-1', s: 'travel', body: 'Ko vsak v skupini hoče drugam.' },
  { id: 'b-travel-2', s: 'travel', body: 'Ko najcenejša vozovnica na koncu ni najcenejša.' },
  { id: 'b-animals-1', s: 'animals', body: 'Ko ni nikogar, ki bi med dopustom pazil na žival.' },
  { id: 'b-animals-2', s: 'animals', body: 'Ko ne veš, ali je za veterinarja nujno ali ne.' },
  { id: 'b-plants-1', s: 'plants', body: 'Ko rastlina umre in ne veš, zakaj.' },
  { id: 'b-plants-2', s: 'plants', body: 'Ko poleti vsi hkrati podarjajo bučke.' },
  { id: 'b-food-1', s: 'food', body: 'Ko hrana v hladilniku propade, ker nanjo vsi pozabijo.' },
  { id: 'b-food-2', s: 'food', body: 'Ko nihče ne ve, kaj bi danes kuhali.' },
  { id: 'b-health-1', s: 'health', body: 'Ko na pregled čakaš več mesecev.' },
  { id: 'b-health-2', s: 'health', body: 'Ko veš, da je čas za spanje, pa še kar gledaš v telefon.' },
  { id: 'b-fashion-1', s: 'fashion', body: 'Ko oblačilo s spleta ni niti približno prave velikosti.' },
  { id: 'b-fashion-2', s: 'fashion', body: 'Ko je omara polna, obleči pa nimaš kaj.' },
  { id: 'b-anime-1', s: 'anime', body: 'Ko serijo prekinejo na najboljšem delu.' },
  { id: 'b-anime-2', s: 'anime', body: 'Ko moraš imeti tri naročnine za tri serije.' },
  { id: 'b-film-1', s: 'film', body: 'Ko ti nekdo pove konec.' },
  { id: 'b-film-2', s: 'film', body: 'Ko ne najdeš, kje se film sploh predvaja.' },
  { id: 'b-social-1', s: 'social', body: 'Ko odpreš telefon za minuto in mine ura.' },
  { id: 'b-social-2', s: 'social', body: 'Ko algoritem ti kaže samo še eno stvar.' },
  { id: 'b-photo-1', s: 'photo', body: 'Ko imaš 9000 slik in ne najdeš prave.' },
  { id: 'b-photo-2', s: 'photo', body: 'Ko nihče s skupinskega izleta ne pošlje slik.' },
  { id: 'b-art-1', s: 'art', body: 'Ko ti nekdo za delo ponudi »promocijo« namesto denarja.' },
  { id: 'b-art-2', s: 'art', body: 'Ko ne veš, koliko računati za svoje delo.' },
  { id: 'b-dance-1', s: 'dance', body: 'Ko ni prostora za vadbo.' },
  { id: 'b-dance-2', s: 'dance', body: 'Ko koreografijo vsi znajo malo drugače.' },
  { id: 'b-boardgames-1', s: 'boardgames', body: 'Ko vsi čakajo, da nekdo prebere pravila.' },
  { id: 'b-boardgames-2', s: 'boardgames', body: 'Ko za igro manjka en igralec.' },
  { id: 'b-tech-1', s: 'tech', body: 'Ko ne veš, kateri kos opreme je pokvarjen.' },
  { id: 'b-tech-2', s: 'tech', body: 'Ko dober telefon zavržeš zaradi baterije.' },
  { id: 'b-diy-1', s: 'diy', body: 'Ko za en vijak moraš kupiti sto vijakov.' },
  { id: 'b-diy-2', s: 'diy', body: 'Ko nimaš orodja, sosed pa ga ima.' },
  { id: 'b-money-1', s: 'money', body: 'Ko na koncu meseca ne veš, kam je šel denar.' },
  { id: 'b-money-2', s: 'money', body: 'Ko študentsko delo najdeš samo prek poznanstev.' },
  { id: 'b-school-1', s: 'school', body: 'Ko je vsak test objavljen drugje.' },
  { id: 'b-school-2', s: 'school', body: 'Ko so trije testi v istem tednu.' },
  { id: 'b-planet-1', s: 'planet', body: 'Ko ne veš, v kateri zabojnik gre embalaža.' },
  { id: 'b-planet-2', s: 'planet', body: 'Ko se delujoče stvari mečejo stran.' },
  { id: 'b-helping-1', s: 'helping', body: 'Ko želiš pomagati, pa ne veš, kje in komu.' },
  { id: 'b-helping-2', s: 'helping', body: 'Ko starejši sosed ne zna naročiti po spletu.' },
  { id: 'b-home-1', s: 'home', body: 'Ko se vsi prepirajo, kdo je na vrsti za pomivanje.' },
  { id: 'b-home-2', s: 'home', body: 'Ko vsa družina čaka, da popraviš njihove telefone.' },
  { id: 'b-village-1', s: 'village', body: 'Ko domačih pridelkov nihče ne najde.' },
  { id: 'b-village-2', s: 'village', body: 'Ko do najbližje trgovine potrebuješ avto.' },
];
export const bankById = Object.fromEntries(BANK.map((b) => [b.id, b]));
export const DECK_SIZE = 15;
// Kup kart za enega dijaka: skupne karte (da se da primerjati), potem karte iz njegovih scen.
export function hateDeck(scenes, uid) {
  const by = (a, b) => hashIdx(uid + a.id, 1e6) - hashIdx(uid + b.id, 1e6);
  const common = BANK.filter((b) => !b.s).slice(0, 6);
  const own = (n) => BANK.filter((b) => scenes.includes(b.s) && b.id.endsWith('-' + n)).sort(by);
  const deck = [...common, ...[...own(1), ...own(2)].slice(0, DECK_SIZE - common.length)];
  const rest = BANK.filter((b) => !deck.includes(b)).sort((a, b) => (a.s ? 1 : 0) - (b.s ? 1 : 0) || by(a, b));
  return [...deck, ...rest].slice(0, DECK_SIZE).sort(by);
}
// »Jezi me, ko …« → shranimo kot »Ko …«
export function asProblem(t) {
  t = String(t || '').trim().replace(/^(jezi me,?\s*)?(ko\s+|…\s*|\.\.\.\s*)?/i, '').trim();
  return t ? 'Ko ' + t : '';
}
export const afterKo = (body) => String(body || '').replace(/^Ko\s+/, '… ');

// Pomoč, če pri lastnem problemu nič ne pride na misel.
export const PROMPTS = [
  { id: 'time', q: 'Kaj ti je ta teden pojedlo največ časa?' },
  { id: 'why', q: 'Kdaj si nazadnje pomislil: »Zakaj tega še ni?«' },
  { id: 'hard', q: 'Kaj se doma ali v šoli še vedno dela na težji način?' },
  { id: 'pay', q: 'Za kaj bi takoj dal 5 €, samo da je rešeno?' },
];

// Karte za idejo v ekipi: vsak telefon dobi po eno iz vsakega kupa.
export const IDEA_CARDS = [
  { id: 'form', tag: 'KAJ', o: ['Discord bot', 'Spletna stran', 'Igra', 'Naprava z ESP32', 'Mobilna aplikacija', 'AI pomočnik', 'Razširitev za brskalnik', 'Zemljevid', 'Zaslon na hodniku', 'Tržnica'] },
  { id: 'who', tag: 'ZA KOGA', o: ['za starše', 'za babice in dedke', 'za en sam razred', 'za male trgovine', 'za športne klube', 'za voznike', 'za učitelje', 'za sosede', 'za prvošolce', 'za ljudi, ki sovražijo telefone'] },
  { id: 'twist', tag: 'TWIST', o: ['z enim samim gumbom', 'brez prijave', 'z nagradami', 'brez interneta', 'na glasovne ukaze', 'z lestvico najboljših', 'z zemljevidom', 'z enim obvestilom na teden', 'brez zaslona', 'za 10 € na leto'] },
];

// Vibe check: 6 vprašanj. c = komentar Mojstra, {p} = odstotek.
export const QUESTIONS = [
  {
    id: 'ambition', tag: 'ISKRENO', q: 'Kaj pričakuješ od RPS?',
    o: ['Da ga opravim. Brez drame.', 'Projekt, ki res deluje.', 'Pravi produkt. Morda startup.'],
    c: ['{p} % bi ga samo opravilo. Zabeleženo brez obsojanja.', '{p} % hoče nekaj, kar deluje. Razumen plan.', '{p} % gre na vse ali nič. Vlagatelji so pozorni.'],
  },
  {
    id: 'rhythm', tag: 'RITEM', q: 'Kdaj ti delo najbolj steče?',
    o: ['Zjutraj', 'Popoldne', 'Po polnoči', 'Ko mi gori pod nogami'],
    c: ['{p} % je jutranjih ptic. Redka vrsta.', '{p} % dela popoldne. Statistično normalno.', '{p} % dela po polnoči. Starši so obveščeni. (Niso.)', '{p} % potrebuje rok. Rok bo.'],
  },
  {
    id: 'deadline', tag: 'ROK JE JUTRI', q: 'Aplikacija ne dela, oddaja je ob 8.00. Kaj narediš?',
    o: ['Promptam do treh zjutraj', 'Polepšam dizajn, morda ne opazijo', 'Pišem stranki in kupim čas', 'Grem spat. Jutri je nov dan.'],
    c: ['{p} % bi promptalo do treh. Tokeni se že tresejo.', '{p} % bi problem rešilo z lepšim gumbom. Klasika.', '{p} % bi kupilo čas. Rojeni direktorji.', '{p} % gre spat. Zdravo. Tvegano.'],
  },
  {
    id: 'chat', tag: 'SKUPINSKI KLEPET', q: 'Ko ti ekipa piše …',
    o: ['odgovorim v 5 minutah', 'odgovorim do večera', 'preberem in pozabim', 'imam utišano od 2023'],
    c: ['{p} % odgovori v 5 minutah. Domnevno.', '{p} % odgovori do večera. Sprejemljivo.', '{p} % prebere in pozabi. Sistem si je zapomnil.', '{p} % ima utišano od 2023. Legende.'],
  },
  {
    id: 'slacker', tag: 'DRAMA', q: 'Nekdo v ekipi ne dela nič. Kaj narediš?',
    o: ['Naredim namesto njega', 'Povem mu naravnost', 'Povem učitelju', 'Ta nekdo sem jaz'],
    c: ['{p} % bi delalo za druge. Pazite nase.', '{p} % pove naravnost. Spoštovanje.', '{p} % gre k učitelju. Učitelj kima.', '{p} % je ta nekdo. Hvala za iskrenost.'],
  },
  {
    id: 'mascot', tag: 'NAJPOMEMBNEJŠE VPRAŠANJE', q: 'Maskota vašega projekta je:',
    o: ['Mačka', 'Robot', 'Krompir', 'Brez maskote. Resni smo.'],
    c: ['{p} % izbere mačko. Internet odobrava.', '{p} % izbere robota. Predvidljivo.', '{p} % izbere krompir. Spoštovanje.', '{p} % je resnih. Zabeleženo.'],
  },
];

// Startup kartice v ekipi
export const CARDS = [
  { id: 'who', tag: 'KDO', q: 'Kdo točno to potrebuje? Ena konkretna oseba.', hint: 'Npr. 17-letni gamer, ki vsak večer igra ranked' },
  { id: 'today', tag: 'KAKO ZDAJ', q: 'Kako ta oseba to rešuje danes?', hint: 'Npr. soigralce išče na Discordu in upa na najboljše' },
  { id: 'mvp', tag: 'PRVA VERZIJA', q: 'Kaj je najmanjša verzija, ki jo naredite v dveh tednih?', hint: 'Npr. stran z enim obrazcem in seznamom' },
  { id: 'pay', tag: '10 € NA LETO', q: 'Zakaj bi kdo za to plačal 10 € na leto?', hint: 'Npr. ker mu vsak teden prihrani eno uro' },
];

export const AMBITION_LABEL = ['VARČNI NAČIN', 'SOLIDNO', 'NA POLNO'];
export const BAR_COLORS = ['#1A1530', '#2F5BD9', '#D61F7C', '#E2571E'];
export const INVEST_TOTAL = 1000;
export const INVEST_STEP = 100;

export const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newRoomCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  return s;
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
export function short(s, n = 26) {
  s = String(s || '').trim();
  return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
}
export function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
// stabilen "naključni" indeks iz niza (npr. uid)
export function hashIdx(str, n) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return n ? (h >>> 0) % n : 0;
}
