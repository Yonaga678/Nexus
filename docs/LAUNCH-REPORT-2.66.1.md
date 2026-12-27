# Nexus Web 2.66.1

**Raport de verificare · 26 decembrie 2026**

Baza de lucru a fost versiunea 2.66.0 verificată. Aplicația rămâne exclusiv Web, cu Bun 1.5.0, Fastify 5.12.10, Socket.IO 4.8.4 și SQLite. Actualizarea păstrează schema bazei de date și versiunile dependențelor.

## Indicatorul de sunet

Capture Device folosește componenta din Settings → Voice & video atât în previzualizare, cât și în meniul transmisiei active. Bara verde și procentul din dreapta se actualizează la 80 ms. Ambele indicatoare folosesc aceeași măsurare a nivelului RMS, același prag de −60 dB și aceeași scădere la tăcere. În testul cu semnal controlat, ambele au indicat succesiv 72%, 52% și 37%.

Indicatorul citește sursa jocului deja deschisă. Nu cere încă o permisiune pentru microfon și nu redă local sunetul capturat. Când fila devine invizibilă, analiza se oprește. La revenire, indicatorul se reconectează la aceeași sursă. Închiderea meniului eliberează analizorul și păstrează transmisia activă.

## Mesaje și limite

Am comparat aceleași opt teste HTTP cu versiunea 2.66.0. Patru cazuri au trecut pe versiunea veche și toate opt au trecut pe 2.66.1. Problema reprodusă ținea de identificarea conținutului repetat. Serverul a aplicat pauza canalului unui membru obișnuit și pe 2.66.0.

| Verificare | 2.66.0 | 2.66.1 |
| --- | --- | --- |
| Sticker repetat în DM după alt mesaj, cu descriere schimbată | Acceptat | Blocat |
| Două variante ale aceluiași GIF GIPHY într-un singur mesaj | Acceptate | Respinse |
| GIF local repetat împreună cu alt conținut | Acceptat | Blocat |
| Același fișier reîncărcat sub alt nume, prin altă metodă | Acceptat | Blocat |
| Sticker urmat de alt tip de mesaj într-un canal cu pauză, chiar după ștergere | Blocat | Blocat |
| Patru cereri simultane într-un canal cu pauză | Un mesaj acceptat | Un mesaj acceptat |
| Postări în forum, răspunsuri și galerie media | Pauză aplicată | Pauză aplicată |
| GIF-uri diferite alternate între două DM-uri și un canal cu excepție | Limită aplicată | Limită aplicată |

Serverul tratează acum separat fiecare element din mesaj. GIF-urile au identificatori validați, stickerele au identificatorul expresiei, iar fișierele primesc o amprentă SHA-256 în timpul scrierii. Două fișiere cu aceeași dimensiune și conținut diferit au fost acceptate. Schimbarea ordinii, a titlului sau a adresei CDN nu ascunde un GIF deja trimis.

- **Canal** — Pauza configurată se aplică tuturor formatelor. Serverul salvează ora în aceeași tranzacție SQLite cu mesajul. Ștergerea mesajului nu resetează pauza. Creatorul aplicației și conturile care au dreptul efectiv `bypassSlowmode`, inclusiv proprietarul serverului, păstrează excepția de la pauza canalului.
- **Cont** — În aceeași conversație, aceeași componentă de mesaj poate fi trimisă din nou după 8 secunde. A patra apariție a aceluiași conținut în 30 de secunde este blocată inclusiv între conversații. Limitele generale rămân 8 mesaje în 10 secunde și 45 pe minut. Aceste limite se aplică și în DM-uri, inclusiv conturilor cu excepție de la pauza canalului.
- **Interfață** — La o repetare blocată, serverul comunică termenul contului conectat în toate filele. Alte încercări nu prelungesc pauza. Selectorul afișează timpul rămas și dezactivează trimiterea de GIF-uri și stickere, inclusiv după căutare. Utilizatorul poate scrie în continuare și poate adăuga emoji în ciornă.

## Verificări

- Bun a executat cu succes 677 de teste din 61 de fișiere. Verificarea de sintaxă a acoperit 106 scripturi de server și teste, plus 79 de module Web.
- În Chromium 158, două file ale aceluiași cont au verificat trimiterea din selector, păstrarea ciornei, schimbarea tipului media, reîncărcarea paginii și reactivarea la expirare. Am folosit mouse și atingere simulată. Răspunsurile GIPHY au fost simulate local.
- Două sesiuni Chromium au stabilit un apel WebRTC printr-un releu TURN local. Receptorul a primit două fluxuri audio și două video, cu volume separate. Am testat permisiunea refuzată, anularea, schimbarea sursei, deconectarea și reconectarea. În previzualizare și în meniul transmisiei, indicatorul a măsurat 95% pe semnalul de test și a ocupat întreaga lățime disponibilă.
- Verificările vizuale au acoperit Dark în engleză și Light în română la 320 × 568, 390 × 844, 568 × 320, 768 × 1024 și 1366 × 840. Dialogul a rămas în limitele ecranului. Pe ecranele foarte scunde, opțiunile sunt accesibile prin derulare verticală.
- Un transfer local de 5 GiB a folosit 1.280 de segmente de 4 MiB. Clientul a respectat două răspunsuri HTTP 429 și a reluat transferul de la poziția confirmată. Am verificat dimensiunea finală și ultimii octeți. Serverul a refuzat o solicitare pentru 5 GiB plus un octet.
- Verificarea pachetului include extragerea arhivei, instalarea curată cu `bun.lock`, controlul manifestului, pornirea cu `start.sh`, confirmarea versiunii la `/api/ready` și păstrarea sesiunii după repornire pe o bază de date de test creată cu 2.66.0.

## Limite și instalare

Placa HDMI și intrarea USB au fost simulate. Compatibilitatea cu modelul fizic, driverele Windows, Safari, Firefox și infrastructura publică trebuie verificată separat. Testele au rulat local, pe Linux.

Pauza de canal persistă în SQLite. Ferestrele anti-spam ale contului și amprentele fișierelor în curs sunt păstrate în memoria procesului. După o repornire sau eliminarea unei amprente din cache, recunoașterea unei copii încărcate anterior poate lipsi. Fișierele recodificate au conținut diferit. Limitele generale se aplică fiecărui mesaj. Mai multe instanțe ar necesita un mecanism comun pentru aceste ferestre.

Pentru actualizare, oprește Nexus, păstrează configurația și stocarea existente, aplică pachetul complet și repornește serverul. După reîncărcarea paginii, verifică versiunea **2.66.1** în Settings → Account. Arhiva exclude `.env`, `data/`, `node_modules/` și secretele. Include modelul public `.env.example`. Nu s-a făcut nicio publicare externă.
