# Supabase & payments setup

Supabase and Flutterwave rename menu items from time to time. If a label below differs slightly in your dashboard, look for the closest match.

## Part 1: Database and sign-in (Phase 2, done)
1. **SQL Editor -> New query**: run all of `supabase/schema.sql`.
2. **Authentication -> Sign In / Providers -> Email**: enable it and keep **Confirm email** ON.
3. **Authentication -> URL Configuration**: Site URL `https://xion-19.github.io/Catering-cake-ordering-website/`, and add `https://xion-19.github.io/Catering-cake-ordering-website/**` under Redirect URLs.
4. `js/supabase-config.js` holds the Project URL and the **publishable** key (never a `sb_secret_...` key).
5. Make yourself admin (after signing up and confirming your email):
   ```sql
   update profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR_EMAIL_HERE');
   ```

## Part 2: Server-side pricing, menu manager and reviews (Phase 3)
Run **`supabase/002_server_pricing_and_reviews.sql`** once in the SQL Editor.
It creates the `products`, `custom_sizes` and `settings` tables (seeded with the current menu), the `place_order()` function that prices every order on the server, and the `reviews` table. After this, customers can no longer insert orders directly, and prices can only be changed by an admin (**admin.html -> Menu & prices**).

## Part 3: Flutterwave payments
Cards and Tanzania mobile money (M-Pesa, Mixx by Yas/Tigo, Airtel, HaloPesa) are collected by two Supabase Edge Functions in `supabase/functions/`. Your Flutterwave secret key lives only in Supabase, never in the website.

1. **Flutterwave account.** Sign up as a **Tanzania** business and complete verification. Use **Test mode** first.
2. **Pick a webhook secret hash.** Invent a long random string (e.g. 40+ characters). You will enter it in two places.
3. **Flutterwave dashboard -> Settings -> Webhooks**: set the URL to
   `https://auybmusrcusiaubfmkqe.supabase.co/functions/v1/flutterwave-webhook` and the secret hash from step 2.
4. **Supabase -> Edge Functions -> Secrets** (or `supabase secrets set`): add
   - `FLW_SECRET_KEY` = your Flutterwave **test** secret key
   - `FLW_SECRET_HASH` = the secret hash from step 2
   - `SITE_URL` = `https://xion-19.github.io/Catering-cake-ordering-website`
5. **Deploy the two functions.**
   - With the CLI: `supabase login`, `supabase link --project-ref auybmusrcusiaubfmkqe`, then
     `supabase functions deploy create-payment` and `supabase functions deploy flutterwave-webhook --no-verify-jwt`.
   - Or in the dashboard: **Edge Functions -> Deploy a new function**, paste each `index.ts`. For `flutterwave-webhook`, switch **Verify JWT** OFF.
6. **Test in test mode.** Place a card order and a mobile money order. Flutterwave's test mode auto-approves Tanzania mobile money after a few seconds. The order should flip to **Paid** and tracking should start. Check **Edge Functions -> Logs** if it does not.
7. **Go live.** Replace the test secret key with the live one, update the webhook to the live settings, and repeat one small real order.

### Revenue split (optional, OFF by default, untested)
The payment function can split a payment to a Flutterwave **subaccount**. To enable: create the subaccount in Flutterwave (the split type and value are set on the subaccount), then add the secret `FLW_SPLIT_SUBACCOUNT_ID`. Before enabling, confirm with Flutterwave support that your Tanzania merchant account can split TZS payments to your recipient (bank account or another Flutterwave account), how currency conversion and settlement work, and what fees apply. Put the revenue-share agreement with the bakery in writing.

## Test checklist
- [ ] Sign up -> confirmation email -> signed in
- [ ] Order with card and with mobile money -> becomes Paid automatically
- [ ] Bank transfer and pay-on-delivery orders still work
- [ ] Changing a price in the admin page changes what new customers are charged
- [ ] A customer cannot see another customer's orders

## Good to know
- Supabase's built-in email sender has a **low hourly limit**. Before launch, add your own SMTP provider (**Authentication -> Emails / SMTP settings**).
- If a customer closes the page before paying, the order stays "Payment pending" and they can pay from **My orders -> Pay now**.
