# Grafika a zvuk

Krajina a objekty sú vlastné vektorové kresby cez Canvas 2D. Ikony ovládania poskytuje existujúca knižnica lucide-react. Modul nesťahuje obrázky ani zvuky. Animácie rešpektujú systémovú voľbu obmedzeného pohybu. Šesť zvukov krajiny a vlakov vytvára vlastný kód v `src/components/express/sound.ts` cez Web Audio. Píšťalu tvoria súzvučné tóny, spev vtáka dvojica stúpajúcich tónov. Dvojité údery kolies majú na moste hlbší dozvuk. Rieka a vodopád používajú odlišne filtrovaný šum. Nepoužívame cudzie nahrávky.

Koľaje v rails.ts sa kreslia cez Path2D v lokálnom štvorci so stranou 60 jednotiek. Materiál určuje farbu podvalov, koľajníc a vedenie. Ikony tvarov sa otáčajú spolu s náhľadom.

Iskrička, dva vagóny, kolesá, svetlomet, para a zvýraznenie trasy sú vlastné kresby v locomotive.ts. Zvýraznenie sa kreslí pod názvami staníc. Režim obmedzeného pohybu zastaví dekoratívne animácie a počas jazdy obnovuje polohu v sekundových intervaloch. V stavebnom režime má prednosť výber dielika.

Udalosti používajú vlastné tvary lokomotívy a vlajok v Canvas 2D so znakmi systémového písma. Náhľad v udalostiach, depo a jazda používajú tú istú kresbu. Vektorový diplom s pohárom vzniká priamo v Events.tsx. Pri stiahnutí sa uloží lokálna kópia SVG s menom z profilu, ročníkom, počtom miest a etáp a dátumom dokončenia. Údaje sa neposielajú na server.

Krajina E7.5 používa vlastné kresby v Canvas 2D. `drawing.ts` obsahuje základné tvary, `wildlife.ts` kreslí zvieratá a `village.ts` farmy, ulice, ľudí, park, mlyn, osvetlenie, návestidlá a vodopád. Farby ročných období a rozmiestnenie objektov sú v `scenery.ts`. Ikona hôr v ovládaní pochádza z existujúcej knižnice lucide-react.

## Pribalené zdroje a licencie

Pri kontrole E7.7 sme porovnali externé prvky s lokálne nainštalovanými súbormi. Názvy súborov písma a ich alias v CSS ostávajú kvôli kompatibilite nezmenené.

| Prvok | Pôvod | Text v zostavení |
|---|---|---|
| Ovládacie ikony | `lucide-react`, vrátane častí Feather | `licenses/lucide-react.txt` z balíka, ISC a MIT |
| Písmo rozhrania | Podľa metadát oboch súborov `public/fonts/syne_*.otf` ide o Montserrat Regular a ExtraBold 9.000 od The Montserrat Project Authors | `licenses/montserrat.txt`, SIL Open Font License 1.1 |
| Symboly a emoji | Znaky vykreslené písmom zariadenia | Aplikácia nepribaľuje súbory obrázkov emoji |

Vite prenesie `public/licenses/` do zostavenia aj do zoznamu offline súborov. Pri aktualizácii ikon porovnajte text s `node_modules/lucide-react/LICENSE`. Pri výmene písma skontrolujte údaje priamo v súboroch.

Vianočné stromčeky, darčeky, svetielka, Santa, sane a sob sú vlastné kresby v `src/components/express/christmas.ts`. Pohyb saní a nôh soba riadi čas animácie mapy.

Siedmy zvuk Expresu je mechanická pokladňa. Vlastná syntéza v `sound.ts` spája dva krátke údery klávesu a západky s doznievajúcim kovovým zvončekom. Číslice a mincu rozhýbu animácie v `express.css`.

Skala so značkou zákazu vjazdu je vlastná kresba z troch hranatých balvanov v `landscape.ts`. V zime majú zasnežený povrch. Značka zostáva čitateľná aj v noci.
