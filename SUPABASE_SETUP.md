# Supabase setup (Phase 2)

Supabase renames menu items from time to time. If a label below differs slightly in your dashboard, look for the closest match.

## 1. Create the project and the database
1. Create a project at https://supabase.com (done: project ref `auybmusrcusiaubfmkqe`).
2. Open **SQL Editor -> New query**, paste all of `supabase/schema.sql`, and click **Run**.

## 2. Turn on email confirmation
**Authentication -> Sign In / Providers -> Email**: make sure the Email provider is enabled and **Confirm email** is ON.

## 3. Tell Supabase where your site lives
**Authentication -> URL Configuration**
- **Site URL**: your live address, e.g. `https://xion-19.github.io/Catering-cake-ordering-website/` (no wildcards allowed here).
- **Redirect URLs**: add `https://xion-19.github.io/Catering-cake-ordering-website/**`
  (and `http://localhost:5500/**` if you test locally with Live Server).

Without this, confirmation and password-reset links will not bring people back to your site.

## 4. Connect the website (already done)
`js/supabase-config.js` holds the **Project URL** and the **publishable key** (`sb_publishable_...`), which replaces the old `anon` key.
Find them again in the **Connect** dialog or under **Settings -> API Keys**.
Never put a **secret key** (`sb_secret_...`) or the legacy `service_role` key anywhere in this repo.

## 5. Make yourself the admin
1. Open the site, create your own account and click the link in the confirmation email.
2. In **SQL Editor** run (with your email):
   ```sql
   update profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR_EMAIL_HERE');
   ```
3. Sign out and in again. An **Admin** link now appears in your dashboard, leading to `admin.html`.

## 6. Test checklist
- [ ] Sign up -> confirmation email arrives -> link signs you in
- [ ] Place an order as a customer -> it appears under **My orders**
- [ ] In `admin.html`, move the order to the next stage -> the customer's tracking updates live
- [ ] A second customer cannot see the first customer's orders

## Good to know
- Supabase's built-in email sender has a **low hourly limit**, which is fine for testing. Before launch, add your own SMTP provider (**Authentication -> Emails / SMTP settings**).
- Payments are still **simulated**. Order totals are calculated in the browser, so real payments (Phase 3) must verify totals on the server.
