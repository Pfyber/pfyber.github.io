# Startup Simulator 2027

Jackbox-style igra za RPS: razred anonimno zbere probleme in ideje, odgovori na 12 vprašanj, razdeli 100 kovancev po žanrih, algoritem jih skuje v skupine po 3 (ostanek po 4), skupine anonimno izberejo seme ideje in ime, na koncu vsak telefon pokaže številko skupine.

- `index.html`: telefon (QR koda vodi sem)
- `host.html`: projektor in upravljanje igre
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
4. **SQL Editor → New query**: prilepi `supabase/schema.sql` in klikni **Run**.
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
| `···` → `NOVA SOBA` | Nova igra (dvojni klik) |
| `PRENESI CSV` | Na koncu: skupine, imena, semena, stopnje ambicije |

Potek (časi v `js/content.js` → `DURATION`). Soba ostane odprta, zato lahko igro razdeliš na dve uri.

**Ura 1: najdi ideje**
1. **Scene** · 1,5 min · vsak izbere do 3 scene (gaming, fitnes, avti …)
2. **Lov na bolečino** · 8 min · konkretne kartice (»Odpri čas zaslona …«), potem swipe »tudi mene«
3. **Najslabša ideja** · 8 min · najslabša app za vroč problem → glasovanje → oder top 3 → vsak obrne tujo grozoto v resno idejo
4. **Slot machine** · 4 × 90 s · problem × scena × twist
5. **Shark Tank** · 5 min · 1000 € virtualnega denarja za ideje

**Ura 2: ekipe**
6. **Vibe check** · 6 × 30 s · ambicija (trd filter), ritem, klepet …
7. **Kovanje** · ekipe po 3 (ostanek po 4), brez vlog
8. **Startup v 12 min** · seme (kratek seznam idej, v katere so vložili) → 4 kartice: Kdo · Kako danes · Najmanjša verzija · Zakaj 10 €/leto → ime
9. **Razkritje** · številka, ime, seme in kartice

Vsebino (scene, kartice, twisti, vprašanja, komentarji Mojstra) urejaš v `js/content.js`. Po spremembi kode povečaj `?v=` v uvozih, da telefoni ne berejo stare verzije.

## Kako deluje ujemanje (`js/match.js`)

1. **Ambicija je trd filter.** »Kaj hočeš od RPS?« da osnovo. »Ta nekdo sem jaz« jo zniža na varčni način.
2. Če se vedra ne dajo razdeliti na 3 in 4, se ljudje premaknejo med sosednjimi vedri. Navzdol je poceni, navzgor drago. Varčni in full send nikoli nista v isti skupini.
3. Znotraj vedra lokalno iskanje (40 naključnih začetkov + zamenjave) maksimira podobnost: skupne scene, isti problemi (napisani ali »tudi mene«), isti vložki v Shark Tanku (lastne ideje štejejo kot vložek), isti ritem dela. Vlog ni.
4. Številke skupin so naključne.

## Anonimnost

- Nihče ne vpiše imena. Vsak telefon je naključen anonimni ID.
- Odgovore in glasove vidi samo lastnik in gostitelj (RLS).
- Vsebino skupine vidijo samo njeni člani. Projektor kaže samo števila.
- Stopnja ambicije se nikoli ne pokaže na projektorju. Vidi jo samo skupina na svojih telefonih in ti v CSV.

## Dobro vedeti

- Brezplačen Supabase projekt zaspi po 7 dneh brez aktivnosti. Pred uro ga po potrebi zbudi v nadzorni plošči.
- Projektor naj bo odprt na računalniku, ki ostane prižgan do konca. Če ga osvežiš, nadaljuje isto sobo.
- Telefon, ki se pridruži po kovanju, nima skupine. Pokaže mu to sporočilo.
