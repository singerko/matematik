# Matematik - Aplikácia na počítanie

## O projekte

Túto aplikáciu vytváram pre svoje deti, ktoré sa učia na základnej škole. Úlohy a témy pridávam priebežne podľa toho, čo sa deti práve učia v škole, aby si mohli doma cielene precvičiť aktuálne učivo.

Aplikácia beží ako webová služba aj ako mobilná aplikácia pre Android. Webová verzia je dostupná na adrese [https://matematik.premna.sk/](https://matematik.premna.sk/). Android verzia má aj hlasový výstup a vie žiaka naviesť na správne riešenie, keď sa pomýli alebo potrebuje vysvetlenie postupu.

Rodič si vie v nastaveniach vyklikať témy, ktoré chce, aby dieťa trénovalo. Potom nastaví počet príkladov a klikne na štart. Niektoré témy majú aj doplnkové konfigurácie, napríklad výber konkrétnych podtém alebo rozsahov. Do aplikácie sa snažím pridávať aj zábavnejšie hry a režimy, aby tréning nebol len jednoduché zadanie, výsledok a ďalší príklad.

## Matematický expres

Postav prvú trať, vyprav Iskričku a vyrieš v cieli príklady. Každé mesto precvičuje inú tému. Za získané mince môžeš rozšíriť sieť, vylepšiť koľajnice a kúpiť ďalšie vlaky.

**[Obrázkový návod na Matematický expres](docs/game/NAVOD.md)** · [Prvá zásielka](docs/game/NAVOD.md#prvá-zásielka) · [Nastavenia pre rodičov](docs/game/NAVOD.md#pre-rodičov) · [Keď sa nedarí](docs/game/NAVOD.md#keď-sa-nedarí)

## Tréning a pomoc

Tlačidlo **Poďme počítať** spustí posledné nastavenie. V školskom profile rodič vyberá témy, dĺžku, režim a spôsob počítania v **Nastaveniach pre rodiča**. Vo vlastnom profile zostáva voľba **Zmeniť tréning** priamo na domovskej obrazovke.

V časti **Nastavenia pre rodiča → Pomoc pri učení** môžeš samostatne zapnúť **Čítať zadania a nápovedy** a **Hlasové povzbudzovanie**. Prvá voľba zahŕňa aj pokyny pri indickom násobení, druhá pochvalu za sériu správnych odpovedí a záverečné povzbudenie. Tlačidlo reproduktora aj ručne spustené návody fungujú aj pri vypnutom automatickom čítaní.

Rodič vidí pri každej téme ukážku zadania. Voľba **Vyššia** uprednostní náročnejšie zadania v rámci nastavených rozsahov. Klasický školský tréning losuje témy bez opakovania v rámci kola. V režime **Učím sa** sa po chybe presunie ďalšia úloha z tej istej témy za dve iné otázky, ak to zvyšok série umožňuje. Výsledky pre rodiča rozlišujú samostatné riešenia vrátane vlastných opráv, riešenia s pomocou a nesprávne odpovede.

Po zatvorení stránky a opätovnom výbere profilu môžeš pokračovať v klasickom školskom tréningu na tom istom zariadení. Zmena nastavení tréningu skryje nezhodnú sériu. Potvrdené ukončenie cez **Odísť** alebo začatie novej série ju vymaže. Voliteľný štvorciferný PIN chráni vstup do rodičovských nastavení konkrétneho profilu. Ukladá sa lokálne v podobe soleného odtlačku. Na nastavenie a overenie treba HTTPS alebo localhost.

## Guľôčky v 1. ročníku

Pri sčítaní a odčítaní do 20 v klasickom tréningu **Učím sa** sa guľôčky postupne objavujú alebo praskajú. Dieťa môže animáciu zastaviť, prejsť po jednej guľôčke alebo ju zopakovať. Tlačidlom **Vymeň** si pri sčítaní overí, že na poradí sčítancov nezáleží.

Pri voľbe **S prechodom** sa pôvodný limit 10 zvýši na 20. Napríklad pri 8 + 5 sa päťka rozdelí na 2 a 3. Animácia počká pri 10, potom dieťa pridá zvyšné tri guľôčky. Pri 13 − 5 sa najprv odoberú tri a potom dve. Ak chcete trénovať bez animácie, zvoľte **Testujem sa**.

## Indické násobenie v 3. ročníku

V režime **Postupne menej pomoci** po dvoch bezchybných mriežkach dieťa počíta samostatne. Po chybe sa pri nasledujúcej mriežke vráti vedenie po krokoch.

V **Nastaveniach pre rodiča** vyber **3. ročník**. V časti **Násobenie** pod **Malou násobilkou** zaškrtni **Indické násobenie**. Môžeš pridať aj ďalšie témy, napríklad **Slovné úlohy**. V zmiešanom tréningu sa v každom kole náhodne zoradia vybrané témy. Jedna mriežka sa počíta ako jeden príklad. Celkový počet a režim nastavíš v časti **Tréning** na začiatku rodičovských nastavení. Dieťa spustí celú sériu tlačidlom **Poďme počítať**.

Pri výbere samotného indického násobenia môžeš nastaviť 5, 10, 20 (predvolené) alebo 50 mriežok. Dieťa rieši vždy jednu mriežku. Tlačidlom **✓** potvrdí krok alebo výsledok. Po správnej odpovedi sa automaticky otvorí ďalší príklad, v teste sa pokračuje po každom odovzdaní. Po poslednom príklade sa zobrazí vyhodnotenie. Úlohy násobia dve dvojciferné čísla so súčinom najviac 1000 a v jednej sérii sa neopakujú ani po zámene činiteľov.

Do mriežky zapíš desiatky a jednotky každého čiastkového súčinu. Potom sčítaj číslice po diagonálach sprava doľava a zapíš výsledok. Nulové desiatky môžeš vynechať. Po kontrole môžeš jednotlivé políčka opraviť a skontrolovať znova. Návod v knižnici **Tutoriály** (cez **Školské nastavenia**) ukazuje mriežku, diagonály a prenos na príklade 24 × 23. Vyhodnotenie sa ukladá do štatistík profilu.

Úlohy postupujú od príkladov bez prenosu cez jednoduchý prenos až po prenos zo súčtu troch nenulových číslic alebo prenos do tisícok. Pri dvojciferných činiteľoch a súčine do 1000 vznikne najviac jeden diagonálny prenos.

Android obsahuje cvičenie aj návod priamo v balíku. Produkčný web funguje offline po prvej návšteve cez HTTPS (prípadne na `localhost`) a dokončení uloženia súborov prehliadačom.

## Licencia a vývoj

Aplikácia je voľne k dispozícii. Ktokoľvek môže kód používať, upravovať a prispôsobiť si ho pre vlastné potreby.

Projekt je vytváraný pomocou AI, štýlom vibe coding.

## 📂 Čo kde nájdeš?

Všetky dôležité veci sú v priečinku `src` (source = zdroj):

*   **`src/main.tsx`**: Štart hry.
*   **`src/App.tsx`**: Hlavný "riaditeľ", ktorý prepína obrazovky.
*   **`src/components/`**: Jednotlivé obrazovky:
    *   **`ProfileSelector.tsx`**: Výber mena.
    *   **`SettingsForm.tsx`**: Nastavenia (koľko príkladov, aké ťažké...).
    *   **`GameSession.tsx`**: Samotná hra.
    *   **`Summary.tsx`**: Vysvedčenie na konci.
*   **`src/lib/`**: Mozog aplikácie (logika):
    *   **`generator.ts`**: Vymýšľa príklady.
    *   **`storage.ts`**: Ukladá mená do pamäte.
    *   **`types.ts`**: Kniha pravidiel (čo je to Hráč, Príklad...).

## �️ Použité technológie (A prečo?)

Aby sa nám dobre pracovalo, použili sme tieto moderné nástroje:

*   **React**: Je to ako Lego. Skladáme aplikáciu z malých kociek (tlačidlo, karta, menu). Keď jednu kocku opravíme, opraví sa všade.
*   **TypeScript**: Je to "kontrola pravopisu" pre kód. Ak napíšeme hlúposť (napríklad chceme sčítať "Hruška" + 5), hneď nás upozorní červenou čiarou. Vďaka tomu robíme menej chýb.
*   **Vite**: Je to náš rýchly robotník. Keď zmeníme čo i len písmenko v kóde, on to bleskovo premietne do prehliadača, aby sme hneď videli výsledok.
*   **Tailwind CSS**: Pomáha nám s dizajnom. Namiesto písania dlhých slohov o tom, ako má vyzerať tlačidlo, mu len povieme kľúčové slová: "modré, zaoblené, veľké písmo".
*   **Capacitor**: Toto je kúzelník, ktorý premení našu webstránku na skutočnú mobilnú aplikáciu pre Android.

## Spustenie webu

Projekt používa Makefile a Podman. Spusti `make install`, potom `make dev` a otvor [lokálny web](http://localhost:5173/).

- `make test` spustí jednotkové testy.
- `make memory-express` pri spustenom `make dev` [skontroluje pamäť a zastavenie kreslenia](docs/game/TESTING.md#optimalizácia-a-pamäť-e86) po 23 návratoch do ponuky.
- `make benchmark-express` pri spustenom `make dev` [zmeria vykresľovanie mapy s desiatimi vlakmi](docs/game/TESTING.md#výkon-mapy-e85) v troch veľkostiach okna.
- `make simulate-express SEED=42` spustí [simuláciu ekonomiky Expresu](docs/game/ECONOMY.md#simulátor-prvej-trate) bez prehliadača a vypíše výsledky v JSON.
- `make simulate-express SCENARIO=year` prejde [celý školský rok](docs/game/ECONOMY.md#simulácia-školského-roka). S `SCENARIO=matrix` porovná 144 kombinácií.
- `make simulate-express SCENARIO=compare` porovná [mesačné výsledky piatich spôsobov hrania](docs/game/ECONOMY.md#denné-a-mesačné-výkazy) vrátane prestávky a opakovania príkladu 1 + 1.
- `make simulate-express SCENARIO=balance SEED=42` porovná [mesačný postup na 12 mapách](docs/game/ECONOMY.md#vyváženie-ekonomiky-e84). Pridaním `FAST_PRICE=2500` vyskúšaš pôvodnú cenu rýchlotrate.
- `make test-express-recovery` pri spustenom `make dev` zostaví produkčný web a [overí offline aktualizáciu, migráciu dát a súbežné zápisy](docs/game/TESTING.md#záverečné-scenáre-e87) v dočasných profiloch.
- `make test-web` zahŕňa aj tieto kontroly obnovy a overí mobilné ovládanie na bežiacom lokálnom webe v samostatných profiloch prehliadača. Potrebuje Python 3, Playwright s podporou filtra viditeľnosti a Chromium pre Playwright.
- `make build` skontroluje TypeScript a zostaví web do priečinka `dist`.

## 📱 Ako vyrobiť aplikáciu pre Android?

Na toto potrebuješ mať nainštalované **Android Studio**.

1.  Vyrobíme "balíček" (zbalíme React kód):
    ```bash
    make build
    ```
2.  Pošleme to do Androidu:
    ```bash
    make cap-sync
    ```
3.  Otvoríme Android Studio:
    ```bash
    npx cap open android
    ```
4.  Tam stlačíš tlačidlo "Play" (zelený trojuholník) a hra sa spustí na mobile (ak ho máš pripojený) alebo v emulátore.

Alebo ak máš Linux a Docker, môžeš použiť náš príkaz:
```bash
make rebuild-apk
```
Tento príkaz spraví všetko naraz a nainštaluje hru do pripojeného mobilu.

---
*Veľa šťastia pri programovaní!* 💻
