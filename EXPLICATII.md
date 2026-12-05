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
3. **Baza de date** e un singur fișier **SQLite** pe laptop, sau **PostgreSQL** (la Neon) când aplicația e pe
   internet. Nu scriem SQL de mână: folosim **Sequelize** (un ORM), care transformă obiecte JavaScript în
   rânduri din tabele și invers. De aceea același cod merge cu ambele baze de date.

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
| `index.js` | Punctul de pornire: conectează baza de date, creează tabelele (`sequelize.sync()`), creează utilizatorul `demo` dacă baza e goală, pornește serverul (portul 3000 sau cel din `PORT`) și programează verificarea zilnică de la 09:00 (`node-cron`). Dacă există `CRON_SECRET` (pe Render), nu mai programează nimic: atunci verificarea o pornește cron-job.org. |
| `app.js` | Construiește aplicația Express: `express.json()`, Swagger la `/api-docs`, routerele, apoi (dacă există `client/dist`) fișierele aplicației React și, la final, middleware-ul pentru erori. E separat de `index.js` ca testele să-l poată folosi fără să pornească cron-ul. |
| `database.js` | Creează **o singură** instanță Sequelize. Dacă există variabila `DATABASE_URL`, se conectează la **PostgreSQL** (Neon), criptat cu SSL; altfel folosește fișierul SQLite, ca înainte. |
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
| `routes/cron.js` | `POST /api/cron/daily-check`: verificarea zilnică pentru **toți** utilizatorii, chemată de cron-job.org. Nu cere token de login, ci un **secret** în header-ul `X-Cron-Secret`, care trebuie să fie egal cu variabila `CRON_SECRET`. Fără el → **401**. |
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
| `scripts/generateVapidKeys.js` | Creează cheile VAPID în `server/.env` (rulează automat după `npm install`). Cu `npm --prefix server run vapid:print` doar **afișează** o pereche nouă, pentru Render. |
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

Notificările merg doar pe **https** sau pe **localhost**. De aceea le arătăm pe laptop, la `http://localhost:5173`,
sau pe varianta de pe internet (Render), care are `https://` și merge și pe telefon.

**Pe internet**, serverul gratuit de la Render „adoarme” după 15 minute fără vizitatori, iar un server adormit
nu are cum să-și pornească singur ceasul de la 09:00. De aceea acolo nu folosim `node-cron`: un serviciu gratuit,
**cron-job.org**, cheamă în fiecare zi la 09:00 adresa `POST /api/cron/daily-check`. Cererea trezește serverul
și pornește verificarea. Ca să nu poată oricine să trimită notificări, cererea trebuie să aibă header-ul
`X-Cron-Secret` cu o parolă lungă, aceeași care e pusă pe Render în variabila `CRON_SECRET`.

---

## 8. Bibliotecile din afara cursului (și de ce)

| Bibliotecă | De ce e nevoie de ea |
|---|---|
| `concurrently` | Pornește serverul și clientul cu o singură comandă (`npm run dev`). |
| `web-push` | Criptează și semnează mesajele push exact cum cer browserele; de mână ar fi foarte complicat. |
| `node-cron` | Rulează verificarea zilnică automat, la 09:00. |
| `swagger-ui-express` | Afișează `openapi.yaml` ca pagină interactivă, la `/api-docs`. |
| `yaml` | Citește fișierul `openapi.yaml` ca să i-l dea lui Swagger UI. |
| `pg`, `pg-hstore` | „Șoferul” prin care Sequelize vorbește cu **PostgreSQL** (Neon). Pe laptop nu sunt folosite. |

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
nici una, nici alta. Varianta de pe Render are `https://`, deci acolo push-ul merge și pe telefon
(pe iPhone, doar după „Add to Home Screen”).

**10. Ce ai face diferit într-un produs real?**
Parole sau passkeys și sesiuni care expiră; un server plătit care nu adoarme (Render gratuit adoarme după
15 minute); migrații în loc de `sync()`; fusuri orare per utilizator. Toate sunt trecute în README, la
„Known limitations”.

**Bonus – „Cum ai testat?”**
`npm test` rulează teste automate cu `node:test`: logica listei de cumpărături (fiecare regulă), statisticile,
notificările (cu o funcție de trimitere falsă, ca să nu contactăm Google) și tot API-ul, prin cereri HTTP
reale pe o bază de date în memorie. Fiecare ecran l-am verificat și în browser, unde consola n-a avut erori.

---

## 10. Ghid pas cu pas: aplicația pe internet

La final vei avea un link de forma `https://last-call.onrender.com`, pe care îl poți deschide de pe orice
telefon sau calculator. Totul e **gratuit**. Durează cam 30–45 de minute, prima dată.

**Cine ce face:**

| Serviciu | Ce face pentru noi |
|---|---|
| **GitHub** | Păstrează codul online. Render îl ia de acolo. |
| **Neon** | Baza de date PostgreSQL (pe internet nu putem folosi fișierul SQLite: Render îl șterge la fiecare repornire). |
| **Render** | Pornește serverul nostru Express, care trimite și aplicația React. |
| **cron-job.org** | Cheamă serverul în fiecare zi la 09:00, pentru notificări. |

> **Regula de aur:** parolele (connection string-ul de la Neon, cheile VAPID, `CRON_SECRET`) nu se scriu
> niciodată în cod și nu ajung pe GitHub. Se pun doar în pagina **Environment** de la Render.
> Fișierul `server/.env` e în `.gitignore`, deci nu urcă pe GitHub.

### Pasul 0. Pregătește „secretele” (pe laptop)

Deschide un **Notepad** gol: acolo vei aduna, pe rând, valorile de care ai nevoie la Render.
Nu-l salva în folderul proiectului.

1. În terminalul din VS Code (în folderul `last-call`), creează cheile pentru notificări:
   ```powershell
   npm --prefix server run vapid:print
   ```
   Copiază în Notepad cele două rânduri `VAPID_PUBLIC_KEY=...` și `VAPID_PRIVATE_KEY=...`.
2. Creează parola pentru cron (un șir lung, aleator):
   ```powershell
   node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
   ```
   Copiaz-o în Notepad, ca `CRON_SECRET=...`.

### Pasul 1. GitHub: cont și urcarea codului

1. Intră pe <https://github.com> → **Sign up**. Completezi e-mailul, o parolă și un username, apoi codul
   primit pe e-mail.
2. Creează un repository: butonul **+** (dreapta sus) → **New repository**.
   - *Repository name*: `last-call`
   - *Public* sau *Private*: merg amândouă cu Render.
   - **Nu** bifa „Add a README file” (proiectul are deja unul). → **Create repository**.
3. GitHub îți arată o pagină cu comenzi. Tu ai nevoie doar de două, în terminalul din VS Code
   (înlocuiește `USERNAME` cu username-ul tău de GitHub):
   ```powershell
   git remote add origin https://github.com/USERNAME/last-call.git
   git push -u origin main
   ```
   Prima dată se deschide o fereastră de login GitHub: apasă **Sign in with your browser** și apoi **Authorize**.
4. Reîncarcă pagina repository-ului: trebuie să vezi folderele `client`, `server`, `docs`.
   Verifică faptul că **nu** apar `server/.env` și `server/database.sqlite`.

### Pasul 2. Neon: baza de date

1. Intră pe <https://neon.tech> → **Sign up** → **Continue with GitHub** (cel mai simplu).
2. Creează un proiect (sau folosește-l pe cel creat automat, de exemplu `my-first-project`):
   - *Project name*: `last-call` (numele nu contează)
   - *Region*: oricare, dar **reține-o**: la Render vei alege **aceeași regiune** (de exemplu Neon
     *AWS US East 2 (Ohio)* ↔ Render *Ohio (US East)*, sau Neon *AWS Europe Central 1 (Frankfurt)* ↔
     Render *Frankfurt (EU Central)*). Așa serverul și baza de date sunt aproape și vorbesc repede.
   - Restul rămâne cum e. → **Create project**.
3. Pe pagina proiectului apasă **Connect**. Copiază **connection string**-ul, care arată așa:
   ```
   postgresql://neondb_owner:parola@ep-ceva-123.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
   (Dacă vezi parola ascunsă cu `****`, apasă pe iconița de ochi / „Show password” înainte să copiezi.)
   Pune-l în Notepad, ca `DATABASE_URL=...`. Conține parola bazei de date: e un secret.

Nu trebuie să creezi tabele: serverul le creează singur la prima pornire (`sequelize.sync()`) și adaugă
utilizatorul `demo` cu alimente exemplu.

### Pasul 3. Render: serverul

1. Intră pe <https://render.com> → **Get Started** → **GitHub**, și autorizează Render.
2. În Dashboard: **+ New** → **Web Service**. La „Git Provider”, dă acces la repository-ul `last-call`
   (dacă nu apare, **Configure GitHub** → alegi `last-call` → **Save**). Apoi îl selectezi → **Connect**.
3. Completează formularul:

   | Câmp | Ce scrii |
   |---|---|
   | Name | `last-call` (devine adresa `last-call.onrender.com`; dacă e luat, alege alt nume) |
   | Language | Node |
   | Branch | `main` |
   | Region | **aceeași regiune ca la Neon** (Neon Ohio → *Ohio (US East)*, Neon Frankfurt → *Frankfurt (EU Central)*) |
   | Root Directory | gol |
   | Build Command | `npm run build` |
   | Start Command | `npm start` |
   | Instance Type | **Free** |

4. Mai jos, la **Environment Variables**, adaugă câte un rând (**+ Add Environment Variable**) pentru fiecare,
   copiind din Notepad:

   | Key | Value |
   |---|---|
   | `DATABASE_URL` | connection string-ul de la Neon |
   | `VAPID_PUBLIC_KEY` | din Pasul 0 |
   | `VAPID_PRIVATE_KEY` | din Pasul 0 |
   | `VAPID_SUBJECT` | `mailto:` + e-mailul tău, de exemplu `mailto:nume@gmail.com` |
   | `CRON_SECRET` | din Pasul 0 |
   | `TZ` | `Europe/Bucharest` (altfel serverul crede că e ora Londrei și „azi” s-ar schimba la 02:00) |

5. Apasă **Deploy Web Service**. Se deschide jurnalul (*Logs*). Durează câteva minute. E gata când vezi:
   ```
   Database: PostgreSQL (DATABASE_URL)
   Empty database: created the holder "demo" with sample groceries.
   Daily check: waiting for the external cron (POST /api/cron/daily-check).
   Last Call running on ...
   ```
   și, sus, **Live**.
6. Apasă pe link-ul de sub numele serviciului (`https://last-call....onrender.com`). Loghează-te cu `demo`.
   Documentația API e la aceeași adresă + `/api-docs`.

> Planul gratuit „adoarme” serverul după 15 minute fără vizitatori. Prima deschidere după o pauză durează
> aproximativ un minut. E normal; datele nu se pierd, fiindcă stau la Neon.

### Pasul 4. Notificările pe internet

1. Pe laptop (Chrome/Edge), pe link-ul de la Render: **Settings** → **Enable notifications** → **Allow**
   → **🧪 Send test notification**.
2. **Pe Android** (Chrome): deschizi link-ul, te loghezi, și faci la fel.
3. **Pe iPhone** (iOS 16.4 sau mai nou): în Safari, butonul **Share** → **Add to Home Screen**. Deschizi
   aplicația de pe iconița nou apărută, apoi Settings → Enable notifications.

### Pasul 5. cron-job.org: verificarea de la 09:00

1. Intră pe <https://cron-job.org> → **Sign up**, apoi confirmă e-mailul.
2. **Create cronjob**:
   - *Title*: `Last Call daily check`
   - *URL*: `https://last-call....onrender.com/api/cron/daily-check` (adresa ta de la Render + `/api/cron/daily-check`)
   - *Execution schedule*: **Every day** at **9:00**
   - În tab-ul **Advanced**:
     - *Time zone*: `Europe/Bucharest`
     - *Request method*: **POST**
     - *Headers* → **Add**: Key `X-Cron-Secret`, Value = valoarea `CRON_SECRET` din Notepad
   - **Create** / **Save**.
3. Încă un cronjob, care trezește serverul cu 5 minute înainte:
   - *Title*: `Last Call wake up`, *URL*: adresa ta + `/api/health`, **Every day** at **8:55**, metoda GET (implicit).
4. Testează: la job-ul „daily check” apasă **Test run** (sau „Run now”). Răspunsul trebuie să fie **200**,
   cu ceva de forma `{"holdersWithNews":1,"holdersNotified":0,"notificationsSent":0}`.
   - **401** → `X-Cron-Secret` nu e identic cu `CRON_SECRET` de pe Render (atenție la spații).
   - **503** → lipsește `CRON_SECRET` sau cheile VAPID pe Render.
   - *Timeout* → serverul dormea; mai apasă o dată.

### Pasul 6. Când schimbi codul

```powershell
git add .
git commit -m "Ce am schimbat"
git push
```
Render observă push-ul și repornește singur aplicația cu noul cod (vezi *Events* în Render).

### Dacă ceva nu merge

| Ce vezi | Ce înseamnă / ce faci |
|---|---|
| Build failed în Render | Citește ultimele rânduri din *Logs*. Dacă e o problemă de versiune Node, adaugă variabila `NODE_VERSION` = `22`. |
| `password authentication failed` sau `ENOTFOUND` în Logs | `DATABASE_URL` e copiat greșit. Copiază-l din nou de la Neon → **Connect**. |
| `Push notifications are off` în Logs | Lipsesc `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` pe Render. |
| Pagina se încarcă foarte greu | Serverul dormea. După primul minut merge normal. |
| Vrei să vezi tabelele | La Neon: **Tables** în meniul din stânga. |

### Cum testezi pe laptop modul „producție”

Oprește `npm run dev` (Ctrl+C), apoi:
```powershell
npm run build
npm start
```
Deschide <http://localhost:3000>: aplicația React e trimisă direct de Express, exact ca pe Render.
(Fără `DATABASE_URL`, folosește tot fișierul SQLite de pe laptop.)

---

## 11. Plan de demo de 5 minute

Prezentarea se face de pe laptop, cu `npm run dev` și baza de date SQLite.
Ideea demo-ului: **un utilizator nou** pornește de la un frigider gol și ajunge, în 5 minute, la lista de
cumpărături, la raport și la o notificare reală.

### Înainte de prezentare (cu 10 minute înainte)

1. `npm test` în terminal: lasă rezultatul pe ecran (`pass 44`, `fail 0`), îl arăți la final.
2. `npm run dev` și deschide **Chrome sau Edge** la <http://localhost:5173>.
3. **Permisiunea pentru notificări, o singură dată:** loghează-te cu `demo` → Settings → **Enable notifications**
   → **Allow** → **🧪 Send test notification**, ca să vezi că notificarea apare. Apoi **Log out**.
   (Browserul ține minte permisiunea, așa că în demo nu mai apare întrebarea.)
4. Windows: **Do not disturb** oprit (Settings → System → Notifications).
5. Pregătește un al doilea tab cu <http://localhost:3000/api-docs>.
6. Închide alte tab-uri și notificări (e-mail, chat). Zoom în browser 110–125% ca să se vadă din sală.

### Demo-ul, pas cu pas

| Timp | Ce faci | Ce spui |
|---|---|---|
| **0:00–0:30** | Ecranul de login. Apeși **🎲 Pick one for me**, apoi intri. | „Last Call ține evidența alimentelor din frigider și te anunță înainte să expire. Login-ul e doar cu username: dacă numele nu există, se creează contul. Serverul îmi dă un token, pe care React îl trimite la fiecare cerere în header-ul `Authorization`.” |
| **0:30–1:00** | Frigiderul gol. Arăți cu mouse-ul butoanele **Quick add**, apoi apeși **🧺 Fill with sample groceries**. | „Un utilizator nou nu vrea să scrie 10 alimente ca să vadă ce face aplicația. Quick add adaugă dintr-un click un produs cu data tipică pentru categoria lui. Butonul ăsta face un singur `POST /api/groceries/samples`, care pune 8 alimente în toate stările plus istoric, cu datele calculate față de azi, totul într-o tranzacție.” |
| **1:00–2:00** | **My Fridge.** Arăți ordinea cardurilor, apoi pe **Tomatoes** apeși **Use 1**, pe **Bread** (expirat) apeși **Tossed it**. Apeși filtrul **Expiring soon**, apoi **All**. | „Cardurile sunt ordonate după urgență. Fiecare are o față, un cuvânt și o bară care scade, deci culoarea nu e singurul semnal. Starea nu e salvată în baza de date: se calculează din data de expirare, pentru că se schimbă în fiecare zi. Use 1 și Tossed it scad cantitatea și scriu un eveniment în istoric, iar din istoric vin lista de cumpărături și raportul.” |
| **2:00–3:00** | Apeși **🛒 What should I buy?** Arăți motivele, apoi la **Bananas** te oprești pe „You buy this about every 6 days”. La un produs apeși **✓ Bought it** → **Save**. | „Fiecare sugestie are un motiv: expirat, expiră curând, s-a terminat sau o predicție. Bananele nu sunt în frigider, dar din istoric aplicația vede că le cumpăr cam la 6 zile. Logica e o funcție pură, `services/shoppingList.js`, testată separat. Bought it creează alimentul în frigider și scoate sugestia din listă.” |
| **3:00–3:40** | **Report.** Arăți cele trei cifre, seria **0 days** și **Most wasted: Bread**, apoi graficul. | „Raportul s-a schimbat din cauza a ceea ce am făcut acum un minut: pâinea aruncată a resetat seria și a devenit cel mai risipit aliment. Graficul de bare e făcut doar din CSS, fără bibliotecă.” |
| **3:40–4:25** | **Settings** → **Enable notifications** (merge instant) → **⏰ Run daily check now**. Apare notificarea („Last call for 3 items! 🥑…”). **Dai click pe ea**: se deschide lista de cumpărături. | „În fiecare zi la 09:00, `node-cron` verifică frigiderul fiecărui utilizator și trimite o singură notificare grupată, prin `web-push`, semnată cu cheile VAPID. Service worker-ul o afișează chiar și cu tab-ul închis. Fiecare aliment e anunțat o singură dată pe etapă: dacă mai apăs o dată, nu mai primesc nimic.” |
| **4:25–5:00** | Tab-ul **/api-docs**: deschizi `POST /api/groceries/samples`. Apoi terminalul cu `pass 44`. | „Toate endpoint-urile sunt documentate în OpenAPI și se pot încerca de aici. Avem 44 de teste automate cu `node:test`: logica, statisticile, notificările și tot API-ul, pe o bază de date în memorie. Pe scurt: React SPA, Express REST, Sequelize cu SQLite. Mulțumesc!” |

### Dacă ceva nu merge (planul B)

| Problemă | Ce faci |
|---|---|
| Notificarea nu apare | Spui „Windows o ascunde când e Do not disturb” și arăți mesajul de sub butoane, care spune câte alimente au fost găsite. Apoi mergi mai departe. |
| Butonul **Fill with sample groceries** nu apare | Frigiderul nu e gol (ai adăugat ceva înainte). Faci **Log out** și intri cu un nume nou, cu 🎲. |
| Rămâi fără timp | Sari peste filtru și peste Swagger. Lista de cumpărături și notificarea sunt cele mai importante. |
| „Cannot reach the server” | Serverul s-a oprit: în terminal, `Ctrl+C` și din nou `npm run dev`. |

**De reținut:** nu rula `npm run seed` chiar înainte de demo decât dacă vrei să ștergi tot și să refaci
utilizatorul `demo`. Demo-ul de mai sus folosește un utilizator nou, deci nu are nevoie de el.
