# Matematický expres

Stav úloh je v [projektovom pláne](../../svet_vlakov.plan). Pravidlá určuje [zadanie](../../svet_vlakov.txt).

Prvý vstup otvorí domovskú stanicu. Rodič vyberá učivo. Po prvom povolení sa na mape objaví mesto, ktorého názov si dieťa môže upraviť. Rodič môže skryť celý Expres. Opätovným zapnutím sa svet obnoví.

## Matica miest

Každá položka je samostatné mesto. Zdrojom ročníkov je getGradeCapabilities, názvov cityName a povolení permissions. Rovnaké názvy v rôznych ročníkoch označujú nezávislé mestá.

| Ročník | Mestá |
|---|---|
| 1 | Sčítanovo, Odčítanovo, Slovníkov, Porovnice, Mincovňa, Bystrice |
| 2 | Sčítanovo, Odčítanovo, Násobilka 1 až 10 (desať miest), Slovníkov, Porovnice, Okrúhla, Bystrice |
| 3 | Sčítanovo, Odčítanovo, Násobilkovo, Mriežkovo, Delenice, Slovníkov, Porovnice, Okrúhla, Jednotkovo, Bystrice |
| 4 | Sčítanovo, Odčítanovo, Násobilkovo, Delenice, Veľké Násobky, Veľké Delenice, Indické údolie, Dlhá Ves, Slovníkov, Okrúhla, Jednotkovo, Geometria, Malý Rím, Bystrice |
| 5 | Násobilkovo, Delenice, Dlhá Ves, Poradovo, Deliteľov, Násobkovce, Zlomkovce, Desatinná Dolina, Kockovo, Rovnicovo, Chlebíkov, Slovníkov, Okrúhla, Jednotkovo, Geometria |
| Vlastný | Sčítanovo (+), Odčítanovo (−), Násobilkovo (×), Delenice (÷). Zátvorky len upravujú príklady. |

Vlastný profil má svet custom aj pri uloženej predvoľbe školského ročníka. Pri zmene ročníka zostáva posledný výber v starom svete. Pri jeho budúcej návšteve sa použije uložený výber, upraviteľný rodičom. Bez výberu zostáva Domov. Pri vypnutí témy ostane mesto na mape s označením prestávky.

## Prvá trať

V hre otvor Obchod, nechaj vybraté drevo a kúp jeden dielik. Po návrate na trať tyrkysové plusy ukazujú, kde vybraný tvar nadväzuje na stanicu alebo trať. Žltý rám zvýrazní náhľad. Na prvej mape stačí trikrát stlačiť Položiť. Pri ďalších trasách vyber pole a tvar podľa terénu. Okrúhla šípka otáča smer.

Klepnutím na už položený dielik v režime stavby ho môžeš vylepšiť alebo odstrániť. Pred odstránením sa hra opýta, či chceš dielik zničiť. Ak ti chýbajú mince na novú koľajnicu, vyber Počítať za mince. Cez Stanice nájdeš cestovný čas z domovskej stanice. Tlačidlo s mincami otvorí históriu a umožní začať bežné počítanie.

## Prvá jazda

Po spojení dvoch staníc otvor **Vlak** alebo ťukni na Iskričku na mape. Vyber cieľ a pozri si vyznačenú trasu. Pri prvom odchode môžeš nechať zapnutú krátku úvodnú jazdu. Trvá 12 sekúnd. Ak ju vypneš, uvidíš bežné trvanie a čas príchodu. Stlač **Vypraviť vlak**.

Tlačidlo **Sledovať** prepína medzi pohľadom na celú trasu a pohľadom zblízka. Počas jazdy môžeš mapu zatvoriť. Po návrate vlak pokračuje podľa času na zariadení. V cieli na teba počká. Odtiaľ ho môžeš vypraviť späť alebo do ďalšieho pripojeného mesta.

Voľné jazdy slúžia na presun bez zákazky a odmeny.

## Denné zákazky

Panel Zákazky vedie dieťa od nákupu dreva po spojenie staníc. Po prijatí zásielky ukáže trasu. Prvá cesta so zásielkou trvá 12 sekúnd aj po predchádzajúcej voľnej jazde. Počas cesty môže dieťa aplikáciu zavrieť. Príklady sa otvoria až v cieli.

Každé dostupné mesto s povolenou témou ponúkne dve veľkosti zásielky. Pri ceste domov sa precvičuje téma východiskového mesta. Nové ponuky pribudnú o miestnej polnoci. Prijatá zásielka zostane. Po vypnutí témy možno počkať na jej obnovenie alebo zákazku v stanici odložiť. Získané mince zostávajú.

## Cez rieku a horu

V režime Stavať vyber rovnú koľajnicu. Tyrkysové políčka označujú obyčajnú trať, oranžové most alebo tunel. Ťukni na políčko a skontroluj cenu. Tlačidlom Postaviť potvrdíš stavbu. Ak nemáš dosť mincí, môžeš rieku alebo horu obísť. Jazero treba vždy obísť.

Drevené koľajnice vedú po drevenom moste, železné po kamennom a oceľové po oceľovom. Moderná trať a rýchlotrať vedú po viadukte. Pri vylepšení trate sa most zmení spolu s ňou.

## Depo

Otvor Depo a vyber Kúpiť vlak. Pri každom vlaku vidíš cenu, počet vagónov a maximálnu rýchlosť. Ukazovateľ sporenia sa plní podľa mincí v peňaženke. Keď ti mince chýbajú, môžeš ísť priamo počítať. Začni s Iskričkou, ktorá je zadarmo. Čmeliak je prvý rýchlejší vlak.

V časti Moje vlaky ťukni na obrázok vlaku. Kamera ho nájde na mape. Každý vlak má vlastnú cestu a zásielku. Ak čakajú v tej istej stanici ďalšie voľné vlaky, pred odchodom môžeš vybrať, ktorý zásielku povezie. Čas príchodu sa prepočíta podľa vybraného vlaku a trate. Na drevených koľajniciach idú všetky vlaky rovnako rýchlo.

Počas jazdy môžeš poslať ďalší vlak na inú zákazku. V depe vidíš cieľ, priebeh, zostávajúci čas a odmenu. Vlak v stanici môžeš vylepšiť. Nákup aj vylepšenie sa potvrdzujú druhým ťuknutím.

## Ako rastie mesto

Každá téma má vlastné mesto. V časti **Stanice** vidíš jeho obrázok, výsledky, vlaky, ďalší cieľ a počet obsadených miest. Ťuknutím na kartu nájdeš mesto na mape. Keď pribúdajú domy, pribúda aj miesto na vlaky.

Za správne vyriešený príklad získa mesto jeden bod. Prvých 30 rôznych zadaní v danej téme pridá po jednom bode navyše. Dokončená zákazka pridá päť bodov mestu príslušnej témy aj pri spiatočnej jazde domov. Počíta sa aj bežný tréning. Body za rast sú oddelené od mincí.

| Úroveň | Body od | Rôzne dni počítania | Miesta pre vlaky |
| --- | ---: | ---: | ---: |
| Osada | 0 | 0 | 2 |
| Dedina | 10 | 1 | 3 |
| Malé mesto | 35 | 3 | 4 |
| Veľké mesto | 80 | 7 | 6 |
| Metropola | 160 | 14 | 10 |

Mesto vyrastie po dosiahnutí oboch cieľov. Dni nemusia ísť za sebou. Oddych, zmena názvu ani vypnutie témy pokrok neznížia.

Domov má miesto pre celú flotilu. Prijatá zákazka rezervuje miesto v cieli ešte pred odchodom. Pri voľnej jazde sa miesto rezervuje pri odchode. Ak je stanica plná, môžeš z nej vypraviť vlak alebo počítať ďalej a nechať mesto vyrásť. Aj cez plnú stanicu možno prejsť.

## Výzvy

Otvor **Zákazky → ⭐ Výzvy**. Bežné zásielky zostávajú v časti **Denné**.

- **Týždenná výprava** má dve alebo tri etapy. Na každej zastávke vyrieš príklady a oprav chyby. Zelená značka ukáže, čo je hotové. Keď máš dostupnú jedinú tému a spojenie s domovom, môžeš sa vydať tam aj späť. Spoločnú odmenu si vyzdvihneš v poslednej stanici.
- **Staviteľ týždňa** ponúkne spojenie domova s mestom. Ak už sú všetky povolené mestá pripojené, môžeš dostať za úlohu vylepšiť označený dielik. Stavba je spoločná pre celú mapu. Počas jazdy môžeš upravovať ostatné trate. Rozbehnutá jazda naďalej chráni svoju trasu.
- **Príbehy z vlaku** ponúkajú slovné úlohy o cestujúcich a náklade. Objavia sa pri povolených slovných úlohách a voľnej trase do ich mesta alebo z neho domov. Prváci a druháci sčítajú a odčítajú, tretiaci násobia a delia. Štvrtáci a piataci riešia dvojkrokové príbehy.

Nové týždenné ponuky vznikajú v pondelok. Prijatá výprava a stavba zostanú uložené aj po zmene týždňa. Keď rodič vypne tému, príslušná etapa počká na jej obnovenie. Výpravu môžeš v stanici aj zrušiť. Získané mince za počítanie ti zostanú.

## Tip na precvičenie

Denné zákazky aj poradie miest na novej týždennej výprave zohľadňujú nedávne výsledky, nové učivo a čas od precvičenia. Pri rovnosti rozhoduje poloha mesta, mapa a miestny deň. Všetky bežné možnosti zostávajú dostupné.

Hviezdička označí prvú dostupnú krátku zásielku. Ak sa napríklad pri dvoch náročných príkladoch opakovala sedmička, dieťa môže dostať tip „Precvič si násobenie číslom 7!“ Krátka zásielka do Násobilkova precvičí vybranú násobilku. Dlhšia používa obvyklý výber. Keď rodič danú násobilku vypne, rozpracovanú zásielku možno v stanici zrušiť alebo počkať na jej obnovenie.

## Zmena ročníka a opakovanie (E7.2)

V Nastaveniach pre rodiča vyberte ročník. Pri prvom prechode sa po zapnutí Expresu použije samostatná mapa s vlastným štartovacím balíkom. Pri ďalšom výbere rovnakého ročníka sa obnoví jeho mapa a výber učiva. Ak chcete zmeniť povolenia staršieho sveta, vyberte daný ročník, upravte témy a vráťte sa k aktuálnemu ročníku.

Dieťa si v hornej lište Expresu môže vybrať aktuálny ročník alebo niektorý z predchádzajúcich uložených ročníkov. Ponuka sa zobrazí pri viac ako jednom dostupnom svete. Pri opakovaní používa učivo navštíveného ročníka. Tam zostanú aj mince za tréning a zákazky, nové trate a vylepšenia. Po odchode do ponuky alebo reštarte sa Expres znova otvorí v ročníku, ktorý vybral rodič. Vlastný profil má naďalej jeden svet.

## Udalosti a expedícia (E7.3)

V ponuke Zákazky otvorte **Udalosti a expedícia**. Hviezda odporúča udalosť podľa mesiaca, všetky sa dajú dokončiť počas celého roka. Za každý splnený míľnik si dieťa môže prevziať mince, zapnúť vzhľad vybraného vlaku a vyvesiť zodpovedajúce vlajky v domovskej stanici. Vzhľad sa dá kedykoľvek vrátiť späť bez zmeny jazdných vlastností.

Júnová expedícia sa začne tlačidlom **Začať expedíciu**. Potom treba dokončiť aspoň tri etapy zákaziek a doručiť zásielku do každého povoleného tematického mesta. Etapa sa započíta po vyriešení úloh vrátane prípadných opráv. Počíta sa každý vlak a tiež návrat so zásielkou domov. Samotná jazda alebo bežné počítanie mimo zákazky pečiatku nedáva. Pri jednej téme sa dá napríklad dokončiť týždenná výprava tam a späť a potom ďalšia zásielka do mesta.

Nová povolená téma doplní do zoznamu ďalšiu zastávku. Vypnutá téma prestane byť povinná, po opätovnom zapnutí sa už získaná pečiatka obnoví. Ak sú všetky témy vypnuté, expedícia počká. Hotový diplom s trofejou zostáva dostupný aj po zmene výberu učiva. Dá sa stiahnuť ako súbor SVG.

## Osobná sieň slávy (E7.4)

Ťuknite na pohár na mape alebo otvorte **Moje úspechy → Sieň slávy**. Školský profil ponúka aktuálny ročník a uložené nižšie ročníky. Vlastný profil má jednu zbierku. Ikona pohára pri ročníku znamená získaný diplom za júnovú expedíciu. Výber ročníka v sieni slávy neprepne hraný svet. Prehľad neporovnáva deti a zostáva v zariadení.

Dĺžku siete meriame v položených dielikoch vrátane mostov a tunelov. Počet prepojených miest vychádza z prejazdných trás z domovskej stanice. V prehľade sú aj mestá s pozastaveným učivom. Modernizácie počítajú jednotlivé úspešné vylepšenia trate. Vedľa nich vidno aj počet aktuálne položených železných alebo lepších dielikov. Hotové zákazky zahŕňajú odmenené stavebné zákazky a dokončené zásielky vrátane tých, pri ktorých vlak ešte čaká na prevzatie odmeny. Celá viacetapová výprava je jedna zákazka.

Mapa ročníka ukazuje posledný uložený stav. Pri nových júnových diplomoch sa dá prepnúť aj na mapu z okamihu odovzdania diplomu. Pohyb po mape ani stiahnutie diplomu nemení uloženú hru.

## Živá krajina (E7.5)

Na mape otvorte **Vzhľad krajiny** tlačidlom s horami pod pohárom. Predvolene sa zobrazuje deň a obdobie podľa miestneho dátumu. Jar trvá od marca do mája, leto od júna do augusta, jeseň od septembra do novembra a zima od decembra do februára. Dá sa zvoliť aj konkrétne obdobie. Pri osvetlení **Podľa času** nastáva noc o 20.00 a deň o 7.00. Nastavenia sú spoločné pre zariadenie. Historická mapa pri diplome ukazuje deň v období odovzdania diplomu.

V severných horách rastú ihličnany, na západe tečie rieka s vodopádmi, na východe sú polia a pri jazere plávajú kačice a ryby. Zvieratá a ľudí najlepšie vidno pri priblížení. V zime sneží a motýle sa ukryjú aj po zotmení. Počet obyvateľov rastie spolu s mestom. Tam, kde je priestor, pribudne pri dedine mlyn, pri malom meste park s fontánou a vo väčších mestách ulice s autami a lampami. Voľný dielik sa môže vždy použiť na stavbu. Výzdoba, osvetlenie ani obdobie nemenia ceny, odmeny, čas jazdy alebo dostupnosť tratí.

## Kvalita grafiky

Na mape otvor **Vzhľad krajiny** tlačidlom s horami. V ponuke **Kvalita grafiky** sa zmena prejaví hneď a uloží sa na tomto zariadení pre všetky profily.

- **Automatická** začne na vysokej kvalite a pri spomalení zníži detaily.
- **Nízka** obmedzí ozdoby a pri stojacej kamere ponechá pozadie nehybné. Vlaky a časť zvierat zostávajú v pohybe.
- **Stredná** zachová pohyb krajiny s menším množstvom detailov.
- **Vysoká** zobrazí pri priblížení všetky detaily a umožní až 60 snímok za sekundu.

Pri oddialení sa drobné detaily krajiny zjednodušia. Nízka aj stredná kvalita majú strop 30 snímok za sekundu. Voľba nemení jazdné časy, pravidlá stavby ani odmeny. Vypnutie animácií má prednosť pri každej kvalite.

## Zvuky a pohyb na mape

Tlačidlo reproduktora vedľa mincí zapne alebo vypne **Zvuky Expresu** aj počas jazdy. Zelené tlačidlo znamená zapnutý zvuk, preškrtnutý reproduktor ticho. Ovláda aj pokladňu pri pripísaní mincí. Voľba sa ukladá pre celý profil a je spoločná s prepínačom v časti **Nastavenia pre rodiča → Matematický expres**. Predvolene sú zvuky vypnuté. Po zapnutí počuť na živej mape odchod vlaku, kolesá, prejazd mostom, rieku, vodopád a cez deň aj vtáky podľa toho, kam sa pozeráte. Čítanie zadaní a hlasové povzbudzovanie si zachovajú svoje nastavenia.

**Animácie na mape** sú predvolene zapnuté. Ak ich vypnete alebo zariadenie obmedzuje pohyb, výzdoba sa nehýbe. Počas jazdy mapa raz za sekundu ukáže aktuálnu polohu vlaku. V paneli vlaku ostáva percento jazdy aj čas príchodu.

## Zásady hry pre deti

- Mince dieťa získava hraním a učením. V obchode vidí konkrétny predmet a cenu. Za skutočné peniaze sa nedá kúpiť predmet, ďalší pokus ani skorší príchod vlaku. Hra nemá reklamy, stávky ani náhodné platené balíčky.
- Pri chybe dieťa opravuje iba nevyriešené príklady. Už získané mince, koľaje, vlaky, rozvoj miest aj dohodnutý bonus ostávajú zachované. Odstránenie koľajnice je samostatné rozhodnutie pri stavbe s upozornením a potvrdením.
- Dni učenia sa sčítavajú aj s prestávkami. Denné a týždenné ponuky sa menia, ale prijatá zákazka nemá termín. Udalosti sa dajú dokončiť aj mimo sezóny. Denný cieľ je odporúčanie.
- Počas jazdy môže dieťa cez **Zákazky → Poďme počítať** začať bežný tréning alebo aplikáciu zavrieť. Na vyzdvihnutie odmeny netreba čakať pri obrazovke.
- Sieň slávy ukazuje svety jedného profilu. Rodič vidí v histórii odmien zdroj a sumu, pri získaných odmenách aj dátum. Diplom sa ukladá lokálne na požiadanie a obsahuje meno z profilu.

## Vianoce na mape

Každý rok od 21. do 27. decembra vrátane sa na voľných lúkach a v lese objavia ozdobené stromčeky s darčekmi. Iba 24. decembra ponad mapu lieta Santa na saniach so sobom. Keď sú animácie vypnuté, sane ostanú v hornej časti mapy. Pri stavbe sa skryjú. Výzdobu určuje miestny dátum aj pri ručne zvolenom ročnom období. Nemá vplyv na stavbu, odmeny ani dostupnosť udalosti Vianočný expres.

## Pripísanie mincí

Pri získaní mincí sa vpravo hore hneď zobrazí nový zostatok. Minca sa pretočí, číslice postupne vyskočia a pod nimi sa na chvíľu ukáže prírastok. Pri zapnutých zvukoch Expresu zaznie mechanická pokladňa. Ak je pohyb obmedzený v zariadení alebo vypnutý v profile, zostane iba zvýraznenie a suma. Štartovací balík, výdavky a opakované zobrazenie už oznámenej odmeny efekt nespúšťajú.

## Skaly na trati

Skupinu balvanov označuje červená značka zákazu vjazdu. Na skalu sa nedá položiť koľajnica, most ani tunel. Pred skalou vyber zákrutu a otoč ju smerom na voľné políčko. Keď sa trať vráti za prekážku, môže pokračovať k stanici. Cez bežné hory sa stále dá viesť tunel.

Na novej mape zostáva prvé spojenie z Domova na sever rovné. Skaly sa objavia aj na starších mapách, ak je na ne miesto mimo existujúcich tratí a staníc. Po umiestnení sa nepremiestňujú.
