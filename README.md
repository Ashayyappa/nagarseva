# NagarSeva – AI Civic Assistant

A web platform where citizens report civic problems (potholes, garbage, broken streetlights, water leaks, drainage, fallen trees, encroachment) with a photo and their location. An AI vision model identifies the issue, assigns a priority and routes it to the right department. Municipal officers manage everything from a live dashboard.

**Features**

1. Report an issue in under a minute: photo, description, GPS location or a tap on the map
2. Upload a photo; it is compressed on the phone before upload
3. AI identifies the issue type, assigns a priority (Critical / High / Medium / Low) with a reason, and picks the department; a keyword-rule fallback works when the AI is unavailable
4. Authority dashboard: KPIs, open issues by type and area, priority-ordered work queue, status updates with notes
5. Live city map (OpenStreetMap) with every reported issue, colour-coded by priority
6. Status tracking by ID with a timestamped timeline and service-level targets (24 h / 72 h / 7 d / 14 d)

## Tech stack

| Part | Technology |
|---|---|
| Front end | HTML, CSS, JavaScript (no build step) |
| Map | Leaflet + OpenStreetMap tiles, browser GPS |
| Database, auth, realtime | Supabase (PostgreSQL with row-level security) |
| AI | Claude vision model through a Vercel serverless function (`api/analyze.js`) |
| Hosting | Vercel |

```
index.html          page layout
styles.css          styles
app.js              app logic (maps, reporting, tracking, dashboard)
config.js           public Supabase URL and anon key
api/analyze.js      serverless AI function (keeps the API key secret)
supabase/schema.sql tables, security rules, realtime
supabase/seed.sql   optional sample reports for a demo
```

## Try it instantly (demo mode)

With `config.js` left empty, the app runs in **demo mode** with sample Pune data. Nothing is saved, and the AI falls back to keyword rules unless the API function is deployed. Open `index.html` through any local server, for example:

```bash
npx serve .
```

## Full setup (about 15 minutes)

### 1. Supabase (database and officer logins)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the contents of `supabase/schema.sql` and click **Run**.
3. Optional: run `supabase/seed.sql` the same way to load 10 sample reports.
4. Go to **Project Settings → API** and copy the **Project URL** and the **anon public** key into `config.js`.
5. Create an officer account: **Authentication → Users → Add user** (email and password, tick *Auto confirm*). Copy the new user's ID, then in the SQL Editor run:

```sql
insert into public.officers (user_id, name) values ('PASTE-USER-ID-HERE', 'Ward Officer');
```

### 2. AI key

Create an API key at [console.anthropic.com](https://console.anthropic.com) and set a monthly spend limit there. Each analysis is one small request.

### 3. Deploy on Vercel

1. Push this folder to a GitHub repository.
2. On [vercel.com](https://vercel.com): **Add New → Project**, import the repository and keep the default settings (no framework, no build command).
3. Under **Settings → Environment Variables** add:
   - `ANTHROPIC_API_KEY` = your key
   - `ANTHROPIC_MODEL` (optional) = model name; the default is `claude-sonnet-5-5`
4. Click **Deploy**. Each push to GitHub redeploys automatically.

## Security

- The AI key exists only in Vercel's environment variables; the browser never sees it.
- The Supabase anon key is public by design. Row-level security allows anyone to read reports and file new ones, but only users listed in `officers` can add status updates. Nobody can edit or delete reports from the app.
- All text from users and the AI is escaped before display; photos are accepted only as JPEG data.

## Demo tips

- Open the Vercel link on a phone: take a photo, tap **Use my current location**, analyse and submit.
- Keep the dashboard open on a laptop, signed in as the officer. New reports and status changes appear live.
- Have a backup ready (screenshots or demo mode) in case the venue Wi-Fi is slow.

## Project

Phase I project, School of Computing Science and Engineering, VIT Bhopal University.
