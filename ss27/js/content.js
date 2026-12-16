// Vsa vsebina igre na enem mestu. Spreminjaj tukaj.

export const TITLE_YEAR = new Date().getFullYear() + 1;

// Šolsko leto (september–avgust), npr. 26/27
export function season() {
  const d = new Date();
  const y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1;
  return `${String(y).slice(2)}/${String(y + 1).slice(2)}`;
}

export const TAGLINE = `Leto ${TITLE_YEAR}. AI napiše vso kodo. Edino, kar je še redko, je dober problem.`;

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
  { id: 'scenes', n: '01', t: 'SCENE', d: 'Vsaj 3 stvari, ki te zanimajo.' },
  { id: 'pains', n: '02', t: 'LOV NA BOLEČINO', d: 'Kaj jezi tebe, domače, tvojo sceno.' },
  { id: 'worst', n: '03', t: 'NAJSLABŠA IDEJA', d: 'Grozna app. Potem jo obrneš.' },
  { id: 'slot', n: '04', t: 'SLOT MACHINE', d: 'Problem × scena × twist.' },
  { id: 'shark', n: '05', t: 'SHARK TANK', d: '1000 € vložiš v ideje.' },
  { id: 'vibe', n: '06', t: 'VIBE CHECK', d: '6 iskrenih vprašanj.' },
  { id: 'groups', n: '07', t: 'STARTUP V 12 MIN', d: 'Anonimna skupina, seme, kartice.' },
  { id: 'reveal', n: '08', t: 'RAZKRITJE', d: 'Številka. Poišči svoje.' },
];
export function levelIndex(phase) {
  return ({ lobby: 0, scenes: 1, pains: 2, worst: 3, slot: 4, shark: 5, vibe: 6, match: 7, g_seed: 7, g_canvas: 7, g_name: 7, reveal: 8, done: 8 })[phase] ?? 0;
}
// Vsak nivo ima svojo barvo (0 lobby … 8 razkritje)
export const LEVEL_COLORS = ['#C6F432', '#6EA8FF', '#FF5A36', '#FF4FA3', '#FFD23F', '#2EE08A', '#B69CFF', '#3EE6E0', '#C6F432'];
export const LEVEL_NAME = { scenes: 'SCENE', pains: 'LOV NA BOLEČINO', worst: 'NAJSLABŠA IDEJA', slot: 'SLOT MACHINE', shark: 'SHARK TANK', vibe: 'VIBE CHECK', match: 'KOVANJE', g_seed: 'SEME', g_canvas: 'STARTUP KARTICE', g_name: 'IME', reveal: 'RAZKRITJE', done: 'KONEC' };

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
  { id: 'social', label: 'TikTok in Insta' },
  { id: 'photo', label: 'Foto in video' },
  { id: 'art', label: 'Umetnost in dizajn' },
  { id: 'dance', label: 'Ples' },
  { id: 'boardgames', label: 'Družabne igre' },
  { id: 'tech', label: 'Tech in hardware' },
  { id: 'diy', label: 'Delavnica in DIY' },
  { id: 'money', label: 'Denar in posel' },
  { id: 'school', label: 'Šola in učenje' },
  { id: 'planet', label: 'Okolje in podnebje' },
  { id: 'helping', label: 'Pomoč drugim' },
  { id: 'home', label: 'Družina in dom' },
  { id: 'village', label: 'Kmetija in podeželje' },
];
export const sceneById = Object.fromEntries(SCENES.map((s) => [s.id, s]));

// Kartice za lov na bolečino. {scene} se zamenja z izbrano sceno.
export const PROMPTS = [
  { id: 'screen', tag: 'ODPRI ČAS ZASLONA', q: 'Katera app ti je včeraj pojedla največ časa? Kaj te v njej jezi?', hint: 'Npr. na YouTubu 20 minut iščem, kaj bi gledal …' },
  { id: 'paid', tag: 'DENAR', q: 'Za kaj si plačal, pa ni bilo vredno?', hint: 'Npr. kupil sem rabljene superge, ki so bile fake …' },
  { id: 'scene', tag: 'TVOJA SCENA', q: 'Kaj v sceni »{scene}« vsi delajo narobe ali jih jezi?', hint: 'Npr. nihče ne ve, kateri trening zares deluje …' },
  { id: 'manual', tag: 'DOMA', q: 'Kaj starši ali stari starši še vedno delajo ročno ali na papir?', hint: 'Npr. babi piše recepte na listke, ki se izgubijo …' },
  { id: 'search', tag: 'NI NAJDENO', q: 'Kaj zadnjič nisi našel ne na Googlu ne na TikToku?', hint: 'Npr. kje v Kranju lahko popravim telefon pod 30 € …' },
  { id: 'school', tag: 'ŠOLA', q: 'Kaj na šoli traja 10× dlje, kot bi moralo?', hint: 'Npr. iskanje, kdo ima kateri zapisek …' },
  { id: 'friends', tag: 'FRENDI', q: 'Kaj se v vaši skupini prijateljev vedno zalomi?', hint: 'Npr. nikoli se ne zmenimo, kdo vozi …' },
  { id: 'pay5', tag: '5 € TAKOJ', q: 'Za kaj bi takoj dal 5 €, če bi to obstajalo?', hint: 'Npr. da mi nekdo pove, kateri rabljen avto je OK …' },
];
export const promptById = Object.fromEntries(PROMPTS.map((p) => [p.id, p]));
export const PROMPT_COLORS = ['#C6F432', '#7AA7FF', '#FF6A3D', '#E8EAED'];
export const promptColor = (id) => PROMPT_COLORS[Math.max(0, PROMPTS.findIndex((p) => p.id === id)) % PROMPT_COLORS.length];

// Twisti za slot machine
export const TWISTS = [
  'za babice in dedke', 'kot igra', 'brez zaslona', 'z ESP32 senzorjem', 'za 10 € na leto', 'za tvoj razred',
  'z AI, ki se pogovarja', 'za lokalno podjetje', 'v enem kliku', 'za starše', 'kot Discord bot', 'ki deluje brez interneta',
  'za ljudi, ki sovražijo telefone', 'kot naročnina', 'z zemljevidom', 'ki te nagradi',
];

// Vibe check: 6 vprašanj. c = komentar Mojstra, {p} = odstotek.
export const QUESTIONS = [
  {
    id: 'ambition', tag: 'ISKRENO', q: 'Kaj hočeš od RPS?',
    o: ['Samo opraviti. Brez drame.', 'Nekaj, kar res dela.', 'Pravi produkt ali startup.'],
    c: ['{p} % hoče samo opraviti. Iskrenost cenimo.', '{p} % hoče nekaj, kar dela. Dober plan.', '{p} % gre na polno. Pazi se, POPRI.'],
  },
  {
    id: 'rhythm', tag: 'RITEM', q: 'Kdaj si najbolj produktiven?',
    o: ['Zjutraj ob kavi', 'Popoldne po šoli', 'Po polnoči', 'Ko me nekdo potisne'],
    c: ['{p} % je jutranjih ptic. Redka vrsta.', '{p} % dela popoldne. Normalni ljudje.', '{p} % je nočnih sov. Starši, oprostite.', '{p} % rabi brco. Učitelj si je zapisal.'],
  },
  {
    id: 'deadline', tag: 'ROK JE JUTRI', q: 'App ne dela. Oddaja je ob 8:00. Kaj narediš?',
    o: ['Prompt do treh zjutraj', 'Polepšam dizajn, da ne opazijo', 'Pokličem stranko in kupim čas', 'Grem spat. Jutri je nov dan.'],
    c: ['{p} % bo promptalo do treh zjutraj. Tokeni se že bojijo.', '{p} % bi problem rešilo z lepšim gumbom. Klasika.', '{p} % bi stranki prodalo zgodbo. Bodoči direktorji.', '{p} % gre spat. Zdravo, a nevarno.'],
  },
  {
    id: 'chat', tag: 'SKUPINSKI KLEPET', q: 'V skupinskem klepetu …',
    o: ['Odgovorim v 5 minutah', 'Odgovorim do večera', 'Vidim, ne odgovorim', 'Imam utišano od 2023'],
    c: ['{p} % odgovori v 5 minutah. Res?', '{p} % odgovori do večera. Sprejemljivo.', '{p} % vidi in ne odgovori. Vemo.', '{p} % ima utišano od 2023. Legende.'],
  },
  {
    id: 'slacker', tag: 'DRAMA', q: 'Nekdo v ekipi ne dela nič. Ti:',
    o: ['Naredim namesto njega', 'Povem mu naravnost', 'Povem učitelju', 'Ta nekdo sem jaz'],
    c: ['{p} % bi delalo namesto drugih. Pazite nase.', '{p} % pove naravnost. Drama zagotovljena.', '{p} % gre k učitelju. Učitelj je to opazil.', '{p} % priznava, da so oni ta nekdo. Hvala za iskrenost.'],
  },
  {
    id: 'mascot', tag: 'NAJPOMEMBNEJŠE', q: 'Maskota vašega projekta bi bila:',
    o: ['Mačka', 'Robot', 'Krompir', 'Ne rabimo maskote. Smo resni.'],
    c: ['{p} % hoče mačko. Internet se strinja.', '{p} % hoče robota. Predvidljivo.', '{p} % hoče krompir. Spoštovanje.', '{p} % je resnih. Dolgočasno, a OK.'],
  },
];

// Startup kartice v skupini
export const CARDS = [
  { id: 'who', tag: 'KDO', q: 'Kdo točno to rabi? Ena konkretna oseba.', hint: 'Npr. 17-letni gamer, ki igra ranked vsak večer' },
  { id: 'today', tag: 'KAKO DANES', q: 'Kako to ta oseba rešuje danes?', hint: 'Npr. išče soigralce na Discordu in upa na najboljše' },
  { id: 'mvp', tag: 'NAJMANJŠA VERZIJA', q: 'Kaj je najmanjša verzija, ki jo naredite v 2 tednih?', hint: 'Npr. spletna stran z enim obrazcem in seznamom' },
  { id: 'pay', tag: 'ZAKAJ 10 €/LETO', q: 'Zakaj bi kdo za to plačal 10 € na leto?', hint: 'Npr. ker mu prihrani eno uro na teden' },
];

export const AMBITION_LABEL = ['VARČNI NAČIN', 'SOLIDNO', 'FULL SEND'];
export const BAR_COLORS = ['#C6F432', '#7AA7FF', '#E8EAED', '#FF6A3D'];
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
