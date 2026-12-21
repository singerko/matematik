# Overovanie

Z koreňa projektu spustiť make test a make build. Pre scenáre v prehliadači spustiť make dev a v druhom termináli make test-web. Východiskové kontroly pred integráciou prešli vrátane hier, guľôčok a ročníkov 1, 3 a 5.

Testy express.test.ts prechádzajú 120 kombinácií sveta a seedu, kontrolujú dostupnosť všetkých miest po súši, oprávnenia a prírastok nového učiva pri plnej mape. Android WebView, migrácie do ďalšej schémy a merania veľkej flotily zostávajú otvorené v [pláne](../../svet_vlakov.plan).

## Prvá mapa, 19. 12. 2026

Po integrácii prešlo 145 testov a produkčný build. make test-web overil pôvodné hry a Expres. Samostatný make test-express otvoril tretí ročník v Chromium na výšku aj na šírku, pridal indické násobenie, premenoval mesto a preveril skrytie hry aj obnovenie po načítaní. Dve súbežné transakcie zachovali oba zápisy. Výnimka v ďalšej transakcii nezmenila svet.

Orientačné meranie kreslenia na plátno 360 × 600, seed 42, 30 snímok vrátane záverečného čítania pixelu. Prvý ročník pri veľkosti políčka 55 px trval priemerne 4,93 ms na snímku. Piaty ročník pri 16 px trval 14,47 ms. Serializované svety mali 3 867 a 7 914 znakov. Tieto údaje opisujú súčasnú krajinu v testovacom prehliadači. Meranie pamäte, vlakov a výkonu na fyzickom telefóne zostáva samostatnou úlohou.

## Výstavba, 19. 12. 2026

make test prešiel so 152 testami. Testy zahŕňajú rozpočet v každej samostatne povolenej školskej téme, predĺženie trate na rozšírenej mape, odbočky, križovanie, oprávnenia, materiály, drahší rýchlejší obchvat, ochranu zostatku a opakované odoslanie.

make test-express simuluje dvojklik pri kúpe jedného dielika, stavbu troch dielikov, reštart, vylepšenie prostredného dielika zo 90 na 75 minút celkovej cesty a výpadok počas pripisovania mincí. Test porovná zostatok pred obnovením odmeny, po ňom aj po opätovnom doručení. V mobilnom scenári prváka sa odmena po obnove tréningu porovnáva s peňaženkou.

## Jazdy, 19. 12. 2026

Testy expressJourney.test.ts porovnávajú trasy pri rôznych rýchlostiach, vjazd do oblúka v oboch smeroch, vzdialenosť vagóna od stredu oblúka a polohu po serializácii. Overujú aj neúplnú sieť, súbežné odoslanie, zamknutie trate, jednorazovú úvodnú jazdu a návrat zo skutočnej cieľovej stanice.

Scenár v tests/express.py používa riadený čas prehliadača. Pred odchodom porovná 75 minút s 12 sekundami. Po šiestich sekundách obnoví stránku, vyberie lokomotívu dotykom na mape a skontroluje 50 % postupu. Počas cesty overí blokovanie stavby na trati. Po návrate do aplikácie skontroluje príchod do Násobilkova a následnú bežnú jazdu späť do Domova.

Samostatný beh make test-express overil tiež doplnenie lokomotívy do sveta E3. Opätovné načítanie už nepridelilo ďalší vlak a nezmenilo peňaženku ani vylepšené koľaje. Návrat do Domova sa overil aj pri obnovení viditeľnosti otvorenej obrazovky.

## Prvá hrateľná verzia

V make test pokrýva expressMissions.test.ts podmienky ponuky, polnoc, opravy, opakované prevzatie, zmenu tém, vlastné nastavenia, slovné úlohy a mriežky. express.test.ts kontroluje dostupnosť prvej trate pre každú samostatnú tému.

make test-express prejde na jednom profile stavbu, jazdu, zmenu času, obnovenie stránky počas počítania a vyplatenie zásielky. Pre M15 simuluje mapu bez rezervy a pripojí nové mesto cez stavebné pravidlá hry. V rozhraní overí premenovanie, vypnutie a obnovenie témy aj otvorenie indického násobenia. Obnovenie stránky simuluje návrat do hry v prehliadači.

## Prekážky na trati

make test overuje terén, rozpočet, návrat konštrukcie do zásob, modernizáciu, trasu a uzamknutie počas jazdy. make test-express vytvorí samostatný skúšobný profil s riekou a horou na prvej trase. Na šírke 360 px postaví obe konštrukcie, overí zostatok a obnoví uloženú trať. Na samostatnom plátne porovná štyri podoby mosta a pixely v strede mosta a tunela pri prejazde rušňa. Skúška rozobratia overuje zrušenie výberu, trvalé zničenie koľajnice bez náhrady, zachovanie konštrukcie a prechod na počítanie pri prázdnom sklade a peňaženke.

## Depo a súbežné jazdy

V expressJourney.test.ts sa overujú nákupy, dve vylepšenia každého typu, limity, ochrana pred duplicitou, zmena vlaku po prijatí zásielky, spoločná trať, uzamknutie dielikov a obnova dvojice rozbehnutých zásielok. Sedemdňový test používa skutočné pravidlá odmien, spiatočné jazdy a nákup Čmeliaka.

V make test-express skúšobný profil s rýchlotraťou overí sedem odlišných modelov, sporenie, cenu nákupu aj vylepšenia, výmenu vlaku pred odchodom a dve rôzne zákazky na spoločnej trati. Porovná vizuálne odsadenie s polohou pri odchode. Po siedmich simulovaných minútach a obnovení stránky čaká Čmeliak na príklady a Iskrička pokračuje v jazde.

## Rast a kapacita staníc

expressGrowth.test.ts overuje úrovne, odlišnosť zadaní, oddelenie tém, prestávku, premenovanie, opakovanie migrácie a blokovanie plnej stanice vrátane rezervácie pred odchodom. expressMissions.test.ts overuje rast pri oprave chyby. Prehliadač porovná päť podôb mesta a skontroluje, že päť bežných príkladov a tri zo zásielky po obnovení dávajú osem správnych riešení a jednu zákazku.

## Výzvy a etapy

Testy expressMissions.test.ts kontrolujú hranicu týždňa, spiatočnú cestu, tri mestá, oprávnenia, rezervácie, spoločnú odmenu, pripojenie mesta a modernizáciu správneho dielika. Generátor príbehov sa skúša v každom z piatich ročníkov. V make test-express dieťa na samostatnom profile postaví trať, vyberie odmenu za stavbu a začne nedeľnú výpravu. Po simulovanom pondelkovom príchode a obnovení stránky medzi etapami dokončí spiatočnú cestu a prevezme spoločný bonus.

## Odporúčania

V make test sa kontroluje stabilita poradia po obnovení, nová téma, odstup od tréningu, oddelenie regiónov, násobenie siedmimi v generátore aj vypnutie násobilky po prijatí. Test týždennej prestávky overuje súbeh vlakov a jediné vyplatenie po obnovení. V make test-express sa vysvetlenie kontroluje v dennej ponuke a pred odchodom vlaku.

## Príjem zo siete (E6.7)

`tests/expressIncome.test.ts` kontroluje prerušenú trať, rozvoj stanice, zmenu materiálu počas dňa, opakované návštevy, spätný posun času a vyčerpanie limitu. V `tests/express.py` sa čas nastavuje už pred vytvorením profilu, aby kontrola migrácie porovnávala peňaženku v tom istom okamihu. Po posune o tri mesiace sa prvý zápis preruší a dva súbežné prístupy musia vidieť rovnaký zostatok zvýšený práve o nevyčerpaný limit. Po obnovení stránky sa kontroluje zostatok a prehľad staníc.

## Rodičovský panel (E7.1)

`tests/expressParent.test.ts` a `tests/expressMissions.test.ts` porovnávajú odmeny pri troch tempách, dohodnutý bonus, správne a opravené odpovede a výsledky rôznych svetov. V `tests/express.py` sa počas jazdy zmení tempo a denný počet, otvorí sa mapa s výsledkami a porovná sa celý uložený svet pred zmenou aj po nej. Po obnovení stránky musí byť vlak v polovici jazdy a nové nastavenia zostanú uložené.

## Prepínanie ročníkov (E7.2)

`tests/expressGrades.test.ts` porovnáva rozsahy, násobilky, prázdne povolenia a dostupnosť nižších ročníkov. `tests/express.py` prepína z tretieho do piateho ročníka uprostred výpravy. V starom svete dokončí druhú etapu, prevezme bonus a vyrieši tréning. Kontroluje samostatné zostatky, trate, výsledky a návrat po reštarte. Ďalšia kontrola simuluje profil bez archívu s vypnutými témami, overí obnovu mapy bez sprístupnenia učiva a následnú úpravu rodičom.

## Udalosti a júnová expedícia (E7.3)

Jednotkové testy v `tests/expressMissions.test.ts` prejdú tri mestá, opravu nesprávnej odpovede, zmenu povolení, vynechaný rok, duplicitnú výplatu aj prevzatie a nasadenie Korunky pri pôvodne plnom depe. Scenár v `tests/express.py` začína v decembri a končí v júli. Overí návrat do starého ročníka, vlajky, vzhľad vlaku, výplatu, diplom, štruktúru stiahnutého SVG a oddelenie odmien od iného sveta.

## Sieň slávy (E7.4)

`tests/expressHonors.test.ts` porovnáva sieť pred odstránením vylepšenej koľajnice a po ňom, kontroluje nezávislosť mapy pri diplome a dlhodobé počítanie zmiešaných úloh. V `tests/express.py` sa sieň otvorí z mapy aj z ponuky Moje úspechy po reštarte. Test prepína tretí a piaty ročník, overí štatistiky, diplom, umiestnenie kresby v ráme na 360 px, priblíženie a zhodu oboch uložených svetov pred prezeraním a po ňom.

## Živá krajina (E7.5)

`tests/expressScenery.test.ts` overuje dátumy a hranice noci, 32 máp, šikmé brehy, obsadenie koľajnicou, pohyb všetkých deviatich druhov zvierat a pribúdanie objektov s rastom mesta. `tests/express.py` pri pevnom dátume a obmedzenom pohybe porovná štyri obdobia aj nočný obraz, opätovné načítanie vzhľadu a nezmenený obsah sveta. Na samostatnom plátne porovná rozdielne časy aj zhodu opakovaného vykreslenia. Pokračujú kontroly vlaku na moste a v tuneli, stavby a dotykového ovládania.

## Zvuky a pohyb (E7.6)

`tests/expressSound.test.ts` kontroluje amplitúdy a okraje siedmich vzoriek, výrez mapy, vodu a nočné ticho vtákov. `tests/expressJourney.test.ts` overuje odchod, most, tunel, vlak mimo záberu a príchod. V `tests/express.py` sa pri vypnutých animáciách porovná pokojná mapa a pri jazde sa kontroluje 50 % postupu. Test zapne zvuky tlačidlom pri minciach, preverí uloženie v rodičovských nastaveniach a spustenie píšťaly a kolies cez Web Audio. Po stíšení počas jazdy kontroluje zatvorenie zvukových kontextov, pokračovanie jazdy aj zachovanie nezávislých hlasových volieb.

Na fyzickom Androide treba vypočuť hlasitosť a prechody medzi zvukmi, preveriť návrat z pozadia a skontrolovať plynulosť pri približovaní.

## Kontrola pravidiel pre deti (E7.7, 20. 12. 2026)

Rozsahom je Matematický expres vrátane vstupu do bežného tréningu. Pri kontrole zdrojového kódu sme prešli pravidlá v `src/lib/express`, obrazovky v `src/components/express`, prepojenie v `App.tsx` a závislosti projektu.

| Kontrolovaná vlastnosť | Kontrola a dôkaz |
|---|---|
| Žiadna reklama, reálna platba, stávka ani náhodná kúpa | Kontrola závislostí, obchodu, depa a zápisov do peňaženky. Výdavky v `economy.ts`, `network.ts` a `fleet.ts` majú konkrétny predmet a cenu. Jazda v `journey.ts` nemá možnosť odkúpenia čakania. |
| Chyby bez straty majetku alebo negatívneho hodnotenia dieťaťa | Kontrola textov v Zákazkách a výziev na opravu. `expressMissions.test.ts` porovná celý svet okrem výsledku a stavu opravy po dvoch chybných kolách s odstupom 180 dní. Po oprave možno aj o 90 dní vyzdvihnúť pôvodný bonus práve raz. |
| Žiadna povinná séria ani čas prihlásenia | Testy rastu miest a udalostí započítajú oddelené dni aj mimosezónnu odmenu. `express.py` overuje návrat z decembra v júli v staršom ročníku a trojmesačnú prestávku so zachovaním miest, trate, vlaku, zásob, histórie a rozpracovanej zákazky. |
| Tréning nezávislý od jazdy a zachovanie sveta po vypnutí | `express.py` otvorí päť bežných príkladov počas prepravy trojpríkladovej zásielky, porovná svet a obnoví jazdu. Pri vypnutí a opätovnom zapnutí modulu porovná uložený svet vrátane pripravenej zákazky. |
| Osobné výsledky a pôvod odmien | `HallOfFame.tsx` načítava ročníky podľa ID profilu. `ParentReport.tsx` číta kladné položky denníka vrátane starších strán. `express.py` kontroluje rodičovský prehľad a sleduje externé HTTP požiadavky a WebSocket spojenia vo všetkých piatich scenároch. |
| Pôvod grafiky a zvuku | Inventár v [ASSETS.md](ASSETS.md). Po `make build` skontrolovať oba texty v `dist/licenses` aj v zozname súborov `dist/offline-worker.js`. |

Sieťová kontrola pokrýva požiadavky zachytené v prehliadači počas testovaných postupov. Natívne rozšírenia a služby zariadenia vyžadujú samostatnú kontrolu pri vydaní.

## Vianoce na mape

`tests/expressScenery.test.ts` overuje miestne polnoci v troch rokoch, ručne zvolené leto a obrat saní za okrajmi mapy. `tests/express.py` pri vypnutom pohybe porovná nočné snímky pred výzdobou, od 21. decembra, na Štedrý deň, po odlete Santu a 28. decembra. Kontroluje aj nezmenený uložený svet.

## Pokladňa

`tests/express.py` sleduje zvuk aj animácie pri nákupe a prevzatí odmeny za stavbu. Kontroluje správny zostatok, jediný zvuk pokladne, pohyb všetkých číslic a zmiznutie prírastku. V druhom profile kontroluje pripísanie po tréningu s vypnutými efektmi, bonus za zásielku a opätovné otvorenie hry bez opakovania odmeny.

## Skaly a obchádzky

`tests/express.test.ts` overuje dostupnosť rezervovaných miest pri rôznych seedoch, odmietnutie všetkých troch druhov stavby na skale, smerovanie výjazdu, cenu neplatného pokusu a jazdu po postavenej päťdielikovej obchádzke. Pri staršom svete kontroluje nezmenené pôvodné údaje vrátane trate a jednorazové pridanie skál. V `tests/express.py` sa dotykom vyberie skala, skontroluje rada a vypnuté tlačidlo Položiť. Následne sa postaví most aj tunel na pôvodných typoch terénu.

## Reprodukovateľnosť simulátora (E8.1)

`tests/expressSimulation.test.ts` overuje opakovateľnosť sveta aj správy po inom behu, vplyv seedu, všetky tri tempá, dennú aj celkovú bilanciu, opravy bez odmeny, zrýchlenie jazdy a odmietnutie chybných vstupov. Na porovnanie výstupov dvoch samostatných procesov pri rovnakom kóde a konfigurácii použite dočasný priečinok.

```sh
out=$(mktemp -d)
make simulate-express SEED=123 DAYS=3 > "$out/first.json" &&
make simulate-express SEED=123 DAYS=3 > "$out/second.json" &&
cmp "$out/first.json" "$out/second.json"
```

## Školský rok (E8.2)

`tests/expressYear.test.ts` prechádza 303 miestnych dátumov vrátane oboch zmien času, porovnáva pravidelnú a nepravidelnú dochádzku, odomykanie tém, spoločný limit pokusov, obsadenosť staníc, skutočné jazdy viacerých vlakov, odmeny a denné zostatky. Opakuje aj nepravidelný rok so seedom 0. Úplné porovnanie cez `make simulate-express SCENARIO=matrix SEED=42 ACCURACY=90` sa spúšťa samostatne. Pre každý riadok má platiť `visits + missed = 180`, `attempts = visits × tasks` a `balance = initialCoins + income − expenses`.

## Výkazy a porovnanie hráčov (E8.3)

`tests/expressReports.test.ts` porovnáva mesačné súčty s jednotlivými dňami a koncové stavy s posledným dňom každého mesiaca. Priemer cestovania počíta nezávisle zo všetkých jázd. Nákupy a príjem overuje oproti histórii peňaženky. Kontroluje termíny míľnikov, spoločný počet pokusov, nulovú aktivitu, obmedzený príjem počas prestávky a jediný opakovaný príklad. Pri porovnaní E8.3 sa všetky pôvodné polia 144 riadkov zhodovali s výstupom E8.2.

## Vyváženie ekonomiky (E8.4)

`tests/expressBalance.test.ts` overuje body podľa najslabšieho dielika, pevné maximum pri odomykaní tém, cenu modernizácie a mesačný postup na mape 42. Kontroluje aj odmietnutie chybných cien, odstránenie duplicitných seedov, nulový postup bez hrania a obnovenie ceny po simulácii.

Pri [opakovaní merania](ECONOMY.md#opakovanie-merania) s pravidlami 12 porovnaj polia `options`, `fastPrice`, `runs`, `finished` a `meanAbsoluteError` s uloženými výstupmi. Pri prehratí starej ceny v pravidlách 12 sa zmení údaj `rulesVersion`.

## Úrovne mestských zákaziek

V `tests/expressMissions.test.ts` sa overujú prahy samostatného riešenia, nápoveda, opakované opravy, oddelenie tém, návrat domov, výprava a súbežné zákazky. Pri sčítaní sa kontrolujú aj rozsahy všetkých štyroch úrovní a nižší limit rodiča. V scenári `compare` sleduj rozdiel medzi hráčmi `mixed` a `addition`.

## Výkon mapy E8.5

Pri spustenom `make dev` spusti v druhom termináli `make benchmark-express`. Scéna [express-performance.html](../../tests/express-performance.html) sa dá otvoriť aj samostatne cez vývojový server na ceste `/tests/express-performance.html`. Počas behu ponechaj kartu v popredí a veľkosť okna bez zmien. Scéna používa dočasný svet bez prístupu k uloženým profilom.

Meranie 21. 12. 2026 prebehlo v Chromium 145.0.7632.6 bez grafického okna. V každom rozmere sa testovala rovnaká mapa 5. ročníka so seedom 42, rozvinutými mestami, zvieratami a desiatimi parnými vlakmi. Vlaky idú v oboch smeroch na prvej trati. Čas jazdy v testovacej scéne plynie 45-násobne, aby bol pohyb dobre viditeľný. Kamera je pevná, políčko má 28 CSS pixelov, scéna používa letný deň. Každý režim sa sekundu zahrieva a potom sa aspoň štyri sekundy zaznamenávajú časové značky vykreslení cez requestAnimationFrame. Test kontroluje, že vlaky zostanú na ceste a zápis sveta ostane identický.

| Plátno v CSS px | Pomer pixelov zariadenia | Nízka FPS | Stredná FPS | Vysoká FPS | 95. percentil intervalu pri vysokej kvalite |
|---|---:|---:|---:|---:|---:|
| 360 × 612 | 2 | 30 | 30 | 43,6 | 33,4 ms |
| 820 × 1 052 | 2 | 30 | 30 | 25,2 | 50,1 ms |
| 1 366 × 640 | 1 | 30 | 30 | 36,8 | 33,4 ms |

Na nízkej aj strednej kvalite mal 95. percentil intervalu hodnotu 33,4 ms vo všetkých troch rozmeroch. Ide o frekvenciu vykresľovania plátna v testovacom prehliadači. Výsledky ovplyvňuje zaťaženie počítača aj spôsob vykresľovania. Nepotvrdzujú výkon konkrétneho telefónu alebo tabletu ani dosiahnutie 60 FPS. Na fyzických zariadeniach a v Android WebView ostáva overiť aj dotyk, priblíženie, sledovanie vlaku a návrat z pozadia.

`make test-express` kontroluje prepnutie troch detailov, pôvodné osvetlenie, uloženie voľby, obnovu po načítaní, sviatočné zmeny aj nezmenený svet. Jednotkové testy kontrolujú automatické zníženie kvality a časovanie pri 60, 90, 120 a 144 Hz.

## Optimalizácia a pamäť E8.6

Dva samostatné behy `make benchmark-express` z 21. 12. 2026 používajú rovnakú scénu a postup ako E8.5. Vysoká kvalita, Chromium 145.0.7632.6, desať idúcich vlakov, pevný výrez a 28 CSS pixelov na políčko.

| Plátno v CSS px | FPS pred | FPS po | 95. percentil intervalu pred | 95. percentil intervalu po |
|---|---:|---:|---:|---:|
| 360 × 612 | 42,4 | 60 | 33,4 ms | 16,7 ms |
| 820 × 1 052 | 24,9 | 60 | 50,1 ms | 16,8 ms |
| 1 366 × 640 | 39,2 | 60 | 33,4 ms | 16,7 ms |

Stredná a nízka kvalita dosiahli v oboch behoch 30 FPS vo všetkých troch rozmeroch. Meranie sa vzťahuje na oddialenú mapu. Pri pohybe kamery, väčšom priblížení a na fyzických zariadeniach sa výsledok môže líšiť.

Pri spustenom `make dev` spusti `make memory-express`. Test v samostatnom profile piateho ročníka oddiali mapu na vysokej kvalite, overí opakované použitie pozadia, simuluje skrytie a návrat karty a vráti sa do ponuky. Opakuje to 23-krát. Ovládacie prvky vyhľadáva priamo pri akcii v stránke, aby testovací nástroj nedržal odkazy na staré obrazovky. Po vynútenom uvoľnení nepoužívaných objektov v Chromium porovná obsadenie pamäte JavaScriptu, počet poslucháčov a plátna sledované cez WeakRef.

| Návrat | Obsadené bajty JS | Uzly DOM | Poslucháče | Živé plátna s nenulovou šírkou |
|---|---:|---:|---:|---:|
| 3 | 10 628 208 | 141 | 175 | 0 |
| 13 | 10 993 024 | 141 | 175 | 0 |
| 23 | 10 976 164 | 141 | 175 | 0 |

Test pripúšťa po zahriatí prírastok menej než 2 MiB a menej než desať ďalších poslucháčov. Na konci nesmie zostať žiadne aktívne mapové plátno. Ide o kontrolu regresií v prehliadači. Celková spotreba procesu, grafická pamäť a Android WebView vyžadujú samostatné meranie.

## Záverečné scenáre E8.7

Pri spustenom `make dev` spusti `make test` a `make test-web`. Kontroly obnovy možno zopakovať samostatne cez `make test-express-recovery`. Súbory v tabuľke sú v adresári `tests`. Čísla v prvom stĺpci označujú poradie požiadaviek v kapitole 26.

| §26 | Čo sa overuje | Testy |
|---|---|---|
| 1–3 | Správna odpoveď, chyba bez straty mincí a opakovaný doklad | express.test.ts, expressMissions.test.ts, express.py |
| 4–8 | Nákup, nedostatok mincí, povolené polia, otáčanie a spojenia | express.test.ts, express.py |
| 9–13 | Prerušená a najrýchlejšia trasa, rôzne materiály, cestovný čas a modernizácia | express.test.ts, expressJourney.test.ts |
| 14–18 | Obnova jazdy, príchod, uzamknuté úlohy, dokončenie a jedna výplata | expressJourney.test.ts, expressMissions.test.ts, express.py, express_recovery.py |
| 19–22 | Skryté učivo, nová téma, zachovaná mapa, prestávka témy | express.test.ts, expressMissions.test.ts, express.py |
| 23–24 | Ročníky a oddelenie profilov aj pri rovnakom mene | expressGrades.test.ts, express.py, express_recovery.py |
| 25–26 | Opakovateľná mapa a dosiahnuteľnosť miest | express.test.ts |
| 27–28 | Odporúčania, úrovne úloh, klesajúci zárobok a celoročný vývoj | expressMissions.test.ts, expressYear.test.ts, expressReports.test.ts, expressBalance.test.ts |

Scenár `exercise` v `express.py` používa jeden profil od vstupu do hry cez tréning, stavbu, zákazku a obnovenie jazdy po zmenu učiva a reštart (M01–M16). Pri M13–M14 porovnáva `expressJourney.test.ts` aj dve bežné jazdy toho istého vlaku rovnakým smerom po totožných políčkach. Modernizácia jedného dielika zníži čas z 90 na 75 minút. Pri M15 test v `express.test.ts` rozšíri plnú mapu a skontroluje jedinú stanicu, úroveň a pôvodné koľaje po vypnutí, obnove a opätovnom zapnutí témy.

`express_recovery.py` používa dve karty so spoločným úložiskom a dva profily s rovnakým menom. Skúša prerušenie transakcie po zápise, nákup zo zastaranej revízie, prechod cez miestnu polnoc a jesennú zmenu času v Bratislave, spätný posun hodín, simulovanú chybu kvóty pri zápise výsledku a opakované prevzatie odmeny. Do druhého profilu vloží starší svet bez obchodu, vlaku, rastu a skál. Opakované načítanie nesmie pridať druhý štartovací balík.

`express_offline.py` spúšťa dočasnú kópiu produkčného zostavenia na lokálnom porte. Po inštalácii service workera vypne sieť pred prvým otvorením Expresu, kúpi a položí koľajnice. V kópii zmení identifikátor cache a označí novú stránku. Overí čakanie na zatvorenie pôvodnej karty, odstránenie starej cache a obnovenie mapy v novej verzii bez siete. Test nemení obsah `dist`. Ide o aktualizáciu webovej cache a osobitnú simuláciu starého formátu dát. Inštalácia novej verzie APK na telefón zostáva samostatnou kontrolou.

`mobile.py` overuje aj dokončený test bez Expresu, guľôčky a dobrodružstvo s vypnutou hrou. Kontroluje výsledok bez nového dokladu a zachovanie predchádzajúceho odmeneného tréningu. Basketbal a tanky spúšťa `arcade.py` samostatne.
