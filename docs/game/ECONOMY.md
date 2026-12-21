# Ekonomika

Pracovné hodnoty sú v `src/lib/express/config.ts`, verzia 13. Začiatočný balík obsahuje 200 mincí a dva drevené dieliky. Prvé spojenie na novej mape má tri polia medzi stanicami. Pri kúpe jedného dreveného dielika ostane 150 mincí. Balík sa pridelí aj pri prvom otvorení pôvodnej mapy bez peňaženky.

## Počítanie

Pri štandardnom tempe je za správnu odpoveď 8 mincí. Slovná úloha, indické násobenie, písomné alebo indické delenie, veľké násobenie alebo výsledok s absolútnou hodnotou aspoň 100 pridajú 6 mincí. Každý ďalší krok pridá 2 mince, najviac za štyri ďalšie kroky. Rýchlosť nevstupuje do odmeny. Nesprávna odpoveď nemení zostatok. Po teste možno precvičiť chybné príklady v režime učenia. Odmena sa pripisuje za dokončenú sériu. Pri vypnutom Exprese sa nové mince nezískavajú.

## Stavba

| Materiál | Cena v minciach | Čas na dielik |
|---|---:|---:|
| Drevo | 50 | 30 min |
| Železo | 150 | 15 min |
| Oceľ | 400 | 5 min |
| Moderná trať | 1 000 | 2 min |
| Rýchlotrať | 1 800 | 30 s |

Nákup pridá jeden dielik do zásob. V náhľade možno dielik ľubovoľne otáčať. Po potvrdení odstránenia sa položená koľajnica zničí bez náhrady. Dieťa si môže na ďalší dielik zarobiť počítaním. Modernizácia na nasledujúci materiál stojí rozdiel cien. Tvar a orientácia zostávajú zachované. Tri drevené dieliky predstavujú 90 minút. Vylepšenie jedného na železný stojí 100 mincí a skráti cestu na 75 minút.

Časy v tejto etape vyjadrujú priepustnosť trate pri využití maximálnej povolenej rýchlosti. Pri jazde platí aj limit vlaku. Prechod z modernej trate na rýchlotrať stojí 800 mincí za dielik.

## Voľné jazdy

V konfigurácii v2 má Iskrička rýchlosť najviac 12 dielikov za hodinu. Jeden oceľový dielik jej teda trvá päť minút. Na rýchlejších materiáloch ju ďalej obmedzuje lokomotíva. Do času v paneli Vlak vstupuje aj tento limit. V paneli Stanice je naďalej uvedený čas samotnej trate z Domova. Úvodná voľná jazda je jednorazová výnimka s trvaním 12 sekúnd. Voľné jazdy nemenia zostatok mincí.

## Zásielky

Expres ponúka pre 1. a 2. ročník a indické násobenie 2 alebo 3 príklady, inak 3 alebo 5. Pri plnej sadzbe sa za správne riešenia po každom kole pripíšu bežné mince. Po vyriešení celej zásielky dieťa prevezme ešte 50 mincí za každý pôvodný príklad. Opravy nezvyšujú bonus. Za tri príklady tak získa navyše 150 mincí práve raz.

### Náročnosť úloh a zárobok mesta

Každá téma v danom svete má vlastnú úroveň úloh 1 až 4. Je oddelená od rastu stanice. Staršie mestá začnú na prvej úrovni. Pri prijatí zásielky sa uloží úroveň a sadzba každej etapy. Návrat domov patrí téme východiskového mesta. Iný vlak si ponechá pôvodné podmienky a staršia úroveň sa nezaráta do nového hodnotenia.

Generátor vyberá postupne náročnejšie zadania v rámci ročníka a rodičovských obmedzení. Pri sčítaní a odčítaní sa zohľadňuje aj rozsah čísel a prechod cez desiatku. Napríklad v štvrtom ročníku s limitom 999 sú horné hranice 50, 70, 150 a 999. Vlastný profil so sčítaním dvoch čísel a stropom 500 postupuje cez hranice 20, 60, 150 a 500. Ak je rozsah úzky, úlohy rôznych úrovní sa môžu prekrývať.

- Na úrovniach 1 až 3 treba aspoň 80 % samostatne správnych odpovedí v bloku aspoň 20 pôvodných príkladov.
- Na úrovni 4 každých aspoň 30 pôvodných príkladov s úspešnosťou aspoň 90 % posunie sadzbu o jeden krok z 100 % na 75 %, 50 %, 25 % a napokon 10 %. Bežná zásielka s tromi príkladmi tak prináša za doručenie 150, 113, 75, 38 a 15 mincí.
- Blok sa vyhodnotí až po celom kole a začne sa nový. Slabší výsledok ponechá úroveň i odmenu. Riešenia s chybou alebo pomocou sa nepovažujú za samostatné. Opravné kolá a doplňujúce príklady nevstupujú do hodnotenia.
- Sadzba platí pre mince za počítanie v zákazke aj za doručenie vrátane príbehov. Kladná suma sa zaokrúhli aspoň na jednu mincu. Každá etapa výpravy má sadzbu svojej témy. Spoločný bonus za výpravu a príplatok za opakovanie po prestávke zostávajú v plnej výške. Bežný tréning mimo zákaziek sa nemení.

Pri pravidlách 13 dosiahol modelový hráč v scenári `balance` so seedom 42 plnú modernizáciu na 10 z 12 máp. V scenári `compare` na mape 42 zarobil pri striedaní tém 94 966 mincí, pri samotnom sčítaní 30 960. Simulátor používa modelové príklady a rovnakú pravdepodobnosť úspechu na každej úrovni.

## Mosty a tunely

V konfigurácii v4 stojí konštrukcia mosta 150 mincí a tunel 300 mincí za políčko. Stavba spotrebuje aj jeden rovný dielik zo zásob. Pri rozobratí zostane v zásobách iba konštrukcia mosta alebo tunela. Na opätovné položenie treba novú koľajnicu. Modernizácia stojí rozdiel cien koľajníc. Čas závisí od dĺžky trasy, materiálu a rýchlosti vlaku. Priama cesta cez prekážku môže ušetriť čas oproti obchádzke.

## Depo a lokomotívy

Konfigurácia v5 umožňuje desať vlakov na svet vrátane bezplatnej Iskričky. Pracovné ceny a kapacity čakajú na vyhodnotenie v E8.

| Typ | Názov | Cena v minciach | Dieliky za hodinu | Vagóny | Zrýchlenie za úroveň |
| --- | --- | ---: | ---: | ---: | ---: |
| Parný | Iskrička | 1 900 | 12 | 2 | 6 |
| Dieselový | Čmeliak | 2 000 | 20 | 3 | 10 |
| Elektrický | Blesk | 5 000 | 36 | 3 | 12 |
| Expresný | Sokol | 9 000 | 60 | 4 | 15 |
| Vysokorýchlostný | Kométa | 15 000 | 90 | 3 | 15 |
| Nákladný | Medveď | 3 000 | 15 | 5 | 5 |
| Vesmírny | Hviezdička | 7 200 | 48 | 4 | 12 |

Vylepšenie na druhú úroveň stojí polovicu kúpnej ceny, na tretiu celú cenu. Každé pridá jeden vagón a zvýši maximálnu rýchlosť. Kapacita zatiaľ určuje počet vagónov. Každý vlak vezie jednu zákazku bez ohľadu na počet príkladov. Všetky vlaky zdieľajú denné ponuky a peňaženku.

Prvým rýchlejším vlakom je Čmeliak. Po zakúpení chýbajúceho dreveného dielika má dieťa 150 mincí. Za 15 správnych jednoduchých príkladov vrátane troch v jednej zásielke získa 120 mincí za počítanie a 150 za doručenie. Po šiestich dňoch má 1 770, po siedmich 2 040. Bez ďalších výdavkov si vtedy kúpi Čmeliaka za 2 000 mincí. Ide o orientačný cieľ. Ďalšie zákazky sporenie urýchlia a vynechaný deň nič nevynuluje.

## Výzvy v konfigurácii v7

Pri plnej sadzbe dostane dieťa za týždennú výpravu 50 mincí za každý pôvodný príklad a ďalších 100 za celú cestu. Napríklad dve etapy po troch úlohách majú spoločnú odmenu 400 mincí. Základné mince za správne odpovede sa pripisujú po jednotlivých kolách. Každá úspešná etapa podporí rast mesta príslušnej témy.

Denne možno dokončiť jednu novú ponuku železničných príbehov s príplatkom 25 mincí k bežnej zásielke. Týždenná stavba odmení nové spojenie 60 mincami alebo modernizáciu 50 mincami. Všetky limity sa vzťahujú na obdobie vydania ponuky. Tieto voliteľné zákazky môžu skrátiť sporenie na prvý vlak.

## Opakovanie v konfigurácii v8

Po aspoň siedmich kalendárnych dňoch od posledného zaznamenaného precvičenia môže odporúčaná krátka zásielka získať 25 mincí navyše. Dieťa vidí celkovú sumu už pri prijatí. Príplatok je súčasťou jednej odmeny za doručenie. Kým ju vezie iný vlak, tá istá téma ďalší príplatok nedostane. Samotné chyby nezvyšujú odmenu.

## Príjem zo siete v konfigurácii v9

Každá viditeľná stanica spojená s depom pridá 3 mince za 24 hodín a po jednej za každé miesto nad základné dve. Na najrýchlejších trasách z depa sa každý spoločný dielik počíta raz. Za železo pridá 1, oceľ 2, modernú trať 3 a rýchlotrať 4 mince za 24 hodín. Celá sieť zarobí najviac 24 mincí za 24 hodín.

Za každých 8 mincí získaných riešením príkladov v tréningu alebo v zákazke môže sieť zarobiť 1 ďalšiu mincu. Hráč si ponechá celú odmenu za počítanie. Nevyčerpaný limit je najviac 48 mincí. Štartovací balík, bonusy a príjem siete ho nezvyšujú. Napríklad po získaní 40 mincí z príkladov zarobí jediná osada na drevenej trati 3 mince za prvý deň a posledné 2 za ďalších 16 hodín. Ďalšie čakanie už nič nepridá.

Stanice zobrazujú rýchlosť zárobku a zostávajúci limit. V histórii mincí sa výplata zobrazí ako „Príjem zo siete“.

## Tempo hry v konfigurácii v10

V nastaveniach pre rodiča sa dá zvoliť základná odmena za správny príklad. Pokojné tempo dáva 6 mincí, Štandardné 8 a Rýchle 12. Rovnaké pravidlo platí pri odovzdaní tréningu aj kola zákazky. Príplatky za náročnosť a medzikroky ostávajú rovnaké. Zmena tempa neprepočítava staré odmeny, čakajúce doklady, ceny, zásoby, dohodnuté bonusy ani prebiehajúce jazdy.

Odporúčaný počet je predvolene 15 príkladov denne. Rodič ho môže upraviť v rozsahu 1 až 100. Odporúčanie sa zobrazuje v Staniciach, nemení počet príkladov v sérii a neviaže sa naň odmena ani sankcia.

## Udalosti v konfigurácii v11

Každá udalosť má jednu výplatu za svet. Prvých päť vychádza z uloženého rozvoja miest.

| Udalosť | Míľnik | Mince |
|---|---|---:|
| Jesenný zber | 5 správnych riešení v mestách | 30 |
| Vianočný expres | 1 úspešne dokončená etapa zásielky | 50 |
| Zimná expedícia | 3 rôzne dni učenia bez požiadavky na sériu | 80 |
| Veľkonočný vlak | 10 rôznych zadaní evidovaných v mestách | 50 |
| Jarné zásobovanie | Aspoň jedna dedina alebo väčšie mesto | 60 |
| Júnová expedícia | Po štarte aspoň 3 etapy a návšteva každého povoleného tematického mesta so zásielkou | 500 |

Korunka je samostatný vlak s dieselovým motorom a júnovým vzhľadom. Spolu s diplomom sa pridá jedno miesto pre vlak v depe a v domovskej stanici. Prevzatie tým neuberie priestor na nákup iných vlakov. Bonusy z udalostí nezvyšujú rezervu príjmu siete.

## Simulátor prvej trate

Po `make install` stačí spustiť nasledujúci príkaz z koreňa projektu. Výstupom je JSON na štandardnom výstupe.

```sh
make simulate-express
make simulate-express SEED=123 DAYS=3 TASKS=15 ACCURACY=90 PACE=standard
```

| Vstup | Predvolené | Význam |
|---|---:|---|
| `SEED` | 42 | Celé číslo od 0 do 4 294 967 295 pre mapu, príklady a odpovede |
| `DAYS` | 7 | Počet po sebe idúcich dní od 1. septembra 2026, od 1 do 366 |
| `TASKS` | 15 | Počet pokusov denne vrátane zákazky a opráv, od veľkosti krátkej zákazky (teraz 3) do 100 |
| `ACCURACY` | 90 | Pravdepodobnosť správnej odpovede pri každom pokuse, celé percentá od 0 do 100 |
| `PACE` | standard | Tempo odmien podľa pravidiel hry, `calm`, `standard` alebo `fast` |

### Predpoklady scenára first-line-v1

Hráč tretieho ročníka má povolenú malú násobilku a jeden štartovací vlak. Každý deň hrá od 16.00 do 16.12 v pásme Europe/Bratislava. Prvý deň postaví najkratšiu drevenú trať z Domova do Násobilkova a vyšle úvodnú zásielku. Každú návštevu rieši najviac jedno kolo krátkej zákazky vrátane prípadnej opravy z minulej návštevy. Zvyšok pokusov venuje tréningu. Simulátor vytvára príklady s činiteľmi od 1 do 10 a výsledky zapíše na konci návštevy.

Po dokončení zásielky prevezme bonus, podľa možností vylepší jeden najpomalší dielik a vyšle vlak opačným smerom. Vylepšenie kupuje iba vtedy, ak skráti jazdu používaného vlaku. Na konci poslednej návštevy môže zostať ďalšia zásielka na ceste. Scenár zatiaľ zahŕňa aj víkendy. Kalendár školského roka, odomykanie tém a viaceré stratégie patria do E8.2.

### Čítanie výsledkov

`options` obsahuje použité vstupy a `rulesVersion` verziu konfigurácie. V `days` je za každý deň počet správnych odpovedí, príjmy, výdavky, konečný zostatok, počet dokončených zákaziek a trvanie všetkých v ten deň začatých jázd v sekundách. `totals` zhrnie obdobie vrátane počtu pripojených miest bez Domova, úrovne Násobilkova, vlakov, modernizácií a stavu rozpracovanej zásielky.

Štartovací balík je v `initialCoins`. Pre každý beh platí `initialCoins + totals.income - totals.expenses = totals.balance`. Vo verzii pravidiel 11 dáva predvolený beh 200 + 1 728 − 1 100 = 828 mincí pri 97 správnych odpovediach zo 105 a šiestich dokončených zákazkách. Ide o kontrolný scenár jednej trate. Na vyváženie ročnej ekonomiky treba ďalšie scenáre.

## Simulácia školského roka

```sh
make simulate-express SCENARIO=year SEED=42 TASKS=15 PACE=standard STRATEGY=lines ATTENDANCE=regular UNLOCK=gradual
make simulate-express SCENARIO=matrix SEED=42 ACCURACY=90
```

Prvý príkaz vypíše JSON jedného roka vrátane jednotlivých dní a jázd. Druhý porovná všetkých 144 kombinácií a vypíše ich ročné súčty. Pri porovnaní sa spoločne nastavujú iba `SEED` a `ACCURACY`. Oba režimy majú pevný kalendár, preto vynechajte `DAYS`. Bez `SCENARIO` sa naďalej spúšťa krátky scenár prvej trate.

| Vstup | Voľby v porovnaní | Predvolené pre jeden rok |
|---|---|---|
| `TASKS` | 5, 15, 30, 60 pokusov za návštevu | 15 |
| `PACE` | `calm`, `standard`, `fast` | `standard` |
| `ATTENDANCE` | `regular` každý školský deň, `irregular` s 20 % pravdepodobnosťou vynechania | `regular` |
| `UNLOCK` | `gradual` pridá jednu tému mesačne, `early` dve | `gradual` |
| `STRATEGY` | `lines` nové trate, `upgrades` modernizácia, `fleet` nákup vlakov | `lines` |

### Predpoklady scenára year-v1

- Modelový kalendár od 1. septembra 2026 do 30. júna 2027 má 303 dní. Po odpočítaní víkendov, štyroch prázdninových období a ôsmich voľných dní ostáva 180 školských dní. Termíny v `tools/express/calendar.ts` slúžia na simuláciu. Návšteva začína o 16.00 a trvá 10 až 15 minút. Trvanie a počet príkladov sú samostatné vstupy, rýchlosť riešenia jednotlivých úloh sa nemeria.
- V treťom ročníku začína hráč so sčítaním. Ďalšie témy pribúdajú podľa poradia v hernom katalógu. Príklady sú modelové, odmeny počíta hra. Rovnaký seed zjednotí mapu, dochádzku, trvanie návštev a postupnosť správnych odpovedí pri rovnakom počte pokusov.
- Prvá trať sa postaví zo štartovacieho balíka a dokúpených dielikov. Počas prestávky sa nepripisujú nové príklady. Pri návrate sa najprv spracujú príchody vlakov a príjem zo siete. Každý vlak môže vybaviť jedno kolo pripravenej zásielky za návštevu. Poradie vlakov sa strieda. Do spoločného limitu sa počítajú aj opravy. Zvyšok pokusov pripadá na bežný tréning.
- Po každej návšteve je priestor na jedno investičné rozhodnutie. Hráč si na zvolený cieľ šetrí, ak mu chýbajú mince. Pri stratégii `fleet` najprv rozšíri flotilu na štyri vlaky. Pri `upgrades` najprv vylepšuje dostupnú trať po oceľ. Potom všetky stratégie skúsia pripojiť ďalšie mesto. Ak nie je čo pripájať, `lines` uprednostní druhý vlak. Nasledujú ďalšie modernizácie a nákupy dieselových vlakov až po limit depa.
- Voľné vlaky odchádzajú s bežnými zásielkami podľa dostupných ponúk a kapacity staníc. Cestovný čas sa počíta zo skutočnej trasy. Model vynecháva týždenné výpravy, tematické udalosti a stavebné bonusy. Nevyzdvihnuté zákazky na konci júna neprinášajú bonus.

### Kontrolné porovnanie E8.2 (pravidlá 11)

[Všetkých 144 výsledkov vo formáte CSV](simulations/year-v1-seed42.csv) vzniklo pri seede 42, úspešnosti 90 % a verzii pravidiel 11. Pri pravidelnej dochádzke, postupnom odomykaní, štandardnom tempe a 15 pokusoch denne hráč vyriešil správne 2 431 z 2 700 príkladov pri každej stratégii.

| Priorita | Dokončené zákazky | Vlaky na konci | Príjem | Výdavky | Zostatok |
|---|---:|---:|---:|---:|---:|
| Nové trate | 265 | 2 | 68 687 | 68 050 | 837 |
| Modernizácia | 143 | 1 | 46 655 | 46 550 | 305 |
| Vlaky | 521 | 10 | 117 503 | 108 050 | 9 653 |

Skorší nákup vlakov umožnil vybaviť viac zásielok počas rovnakej dochádzky. Pri piatich pokusoch denne bol rozdiel medzi prioritou vlakov a tratí iba dve zákazky (177 oproti 175). Denný limit vtedy ponecháva menej priestoru na súbežné zásielky. Výsledky patria konkrétnemu seedu a pravidlám rozhodovania. Ceny ani odmeny sa v E8.2 nemenili.

## Denné a mesačné výkazy

```sh
make simulate-express SCENARIO=year PLAYER=mixed SEED=42
make simulate-express SCENARIO=compare SEED=42
```

`year` obsahuje 303 denných záznamov, desať mesiacov, ročný súhrn a míľniky jedného hráča. `compare` spúšťa všetkých päť spôsobov hrania s rovnakými parametrami a vypisuje mesiace, súhrny a míľniky. V režime `matrix` sa porovnáva 144 kombinácií s hráčom `mixed`.

| PLAYER | Správanie |
|---|---|
| `mixed` | Bežný výber z dostupného učiva a zákaziek. Predvolená voľba. |
| `addition` | Rôzne príklady na sčítanie a iba zásielky na sčítanie. |
| `easy` | Stále 1 + 1, tiež iba zásielky na sčítanie. Každý nový príklad má vlastné ID. |
| `inactive` | Žiadne návštevy. Svet zostane so štartovacím balíkom. |
| `paused` | Bežná hra v septembri. Pri kontrole 30. júna sa spracuje príchod a príjem zo siete bez ďalších úloh, nákupov či preberania zásielok. |

Pri aktívnych profiloch je pravdepodobnosť úspechu zhodná. Ide o porovnanie ekonomiky pri rovnakom počte pokusov a rovnakej úspešnosti. Rozdiely v rýchlosti riešenia podľa náročnosti model nezahŕňa.

### Ako čítať ukazovatele

- `income` zahŕňa aj `networkIncome`, teda pripísaný príjem zo siete. `expenses` je kladná suma výdavkov. `balance` je konečný zostatok vrátane štartovacieho balíka.
- `purchasedRails` počíta kúpené dieliky za obdobie. `rails` je počet položených dielikov na konci obdobia vrátane použitých štartovacích dielikov. Keďže stratégie trate nerozoberajú, nákupy zodpovedajú prírastku súčtu položených a skladovaných dielikov.
- `completed` počíta dokončené a prevzaté zásielky. `rideCount` zahŕňa všetky odchody vrátane úvodnej jazdy. `averageRideSeconds` je podiel súčtu naplánovaných trvaní a počtu odchodov v období, zaokrúhlený na stotiny sekundy. Bez odchodu ostáva prázdny.
- `connectedTowns` a `trains` uvádzajú koncový počet pripojených miest bez Domova a vlastnených vlakov. `upgrades` sú vykonané vylepšenia za obdobie. `upgradedRails` sú dieliky aspoň na úrovni železa na konci obdobia.
- `modernizationPercent` meria podiel dosiahnutých materiálových stupňov na aktuálnej trati. Drevo má 0 zo 4, železo 1, oceľ 2, moderná trať 3 a rýchlotrať 4. Nová drevená trať môže priemer znížiť. Ide iba o stav koľají. Postup celej siete meria `goalPercent` podľa pravidiel E8.4.
- `milestones.allConnected` je prvý deň spojenia všetkých desiatich miest tretieho ročníka vrátane neskôr sprístupnených tém. `fullyModernized` vyžaduje zároveň najvyšší stupeň na každom dieliku. Oba míľniky uvádzajú dátum, kalendárne dni vrátane prvého, počet návštev a aktívne minúty. Pri nedosiahnutí do konca júna ostáva v JSON `null` a v CSV prázdne pole.

### Výsledky E8.3

[Mesačné a ročné porovnanie hráčov](simulations/compare-v1-seed42.csv) používa pravidlá 11, seed 42, 15 pokusov za návštevu, pravdepodobnosť úspechu 90 %, štandardné tempo, pravidelnú dochádzku, postupné odomykanie a prioritu nových tratí. Riadok `total` je súhrn za celý rok.

| Hráč | Príjem | Z toho zo siete | Výdavky | Zostatok | Mestá | Modernizácia |
|---|---:|---:|---:|---:|---:|---:|
| Bežný | 68 687 | 2 719 | 68 050 | 837 | 10 | 88,89 % |
| Rôzne sčítania | 67 346 | 2 566 | 66 550 | 996 | 10 | 88,19 % |
| Opakovanie 1 + 1 | 65 393 | 2 395 | 65 050 | 543 | 10 | 87,50 % |
| Bez hrania | 0 | 0 | 0 | 200 | 0 | 0 % |
| Prestávka po septembri | 6 265 | 273 | 6 400 | 65 | 1 | 83,33 % |

Bežný hráč kúpil 34 dielikov, položil 36 a s dvoma vlakmi dokončil 265 zákaziek. Priemerná jazda trvala 885,66 sekundy. Všetky mestá pripojil 2. júna pri 160. návšteve po 2 016 aktívnych minútach. Do konca júna nemal celú sieť na najvyššej úrovni. Opakovanie 1 + 1 vynieslo o 1 953 mincí menej ako rôzne sčítania. Hráč s prestávkou dostal po septembri už iba 12 mincí.

[Rozšírené porovnanie 144 kombinácií](simulations/year-v2-seed42.csv) zahŕňa aj termíny a počty návštev pri oboch míľnikoch. Všetky scenáre spojili desať miest. Plnú modernizáciu dosiahlo 0 z 36 kombinácií pri 5 pokusoch, 6 pri 15, 12 pri 30 a 18 pri 60. Ide o výsledky konkrétneho seedu a modelových stratégií.

## Vyváženie ekonomiky E8.4

Hlavným cieľom simulácie je spojiť domov so všetkými mestami a postupne vylepšiť celé trasy. Každé mesto mimo domova má päť bodov. Pripojenie dá prvý bod, ďalšie štyri získa trasa po dosiahnutí železa, ocele, modernej trate a rýchlotrate. Rozhoduje najnižšia úroveň dielika na trase. Spoločný úsek môže pomôcť viacerým mestám. Nepripojené mesto má nulu. Do maxima sa od začiatku započítavajú aj mestá pre budúce témy.

Denný, mesačný a ročný výkaz uvádza koncový stav `routeGoals`, maximum `totalGoals` a percentuálny podiel `goalPercent`. V treťom ročníku je maximum 50 bodov. Napríklad prvá drevená trasa predstavuje 2 % a jej úplné vylepšenie 10 %. Mesačné ciele z kapitoly 18 slúžia len na vyhodnotenie. Hra ani stratégia hráča na ne nečakajú.

### Opakovanie merania

Nasledujúce porovnanie je historické. Od pravidiel 13 sa odmeny menia aj podľa zvládnutia témy. Na presné zopakovanie pôvodného merania treba použiť pravidlá 12.

```sh
make simulate-express SCENARIO=balance SEED=42 FAST_PRICE=2500
make simulate-express SCENARIO=balance SEED=42
```

[Vstupy a výsledky pred zmenou](simulations/balance-before.json) pochádzajú z pravidiel 11 a [po zmene](simulations/balance-after.json) z pravidiel 12. Parameter `FAST_PRICE` mení iba cenu v simulátore, číslo verzie ostáva aktuálne. K zadanému seedu sa pridajú hodnoty 0 až 9 a 123 bez duplicít.

Bežný hráč tretieho ročníka má 180 návštev po 15 pokusov s pravdepodobnosťou úspechu 90 %. Používa zmiešané učivo, štandardné tempo, postupné odomykanie a prednosť dáva novým tratiam. Tabuľka ukazuje percentá po jednotlivých mesiacoch na mape 42.

| Postup v % | Sep | Okt | Nov | Dec | Jan | Feb | Mar | Apr | Máj | Jún |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Cieľ | 5 | 12 | 22 | 32 | 43 | 55 | 67 | 79 | 90 | 100 |
| 2 500 mincí | 8 | 18 | 28 | 34 | 44 | 54 | 62 | 68 | 82 | 92 |
| 1 800 mincí | 8 | 20 | 30 | 36 | 46 | 56 | 70 | 76 | 88 | 100 |

Priemerná absolútna odchýlka za 12 máp a desať mesiacov klesla z 5,23 na 3,60 percentuálneho bodu. Pri pôvodnej cene nedokončil modernizáciu žiadny beh, pri 1 850 minciach osem a pri 1 800 desať. Preto sa znížila iba cena rýchlotrate. Časy aj odmeny zostali rovnaké. Mapy 4 a 123 skončili na 98 % aj s dostatkom mincí. Model robí najviac jednu investíciu za návštevu.

Na mape 42 bol hráč v októbri a novembri o osem percentuálnych bodov vpredu. Sieť dokončil 22. júna pri 174. návšteve. Skoršie dokončenie vylepšení umožnilo kúpiť ďalšie vlaky. Počet vlakov stúpol z 2 na 10, počet zákaziek z 265 na 418 a konečný zostatok z 837 na 14 377 mincí. Pri ďalšom ladení treba sledovať aj tento prebytok.

V samostatnom porovnaní 144 kombinácií na mape 42 dosiahlo úplnú modernizáciu 45 behov oproti pôvodným 36. Pri 5, 15, 30 a 60 pokusoch za návštevu ju dosiahlo postupne 0, 10, 17 a 18 z 36 behov. Výsledky závisia od stratégie, dochádzky aj mapy.
