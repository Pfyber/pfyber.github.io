# Startup Simulator 2027

Jackbox-style igra za RPS: razred odkljuka, kaj ga jezi, algoritem skuje anonimne ekipe po 3 (ostanek po 4), ekipe skupaj izberejo problem, idejo in ime, razred vlaga v njihove startupe, na koncu vsak telefon pokaže številko ekipe.

- `index.html`: telefon (QR koda vodi sem)
- `host.html`: projektor in upravljanje igre
- `admin.html`: samo za Mojstra (brisanje zapisov, odstranjevanje igralcev, zaklep sobe)
- Brez builda. Čisti HTML, CSS in JS moduli.

## 1. Hitri preizkus (demo, brez Supabase)

Dokler je `js/config.js` prazen, igra teče v **demo načinu**: vse je v enem brskalniku.

```bash
python3 -m http.server 8000
```

1. Odpri `http://localhost:8000/host.html`
2. Spodaj levo klikni `···` → `+6 BOTOV` (večkrat za cel razred)
3. Odpri še 1–2 zavihka `http://localhost:8000/?r=KODA` kot "telefone"
4. Na projektorju pritiskaj **presledni ali →**

Boti sami pišejo probleme, glasujejo, odgovarjajo in predlagajo imena. Ko greš v živo, ti boti niso na voljo.

## 2. Supabase (zastonj)

1. Ustvari projekt na [supabase.com](https://supabase.com).
2. **Authentication → Sign In / Providers → Allow anonymous sign-ins**: vklopi.
3. **Authentication → Rate Limits → anonymous sign-ins**: privzeto je ~30 na uro na IP. Cela šola gre ven z enim IP-jem, zato nastavi vsaj **200**.
4. **SQL Editor → New query**: prilepi `supabase/schema.sql` in klikni **Run**. Če baza že obstaja, zadošča `supabase/v3-moderiranje.sql`.
5. **Project Settings → API**: kopiraj `Project URL` in `anon public` ključ v `js/config.js`.

Anon ključ je javen po namenu. Podatke ščiti RLS v shemi.

## 3. GitHub Pages

1. Nov repo (npr. `ss27`), naloži vse datoteke v koren.
2. **Settings → Pages → Deploy from a branch → main / root**.
3. Projektor: `https://<ime>.github.io/ss27/host.html`
4. Telefoni: QR koda na projektorju (ali `https://<ime>.github.io/ss27/` in koda sobe).

## Med igro

| Tipka / gumb | Kaj naredi |
|---|---|
| Presledek ali → | Naslednji korak |
| `···` → `+60 S` | Podaljša časovnik |
| `···` → `PRESKOČI RAVEN` | Skoči na naslednjo raven (dvojni klik) |
| `···` → `ADMIN` | Odpre admin stran |
| `···` → `NOVA SOBA` | Nova igra (dvojni klik) |
| `PRENESI CSV` | Na koncu: skupine, imena, semena, stopnje ambicije |

Potek (časi v `js/content.js` → `DURATION`), skupaj približno 40 minut:

1. **Scene** · 1,5 min · vsaj 3 zanimanja
2. **Te jezi?** · 3 min · 15 pripravljenih problemov, ja ali ne
3. **Tvoj problem** · 4 min · dokončaj »Jezi me, ko …«, potem »tudi mene«
4. **Najslabša ideja** · 4 min · grozna aplikacija, glasovanje, oder
5. **Vibe check** · 6 × 30 s
6. **Startup v ekipi** · kovanje → problem 2,5 min → ideja s kartami 5,5 min → 4 kartice po 1,5 min → ime 2 min
7. **Shark Tank** · 4 min · 1000 € v ideje drugih ekip
8. **Razkritje** · številka, ime, ideja in vložen denar

## Admin

Projektor: `···` → `ADMIN ↗` (isti brskalnik). Za telefon: na admin strani `POVEŽI TELEFON` in skeniraj QR. Koda da polne pravice, zato je ne kaži razredu. Povezava velja tudi za naslednje sobe.

Odstranitev igralca izbriše vse njegove zapise in mu prepreči vrnitev v sobo. Kdor pobriše podatke brskalnika, je za igro nov telefon, zato po odstranitvi zakleni sobo.

Vsebino (scene, kartice, pripravljeni problemi, karte, vprašanja, komentarji Mojstra) urejaš v `js/content.js`. Po spremembi kode povečaj `?v=` v uvozih, da telefoni ne berejo stare verzije.

## Kako deluje ujemanje (`js/match.js`)

1. **Ambicija je trd filter.** »Kaj hočeš od RPS?« da osnovo. »Ta nekdo sem jaz« jo zniža na varčni način.
2. Če se vedra ne dajo razdeliti na 3 in 4, se ljudje premaknejo med sosednjimi vedri. Navzdol je poceni, navzgor drago. Varčni in full send nikoli nista v isti skupini.
3. Znotraj vedra lokalno iskanje (40 naključnih začetkov + zamenjave) maksimira podobnost: skupne scene, isti problemi (napisani, »tudi mene« ali »ja, jezi«), isti ritem dela. Vlog ni.
4. Številke skupin so naključne.

## Anonimnost

- Nihče ne vpiše imena. Vsak telefon je naključen anonimni ID.
- Odgovore in glasove vidi samo lastnik in gostitelj (RLS).
- Vsebino skupine vidijo samo njeni člani. Projektor kaže samo števila.
- Stopnja ambicije se nikoli ne pokaže na projektorju. Vidi jo samo skupina na svojih telefonih in ti v CSV.

## Dobro vedeti

- Brezplačen Supabase projekt zaspi po 7 dneh brez aktivnosti. Pred uro ga po potrebi zbudi v nadzorni plošči.
- Projektor naj bo odprt na računalniku, ki ostane prižgan do konca. Če ga osvežiš, nadaljuje isto sobo.
- Telefon, ki se pridruži po kovanju, nima skupine. Dodaš ga na admin strani: `IGRALCI` → `DODAJ V EKIPO`.
