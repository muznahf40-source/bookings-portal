# Muses by Muz

- Public website (static): everything in `public/` (home, learn, today, product pages). Edit prices and wording in `public/data/content.js`.
- Booking portal, inquiry form and logins (React + Supabase): `src/App.jsx`, served at `/app.html`.
- Old links `/?inquire=1` and `/?portal=1` redirect to the portal automatically.
- Render env vars needed at build: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_WEB3FORMS_KEY.
