# Explicații: cum funcționează Last Call 🥑

Documentul ăsta e pentru tine, ca să poți explica fiecare parte a aplicației la prezentare.
Codul și README-ul sunt în engleză; aici totul e explicat în română, pe înțelesul unui începător.

---

## 1. Ideea în două fraze

Aplicația ține evidența alimentelor din frigider și te avertizează înainte să expire.
Din ce ai folosit, ce ai aruncat și ce cumperi de obicei, îți face o listă de cumpărături inteligentă.

---

## 2. Cele trei bucăți mari

Aplicația are **trei părți** care vorbesc între ele:

```
 Browser (React)   ──fetch /api/...──►   Server (Express)   ──Sequelize──►   Baza de date (SQLite)
   client/         ◄────── JSON ──────     server/                             server/database.sqlite
```

1. **Clientul** (`client/`) este ce vezi în browser. E făcut în **React** și e un **SPA**
   (Single Page Application): se încarcă o singură pagină HTML, iar React schimbă ecranele fără reîncărcare.
2. **Serverul** (`server/`) e un program **Node.js + Express**. Primește cereri HTTP (de exemplu
   „dă-mi alimentele mele”), verifică cine le cere, citește sau scrie în baza de date și răspunde cu **JSON**.
3. **Baza de date** e un singur fișier **SQLite**. Nu scriem SQL de mână: folosim **Sequelize** (un ORM),
   care transformă obiecte JavaScript în rânduri din tabele și invers.

Mai există o a patra parte, mică: **notificările push**. Serverul trimite un mesaj prin serviciul de push al
browserului (Google FCM pentru Chrome, Microsoft pentru Edge), iar un **service worker** (`client/public/sw.js`)
îl afișează ca notificare, chiar dacă tab-ul e închis.

---

## 3. Drumul unei cereri, pas cu pas

Exemplu: apeși **„Use 1”** pe cardul „Tomatoes”.

1. **`GroceryCard.jsx`**: butonul are `onClick` și apelează `onUsage(grocery, 'USED', 1)`.
2. **`FridgePage.jsx`**: funcția `handleUsage` apelează `api.addUsage(id, 'USED', 1)`.
3. **`api.js`**: face `fetch('POST', '/api/groceries/<id>/usages')`, adaugă header-ul
   `Authorization: Bearer <token>` și trimite corpul `{ "type": "USED", "quantity": 1 }` ca JSON.
4. **Vite** (serverul de dezvoltare al clientului) vede că URL-ul începe cu `/api` și trimite cererea mai
   departe la Express, pe portul 3000 (`vite.config.js` → `proxy`).
5. **`server/app.js`**: Express transformă corpul în obiect (`express.json()`) și găsește ruta potrivită:
   `app.use('/api/groceries', authenticate, groceriesRouter)`.
6. **`middleware/auth.js`**: caută tokenul în tabela `Sessions`. Dacă nu există, răspunde **401**.
   Dacă există, pune utilizatorul în `req.holder` și merge mai departe.
7. **`routes/groceries.js`**: ruta `POST /:id/usages` caută alimentul **doar printre ale tale**
   (`where: { id, holderId: req.holder.id }`). Dacă nu-l găsește → **404**. Verifică datele
   (tip valid, cantitate > 0, nu mai mult decât ai) → altfel **400**.
8. Într-o **tranzacție** scade `availableQuantity` și scrie un rând nou în `UsageEvents`.
   Tranzacția înseamnă că se salvează **ori amândouă, ori niciuna**.
9. Serverul răspunde **201 Created** cu alimentul actualizat, în format JSON.
10. Înapoi în React: `api.js` citește JSON-ul, `FridgePage` afișează un **toast** („Used 1. 2 left.”)
    și reîncarcă lista. React redesenează cardurile cu noile valori.

Toate celelalte acțiuni urmează același tipar: **componentă → api.js → Express → middleware → rută → Sequelize → răspuns JSON → React**.

---

## 4. Ce face fiecare fișier important

### Server (`server/`)

| Fișier | Ce face |
|---|---|
| `index.js` | Punctul de pornire: conectează baza de date, creează tabelele (`sequelize.sync()`), pornește serverul pe portul 3000 și programează verificarea zilnică de la 09:00 (`node-cron`). |
| `app.js` | Construiește aplicația Express: `express.json()`, Swagger la `/api-docs`, routerele și, la final, middleware-ul pentru erori. E separat de `index.js` ca testele să-l poată folosi fără să pornească cron-ul. |
| `database.js` | Creează **o singură** instanță Sequelize, care lucrează cu fișierul SQLite. |
| `models/*.js` | Câte un fișier pentru fiecare tabel (`sequelize.define`), cu **validări** (ex. „numele nu poate fi gol”, „cantitatea ≥ 0”). |
| `models/index.js` | Încarcă toate modelele și face **asocierile**: `Holder.hasMany(Grocery)` + `Grocery.belongsTo(Holder)` adaugă coloana `holderId`. |
| `middleware/auth.js` | Verifică tokenul din header-ul `Authorization` și găsește utilizatorul logat. |
| `middleware/errors.js` | Transformă erorile în răspunsuri clare: validare Sequelize → **400**, rută necunoscută → **404**, orice altceva → **500**. |
| `routes/sessions.js` | Login (`POST /api/sessions`) și logout (`DELETE /api/sessions/current`). |
| `routes/me.js` | Profilul utilizatorului și setarea `reminderDaysBefore`. |
| `routes/groceries.js` | CRUD complet pentru alimente + „use/waste” (`/usages`) + `POST /api/groceries/samples` (butonul „🧺 Fill with sample groceries”). Aici e regula „vezi doar ale tale”. |
| `routes/shoppingList.js` | Lista de cumpărături, „Remove suggestion” și „Bought it”. |
| `routes/stats.js` | Cifrele pentru Rescue Report. |
| `routes/push.js` | Abonarea la notificări, notificarea de test și „Run daily check now”. |
| `services/shoppingList.js` | **Logica listei de cumpărături** (vezi secțiunea 6). E o funcție „pură”: primește date, întoarce o listă. |
| `services/stats.js` | Calculează: folosite vs. aruncate luna asta, seria fără risipă, cel mai risipit aliment, ultimele 7 zile. |
| `services/dailyCheck.js` | Verificarea zilnică: pentru fiecare utilizator, găsește alimentele care expiră și trimite **o singură** notificare grupată. Folosește `NotificationLog` ca să nu trimită de două ori același lucru. |
| `services/push.js` | Trimite efectiv notificarea cu biblioteca `web-push` și șterge abonamentele moarte (404/410). |
| `services/freshness.js` | Decide starea unui aliment: `fresh`, `soon`, `today`, `expired`, `finished`. Nu se salvează în baza de date, fiindcă se schimbă în fiecare zi. |
| `services/groceries.js` | Crearea unui aliment (folosită și de „Add grocery”, și de „Bought it”): salvează alimentul + evenimentul `RESTOCKED`. |
| `services/sampleData.js` | **Datele exemplu**: 8 alimente în toate stările (proaspete, expiră curând, expiră azi, expirat, terminat) + istoric (Bananas, Coffee, Lettuce...). Datele sunt calculate față de **azi**, deci arată la fel în orice zi. Le folosesc trei locuri: butonul „🧺 Fill with sample groceries”, `npm run seed` și pornirea serverului pe o bază goală (creează utilizatorul `demo`). Doar **adaugă**, nu șterge nimic, și salvează totul într-o tranzacție. |
| `services/dates.js` | Calcule cu date `'YYYY-MM-DD'`: azi, +N zile, câte zile între două date. |
| `scripts/seed.js` | `npm run seed`: golește baza de date și pune datele demo (utilizatorul `demo`, cu datele din `services/sampleData.js`). |
| `scripts/dailyCheck.js` | `npm run check`: rulează verificarea zilnică de mână. |
| `scripts/generateVapidKeys.js` | Creează cheile VAPID în `server/.env` (rulează automat după `npm install`). |
| `openapi.yaml` | Documentația API-ului (OpenAPI 3), afișată de Swagger UI la `/api-docs`. |
| `tests/*.test.js` | Testele (`node:test`): logica listei, statisticile, push-ul și tot API-ul. |

### Client (`client/`)

| Fișier | Ce face |
|---|---|
| `index.html` | Singura pagină HTML. Are un `<div id="root">` unde React desenează totul. |
| `vite.config.js` | Configurează Vite și **proxy-ul**: cererile `/api` merg la serverul Express. |
| `src/main.jsx` | Pornește React și înregistrează service worker-ul. |
| `src/App.jsx` | Componenta principală: arată login-ul dacă nu ești logat; altfel bara de navigare și **rutele** (`/`, `/shopping-list`, `/report`, `/settings`). |
| `src/api.js` | **Toate** apelurile `fetch` într-un singur loc: pune tokenul, transformă **204 în listă goală**, aruncă erori cu mesajul serverului, te deloghează la **401**. |
| `src/hooks/useLocalStorage.js` | Un hook propriu: ca `useState`, dar valoarea se salvează în `localStorage` (așa rămâi logat după refresh). |
| `src/pages/LoginPage.jsx` | Ecranul de login cu „🎲 Pick one for me”. |
| `src/pages/FridgePage.jsx` | „My Fridge”: lista de carduri, filtrele, adăugare, editare, ștergere, use/waste. |
| `src/pages/ShoppingListPage.jsx` | Lista de cumpărături, cu motive, „Remove”, „Bought it” și „Copy list”. |
| `src/pages/ReportPage.jsx` | Rescue Report, cu graficul de bare făcut doar din CSS. |
| `src/pages/SettingsPage.jsx` | Activarea notificărilor, test, „Run daily check now”, setarea de zile. |
| `src/components/GroceryCard.jsx` | Un card: emoji, nume, „2 of 6 left”, fața de prospețime, bara, butoanele. |
| `src/components/FridgeStarter.jsx` | Apare doar când frigiderul e gol: butonul „🧺 Fill with sample groceries” și butoanele **Quick add** (Milk, Eggs, Bread...). Un click la Quick add adaugă alimentul cu o cantitate obișnuită și cu data de expirare tipică pentru categoria lui (lista e în `src/utils/groceries.js`, `QUICK_ADD`). |
| `src/components/GroceryForm.jsx` | Formularul de adăugare/editare. Alegerea categoriei completează automat data de expirare. |
| `src/components/Toast.jsx` | Mesajele mici de jos, distribuite prin **Context** (`useContext`), ca orice componentă să le poată folosi. |
| `src/components/Modal.jsx`, `NavBar.jsx`, `FilterChips.jsx`, `EmptyState.jsx` | Fereastra pop-up, bara de navigare, butoanele de filtru, mesajele pentru liste goale. |
| `src/utils/push.js` | Partea de browser a notificărilor: cere permisiunea, se abonează, trimite abonamentul la server. |
| `src/styles.css` | Tot stilul: tema „ușă de frigider”, grid pentru carduri, flexbox, media queries (mobile-first). |
| `public/sw.js` | **Service worker-ul**: primește mesajul push și arată notificarea; la click deschide lista de cumpărături. |
| `public/manifest.webmanifest` | Descrierea aplicației ca **PWA** (nume, iconițe, culori). |

---

## 5. Autentificarea, pe scurt

- Scrii un username. Serverul îl caută; dacă nu există, îl creează. **Login și sign-up sunt aceeași acțiune.**
- Serverul generează un **token** aleator (64 de caractere, cu `crypto.randomBytes`) și îl salvează în
  tabela `Sessions`.
- React păstrează tokenul în `localStorage` și îl trimite la fiecare cerere: `Authorization: Bearer <token>`.
- Middleware-ul `auth.js` verifică tokenul. Fără token sau cu un token greșit → **401**.
- Fiecare interogare are `holderId: req.holder.id`, deci **vezi doar datele tale**. Dacă ceri alimentul
  altcuiva, primești **404**, ca și cum n-ar exista.
- Logout șterge sesiunea din baza de date, deci tokenul nu mai funcționează.
- **Limitare onestă:** fără parolă, oricine îți știe username-ul poate intra. O aplicație reală ar avea
  parole (salvate ca hash) sau passkeys.

---

## 6. Cum decide lista de cumpărături

Un aliment apare pe listă dacă:

1. **a expirat** și mai ai din el;
2. **expiră curând**, adică în cel mult `reminderDaysBefore` zile (implicit 2);
3. **s-a terminat** (cantitate 0);
4. **e prezis**: l-ai cumpărat de cel puțin 2 ori și acum nu mai ai deloc.
   „You buy this about every 6 days” = media zilelor dintre cumpărături.

Apoi:
- numele se unesc fără să conteze literele mari („milk” = „Milk”), păstrând motivul cel mai urgent;
- dacă ai acasă un exemplar **proaspăt** din același produs, nu-l mai sugerăm;
- ce ai scos cu „✕ Remove suggestion” rămâne ascuns **doar pentru același motiv**: dacă „expires soon”
  devine „expired”, reapare;
- lista e sortată după urgență.

---

## 7. Notificările push, pe scurt

1. În Settings apeși „Enable notifications”. Browserul cere permisiunea, se abonează la serviciul lui de
   push și ne dă un **endpoint** (o adresă) + chei de criptare. Le salvăm în `PushSubscriptions`.
2. În fiecare zi la 09:00 (`node-cron`), serverul caută alimentele care expiră curând, azi sau au expirat.
3. Pentru fiecare utilizator construiește **un singur mesaj** („🍞 Bread expired yesterday… 🥛 Milk has 1 day
   left.”) și îl trimite cu `web-push`, semnat cu **cheile VAPID** (dovedesc că mesajul vine de la serverul nostru).
4. Service worker-ul (`sw.js`) primește mesajul și afișează notificarea. La click se deschide lista de cumpărături.
5. `NotificationLog` ține minte ce s-a trimis: fiecare aliment e anunțat **o singură dată pe etapă**
   (SOON → TODAY → EXPIRED).
6. Dacă serviciul de push răspunde 404 sau 410, abonamentul nu mai e valid și îl ștergem.

Notificările merg doar pe **https** sau pe **localhost**. De aceea le arătăm pe laptop, la `http://localhost:5173`.

---

## 8. Bibliotecile din afara cursului (și de ce)

| Bibliotecă | De ce e nevoie de ea |
|---|---|
| `concurrently` | Pornește serverul și clientul cu o singură comandă (`npm run dev`). |
| `web-push` | Criptează și semnează mesajele push exact cum cer browserele; de mână ar fi foarte complicat. |
| `node-cron` | Rulează verificarea zilnică automat, la 09:00. |
| `swagger-ui-express` | Afișează `openapi.yaml` ca pagină interactivă, la `/api-docs`. |
| `yaml` | Citește fișierul `openapi.yaml` ca să i-l dea lui Swagger UI. |

---

## 9. Zece întrebări pe care ți le-ar putea pune profesorul

**1. Ce înseamnă că aplicația e un SPA și cum se schimbă paginile fără reîncărcare?**
Se încarcă un singur `index.html`. `react-router` se uită la URL (`/`, `/shopping-list`…) și afișează
componenta potrivită, fără să ceară o pagină nouă de la server. Datele vin separat, prin `fetch`, ca JSON.
`NavLink` schimbă URL-ul fără reload, iar butonul Back al browserului funcționează normal.

**2. Cum te asiguri că un utilizator nu vede alimentele altuia?**
Fiecare rută privată trece prin middleware-ul `auth.js`, care găsește utilizatorul după token și îl pune în
`req.holder`. Toate interogările au `where: { holderId: req.holder.id }`. Dacă cineva cere id-ul unui aliment
străin, interogarea nu găsește nimic și răspundem **404**. Nu spunem nici măcar că alimentul există.
Există și un test pentru asta în `tests/api.test.js`.

**3. De ce folosești UUID-uri și nu numere 1, 2, 3?**
Cerința o cere, și e și mai sigur: un id ca `0b6f3c1e-…` nu poate fi ghicit, pe când la 1, 2, 3 cineva ar putea
încerca id-uri pe rând. Sequelize le generează singur, cu `defaultValue: DataTypes.UUIDV4`.

**4. Ce coduri de stare HTTP folosești și când?**
200 pentru citiri și modificări reușite; 201 + header `Location` când se creează ceva (login, aliment nou,
cumpărătură); 204 pentru o listă goală sau o ștergere reușită (fără corp); 400 pentru date greșite;
401 fără token valid; 404 când resursa nu există (sau e a altcuiva); 500 pentru erori neprevăzute.
Pentru o listă goală, `api.js` transformă 204 în `[]`, ca restul frontend-ului să nu știe de acest caz.

**5. Cum funcționează validările și ce se întâmplă când datele sunt greșite?**
Validările sunt în modelele Sequelize (`notEmpty`, `min: 0`, `isIn`, plus o validare la nivel de model:
`availableQuantity ≤ historicQuantity`). Când nu trec, Sequelize aruncă o `ValidationError`.
Express 5 o trimite automat la `middleware/errors.js`, care răspunde **400** cu un mesaj clar.
React primește mesajul și îl arată într-un toast roșu.

**6. Ce sunt asocierile `hasMany` / `belongsTo` și unde le folosești?**
Spun cum sunt legate tabelele. `Holder.hasMany(Grocery)` înseamnă „un utilizator are multe alimente”, iar
`Grocery.belongsTo(Holder)` adaugă coloana `holderId` în tabela de alimente. La fel pentru sesiuni,
istoric, abonamente etc. Sunt în `models/index.js`. Cu `onDelete: 'CASCADE'`, dacă ștergi un utilizator,
dispar și datele lui.

**7. Ce hook-uri React folosești și de ce?**
`useState` pentru datele care se schimbă (lista de alimente, filtrul, formularul); `useEffect` ca să încarc
datele când se deschide pagina sau când se schimbă filtrul; `useCallback` ca funcția de încărcare să rămână
aceeași între randări (altfel `useEffect` ar rula la nesfârșit); `useContext` pentru toast-uri; și un hook
propriu, `useLocalStorage`, care ține tokenul și după refresh.

**8. Cum decide aplicația ce să-ți sugereze la cumpărături?**
(Vezi secțiunea 6.) Pe scurt: expirate, care expiră curând, terminate și prezise din istoricul de cumpărături.
Le unesc după nume, sar peste ce am proaspăt acasă și ascund ce am scos, dar doar cât timp motivul rămâne
același. Logica e într-o funcție pură, `services/shoppingList.js`, testată cu `node:test`.

**9. Cum funcționează notificările push și de ce nu merg pe telefon în demo?**
Browserul se abonează și ne dă o adresă la serviciul lui de push. Serverul trimite acolo un mesaj criptat
cu `web-push`, semnat cu cheile VAPID, iar service worker-ul îl afișează. `NotificationLog` previne
duplicatele, iar abonamentele moarte (404/410) se șterg. Browserele permit service worker și push doar pe
**https** sau **localhost**, ca protecție. Pe telefon, aplicația e deschisă prin `http://192.168…`, care nu e
nici una, nici alta. Într-o aplicație reală am pune HTTPS.

**10. Ce ai face diferit într-un produs real?**
Parole sau passkeys și sesiuni care expiră; HTTPS și găzduire pe un server real; PostgreSQL în loc de un
fișier SQLite; migrații în loc de `sync()`; fusuri orare per utilizator. Toate sunt trecute în README, la
„Known limitations”.

**Bonus – „Cum ai testat?”**
`npm test` rulează teste automate cu `node:test`: logica listei de cumpărături (fiecare regulă), statisticile,
notificările (cu o funcție de trimitere falsă, ca să nu contactăm Google) și tot API-ul, prin cereri HTTP
reale pe o bază de date în memorie. Fiecare ecran l-am verificat și în browser, unde consola n-a avut erori.
