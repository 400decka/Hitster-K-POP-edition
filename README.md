<div align="center">

<h1>💿 K-POP BEATLINE</h1>

<p><strong>K-pop zenei idővonal társasjáték barátoknak — 2–4 játékos · Pass &amp; Play · 1st–5th Gen (1992–2026)</strong></p>

<p>
  <img src="https://img.shields.io/badge/573_dal-ff3d9a?style=for-the-badge&logo=applemusic&logoColor=white" alt="573 dal" />
  <img src="https://img.shields.io/badge/202_el%C5%91ad%C3%B3-a855f7?style=for-the-badge&logo=musicbrainz&logoColor=white" alt="202 előadó" />
  <img src="https://img.shields.io/badge/1st%E2%80%935th_Gen-6366f1?style=for-the-badge" alt="1st–5th Gen" />
  <img src="https://img.shields.io/badge/2%E2%80%934_j%C3%A1t%C3%A9kos-00b8d4?style=for-the-badge" alt="2–4 játékos" />
  <img src="https://img.shields.io/badge/5_K--POP_t%C3%A9ma-fbbf24?style=for-the-badge" alt="5 K-POP téma" />
  <img src="https://img.shields.io/badge/Telep%C3%ADt%C3%A9s_n%C3%A9lk%C3%BCl-22c55e?style=for-the-badge" alt="Telepítés nélkül" />
</p>

<p>
  Hallgasd meg a 30 másodperces rejtélyes K-pop dalrészletet, helyezd el a megjelenés éve szerint az idővonaladon,<br />
  gyűjts <strong>Beatline-zsetonokat</strong> az előadó és dalcím eltalálásával, <strong>rabolj</strong> mások körében, és mentsd el a felfedezett slágereket 1 kattintással!
</p>

</div>

> [!NOTE]
> **🎧 Baráti, nem kereskedelmi hobbi projekt:**
> Ez egy saját szórakozásra és baráti társaságnak készült, nem kereskedelmi célú zenei kvízjáték. A 30 másodperces dalrészletek és albumborítók az Apple iTunes Search API nyilvános előnézeteiből töltődnek be — a repository nem tárol és nem terjeszt jogvédett hangfájlokat.

---

## ⚡ 1 kattintásos letöltés és kipróbálás

<div align="center">

[![Letöltés ZIP (1 kattintás)](https://img.shields.io/badge/%E2%AC%87%EF%B8%8F_LET%C3%96LT%C3%89S_ZIP_%281_KATTINT%C3%81S%29-ff3d9a?style=for-the-badge)](https://github.com/400decka/Hitster-K-POP-edition/archive/refs/heads/main.zip)
&nbsp;
[![Kiadások / Releases](https://img.shields.io/badge/%F0%9F%93%A6_KIAD%C3%81SOK_%28RELEASES%29-a855f7?style=for-the-badge)](https://github.com/400decka/Hitster-K-POP-edition/releases/latest)
&nbsp;
[![Játék böngészőben (GitHub Pages)](https://img.shields.io/badge/%F0%9F%8C%90_J%C3%81T%C3%89K_ONLINE_%28GitHub_Pages%29-00b8d4?style=for-the-badge)](https://400decka.github.io/Hitster-K-POP-edition/)

</div>

- **Azonnali ZIP letöltés (`main`):** [`K-POP BEATLINE ZIP (main)`](https://github.com/400decka/Hitster-K-POP-edition/archive/refs/heads/main.zip)
- **Legfrissebb verzió / kiadási jegyzetek:** [`GitHub Releases`](https://github.com/400decka/Hitster-K-POP-edition/releases/latest)
- **Online játék letöltés nélkül (GitHub Pages):** [`https://400decka.github.io/Hitster-K-POP-edition/`](https://400decka.github.io/Hitster-K-POP-edition/) — *1 kattintással elindul böngészőből.*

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
git clone https://github.com/400decka/Hitster-K-POP-edition.git kpop-beatline
cd kpop-beatline
# Nyisd meg az index.html-t közvetlenül böngészőben:
open index.html        # macOS
# vagy start index.html (Windows) / xdg-open index.html (Linux)
```

</details>

---

## ✨ Fő funkciók

### 🖥️ Képernyőre illeszkedő játéktér (Zero-Scroll Desktop UI)
- **Teljes játéktábla egyetlen képernyőn:** laptop- és asztali kijelzőkön (`>= 920×640`, pl. MacBook Safari) a felső sáv, az eredményjelző, a forgó bakelitlemez, a vezérlőpanel és az idővonal **függőleges görgetés nélkül** (`100dvh`) elfér egyszerre.
- **Lebegő értesítések:** a toast üzenetek a képernyő felett lebegnek, így soha nem tolják el a játéktáblát.
- **Reszponzív mobilos mód:** kisebb kijelzőkön kényelmes, görgethető elrendezésre vált vízszintes túlcsordulás nélkül.

### 💖 Zoé játékmód ✨
- **Saját kedvenc válogatás (191 dal · 13 előadó):** külön dedikált játékmód a kezdőképernyő zenei mixei között, amely kizárólag Zoé 13 kedvenc előadójának dalaiból (`158 KR · 21 EN · 12 JP`) állítja össze a paklit.
- **Extra bőséges Stray Kids katalógus:** a **Stray Kids** messze a leggazdagabb repertoárral szerepel a játékban (**34 dal**), a klasszikusoktól a legújabb megjelenésekig.
- **Mind a 13 szereplő előadó pontos dalszámmal:** **Stray Kids** (34), **ATEEZ** (16), **BLACKPINK** (16), **ENHYPEN** (15), **ITZY** (15), **aespa** (15), **J.Y. Park** (15), **LE SSERAFIM** (14), **NMIXX** (12), **KATSEYE** (11), **P1Harmony** (10), **ILLIT** (9) és **CORTIS** (9).
- **Teljes szűrő- és paklikompatibilitás:** a **💖 Zoé játékmód** együttműködik a generáció- és előadó-szűrővel, a munkamenet-alapú ismétlésmentes paklival és a győzelmi képernyővel is.

### 🧬 Generáció- és 🎤 Előadó szerinti szűrés
- **Generáció szűrés (1st–5th Gen):** a kezdőképernyőn 5 interaktív gombbal bármelyik K-pop generáció ki- és bekapcsolható élő dalszámlálóval (`sessionStorage` mentéssel).
- **Összecsukható előadó-szűrő:** csak az aktív generációkban és mixben szereplő előadókat mutatja, gyors keresővel, egyenkénti ki-/bekapcsolással, tömeges **`✓ Mind be`** / **`✕ Mind ki`** műveletekkel és **`⇅ Dalok száma / A–Z`** rendezéssel.
- **Azonnali frissítés:** minden szűrőváltás élőben frissíti a katalógus-statisztikákat, a mix-számlálókat és a munkamenet-paklit.

### 🎯 Szigorú idővonal-rések & Beékelt azonos év gomb
- **Nincs felesleges rés:** egymást követő évek (pl. `2018–2019`) vagy azonos évek (pl. `2011–2011`) közé a játék nem rajzol `+ Ide teszem` gombot.
- **Beékelt pontos év támogatás:** ha egy év mindkét oldalról szomszédos évekkel határolt (pl. `2019` a `2018` és `2020` között), a kártyán megjelenik egy kattintható **`= 2019 (Azonos év)`** gomb — mind a tippelés, mind a **Beatline Rablás** fázisban!

### 🏁 Egyenlő körök (Utolsó kör) & Megosztott győzelem
- **Igazságos befejezés:** ha egy játékos eléri a célszámot a kör közepén (helyes tippel, rablással vagy kártyavásárlással), a játék nem ér véget azonnal — megjelenik a **`🏁 UTOLSÓ KÖR!`** jelvény, és a kör hátralévő játékosai még egyenlíthetnek.
- **Holtverseny kezelése:** ha az utolsó kör végén többen is azonos, legmagasabb kártyaszámmal végeznek, mindannyian megkapják a **K-Pop Beatline Bajnokok** koronát, és a győzelmi képernyőn minden bajnok idővonala megjelenik.

### 🔗 1 kattintásos dal link másolás (YouTube · Apple Music · Spotify)
- A dal felfedésekor a kártya alatt megjelenik a megosztási sáv **YouTube**, **Apple Music** (pontos iTunes linkkel, ha elérhető) és **Spotify** gombokkal.
- Egy kattintással vágólapra másolható a link (`✓ Másolva!` visszajelzéssel, helyi `file://` módban is), a mellette lévő **`↗`** ikonnal pedig közvetlenül új lapon megnyitható.

### 🃏 Munkamenet-alapú ismétlésmentes pakli
- **Nulla ismétlődés egy munkameneten belül:** a böngészőfül bezárásáig (`sessionStorage`) a játék megjegyzi a kihúzott számokat több játszmán át is.
- **Automatikus újrakeverés & Teljes pakli kérése:** elfogyáskor automatikusan újrakeveri a nem játékban lévő dalokat, de bármikor kérhetsz teljes paklit a kezdőképernyőn, játék közben vagy a győzelmi képernyőn.

### 🎨 5 választható K-POP téma
A kinézet a kezdőképernyő gyors témasávjáról és játék közben a felső sávból is egy kattintással váltható (`localStorage` mentéssel):

| Téma | Hangulat & Színvilág | Mód |
| :--- | :--- | :---: |
| **Neon Seoul** *(alapértelmezett)* | Neon pink (`#ff3d9a`), elektromos cián (`#00e5ff`), lila (`#a855f7`) mély éjfél háttéren | 🌙 Sötét |
| **Borahae Purple** | Királylila (`#9333ea`), levendula-magenta (`#e879f9`) és meleg arany (`#fbbf24`) | 🌙 Sötét |
| **Sakura & Mint** | Cseresznyevirág rózsaszín (`#ff6b9d`) és menta (`#2dd4bf`) alkonykék háttéren | 🌙 Sötét |
| **Golden Stage** | Díjátadó gála obszidián (`#0b0a0e`), pezsgőarany (`#f5c542`) és karmazsin (`#f43f5e`) | 🌙 Sötét |
| **Pastel Daylight** | Friss pasztell lila-fehér üvegpanelek (`#f5f2ff`) kontrasztos sötét tipográfiával | ☀️ Világos |

### 🎧 Játékélmény & Extra részletek
- **Forgó bakelitlemez & vizualizáló:** a rejtélyes dal alatt kérdőjel forog a lemezen, felfedéskor pedig megjelenik az eredeti albumborító.
- **Előtöltés & gyorsítótár:** a következő dal előnézetét a háttérben előtölti, a feloldott iTunes adatokat 12 óráig gyorsítótárazza; hiba esetén **`🎲 Ingyenes új dal húzása`** érhető el zsetonvesztés nélkül.
- **Web Audio hangeffektek & konfetti:** beépített szintetizált hangeffektek (`🔊`/`🔇` gombbal némítható) és konfetti-ünneplés.
- **4 választható zenei mix:**
  - 🌏 **Teljes K-Pop Mix** — minden nyelv (`KR + JP + EN + CN`, összesen **573 dal**)
  - 🗼 **JP & EN Extra Mix** — minden második dal japán, angol vagy kínai kiadás
  - ✈️ **Csak Nem-Koreai K-Pop** — kizárólag JP, EN és CN nyelvű kiadások (**109 dal**)
  - 💖 **Zoé játékmód** — kizárólag Zoé 13 kedvenc előadójának **191 dala**, extra bőséges **Stray Kids** válogatással (**34 dal**), valamint ATEEZ, ENHYPEN, ITZY, ILLIT, CORTIS, P1Harmony, KATSEYE, LE SSERAFIM, aespa, J.Y. Park, BLACKPINK és NMIXX slágerekkel

---

## 📖 Játékszabályok

1. **Kezdés és cél:** 2–4 játékos játszik egy képernyőn (Pass & Play). Mindenki **1 kezdőkártyával** és **2 Beatline-zsetonnal** indul. Cél: **6 (Gyors)**, **10 (Klasszikus)** vagy **12 (Maraton)** kártya összegyűjtése. Ha valaki eléri a célszámot, az **utolsó kör** végéig mindenki sorra kerül — holtverseny esetén megosztott győzelem születik!
2. **Idővonal & pontos év szabály:** Hallgasd meg a 30 másodperces részletet, majd kattints egy nyitott **`+ Ide teszem`** helyre — vagy beékelt évnél a **`= Év (Azonos év)`** gombra! Azonos évű dal elé és mögé nyitott résbe téve is helyes.
3. **Beatline-zsetonok (maximum 5 db / játékos):**
   - **+1 🪙 Bónusz zseton:** Ha a felfedés előtt hangosan eltalálod az **előadót ÉS a dal címét** is, a többiek jóváhagyásával bónusz zsetont kapsz.
   - **1 🪙 Dal cseréje:** A hely rögzítése előtt 1 zsetonért új rejtélyes dalt húzhatsz.
   - **1 🪙 BEATLINE RABLÁS!:** Miután az aktív játékos rögzítette a tippjét, bármelyik legalább 1 zsetonnal rendelkező ellenfél letehet egy rablás-zsetont egy **másik** szabad helyre. Ha az aktív játékos tévedett, de a rabló helye jó, **a rabló kapja meg a kártyát** a saját idővonalára!
   - **3 🪙 Kártya vásárlása:** A köröd elején 3 zsetonért azonnal vehetsz 1 kártyát a pakliból, amely automatikusan jó helyre kerül az idővonaladra.

---

## 💿 Zenei katalógus (573 dal · 202 előadó · 5 generáció)

A moduláris katalógus **573 gondosan válogatott, valós K-pop dalt** tartalmaz **202 előadótól**, **1992 és 2026** között — koreai (`🇰🇷 464 KR`), japán (`🇯🇵 57 JP`), angol (`🇬🇧 45 EN`) és kínai (`🇨🇳 7 CN`) kiadásokkal, pontos eredeti megjelenési évekkel és magyar érdekességekkel (köztük Zoé 13 kedvenc előadójának **191 dalával**, ebből **34 Stray Kids** slágerrel):

| Generáció | Dalok | Fájl | Tartalom |
| :--- | :---: | :--- | :--- |
| **1st Gen** | **99** | [`songs-gen1.js`](songs-gen1.js) | A K-pop úttörői: J.Y. Park, H.O.T., S.E.S., BoA, Sechs Kies, Fin.K.L, Shinhwa, g.o.d, Rain, Seo Taiji, Uhm Jung-hwa, Turbo, Park Ji-yoon, Fly to the Sky, Lee Hyori és mások |
| **2nd Gen** | **85** | [`songs-gen2.js`](songs-gen2.js) | Az aranykor legendái: BIGBANG, Girls' Generation, SHINee, TVXQ!, KARA, 2NE1, Super Junior, Wonder Girls, IU, PSY, INFINITE, BEAST, SISTAR, TAEYEON, G-DRAGON és mások |
| **3rd Gen** | **100** | [`songs-gen3.js`](songs-gen3.js) | A globális áttörés: BTS, TWICE, BLACKPINK, EXO, Red Velvet, SEVENTEEN, MAMAMOO, GOT7, GFRIEND, WINNER, DAY6, NCT, Dreamcatcher, MONSTA X és szóló slágerek |
| **4th Gen** | **183** | [`songs-gen4.js`](songs-gen4.js) | A modern hullám: Stray Kids (34 dal), ATEEZ, ENHYPEN, ITZY, aespa, LE SSERAFIM, NMIXX, P1Harmony, NewJeans, IVE, (G)I-DLE, TXT, IZ\*ONE, STAYC, XG és mások |
| **5th Gen** | **106** | [`songs-gen5.js`](songs-gen5.js) | Az új generáció: CORTIS, KATSEYE, ILLIT, ZEROBASEONE, RIIZE, BABYMONSTER, KISS OF LIFE, TWS, BOYNEXTDOOR, NCT WISH, tripleS, PLAVE, QWER, MEOVV, Hearts2Hearts és mások |

---

## ⌨️ Gyorsbillentyűk

| Billentyű | Művelet |
| :--- | :--- |
| `Space` *(Szóköz)* | Aktuális dal lejátszása / szüneteltetése játék közben |
| `Esc` | Szabályok ablak, témaválasztó menü vagy keresőmező bezárása |

---

## 🗂️ Projekt felépítése

| Fájl | Szerepe |
| :--- | :--- |
| [`index.html`](index.html) | Fő oldal: kezdőképernyő, zenei mixek (köztük 💖 Zoé játékmód), generáció- és előadó-szűrő, munkamenet-pakli sáv, játéktábla, megosztási sáv, győzelmi képernyő és szabályok ablak |
| [`styles.css`](styles.css) | Alap neon / glassmorphism dizájn, képernyőre illeszkedő (`100dvh`) játéktér, bakelit- és kártya-animációk |
| [`themes.css`](themes.css) | Mind az 5 K-POP téma stílusdefiníciói (beleértve a `Pastel Daylight` világos mód kontraszt-szabályait) |
| [`themes.js`](themes.js) | Önálló témakezelő (`ThemeManager`), `localStorage` mentés, felső sáv és kezdőképernyő témaválasztó |
| [`songs-gen1.js`](songs-gen1.js) – [`songs-gen5.js`](songs-gen5.js) | Generációnként moduláris K-pop dalgyűjtemények (85–183 dal / generáció, összesen 573 dal) |
| [`songs.js`](songs.js) | Az 5 generációs katalógust egyesítő `SONGS` és `GENERATIONS` export |
| [`audio.js`](audio.js) | iTunes Search JSONP előnézet-feloldó (iTunes track linkkel), 12 órás gyorsítótár, HTML5 audio vezérlő és Web Audio SFX motor |
| [`game.js`](game.js) | DOM-független játékmotor (`BeatlineGame`): szigorú idővonal-rések, beékelt pontos év, egyenlő utolsó kör, generáció-/előadó-szűrés, 💖 Zoé játékmód és munkamenet-pakli |
| [`app.js`](app.js) | UI vezérlő: szűrők, idővonal, Beatline rablás, link másolás, utolsó kör értesítések, többes győzelmi képernyő, konfetti és `sessionStorage` szinkron |
| [`Inditas-Mac.command`](Inditas-Mac.command) | 1 kattintásos macOS indítószkript |
| [`Inditas-Windows.bat`](Inditas-Windows.bat) | 1 kattintásos Windows indítószkript |
| [`.github/workflows/pages.yml`](.github/workflows/pages.yml) | Automatikus GitHub Pages publikáló munkafolyamat (`main` ágra pusholáskor és kézi indítással) |
| [`LICENSE`](LICENSE) | MIT licenc |

---

## ⚖️ Licenc és megjegyzés

- **Nem kereskedelmi hobbi projekt:** A K-POP BEATLINE egy barátoknak készült, nem kereskedelmi célú szórakoztató kvízjáték.
- **Zenei tartalmak és védjegyek:** A projekt nem tárol, nem másol és nem terjeszt hangfájlokat. A 30 másodperces dalrészletek és albumborítók valós időben, közvetlenül az **Apple iTunes Search API** nyilvános előnézeti végpontjáról töltődnek be. Minden előadó, dalcím, hangfelvétel, albumborító és harmadik féltől származó védjegy a mindenkori jogtulajdonosok kizárólagos tulajdonát képezi.
- **Forráskód licenc:** A projekt saját forráskódja **MIT licenc** alatt érhető el — részletek a [`LICENSE`](LICENSE) fájlban (Copyright © 2026 Weisz Martin).

*English summary: K-POP BEATLINE is a non-commercial hobby music timeline quiz project made for playing with friends. No copyrighted audio files are hosted in this repository; 30-second song previews and artwork are streamed directly via Apple's public iTunes Search API. All artist names, song titles, recordings, artwork, and trademarks belong to their respective owners.*
