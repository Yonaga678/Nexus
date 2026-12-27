# Nexus Web 2.66.0

**Raport de verificare · 26 decembrie 2026**

Versiunea a trecut verificările locale. Recomand un pilot cu o placă HDMI reală și cu infrastructura de producție înainte de lansarea globală. Testele au folosit conturi, fișiere și baze SQLite temporare. Nu s-a făcut nicio publicare.

## Pachetul livrat

- Baza de lucru a fost arhiva 2.65.1 furnizată. Toate cele 4.297 de fișiere din manifestul inițial au corespuns amprentelor SHA-256.
- SHA-256 pentru arhiva de intrare este `98b7a63b3a6e992c57a16de7b858cbb05bcc1ef4b6c59b23569229ad2b36745f`.
- Aplicația rămâne exclusiv Web, cu Bun 1.5.0, Fastify 5.12.10, Socket.IO 4.8.4 și SQLite. Schema 20 rămâne compatibilă.
- Se păstrează configurația și stocarea existente. Arhiva exclude `.env`, `data/`, `node_modules/`, copiile de siguranță, certificatele, cheile private și fișierele temporare de test. Șablonul `.env.example` este inclus.
- Versiunea, anunțul din aplicație, manifestul de integritate, documentația și notificările de licență sunt actualizate.

## Captură de pe al doilea PC

1. Conectează ieșirea HDMI a PC-ului de gaming la placă, apoi placa prin USB la PC-ul de streaming. În setările sistemului trimite și sunetul jocului spre HDMI.
2. Pe PC-ul de streaming alege microfonul și camera personală în **Settings → Voice & video**. Dacă placa este camera sau intrarea audio implicită a sistemului, alege explicit dispozitivele personale.
3. În apel, deschide **Share screen**. Alege **Screen / Window** pentru selectorul browserului sau **Capture Device** pentru placa de captură.
4. Folosește **Find devices** dacă lipsesc numele. Selectează separat **Video input** și **Audio input**. Un nume generic precum „USB Video” este acceptat. Sunetul jocului pornește numai după alegerea explicită a unei intrări audio. Intrările personale active sunt excluse.
5. Alege 720p sau 1080p și 30 sau 60 FPS. **Preview** afișează local imaginea, modul raportat de browser și nivelul audio. Previzualizarea nu redă sunetul în difuzoare. **Share** transmite după confirmarea permisiunii pe server.
6. Săgeata de lângă partajare deschide comenzile active. **Pause video** păstrează sursa deschisă și trimite cadre negre. **No game audio → Apply audio** eliberează intrarea audio. **Stop sharing** eliberează ambele intrări ale jocului. Microfonul și camera au în continuare comenzile lor.
7. Spectatorul deschide meniul participantului prin clic dreapta, apăsare lungă sau butonul de opțiuni. **Voice volume** și **Screen share volume** controlează separat vocea și jocul.

Browserul trebuie să expună intrările hardware. Nu este necesar OBS. O placă fără intrare audio vizibilă poate fi folosită cu o altă intrare USB sau cu video fără sunet. Frecvența selectată este o țintă. Dispozitivul, driverul, browserul, codarea și rețeaua pot reduce calitatea livrată.

La pierderea sunetului HDMI, transmisia video continuă. Deconectarea sursei video oprește partajarea. Închiderea previzualizării oprește pistele temporare și analizorul audio. Reconectarea reface apelul fără să pornească din nou partajarea. Identificatorii dispozitivelor de captură rămân în browser.

## Măsurători comparative

Am executat separat fiecare versiune cu propriul fișier de blocare a dependențelor pe aceeași gazdă Linux. Am folosit 5.000 de membri sintetici și 50.000 de mesaje. În testul Socket.IO era conectat un singur cont. Valorile sunt mediane după încălzire, din 7 măsurători pentru HTML și datele inițiale, respectiv 15 pentru apel și istoric.

| Operație | 2.65.1 | 2.66.0 |
| --- | ---: | ---: |
| Rânduri generate la prima afișare a membrilor | 5.000 | 80 |
| HTML generat | 3.205.112 B | 51.854 B |
| Timp de generare HTML | 83,75 ms | 7,54 ms |
| Timp CPU pentru generarea HTML | 104,67 ms | 8,54 ms |
| Confirmare locală Socket.IO la schimbarea stării microfonului | 167,03 ms | 0,35 ms |
| Confirmare pentru repetarea aceleiași stări | 164,39 ms | 0,18 ms |
| Răspuns inițial, caractere JSON fără compresie | 1.991.402 | 1.041.612 |
| Încărcarea locală a răspunsului inițial | 70,38 ms | 56,90 ms |
| O pagină de 50 de mesaje | 0,99 ms | 0,93 ms |
| Memorie rezidentă observată după seria de încărcări | 154,5 MiB | 149,9 MiB |

Generarea HTML a fost măsurată în Bun și exclude desenarea în browser. Timpul CPU însumează lucrul procesului pe firele de execuție. Testul API a rulat clientul și serverul în același proces local. Memoria observată este o citire punctuală, influențată de colectarea memoriei. Nu este o limită recomandată pentru VPS. Testul de voce măsoară confirmarea unui eveniment de control. Nu măsoară întârzierea audio între două țări. Diferența mică la istoricul mesajelor poate fi variație de măsurare.

### Ce s-a schimbat

- Lista de membri folosește un singur comparator pentru sortare. Încarcă încă 80 de rânduri la derulare sau prin buton și păstrează totalurile grupurilor. Panoul închis evită generarea listei.
- Clientul solicită un director compact cu câmpurile publice declarate o singură dată. Decodarea cedează periodic timp interfeței. Răspunsul clasic rămâne disponibil. Directorul complet este încă transferat la inițializare, iar parcurgerea întregii liste poate crește memoria folosită.
- Cererile identice pentru istoricul anterior sunt reunite. Răspunsurile întârziate nu se aplică altui canal, fir sau cursor. SQLite a ales indicele existent `message_cursor` pentru interogarea paginată verificată. Nu s-a introdus o migrare.
- Actualizările în timp real verifică destinatarii conectați și dreptul fiecăruia de acces. Utilizatorii cu blocări primesc liste filtrate. Stările vocale identice nu mai declanșează o nouă difuzare. Notificările push păstrează logica pentru conturile offline.
- WebRTC reutilizează expeditorii negociați, evită configurarea identică a codorului și eliberează procesarea audio inactivă. O întrerupere ulterioară poate programa din nou recuperarea ICE.

## Securitate și dependențe

**Dependențe.** Am verificat cele 113 intrări blocate față de etichetele stabile din registrul npm. `bun outdated` nu a semnalat actualizări directe după intervenție. `bun audit` și `bun audit --production` au raportat câte 108 pachete verificate și zero vulnerabilități cunoscute la momentul rulării. Aceste verificări nu pot exclude toate vulnerabilitățile.

| Pachet | Anterior | Livrat |
| --- | --- | --- |
| nodemailer | 11.2.0 | 11.4.0 |
| @isaacs/nonrecursive-glob-match | 1.1.11 | 1.1.13 |
| agent-base | 9.0.0 | 9.0.1 |
| fast-deep-equal | 3.1.3 | 3.1.5 |
| https-proxy-agent | 9.1.0 | 9.1.1 |
| lru-cache | 11.6.6 | 11.6.8 |
| minimatch | 11.0.23 | 11.0.27 |
| proxy-agent-negotiate | 1.1.0 | 1.1.1 |

Pentru 30 de intrări indirecte există alte versiuni marcate `latest`. Am păstrat rezolvarea compatibilă a dependențelor părinte, fără suprascrieri forțate.

**Sesiuni și acces.** Testele acoperă autentificarea, expirarea și revocarea sesiunilor, recuperarea contului, verificarea originii, rolurile, canalele private, blocările, accesul la fișiere și limitarea cererilor. Am verificat printr-un terminator TLS local, cu certificat temporar validat, înregistrarea HTTPS, cookie-ul Secure, HttpOnly și SameSite Strict, accesul la profilurile publice și conectarea WSS. O origine străină a primit HTTP 400 înaintea deschiderii WebSocket pe instalarea cu origine publică declarată.

**Apeluri.** Serverul verifică apartenența la aceeași cameră, tipul și limitele mesajelor de semnalizare, identificatorii de piste și permisiunea de partajare. Clientul limitează candidații ICE aflați în așteptare. Verificarea de instalare semnalează lipsa unui releu autentificat și eșuează în modul exclusiv relay dacă acesta lipsește. Datele de autentificare temporare TURN au fost testate separat de releul local cu date de test.

**Uploaduri.** Două transferuri locale de câte 5 GiB, fiecare de 5.368.709.120 octeți, au folosit 1.280 de segmente de 4 MiB. Am verificat pozițiile confirmate, dimensiunea finală și ultimii octeți de pe disc. O cerere pentru 5 GiB plus un octet a fost respinsă. A doua rulare a folosit funcția de upload a clientului Nexus cu date generate pe segmente. A reluat automat după două răspunsuri HTTP 429, în circa 121,5 secunde în total. Cea mai mare valoare RSS eșantionată după segmente a fost 207,4 MiB pentru procesul comun de test.

Încărcările multipart fără lungime declarată împart o rezervare de spațiu. Depășirea bugetului anulează operația și curăță fișierele temporare. Au fost testate și lipsa spațiului, anularea, blocarea scrierilor concurente și controlul accesului. Pragul de spațiu liber existent rămâne configurabil. Este nevoie și de monitorizare, cote operaționale și o politică de păstrare a fișierelor pe VPS.

## Verificări funcționale

- Verificare de sintaxă pentru 105 fișiere de server, scripturi și teste și 79 de module din browser. Suita Bun a trecut cu **665 de teste în 60 de fișiere**.
- Două sesiuni Chromium 158, două conturi, WebRTC real și un releu TURN temporar pe interfața locală. Camera și microfonul au folosit dispozitivele virtuale Chromium. Placa a fost simulată cu imagine generată la 1280 × 720, 15 FPS și o sursă Web Audio. Statisticile receptorului au indicat cadre decodate pe ambele piste video și energie audio pe ambele piste sonore.
- Verificări pentru refuz de permisiune simulat, selectoare, previzualizare, anulare, schimbare audio, oprire și repornire cameră, microfon dezactivat, pauză video, niveluri independente de 37% și 72%, extragere simulată a intrărilor și reconectare Socket.IO. Partajarea nativă a ecranului a fost verificată cu sursa de test Chromium.
- Interfața a fost verificată în engleză și română, Dark/Nexus și Light/Orbit, cu clic și atingere emulată. Dimensiuni CSS testate în previzualizare — 320 × 568, 390 × 844, 568 × 320, 768 × 1024 și 1366 × 840. Dialogul a rămas în limitele ferestrei, cu derulare verticală la înălțime mică. Lista de membri a trecut de la 80 la 160 și apoi la 202 intrări. Sunt incluse traduceri în română, maghiară, polonă și chineză simplificată.
- Arhiva a fost verificată prin CRC, amprente SHA-256, extragere în dosare noi și instalare cu fișierul de blocare înghețat. Lansatorul Linux a pornit fără Node.js în PATH. Au fost verificate două porniri, profilurile de 3.072 și 768 MiB, `/api/ready`, autentificarea cu un cont sintetic creat pe 2.65.1, reutilizarea sesiunii, oprirea controlată și verificările bazei de date.

## Ce rămâne înainte de lansarea publică

1. **Hardware real.** Nu am avut acces la o placă HDMI fizică, două PC-uri Windows sau driverele lor. Verifică sincronizarea audio/video, 720p și 1080p la 30/60 FPS, conectarea la cald, oprirea din browser și stabilitatea după un apel prelungit. Începe cu 720p/30 FPS pe laptopuri slabe.
2. **Browsere și dispozitive.** Sunt necesare probe pe Windows cu lansatorul BAT, Edge și Firefox, apoi Safari, iOS și Android pe hardware real. Emularea atingerii și a dimensiunilor nu acoperă driverele, sistemele de permisiuni sau politica de economisire a bateriei.
3. **VPS și rețele.** Rulează `bun run preflight` pe instalarea reală. Verifică certificatul public, proxy-ul, cookie-urile securizate, SMTP, înregistrările, cotele și restaurarea copiilor de siguranță. În configurația sintetică fără servicii externe au rămas avertismente pentru TURN, recuperarea prin e-mail și politica de înregistrare.
4. **Capacitate.** Testează apeluri între rețele mobile și fixe, inclusiv prin TURN, și urmărește traficul, pierderile, CPU și memoria la numărul dorit de participanți. Arhitectura WebRTC folosește conexiuni între participanți. Traficul expeditorului crește odată cu numărul de spectatori. Pilotul trebuie să includă și încărcări simultane prin proxy. Nu s-a efectuat un test de capacitate globală.

## Instalare și revenire

Oprește serviciul și fă o copie de siguranță. Copiază conținutul dosarului `Nexus` peste aplicația existentă. Păstrează configurația, datele și personalizările proprii din `setup/`. Pornește cu `start.bat` sau `bash start.sh`. Verifică versiunea **2.66.0** în **Settings → Account**. Pentru revenire, oprește serviciul și reinstalează fișierele aplicației 2.65.1 din copia verificată. Nu suprascrie datele active cu o copie veche fără a evalua modificările utilizatorilor.

Pentru reproducerea verificărilor locale cu Bun sunt disponibile comenzile de mai jos.

```sh
bun install --frozen-lockfile --ignore-scripts
bun run check
bun run test
bun scripts/verify-release.js
bun audit
bun audit --production
bun run preflight
```

## Referințe tehnice

- MDN pentru [selectarea intrărilor](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [selectorul de ecran](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia), [modul raportat de pistă](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/getSettings) și [schimbarea dispozitivelor](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/devicechange_event).
- OWASP pentru [WebSocket](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html) și [fișiere încărcate](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).
- WebRTC pentru [relee TURN](https://webrtc.org/getting-started/turn-server).
