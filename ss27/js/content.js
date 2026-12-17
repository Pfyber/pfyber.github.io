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
  pains: 480,
  worst_write: 150,
  worst_vote: 120,
  worst_flip: 180,
  slot: 90,
  shark: 300,
  vibe: 30,
  g_seed: 300,
  g_canvas: 120,
  g_name: 150,
};

// Nivoji (za trak na vrhu in lobby)
export const LEVELS = [
  { id: 'scenes', n: '01', t: 'SCENE', d: 'Kaj te zanima. Vsaj tri stvari.' },
  { id: 'pains', n: '02', t: 'LOV NA PROBLEME', d: 'Kaj jezi tebe in tvoje ljudi.' },
  { id: 'worst', n: '03', t: 'NAJSLABŠA IDEJA', d: 'Najprej grozna aplikacija. Potem jo popraviš.' },
  { id: 'slot', n: '04', t: 'ENOROKI BANDIT', d: 'Problem + scena + twist = ideja.' },
  { id: 'shark', n: '05', t: 'SHARK TANK', d: '1000 € navideznega denarja za ideje.' },
  { id: 'vibe', n: '06', t: 'VIBE CHECK', d: 'Šest vprašanj. Iskreno.' },
  { id: 'groups', n: '07', t: 'STARTUP V 12 MIN', d: 'Anonimna ekipa: ideja, kartice, ime.' },
  { id: 'reveal', n: '08', t: 'RAZKRITJE', d: 'Dobiš številko. Najdeš ekipo.' },
];
export function levelIndex(phase) {
  return ({ lobby: 0, scenes: 1, pains: 2, worst: 3, slot: 4, shark: 5, vibe: 6, match: 7, g_seed: 7, g_canvas: 7, g_name: 7, reveal: 8, done: 8 })[phase] ?? 0;
}
// Vsak nivo ima svojo barvo (0 lobby … 8 razkritje)
export const LEVEL_COLORS = ['#C6F432', '#6EA8FF', '#FF7A4D', '#FF6FB5', '#FFD23F', '#3DDC97', '#B69CFF', '#4FE3DD', '#C6F432'];
// temnejša različica barve za besedilo na belih karticah
export const LEVEL_INK = ['#4C6B00', '#1E4FCC', '#C23A0E', '#C2186E', '#8A6500', '#0E7A4C', '#5B3CC4', '#0B7F7A', '#4C6B00'];
export const LEVEL_NAME = { scenes: 'SCENE', pains: 'LOV NA PROBLEME', worst: 'NAJSLABŠA IDEJA', slot: 'ENOROKI BANDIT', shark: 'SHARK TANK', vibe: 'VIBE CHECK', match: 'KOVANJE EKIP', g_seed: 'IDEJA', g_canvas: 'KARTICE', g_name: 'IME', reveal: 'RAZKRITJE', done: 'KONEC' };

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

// Vprašanja za razmislek pri lovu na bolečino (vidna vsa naenkrat).
export const PROMPTS = [
  { id: 'time', q: 'Kaj ti je ta teden pojedlo največ časa?' },
  { id: 'why', q: 'Kdaj si nazadnje pomislil: »Zakaj tega še ni?«' },
  { id: 'hard', q: 'Kaj se doma, v šoli ali v tvoji sceni še vedno dela na težji način?' },
  { id: 'pay', q: 'Za kaj bi takoj dal 5 €, samo da je rešeno?' },
];

// Twisti za slot machine
export const TWISTS = [
  'za babico in dedka', 'kot igra', 'brez zaslona', 'z ESP32 senzorjem', 'za 10 € na leto', 'samo za tvoj razred',
  'z AI sogovornikom', 'za lokalno podjetje', 'z enim samim gumbom', 'za starše', 'kot Discord bot', 'brez interneta',
  'za ljudi, ki sovražijo telefone', 'na naročnino', 'z zemljevidom', 'z nagradami',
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
