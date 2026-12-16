// Vsa vsebina igre na enem mestu. Spreminjaj tukaj.

export const TITLE_YEAR = new Date().getFullYear() + 1;

// Šolsko leto (september–avgust), npr. 26/27
export function season() {
  const d = new Date();
  const y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1;
  return `${String(y).slice(2)}/${String(y + 1).slice(2)}`;
}

// Trajanje faz v sekundah
export const DURATION = {
  problems: 300,
  ideas: 300,
  quiz: 30,
  bids: 75,
  g_ideas: 420,
  g_name: 180,
};

export const PHASES = [
  { id: 'problems', n: '01', t: 'ZID PROBLEMOV', d: 'Kaj jezi tebe, domače, prijatelje, tvojo sceno.' },
  { id: 'ideas', n: '02', t: 'TOVARNA IDEJ', d: 'Aplikacije, ki bi to rešile. Glasujemo.' },
  { id: 'quiz', n: '03', t: 'VPRAŠALNIK', d: '12 iskrenih vprašanj o tem, kako delaš.' },
  { id: 'bids', n: '04', t: 'KAJ GRADIŠ', d: '100 kovancev za žanre, ki te vlečejo.' },
  { id: 'groups', n: '05', t: 'SKUPINE', d: 'Anonimno: ideje, glasovi, ime.' },
  { id: 'reveal', n: '06', t: 'RAZKRITJE', d: 'Dobiš številko in poiščeš svoje.' },
];

// Katera faza v traku na vrhu (1..6)
export function phaseIndex(phase) {
  return ({ lobby: 0, problems: 1, ideas: 2, quiz: 3, bids: 4, match: 5, g_ideas: 5, g_name: 5, reveal: 6, done: 6 })[phase] ?? 0;
}

export const CATS = [
  { id: 'sola', label: 'ŠOLA', color: '#C6F432', hint: 'Npr. nikoli ne vem, kdaj je kateri test …' },
  { id: 'doma', label: 'DOMA', color: '#7AA7FF', hint: 'Npr. vsak teden vržemo stran hrano …' },
  { id: 'frendi', label: 'FRENDI', color: '#E8EAED', hint: 'Npr. nihče se ne zmeni, kdo plača …' },
  { id: 'scena', label: 'SCENA', color: '#FF6A3D', hint: 'Gamerji, šport, glasba, avti … kaj jezi tvojo sceno?' },
];
export const catById = Object.fromEntries(CATS.map((c) => [c.id, c]));

export const GENRES = [
  { id: 'web', label: 'Splet / SaaS', short: 'SPLET' },
  { id: 'ai', label: 'AI', short: 'AI' },
  { id: 'mobile', label: 'Mobilna app', short: 'MOBILNA' },
  { id: 'games', label: 'Igre', short: 'IGRE' },
  { id: 'art', label: 'Interaktivna umetnost', short: 'UMETNOST' },
  { id: 'iot', label: 'Strojna oprema / IoT', short: 'IOT' },
  { id: 'perf', label: 'Hitrost: Rust, Go', short: 'HITROST' },
  { id: 'auto', label: 'Avtomatizacija', short: 'AVTOMATIZACIJA' },
  { id: 'market', label: 'Tržnica / skupnost', short: 'TRŽNICA' },
  { id: 'oss', label: 'Odprta koda', short: 'ODPRTA KODA' },
];

// 12 vprašanj. c = komentar Mojstra za vsako možnost, {p} = odstotek.
export const QUESTIONS = [
  {
    id: 'deadline', tag: 'ROK JE JUTRI', q: 'App ne dela. Oddaja je ob 8:00. Kaj narediš?',
    o: ['Prompt do treh zjutraj', 'Polepšam dizajn, da ne opazijo', 'Pokličem stranko in kupim čas', 'Grem spat. Jutri je nov dan.'],
    c: ['{p} % razreda bo promptalo do treh zjutraj. Tokeni se že bojijo.', '{p} % bi problem rešilo z lepšim gumbom. Klasika.', '{p} % bi stranki prodalo zgodbo. Bodoči direktorji.', '{p} % gre spat. Zdravo, a nevarno.'],
  },
  {
    id: 'rhythm', tag: 'RITEM', q: 'Kdaj si najbolj produktiven?',
    o: ['Zjutraj ob kavi', 'Popoldne po šoli', 'Po polnoči', 'Ko me nekdo potisne'],
    c: ['{p} % je jutranjih ptic. Redka vrsta.', '{p} % dela popoldne. Normalni ljudje.', '{p} % je nočnih sov. Starši, oprostite.', '{p} % rabi brco. Učitelj si je zapisal.'],
  },
  {
    id: 'ai', tag: 'AI', q: 'AI ti napiše 500 vrstic kode. Ti:',
    o: ['Kopiram in molim', 'Preberem vsaj komentarje', 'Hočem razumeti vsako vrstico', 'Kaj je koda?'],
    c: ['{p} % kopira in moli. Bog pomagaj produkciji.', '{p} % prebere komentarje. Zlata sredina.', '{p} % hoče razumeti vse. Spoštovanje.', '{p} % ne ve, kaj je koda. Vsaj iskreno.'],
  },
  {
    id: 'pitch', tag: 'PREDSTAVITEV', q: 'Na predstavitvi pred razredom si tisti, ki …',
    o: ['… govori', '… klika slajde', '… je tisti dan »bolan«', '… je naredil slajde'],
    c: ['{p} % bi govorilo. Mikrofon bo vroč.', '{p} % bi klikalo slajde. Tudi to je vloga.', '{p} % bo na dan predstavitve »bolanih«. Zapisano.', '{p} % dela slajde v ozadju. Tihi junaki.'],
  },
  {
    id: 'ambition', tag: 'ISKRENO', q: 'Kaj hočeš od RPS?',
    o: ['Samo opraviti. Brez drame.', 'Nekaj, kar res dela.', 'Pravi produkt ali startup.'],
    c: ['{p} % hoče samo opraviti. Iskrenost cenimo.', '{p} % hoče nekaj, kar dela. Dober plan.', '{p} % gre na polno. Pazi se, POPRI.'],
  },
  {
    id: 'chat', tag: 'SKUPINSKI KLEPET', q: 'V skupinskem klepetu …',
    o: ['Odgovorim v 5 minutah', 'Odgovorim do večera', 'Vidim, ne odgovorim', 'Imam utišano od 2023'],
    c: ['{p} % odgovori v 5 minutah. Res?', '{p} % odgovori do večera. Sprejemljivo.', '{p} % vidi in ne odgovori. Vemo.', '{p} % ima utišano od 2023. Legende.'],
  },
  {
    id: 'role', tag: 'VLOGA', q: 'Tvoj idealen prispevek v ekipi:',
    o: ['Koda', 'Dizajn in izgled', 'Ljudje, prodaja, pitch', 'Spajkanje, 3D tisk, strojna oprema'],
    c: ['{p} % bi kodiralo. AI je vesel.', '{p} % bi delalo dizajn. Končno lepe aplikacije.', '{p} % bi prodajalo. Kdo bo pa delal?', '{p} % bi spajkalo. MladLab čaka.'],
  },
  {
    id: 'slacker', tag: 'DRAMA', q: 'Nekdo v ekipi ne dela nič. Ti:',
    o: ['Naredim namesto njega', 'Povem mu naravnost', 'Povem učitelju', 'Ta nekdo sem jaz'],
    c: ['{p} % bi delalo namesto drugih. Pazite nase.', '{p} % pove naravnost. Drama zagotovljena.', '{p} % gre k učitelju. Učitelj je to opazil.', '{p} % priznava, da so oni ta nekdo. Hvala za iskrenost.'],
  },
  {
    id: 'money', tag: 'PRORAČUN', q: 'Dobiš 100 € za projekt. Kam gredo?',
    o: ['Strežnik in domena', 'Oglasi na Instagramu', 'Pica za ekipo', 'Prihranim, mogoče rabimo'],
    c: ['{p} % bi kupilo strežnik. Inženirji.', '{p} % bi šlo v oglase. Marketingarji.', '{p} % bi kupilo pico. Prioritete.', '{p} % bi prihranilo. Bodoči računovodje.'],
  },
  {
    id: 'users', tag: 'UPORABNIKI', q: 'Kdo bo uporabljal tvojo app?',
    o: ['Jaz in moji frendi', 'Cela šola', 'Podjetje, ki plača', 'Cel svet. Seveda.'],
    c: ['{p} % dela za frende. Tako se začne vsak startup.', '{p} % cilja na šolo. Dosegljivo.', '{p} % hoče plačljivo stranko. Tako se dela.', '{p} % cilja na cel svet. Seveda.'],
  },
  {
    id: 'solo', tag: 'DELO', q: 'Najraje delam …',
    o: ['Sam, pustite me', 'V paru', 'V skupini, več glav', 'Tako, da delajo drugi'],
    c: ['{p} % dela najraje samo. Skupine bodo zabavne.', '{p} % dela v paru. Lepo.', '{p} % hoče več glav. Pazite na preveč kuharjev.', '{p} % hoče, da delajo drugi. Hvala za opozorilo.'],
  },
  {
    id: 'mascot', tag: 'NAJPOMEMBNEJŠE', q: 'Maskota vašega projekta bi bila:',
    o: ['Mačka', 'Robot', 'Krompir', 'Ne rabimo maskote. Smo resni.'],
    c: ['{p} % hoče mačko. Internet se strinja.', '{p} % hoče robota. Predvidljivo.', '{p} % hoče krompir. Spoštovanje.', '{p} % je resnih. Dolgočasno, a OK.'],
  },
];

export const AMBITION_LABEL = ['VARČNI NAČIN', 'SOLIDNO', 'FULL SEND'];

export const BAR_COLORS = ['#C6F432', '#7AA7FF', '#E8EAED', '#FF6A3D'];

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
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m + ':' + String(s).padStart(2, '0');
}
