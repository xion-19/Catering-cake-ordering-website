# Supabase setup (Phase 2)

## 1. Create the project
1. Sign in at https://supabase.com and create a **New project** (choose a region close to your customers and save the database password).
2. Open **SQL Editor -> New query**, paste all of `supabase/schema.sql`, and click **Run**.

## 2. Turn on email confirmation
**Authentication -> Providers -> Email**: make sure **Enable Email provider** and **Confirm email** are both ON.

## 3. Tell Supabase where your site lives
**Authentication -> URL Configuration**
- **Site URL**: your live address, e.g. `https://xion-19.github.io/Catering-cake-ordering-website/`
- **Redirect URLs**: add `https://xion-19.github.io/Catering-cake-ordering-website/**`
  (and `http://localhost:5500/**` if you test locally with Live Server).

Without this, confirmation and password-reset links will not bring people back to your site.

## 4. Connect the website
Copy **Project URL** and the **anon public** key from **Project Settings -> API** into `js/supabase-config.js`, then commit.
Never put the `service_role` key anywhere in this repo.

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
- Supabase's built-in email sender has a **low hourly limit**, which is fine for testing. Before launch, add your own SMTP provider (**Project Settings -> Authentication -> SMTP**).
- Payments are still **simulated**. Order totals are calculated in the browser, so real payments (Phase 3) must verify totals on the server.
