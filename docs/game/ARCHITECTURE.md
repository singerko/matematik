# Architektúra

React, Vite a Capacitor zdieľajú jednu aplikáciu. Výber dieťaťa v ProfileSelector nastaví aktívne ID. SettingsForm ukladá každú zmenu cez App a saveProfile do matematik_profiles. Rozhranie zatiaľ neposkytuje mazanie profilov. Budúce odstránenie musí vyčistiť aj všetky svety daného ID.

Expres má vlastnú obrazovku v App. Tlačidlo Späť v Androide aj šípka v hre sa vracajú do ponuky. Samotná mapa nepotrebuje sieť. Web potrebuje na prvé načítanie server vrátane načítania modulu, Android balí súbory lokálne. Dáta sa medzi zariadeniami neprenášajú.

GameSession používa resolveProfileConstraints, generateMixedSchoolSeries a existujúce hodnotenie. handleGameComplete odstráni koncept, uloží updateProfileProgress a zobrazí Summary. Bežný koncept practice.v1 sa obnovuje podľa ID aj konfigurácie. Koncept zákazky má samostatný kľúč podľa profilu, regiónu, pokusu a kola. Prázdny zoznam tém sa kontroluje pred volaním generátora, ktorý má náhradnú tému.

Pre prvú mapu používame Canvas 2D s pohľadom zhora. Štvorcová sieť umožní presný dotyk prstom aj pri úzkych displejoch. Terén, voda, vegetácia, sídla a atmosféra sa kreslia v samostatných krokoch. Ovládanie patrí do HTML. Pri rozširovaní mapy obmedzujeme kreslenie na výrez a hustotu pixelov na 2. Ďalšie vrstvy a konečné výkonnostné limity určí meranie na zariadeniach.

## Výstavba a spojenia

Modul network.ts používa štyri smery v poradí sever, východ, juh a západ. Susedné dieliky musia mať zhodné protiľahlé napojenia. Stanice akceptujú všetky smery. Skryté rezervácie ostávajú voľné. Na mape sa pomocou rovnakého validátora zobrazujú voľné možnosti ako pri potvrdení stavby. Na rieke je nutný most, v hore tunel. Jazero je nepriechodné. Modul structures.ts kreslí most pod koľajnicami a horu s portálmi nad nimi. Maska tunela zakrýva aj označenie trasy, vlak a dym pri pohybe v oboch smeroch.

Dijkstrov algoritmus rozlišuje stav podľa súradnice aj vstupného smeru. Na križovaní trasa pokračuje priamo. Odbočka prepája tri ramená. Cena vstupu na dielik je jeho čas v sekundách. Výstup obsahuje prejazdné stanice a postupnosť dielikov od štartovacej stanice. Po odstránení koľajnice sa spojenia prepočítajú.

## Pohyb vlaku

O cieľoch rozhoduje graf z aktuálnej stanice. Hľadanie trasy dostáva limit konkrétneho vlaku. Dielik je jedna herná jednotka dĺžky. Jeho čas v sekundách je väčšia z hodnôt času materiálu a 3 600 delené rýchlosťou vlaku v dielikoch za hodinu. Stanica medzi dielikmi nepridáva čas. Zoznam navštívených uzlov obsahuje aj priebežné stanice. Prvá a posledná koľajnica každej časti trasy zahŕňajú dojazd do stredu stanice.

Journey obsahuje nemenné úseky s časmi, súradnicami a stredom oblúka pri zákrute. Grafická dĺžka oblúka s polomerom polovice poľa je π/4. Pri odbočke sa ide cez stred výhybky. Každý vagón sa kreslí vo vlastnom bode za lokomotívou podľa vzdialenosti pozdĺž dráhy, aj keď je ešte na predchádzajúcom úseku. Pri úvodnej jazde sa pomer časov úsekov zachová. Rozbeh a dojazd majú plynulý nástup vnútri krajného úseku.

Kreslenie používa existujúcu slučku mapy. Odpočet je aktívny pri zobrazení panela vlaku. Obrazovka po príchode a obnovení viditeľnosti skontroluje uložený stav. Časovač slúži iba na upozornenie obrazovky. Rozhodujú časové údaje jazdy. Zariadenie počas zatvorenia nemusí vykonávať žiadny kód.

## Zákazky

Orders zobrazuje ponuky z missions.ts. Pri zápise sa ponuka znova overí v aktuálnom svete. Po dokončení jazdy v updateWorld sa sprístupní MissionGame. Zúži rodičovské nastavenia na jednu povolenú tému a spustí GameSession. Pred pokračovaním kontroluje oprávnenia. Oprava opakuje iba chybné príklady v režime učenia. Po odovzdaní sa dieťa vráti k zásielke.

## Súbežné jazdy

Všetky vlaky v zobrazenom svete zdieľajú jeden časovač najbližšieho príchodu. Pri načítaní alebo zápise sa skontrolujú všetky plánované príchody vrátane zásielok na pozadí. Každá jazda blokuje úpravy použitých dielikov. Obsadená denná ponuka zmizne aj pre ostatné vlaky. Funkcia fleetPoints počíta vizuálne odsadenie pre kreslenie a dotyk. Geometria jazdy, čas, príchod a údaje v IndexedDB tým zostávajú nezmenené.

## Vykresľovanie živého sveta (E2.5 a E7.5)

`scenery.ts` odvodzuje polohy dekorácií zo seedu, terénu, obsadených polí a úrovní sídel. MapView používa ten istý plán až do zmeny sveta. Stanice, priestor nad ich strechami aj koľajnice sú vyhradené. Pri diagonálnych vodných spojoch sa susedné rohy nevyužívajú na suchozemské zvieratá. Pohyb prebieha v miestnych súradniciach poľa a nezapisuje sa do IndexedDB.

`landscape.ts` kreslí viditeľný výrez s okrajom. Terén, brehy, voda a rastliny sa kreslia pred traťami. Nočné stmavenie sa aplikuje na pozadie. Nasledujú trate, konštrukcie, budovy, náhľad stavby alebo trasy a stanice s ľuďmi. Vlaky sa kreslia nad mostmi s orezaním v tuneloch. Pohyb zvierat zostáva mimo obsadených polí. Oblaky a sneh sú pod názvami miest. Tlačidlá sú samostatné prvky HTML. Pri priblížení pod 26 pixelov na pole sa vynechajú zvieratá, pod 28 aj obyvatelia staníc.

Kvalitu určuje `quality.ts`. Predvolená automatika začína pri otvorení mapy vo vysokej kvalite. V dvojsekundových úsekoch sleduje počet vykreslených snímok. Pri menej než 48 FPS prejde z vysokej na strednú a pri menej než 26 FPS zo strednej na nízku. Počas jedného zobrazenia sa sama nezvyšuje, aby sa striedanie kvalít neopakovalo. Ručná voľba automatiku nahradí. Pomer pixelov plátna k CSS pixelom má strop 1, 1,5 alebo 2 podľa kvality. Súradnice dotyku a vlakov ostávajú v pôvodnom systéme.

Mapa používa najviac jedno pomocné plátno s pozadím do 4 194 304 pixelov (16 MiB pre samotné RGBA dáta). Na nízkej kvalite ho používa pri každom priblížení, pri strednej a vysokej pod 36 CSS pixelov na políčko. Vtedy zostávajú v samostatnej pohyblivej vrstve aj mlyny, vodopády a časť odleskov vody. Vzdialená krajina vynecháva drobné detaily. Pri priblížení sa vracajú zvieratá od 26 px, tráva a kvety od 32 px a ruch v mestách od 36 px. Pri skrytí alebo opustení mapy sa vykresľovanie zastaví a pomocné plátno sa uvoľní. Pri zmene sveta, výrezu, výberu, osvetlenia či sezóny sa pozadie prekreslí. Náhľad stavby, zvýraznená trasa a sledovanie vlaku ho obchádzajú. Zvieratá a vlaky sú v pohyblivej vrstve. Množstvo viditeľných zvierat závisí od polohy políčka a úrovne detailu, preto sa pri posune medzi snímkami náhodne nemení.

Terén rovnakej farby sa vykresľuje po vodorovných úsekoch. Tri vrstvy brehov zdieľajú jednu cestu Path2D. Vlaky v zábere používajú spoločnú masku tunelov. Viditeľnosť sa kontroluje po vagónoch, aby pri výjazde rušňa zo záberu zostal viditeľný koniec súpravy.

Voľba vzhľadu sa ukladá lokálne pod kľúčom `matematik.express.appearance`. Pri systémovom obmedzení pohybu je čas dekorácií pevný. Pri jazde sa poloha vlaku obnovuje raz za sekundu. Pokojná mapa bez jazdy sa obnoví o miestnej polnoci a pri automatickom osvetlení aj o 7.00 a 20.00. Historický výrez používa pevný okamih odovzdania diplomu.

## Zvuk a obmedzenie pohybu

Profil uchováva voliteľné `expressSounds` a `expressAnimations`. Staršie profily fungujú bez migrácie. Zvuk sa zapne iba pri výslovnej hodnote `true`. Mapa pri vypnutých animáciách alebo systémovom obmedzení pohybu nespúšťa slučku snímok. Počas jazdy používa sekundový časovač a skutočný čas cesty.

Len živá mapa so zapnutým zvukom otvorí AudioContext. Každých 250 ms vyhodnotí viditeľný výrez, dennú dobu a polohu vlakov nezávisle od kreslenia. Zvuk patrí prvému viditeľnému vlaku mimo tunela s prednosťou vybraného vlaku. Vodopád má prednosť pred riekou. Vzorky sa vytvárajú podľa potreby raz na kontext. Pri skrytí stránky sa prehrávanie pozastaví, pri opustení mapy sa kontext zatvorí. Bez Web Audio ostáva hra funkčná.

## Oznámenie prírastku v peňaženke

`store.ts` si po potvrdení transakcie v IndexedDB zapamätá súčet nových kladných položiek od konca pôvodnej histórie. Štartovací balík je už súčasťou pôvodnej histórie. Oznámenia čakajú v pamäti karty oddelene podľa profilu a regiónu. `WalletButton.tsx` preberie prírastok raz, keď zobrazí príslušnú alebo novšiu revíziu sveta. Funguje to aj po návrate z tréningu. Zatvorenie karty zahodí iba dočasné oznámenia. Samotné mince má naďalej na starosti účtovný denník sveta.

## Simulátor bez rozhrania (E8.1)

`make simulate-express` spustí Node 20 v Podmane s projektom pripojeným iba na čítanie. Samostatná konfigurácia TypeScriptu v `tools/express` skompiluje príkaz a závislosti do dočasného adresára kontajnera. `cli.ts` overí vstupy a vypíše správu. `simulation.ts` riadi čas a rozhodnutia hráča. Každé volanie `simulate` vytvorí vlastný svet v pamäti a vlastný prúd pseudonáhodných čísel Mulberry32. Výpočty používajú explicitný čas. Príkaz nastavuje časové pásmo Europe/Bratislava aj pre herné pravidlá založené na miestnom dni.

Generovanie sveta, stavba, ceny, rýchlosti, zásielky, opravy, rast miest a príjem používajú moduly z `src/lib/express`. Simulátor spracuje príchody a príjem pred zmenami siete alebo pripísaním tréningu. Denné výkazy čerpajú priamo z položiek peňaženky. Simulátor nepoužíva IndexedDB, uložené profily ani komponenty Reactu.

## Celoročné scenáre (E8.2)

`calendar.ts` prechádza miestne kalendárne dni. `year.ts` spravuje návštevy, odomykanie tém a kolá zákaziek cez herné funkcie vrátane výberu jednotlivých vlakov. Dochádzka, trvanie návštev, príklady a správnosť používajú oddelené prúdy náhody. `strategy.ts` hľadá najkratšie voľné spojenie prehľadávaním do šírky zo všetkých pripojených staníc. Pri mostoch a tuneloch zachováva smer. Vyhýba sa skalám, jazerám, obsadeným koľajam a rezervovaným mestám. Ceny preberá z konfigurácie a nákup aj položenie každého dielika overuje herná funkcia `build`. Plánovač nemení existujúce spojenia na výhybky.

## Obnova webovej verzie

Vite pripravuje zoznam pre `offline-worker.js` po spracovaní výstupných súborov vrátane odstránenia dočasných modulov obsahujúcich iba CSS. Prehliadač musí úspešne uložiť celý zoznam. Počas aktualizácie zostáva otvorená karta na pôvodnej verzii. Nová verzia po aktivácii vymaže staré cache svojho rozsahu. Uložené svety v IndexedDB a profily v lokálnom úložisku sú od tejto cache oddelené.

Po dokončení tréningu môže zápis do sveta potvrdiť doklad, kým obrazovka s výsledkami ešte drží staršiu kópiu profilu. Pri ukladaní nastavení preto aplikácia číta čakajúce doklady a históriu výsledkov z aktuálne uloženého profilu. Pri opakovaní platby navyše kontroluje ID dokladu v peňaženke.
