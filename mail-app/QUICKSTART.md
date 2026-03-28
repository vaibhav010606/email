# Quick Start Guide

**5-minute setup timeline:**

**Step 1: Supabase Setup (2 min)**
1. Create a [Supabase project](https://supabase.com).
2. Go to SQL Editor, paste and run the content of `supabase-schema.sql`.
3. (Optional for dev) In Authentication -> Providers -> Email, disable "Confirm email" for testing without real emails.

**Step 2: Configure App (1 min)**
1. In `mail-app.jsx`, update the `supabaseUrl` and `supabaseKey` variables with your specific project's URL and anon key (found under Project Settings -> API).

**Step 3: Install & Run (2 min)**
1. Run `npm install` in your terminal.
2. Run `npm run dev`.

**Step 4: Test it out**
Open your browser to the URL shown (usually `http://localhost:3000`). Create two accounts and start sending emails back and forth!

**Common Issues:**
- `Failed to fetch`: Ensure your Supabase URL and key are correct.
- `Permissions error`: Re-run the SQL schema to make sure RLS policies are enabled correctly.
