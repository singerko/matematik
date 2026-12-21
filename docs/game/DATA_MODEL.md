# Ukladanie sveta

IndexedDB matematik-express, úložisko worlds, zložený kľúč [ID profilu, ročník alebo custom]. World verzie 1 obsahuje seed, rozmery, terén, mestá vrátane rezervácií, povolenia, neprečítané objavy, obsadené súradnice a revíziu. ID mesta je identifikátor témy alebo home. Názov nemá vplyv na učivo. Geometria je uložená, takže nová verzia generátora nemá prepisovať staré mapy.

Každý zápis načíta aktuálnu verziu v jednej transakcii readwrite. Súbežné zápisy sa vykonajú postupne. Po chybe zápisu sa pôvodný stav zachová a rozhranie ponúkne ďalší pokus. Nastavenia profilu sú zdrojom oprávnení. Pri otvorení sa výber znova zosúladí aj po prerušení zápisu. Chýbajúce mestá sa doplnia iba na povolenie rodiča. Neznámu verziu odmietneme, budúce migrácie musia prebehnúť pred zápisom v rovnakej transakcii.

Jazdy ukladajú čas odchodu a príchodu v UTC. Záporný posun nesmie vrátiť už dokončenú cestu a odmeny majú stabilné ID. Lokálny čas a vymazanie údajov zariadenia sa bez servera nedajú spoľahlivo kontrolovať.

## Peňaženka, sklad a trať

World obsahuje wallet so zostatkom, počtami materiálov a históriou transakcií. Staršiemu svetu doplníme chýbajúcu peňaženku a prázdny register tracks bez zmeny uložených miest. Kľúčom dielika je súradnica x,y. Jeho záznam obsahuje polohu, tvar, počet otočení o 90 stupňov a materiál. Pole occupied chráni dieliky pri dopĺňaní miest.

Nákup a úprava trate overujú revíziu zobrazenú pri výbere. Zmena skladu, mapy a zostatku prebieha v jednej transakcii. Opakované odoslanie starej revízie sa zamietne.

Koncept cvičenia zostáva v pôvodnom formáte s doplneným seriesId. Dokončenie uloží štatistiku aj čakajúcu odmenu pendingCoins do toho istého záznamu profilu. Čakajúca odmena obsahuje ID série, ročník, sumu a čas. Pretrvá aj po odrolovaní histórie desiatich posledných tréningov. Až po úspešnom zápise do IndexedDB sa príslušné odmeny z profilu odstránia. Pri prerušení medzi zápismi sa záznam premiestni pri ďalšom otvorení sveta. História peňaženky odmieta duplicitné ID. Vymazaním úložiska prehliadača sa stratia aj tieto lokálne údaje.

## Parná lokomotíva

Pri prvom otvorení starého sveta doplní úložisko chýbajúci záznam train. Kľúč steam-1 patrí danému svetu. Lokomotíva má meno, typ, kapacitu, rýchlosť, stanicu, príznak prvej jazdy a voliteľný záznam journey. Ten obsahuje ID lokomotívy a staníc, odchod a príchod v milisekundách od epochy, režim úvodnej jazdy a snímku úsekov.

Pri odoslaní sa overí revízia, dostupnosť vlaku aj trasa. Do príchodu je každý použitý dielik chránený pred odstránením a výmenou materiálu. Dokončenie presunie vlak do cieľa a odstráni aktívnu jazdu v rovnakej transakcii. Opakované načítanie už dokončený presun nezopakuje.

## Zásielka

Voliteľné pole mission prechádza stavmi accepted → travelling → ready → completed. Obsahuje aj identifikátor pokusu, kolo, prípadné opravy a získané mince. Prevzatie bonusu zapíše do histórie peňaženky ID podľa dňa ponuky, cieľa, témy a počtu úloh a odstráni mission. Príznak introMissionUsed odlišuje prvú zásielku od prvej voľnej jazdy.

Pole report uchováva výsledky kola až do zápisu štatistík profilu. Potvrdenie maže len záznam s rovnakým ID, aby druhá karta nevymazala novší výsledok.

Na dieliku je voliteľné pole structure s hodnotou bridge alebo tunnel. Pôvodný terén zostáva zachovaný. Voliteľné pole sveta structures obsahuje počty voľných konštrukcií. Staršie svety bez tohto poľa majú nulovú zásobu a pri prvom rozobratí sa počítadlá vytvoria.

## Flotila

Polia train a mission obsahujú vybraný vlak a jeho zásielku. Voliteľné pole others je zoznam rovnakých dvojíc pre ostatné vlaky. Zmena výberu vymení dvojicu v jednej transakcii. Starší svet bez others má jediný vlak. Chýbajúca level znamená prvú úroveň. Nový vlak má vlastné ID, začína v stanici Domov a neovplyvní rozbehnuté jazdy. Záznam o zaplatení a zmena flotily používajú rovnakú revíziu.

## Rast miest

Voliteľné pole growth na meste obsahuje počet správnych riešení, najviac 30 rôznych zadaní bez medzier, miestne dátumy úspešného precvičenia a počet dokončených zákaziek. Úroveň aj kapacita sa odvodzujú z konfigurácie v6. Domov má kapacitu podľa limitu flotily. Obsadenosť sa odvodzuje z polôh vlakov, cieľov jázd a prijatých zákaziek.

Pri bežnom tréningu sa údaje o správnych príkladoch prenášajú s čakajúcou odmenou. Mesto rastie iba pri prvom pripísaní tejto odmeny. Pri zákazkách sa pokrok zapíše spolu s vyhodnotením kola. Opakovanie chybného príkladu započíta úspech až po oprave. Príznak growthReady chráni jednorazovú obnovu starších svetov. Dajú sa obnoviť správne odpovede z najviac desiatich uložených sérií s príslušným zápisom v peňaženke a vyplatené zákazky z histórie. Staršie jednotlivé riešenia sa z celkovej sumy mincí nedajú spoľahlivo odvodiť.

## Viacetapové výpravy a stavby

Pri prijatí výpravy sa do mission.stops uloží plán zastávok s témami a počtami príkladov. Číslo stage začína nulou. Aktuálnu etapu obsluhujú rovnaké polia ako dennú zásielku. Po úspešnom kole sa zmení cieľ, téma a stav na prijatú zákazku, až posledná etapa povoľuje vyplatenie. Číslo kola narastá aj medzi etapami, takže predchádzajúci koncept nemôže nahradiť nové príklady. Vlak rezervuje miesto v každej budúcej stanici. Jedna dvojica vlak a stanica obsadí najviac jedno miesto.

Pole project patrí svetu. Nesie identifikátor týždňa, tému, odmenu a pri modernizácii aj súradnice dielika a pôvodný materiál. Pred vyplatením sa skontroluje oprávnenie, prejazdnosť a prípadné zlepšenie materiálu. Opakované vyplatenie odmietne história peňaženky. Staršie svety tieto polia nepotrebujú.

## Odporúčania

Poradie vzniká pri otvorení ponúk z posledných desiatich sérií profilu, z ktorých sa použijú iba výsledky aktuálneho regiónu. Chyby a pomoc z posledných 14 kalendárnych dní majú s odstupom menšiu váhu. Doplnkové adaptívne príklady sa vynechávajú. Dni úspešného precvičenia v growth.days poskytujú aj staršie dátumy. Po jednom, dvoch a viacerých dňoch úspešného tréningu sa téma pripomína postupne po 1, 3 a 7 dňoch.

Voliteľné pole city.revealedAt uchováva čas prvého odhalenia dodatočne sprístupneného mesta. Opätovné povolenie ho nemení. Prijatá zákazka má v mission.tip vysvetlenie, prípadnú násobilku a príplatok. Staršie uložené mestá a zákazky fungujú bez týchto polí.

## Príjem siete

Voliteľný záznam `wallet.income` sa pri prvom zápise starého sveta založí bez spätnej výplaty. `since` je posledný zúčtovaný čas v ms, `fraction` je zvyšok po delení súčinu dennej sadzby a uplynutých milisekúnd číslom 86 400 000. `credit` počíta mince z príkladov, ktoré ešte môžu vytvoriť príjem. Pridáva ich iba úspešný nový zápis cez `postPractice`.

Pred zmenami v transakcii sa vyplatí príjem podľa pôvodnej siete a limitu. Pri vyčerpaní limitu sa zvyšný čas zahodí. Pri posune hodín dozadu sa čas zúčtovania nevracia. Zápis do histórie, zostatok, čas aj limit sa ukladajú spoločne v IndexedDB.

## Rodičovské nastavenia Expresu

Profil má voliteľné `expressPace` (calm, standard, fast) a `expressDailyGoal`. Bez nich platí štandardné tempo a predvolený denný počet. Voliteľné nastavenia `expressSounds` (predvolene vypnuté) a `expressAnimations` (predvolene zapnuté) sú spoločné pre všetky regióny profilu. Mapa a história odmien v rodičovskom prehľade čítajú uložený svet cez transakciu IndexedDB iba na čítanie. Fungujú aj pri vypnutej hre. Otvorenie prehľadu nevytvorí uložený svet, neprevezme odmeny a neodstráni oznámenia dieťaťa.

Prehľad výsledkov, dnešný počet a najčastejšie chyby sa týkajú sérií aktuálneho sveta z posledných desiatich uložených sérií profilu. Pri viac ako desiatich sériách za deň preto môže byť dnešný počet nižší. Pomocné príklady sa vynechávajú. Opravená odpoveď môže byť správna a zároveň sa raz započítať medzi chyby. Prehľad odporúča najviac tri povolené témy podľa rovnakých pravidiel ako zákazky. História kladných položiek peňaženky má samostatné stránkovanie bez obmedzenia na desať sérií.

## Ročníky (E7.2)

Aktívny ročník a jeho nastavenia sú v `profile.schoolSettings`. Pri rodičovskej zmene sa pôvodné nastavenia presunú do `previousGrades` pod kľúč ročníka a cieľové sa odtiaľ vyberú. Nový ročník používa vlastné predvolené učivo, počet príkladov a režim tréningu preberá z aktuálneho ročníka. Tempo, odporúčaný počet a matematický profil zostávajú spoločné. Majetok, objavy, stanice, rozvoj, vlaky, zákazky a história peňaženky sú oddelené v IndexedDB podľa profilu a ročníka.

Návšteva dieťaťa je dočasná. Pri čítaní a zmene sveta sa vždy overí, či požadovaný ročník patrí medzi aktuálny a uložené nižšie ročníky. Tréning z návštevy používa samostatný koncept pod kľúčom s príponou `.review.gradeN`. Odmena smeruje do sveta, v ktorom sa počítalo. Pri potvrdení platby sa kontroluje aj ročník dokladu.

Pri prvom výbere školského profilu bez `previousGrades` sa predošlé svety vyhľadajú podľa ID profilu. Ich posledný zoznam povolených tém vrátane prázdneho výberu sa preberie z `world.enabled`. Staré verzie neukladali predošlé podrobné nastavenia rozsahov ani násobiliek, preto sa pre ne použijú predvolené hodnoty príslušného ročníka.

## Udalosti a júnová expedícia (E7.3)

Voliteľný záznam `world.festival` obsahuje dátumy vyplatených odmien v `awards`, zvolenú výzdobu domovskej stanice v `decoration` a postup expedície v `expedition`. Každý vlak môže mať vlastnú voľbu `theme`. Míľniky čítajú rozvoj miest aj zo starších máp. Až po štarte expedície sa pri úspešnom uzavretí etapy zapíše počet etáp a jedinečné ID navštíveného tematického mesta. Vyhodnotenie porovná pečiatky s aktuálne povolenými témami. Dočasné vypnutie témy ich nemaže.

Pri prevzatí júnovej odmeny sa uloží nemenný záznam `diploma` s menom dieťaťa, navštívenými témami a počtom etáp. Dátum uchováva `awards.june`. Zápis dokladu `festival-june`, diplomu a vlaku Korunka je súčasťou jednej transakcie. Kapacita domovskej stanice a flotily sa zväčší podľa existencie diplomu. Každá výplata má stabilné ID v peňaženke svojho sveta.

## Sieň slávy (E7.4)

Pri otvorení siene slávy sa čítajú kópie svetov daného profilu cez `inspectWorld`. Prehľad nevytvára svet, nepreberá odmeny ani nemení jeho revíziu. Odomknuté mestá, prejazdnosť, úrovne, flotila a úspechy sa odvodzujú z uložených údajov. Nové doklady za modernizáciu majú druh `trackUpgrade`. Pri starších sa používa ID výstavby a popis.

`world.successes` eviduje počet správnych úloh bez pomocných príkladov. Bežný tréning prenesie počet v doklade `pendingCoins.correct`, ktorý sa spracuje až po prvom úspešnom zaúčtovaní. Viaceré operácie v jednom príklade môžu rozvíjať viac miest, v sieni sa však počítajú raz. Pri starších svetoch bez počítadla je východiskom školského profilu súčet výsledkov miest. Vlastný profil používa najvyšší počet z jedného mesta ako bezpečnú dolnú hranicu. Neúplný výsledok nesie príznak `partial`.

Pri udelení júnového diplomu sa do `festival.expedition.map` uloží samostatná kópia terénu, tratí, miest, povolených tém, vlakov a výzdoby. Poloha rozbehnutých vlakov sa pri zobrazení počíta k času udelenia diplomu. Kópia neobsahuje peňaženku ani rozpracované zákazky. Pri starších diplomoch bez snímky sa zobrazí iba posledná uložená mapa.

## Pevné skaly

Voliteľné `World.rocks` je slovník súradníc s hodnotou `true`. Existujúci terén sa nemení. Pri chýbajúcom poli sa vrstva vytvorí pri prvom zápise sveta po rezervovaní miest. Aj prázdny slovník znamená dokončené rozmiestnenie. Historická mapa pri diplome uchová vlastnú kópiu. Staré snímky bez tejto vrstvy zostanú bez skál.

`addRocks` používa seed sveta. Okolo každej skaly ponechá pri vzniku osem voľných polí súše, aby bolo možné obísť ju v štyroch smeroch. Vynechá rezervované stanice, koľaje aj ich bezprostredné okolie a chráni úvodnú severnú trať a východný koridor. Nové rezervácie a kontrola dostupnosti miest skaly obchádzajú.
