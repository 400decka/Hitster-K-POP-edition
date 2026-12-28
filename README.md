<div align="center">

<h1>💿 K-POP HITSTER <small>(Fan Edition)</small></h1>

<p><strong>Nem hivatalos, Hitster®-inspirált K-pop zenei idővonal hobbi játék barátoknak — 2–4 játékos · Pass &amp; Play · 1996–2025</strong></p>

<p>
  <img src="https://img.shields.io/badge/Nem_hivatalos_hobbi_projekt-f43f5e?style=for-the-badge" alt="Nem hivatalos hobbi projekt" />
  <img src="https://img.shields.io/badge/142_dal-ff3d9a?style=for-the-badge&logo=applemusic&logoColor=white" alt="142 dal" />
  <img src="https://img.shields.io/badge/64_el%C5%91ad%C3%B3-a855f7?style=for-the-badge&logo=musicbrainz&logoColor=white" alt="64 előadó" />
  <img src="https://img.shields.io/badge/2%E2%80%934_j%C3%A1t%C3%A9kos-00b8d4?style=for-the-badge" alt="2–4 játékos" />
  <img src="https://img.shields.io/badge/5_K--POP_t%C3%A9ma-fbbf24?style=for-the-badge" alt="5 K-POP téma" />
  <img src="https://img.shields.io/badge/Telep%C3%ADt%C3%A9s_n%C3%A9lk%C3%BCl-22c55e?style=for-the-badge" alt="Telepítés nélkül" />
</p>

<p>
  Hallgasd meg a 30 másodperces rejtélyes dalrészletet, helyezd el a megjelenés éve szerint az idővonaladon,<br />
  gyűjts <strong>bónusz zsetonokat</strong> az előadó és dalcím eltalálásával, és <strong>rabolj</strong> mások körében!
</p>

</div>

> [!IMPORTANT]
> **⚖️ Jogi nyilatkozat — Nem hivatalos rajongói / hobbi projekt:**
> Ez **nem hivatalos Hitster® játék**, és semmilyen módon nem áll kapcsolatban a Hitster® alkotóival, kiadójával vagy jogtulajdonosaival (Jumbo Group / Marcus Carleson), illetve nem is általuk jóváhagyott termék.
> A játék kizárólag a Hitster® társasjáték ötlete által inspirált, **nem kereskedelmi célú, saját szórakozásra és barátoknak készült hobbi projekt**. A dalrészletek az Apple iTunes Search API nyilvános 30 másodperces előnézeteiből származnak — a repository nem tárol és nem terjeszt jogvédett hangfájlokat.

---

## ⚡ 1 kattintásos letöltés és kipróbálás

<div align="center">

[![Letöltés ZIP (1 kattintás)](https://img.shields.io/badge/%E2%AC%87%EF%B8%8F_LET%C3%96LT%C3%89S_ZIP_%281_KATTINT%C3%81S%29-ff3d9a?style=for-the-badge)](https://github.com/400decka/Hitster-K-POP-edition/archive/refs/heads/main.zip)
&nbsp;
[![Kiadások / Releases](https://img.shields.io/badge/%F0%9F%93%A6_KIAD%C3%81SOK_%28RELEASES%29-a855f7?style=for-the-badge)](https://github.com/400decka/Hitster-K-POP-edition/releases/latest)
&nbsp;
[![Játék böngészőben (GitHub Pages)](https://img.shields.io/badge/%F0%9F%8C%90_J%C3%81T%C3%89K_ONLINE_%28GitHub_Pages%29-00b8d4?style=for-the-badge)](https://400decka.github.io/Hitster-K-POP-edition/)

</div>

- **Azonnali ZIP letöltés (`main`):** [`Hitster-K-POP-edition-main.zip`](https://github.com/400decka/Hitster-K-POP-edition/archive/refs/heads/main.zip)
- **Legfrissebb verzió / kiadási jegyzetek:** [`GitHub Releases`](https://github.com/400decka/Hitster-K-POP-edition/releases/latest)
- **Online játék letöltés nélkül (GitHub Pages):** [`https://400decka.github.io/Hitster-K-POP-edition/`](https://400decka.github.io/Hitster-K-POP-edition/) — *1 kattintással elindul böngészőből, amint a repó beállításaiban (`Settings → Pages → Source: GitHub Actions`) engedélyezve van a GitHub Pages.*

### Indítás 3 egyszerű lépésben

1. **Letöltés** — Kattints a fenti **LETÖLTÉS ZIP** gombra.
2. **Kicsomagolás** — Csomagold ki a letöltött `.zip` mappát bárhová a számítógépeden.
3. **Indítás** — Kattints duplán az **`index.html`** fájlra *(vagy macOS-en az **`Inditas-Mac.command`**, Windows-on az **`Inditas-Windows.bat`** indítóra)*!

> **💡 Nulla telepítés, nulla konfiguráció!**
> Nincs szükség Node.js-re, csomagkezelőre, build lépésre vagy API-kulcsra. A zenelejátszó **iTunes JSONP** hívásokkal működik, így közvetlenül helyi fájlból (`file://`) megnyitva is hibátlanul fut — csupán internetkapcsolat kell a 30 másodperces dalrészletek betöltéséhez.
>
> *macOS tipp:* ha a rendszer első indításkor figyelmeztetést ad az `Inditas-Mac.command` fájlra, válaszd a **Jobb klikk → Megnyitás** opciót, vagy egyszerűen kattints duplán közvetlenül az `index.html`-re.

<details>
<summary>Fejlesztőknek: klónozás Git-tel</summary>

```bash
git clone https://github.com/400decka/Hitster-K-POP-edition.git
cd Hitster-K-POP-edition
# Nyisd meg az index.html-t közvetlenül böngészőben:
open index.html        # macOS
# vagy start index.html (Windows) / xdg-open index.html (Linux)
```

</details>

---

## ✨ Fő funkciók

### 🃏 Munkamenet-alapú ismétlésmentes pakli
- **Nulla ismétlődés egy munkameneten belül:** a böngészőfül megnyitásától a bezárásáig (`sessionStorage`) a játék megjegyzi a már kihúzott számokat, így több egymást követő játszmában sem jön szembe ugyanaz a dal.
- **Automatikus újrakeverés elfogyáskor:** ha a még fel nem használt dalok elfogynak, a motor automatikusan újrakeveri a nem játékban lévő számokat — az aktuális idővonalakon szereplő kártyák duplikálása nélkül —, és értesítést jelenít meg.
- **Teljes pakli kérése bármikor:** egyetlen kattintással kérhetsz friss, teljes paklit a kezdőképernyőn (**`🔄 Teljes pakli kérése`**), játék közben a fejlécben (**`🔄 Teljes pakli`**), illetve a győzelmi képernyőn (**`🃏 Új kör teljes paklival`** vagy **`🔁 Új kör (maradék pakliból)`**).

### 🎤 Előadó szerinti szűrés
- **Összecsukható szűrőpanel** a kezdőképernyőn az összes elérhető előadóval és az aktuális mixhez tartozó dalszámmal.
- **Gyors kereső** (pl. `BTS`, `TWICE`, `BLACKPINK`) és **egyenkénti ki-/bekapcsolás** — ha egy adott előadót ki akartok hagyni (pl. BTS), egy kattintással áthúzhatod, és a dalai kimaradnak a pakliból.
- **Tömeges műveletek és rendezés:** **`✓ Mind be`**, **`✕ Mind ki`**, valamint **`⇅ Dalok száma / A–Z`** rendezés (alapértelmezésben a legtöbb dallal szereplő előadók vannak elöl).
- **Kizárt előadók előnézete:** összecsukott panelnél is azonnal látható, kik vannak kikapcsolva, és egy kattintással visszakapcsolhatók.

### 🎨 5 választható K-POP téma
A játék kinézete a kezdőképernyő gyors témasávjáról és játék közben a felső sávból is egy kattintással váltható, a választást a böngésző elmenti (`localStorage`):

| Téma | Hangulat & Színvilág | Mód |
| :--- | :--- | :---: |
| **Neon Seoul** *(alapértelmezett)* | Neon pink (`#ff3d9a`), elektromos cián (`#00e5ff`), lila (`#a855f7`) mély éjfél háttéren | 🌙 Sötét |
| **Borahae Purple** | Királylila (`#9333ea`), levendula-magenta (`#e879f9`) és meleg arany (`#fbbf24`) | 🌙 Sötét |
| **Sakura & Mint** | Cseresznyevirág rózsaszín (`#ff6b9d`) és menta (`#2dd4bf`) alkonykék háttéren | 🌙 Sötét |
| **Golden Stage** | Díjátadó gála obszidián (`#0b0a0e`), pezsgőarany (`#f5c542`) és karmazsin (`#f43f5e`) | 🌙 Sötét |
| **Pastel Daylight** | Friss pasztell lila-fehér üvegpanelek (`#f5f2ff`) kontrasztos sötét tipográfiával | ☀️ Világos |

### 🎧 Játékélmény & Extra részletek
- **Forgó bakelitlemez & vizualizáló:** a rejtélyes dal alatt kérdőjel forog a lemezen, felfedéskor pedig megjelenik az eredeti albumborító.
- **Előtöltés & gyorsítótár:** a következő dal előnézetét a háttérben előtölti, a feloldott iTunes linkeket 12 óráig gyorsítótárazza; ha egy dal előnézete nem tölthető be, **`🎲 Ingyenes új dal húzása`** érhető el zsetonvesztés nélkül.
- **Web Audio hangeffektek & konfetti:** beépített szintetizált hangeffektek (némítható `🔊`/`🔇` gombbal) és konfetti-ünneplés a bajnoknak.
- **3 választható zenei mix:**
  - 🌏 **Teljes K-Pop Mix** — mind a 142 dal (KR + JP + EN + CN)
  - 🗼 **JP & EN Extra Mix** — minden második dal japán, angol vagy kínai kiadás
  - ✈️ **Csak Nem-Koreai K-Pop** — 51 dal kizárólag JP, EN és CN nyelvű kiadásokból

---

## 📖 Játékszabályok (Hitster-inspirált mechanika)

1. **Kezdés és cél:** 2–4 játékos játszik egy képernyőn (Pass & Play). Mindenki **1 kezdőkártyával** és **2 zsetonnal** indul. Az nyer, aki elsőként gyűjti össze a beállított célszámot: **6 (Gyors)**, **10 (Klasszikus)** vagy **12 (Maraton)** kártyát az idővonalán.
2. **Idővonal & azonos év szabály:** Hallgasd meg a 30 másodperces részletet, majd kattints egy **`+ Ide teszem`** helyre az idővonaladon a megjelenés éve szerint. Ha a dal éve megegyezik egy már lent lévő kártyáéval, **elé és mögé téve is helyesnek** számít!
3. **Zsetonok (maximum 5 db / játékos):**
   - **+1 🪙 Bónusz zseton:** Ha a felfedés előtt hangosan eltalálod az **előadót ÉS a dal címét** is, a többiek jóváhagyásával bónusz zsetont kapsz.
   - **1 🪙 Dal cseréje:** A hely rögzítése előtt 1 zsetonért új rejtélyes dalt húzhatsz.
   - **1 🪙 RABLÁS!:** Miután az aktív játékos rögzítette a tippjét, bármelyik legalább 1 zsetonnal rendelkező ellenfél letehet egy rablás-zsetont egy **másik** szabad helyre. Ha az aktív játékos tévedett, de a rabló helye jó, **a rabló kapja meg a kártyát** a saját idővonalára!
   - **3 🪙 Kártya vásárlása:** A köröd elején 3 zsetonért azonnal vehetsz 1 kártyát a pakliból, amely automatikusan a megfelelő évhez kerül az idővonaladra (akár azonnali győzelmet is hozva).

---

## 💿 Zenei katalógus bontás

A beépített katalógus **142 gondosan válogatott K-pop dalt** tartalmaz **64 különböző előadótól**, **1996 és 2025** között, valódi eredeti megjelenési évekkel és magyar nyelvű érdekességekkel.

### Nyelvek szerinti eloszlás

| Nyelv | Jelvény | Dalok száma | Arány |
| :--- | :---: | :---: | :---: |
| Koreai kiadások | 🇰🇷 `KR` | **91** | 64,1% |
| Japán eredeti kiadások | 🇯🇵 `JP` | **30** | 21,1% |
| Angol nyelvű K-pop dalok | 🇬🇧 `EN` | **18** | 12,7% |
| Kínai (mandarin) kiadások | 🇨🇳 `CN` | **3** | 2,1% |
| **Összesen** | 🌏 | **142** | **100%** |

### Generációk szerinti bontás

| Generáció | Dalok | Kiemelt előadók a katalógusból |
| :--- | :---: | :--- |
| **1st Gen** | 6 | H.O.T., S.E.S., BoA, Rain |
| **2nd Gen** | 36 | BIGBANG, Girls' Generation, SHINee, TVXQ!, KARA, 2NE1, IU, PSY, TAEYEON, G-DRAGON |
| **3rd Gen** | 61 | BTS *(12 dal)*, TWICE *(11 dal)*, BLACKPINK *(6 dal)*, Red Velvet *(6 dal)*, EXO, SEVENTEEN, MAMAMOO |
| **4th Gen** | 32 | IVE *(5 dal)*, Stray Kids, aespa, ITZY, NewJeans, LE SSERAFIM, (G)I-DLE, TOMORROW X TOGETHER, ENHYPEN, ATEEZ |
| **5th Gen** | 7 | ILLIT, RIIZE, ZEROBASEONE, BABYMONSTER, KISS OF LIFE, TWS |

---

## ⌨️ Gyorsbillentyűk

| Billentyű | Művelet |
| :--- | :--- |
| `Space` *(Szóköz)* | Aktuális dal lejátszása / szüneteltetése játék közben |
| `Esc` | Szabályok ablak vagy témaválasztó menü bezárása |

---

## 🗂️ Projekt felépítése

| Fájl | Szerepe |
| :--- | :--- |
| [`index.html`](index.html) | Fő oldal: kezdőképernyő, előadó-szűrő, munkamenet-pakli sáv, játéktábla, győzelmi képernyő és szabályok ablak |
| [`styles.css`](styles.css) | Alap neon / glassmorphism dizájn, reszponzív elrendezés, bakelit- és kártya-animációk |
| [`themes.css`](themes.css) | Mind az 5 K-POP téma stílusdefiníciói (beleértve a `Pastel Daylight` világos mód kontraszt-szabályait) |
| [`themes.js`](themes.js) | Önálló témakezelő (`ThemeManager`), `localStorage` mentés, felső sáv és kezdőképernyő témaválasztó |
| [`songs.js`](songs.js) | 142 dalból és 64 előadóból álló kurált K-pop katalógus (1996–2025, KR / JP / EN / CN) |
| [`audio.js`](audio.js) | iTunes Search JSONP előnézet-feloldó, 12 órás gyorsítótár, HTML5 audio vezérlő és Web Audio SFX motor |
| [`game.js`](game.js) | DOM-független játékmotor: Hitster-inspirált idővonal szabályok, munkamenet-pakli, automatikus újrakeverés és előadó-szűrés |
| [`app.js`](app.js) | UI vezérlő: előadó-szűrés, idővonal, rablás-fázis, győzelmi statisztikák, konfetti és `sessionStorage` szinkron |
| [`Inditas-Mac.command`](Inditas-Mac.command) | 1 kattintásos macOS indítószkript (szóközös útvonalakkal is megbízhatóan megnyitja a játékot) |
| [`Inditas-Windows.bat`](Inditas-Windows.bat) | 1 kattintásos Windows indítószkript az alapértelmezett böngészőhöz |
| [`.github/workflows/pages.yml`](.github/workflows/pages.yml) | Automatikus GitHub Pages publikáló munkafolyamat (`main` ágra pusholáskor és kézi indítással) |
| [`LICENSE`](LICENSE) | MIT licenc |

---

## ⚖️ Licenc és jogi nyilatkozat (Disclaimer)

- **Nem hivatalos, hobbi / baráti projekt:** Ez a játék **nem hivatalos Hitster® kiadás**. Kizárólag a Hitster® társasjáték koncepciója ihlette, **non-profit, nem kereskedelmi célú, személyes és baráti használatra** készült rajongói hobbi projekt. A készítő semmilyen kapcsolatban nem áll a Hitster® alkotóival, kiadójával vagy védjegytulajdonosaival (Jumbo Group / Marcus Carleson).
- **Zenei tartalmak és védjegyek:** A projekt nem tárol, nem másol és nem terjeszt hangfájlokat. A 30 másodperces dalrészletek és albumborítók valós időben, közvetlenül az **Apple iTunes Search API** nyilvános előnézeti végpontjáról töltődnek be. A **Hitster®** márkanév, valamint minden előadó, dalcím, hangfelvétel és albumborító a mindenkori jogtulajdonosok kizárólagos tulajdonát képezi.
- **Forráskód licenc:** A projekt saját forráskódja **MIT licenc** alatt érhető el — részletek a [`LICENSE`](LICENSE) fájlban (Copyright © 2026 Weisz Martin). A licenc kizárólag a saját írású kódra vonatkozik, harmadik felek védjegyeire és zenei tartalmaira nem.

*English summary: This is an unofficial, non-commercial fan/hobby project created for playing with friends, inspired by the Hitster® board game. It is not affiliated with, endorsed by, or sponsored by the creators or trademark owners of Hitster®. No copyrighted audio files are hosted in this repository; 30-second song previews are streamed directly via Apple's public iTunes Search API. All trademarks, artist names, song titles, and artwork belong to their respective owners.*
