# ESP32 DSP simulátor

Online simulátor ESP32 s **generátorom signálu** a **dvojkanálovým osciloskopom**. Je určený na cvičenia
predmetu [I-MOCSS](https://github.com/VratislavR/I-MOCSS-cvicenia) (FEI STU), keď nemáte po ruke vývojový kit,
a dajú sa v ňom vyskúšať aj vlastné jednoduché projekty.

### ▶ [Spustiť simulátor](https://vratislavr.github.io/esp32-dsp-simulator/)

Nič sa neinštaluje a netreba účet. Skeč v C++ preloží prekladač Clang priamo v prehliadači, program sa nikam neodosiela.

## Ako na to

1. Vyberte **Príklad**. Načíta sa kostra kódu z repozitára s cvičeniami.
2. **Zapojte** obvod: kliknite na jeden vývod, potom na druhý. Kliknutím na vodič ho odstránite,
   súčiastky sa dajú presúvať myšou. Pod schémou sa vypíšu chyby v zapojení.
   Tlačidlo *Zapojiť vzorovo* ukáže správne zapojenie a nastaví offset generátora.
3. Nastavte **generátor**. Signál na vstupe ESP32 musí zostať v rozsahu 0 až 3,3 V.
4. Upravte program a kliknite na **Spustiť**. Pri prvom spustení sa stiahne prekladač (asi 20 MB).
5. Na **osciloskope** nastavte čas na dielik a citlivosť. Kurzormi A a B odmeriate čas, 1/Δt je frekvencia.
   Po pozastavení sa dá priebeh ďalej skúmať aj s inou časovou základňou.

Program, zapojenie aj nastavenia sa ukladajú v prehliadači. Odkaz s `#cv1` až `#cv5` otvorí priamo dané cvičenie.

## Čo simulátor vie

- `analogRead`, `dacWrite` (GPIO25, GPIO26), `analogWrite`, `digitalRead`, `digitalWrite`, `pinMode`,
- `micros`, `millis`, `delay`, `delayMicroseconds`, `Serial`, `String`, `map`, `constrain`, `random`, knižnica `<math.h>`,
- štandardné C++ vrátane `int64_t`, `float`, ukazovateľov a tried,
- generátor (sínus, štvorec, trojuholník), osciloskop, LED, tlačidlo, potenciometer.

## Čím sa líši od skutočného ESP32

- **Rýchlosť výpočtu sa nemeria.** Časy `analogRead`, `dacWrite` a výpočtu v `loop()` sú nastaviteľné čísla.
  Porovnať rýchlosť `float` a celočíselného filtra (CV2) sa preto dá len na kite.
- ADC a DAC sú ideálne, bez šumu a nelinearity.
- Nie sú podporované prerušenia, hardvérové časovače, FreeRTOS, Wi-Fi, Bluetooth, I2C, SPI ani externé knižnice.
- Program nesmie vo vnútri `loop()` donekonečna čakať, napríklad na stlačenie tlačidla.

## Vývoj

Statická stránka bez zostavovania. Lokálne spustenie a test:

```
python -m http.server 8000
node test.mjs
```

| Súbor | Obsah |
|---|---|
| `app.js` | rozhranie, zapojenie, osciloskop |
| `compiler.js` | preklad skeču na WebAssembly |
| `runner.js` | beh programu v samostatnom vlákne |
| `Arduino.h` | náhrada Arduino funkcií so simulovaným časom |
| `signal.js` | výpočet napätí |

## Licencia

[MIT](LICENSE). Prekladač [YoWASP Clang](https://github.com/YoWASP/clang) (ISC, LLVM pod Apache 2.0 s výnimkou LLVM)
sa načítava zo siete jsDelivr a nie je súčasťou repozitára.

Modernizácia predmetu I-MOCSS bola podporená z grantového programu Digital pre vysoké školy
[Nadácie Tatra banky](https://www.nadaciatatrabanky.sk/).
