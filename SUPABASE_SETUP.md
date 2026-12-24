# Supabase setup

Supabase renames menu items from time to time. If a label below differs slightly in your dashboard, look for the closest match.

## Part 1: Database and sign-in
1. **SQL Editor -> New query**: run all of `supabase/schema.sql`.
2. **Authentication -> Sign In / Providers -> Email**: enable it and keep **Confirm email** ON.
3. **Authentication -> URL Configuration**: Site URL `https://xion-19.github.io/Catering-cake-ordering-website/`, and add `https://xion-19.github.io/Catering-cake-ordering-website/**` under Redirect URLs.
4. `js/supabase-config.js` holds the Project URL and the **publishable** key (never a `sb_secret_...` key).
5. Make yourself admin (after signing up and confirming your email):
   ```sql
   update profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR_EMAIL_HERE');
   ```
   To make the bakery owner an admin as well, repeat with her email address.

## Part 2: Server-side pricing, menu manager and reviews
Run **`supabase/002_server_pricing_and_reviews.sql`** once in the SQL Editor, **at the same moment you merge this branch into `main`**.
It creates the menu, custom sizes and settings tables, the `place_order()` function that prices every order on the server, and the `reviews` table.
It also stops customers inserting orders directly, so the *old* checkout code on `main` stops working once it is run. Run it only together with the merge.

## How payment works (WhatsApp)
There is no payment gateway. Every order is paid by arrangement on WhatsApp:
1. The customer places the order. It is saved with a server-calculated price and a reference such as `TB-4F9K2A`, with status **Awaiting payment confirmation**.
2. The site opens the bakery's WhatsApp chat (number in `CONFIG.whatsapp` in `js/app.js`) with the order summary ready to send.
3. The bakery replies with her payment details and the customer pays.
4. When the money has really arrived (check your own mobile money or bank message, matching the amount and the order code, and do not rely on a screenshot alone), open **admin.html**, expand the order and press **Confirm payment & approve order**. The customer then sees the order as **Confirmed** and can follow its progress.
5. Move the order through Baking, Out for delivery and Delivered from the same admin page. After delivery the customer is invited to leave a review.
6. Orders that are never paid can be cancelled with **Cancel order**.

## Test checklist
- [ ] Sign up -> confirmation email -> signed in
- [ ] Place an order -> WhatsApp opens with the summary -> order shows "Awaiting payment confirmation"
- [ ] Admin approves it -> customer's page updates to Confirmed without a refresh
- [ ] Changing a price in the admin page changes what new customers are charged
- [ ] A customer cannot see another customer's orders

## Good to know
- Supabase's built-in email sender has a **low hourly limit**. Before launch, add your own SMTP provider (**Authentication -> Emails / SMTP settings**).
- A card/mobile money gateway can be added later. The earlier Flutterwave version is kept in this repository's history (branch `feature/server-pricing-and-payments`).

## Photo uploads from the admin page
Run **`supabase/003_photo_uploads.sql`** once in the SQL Editor (it only adds new things and is safe at any time). It creates the photo storage and the gallery table.

Then, in **admin.html**:
- **Menu & prices:** each item has an **Upload photo** button. Pick a photo from your phone or computer. It is shrunk and cropped to the tile shape automatically and goes live straight away. Use the **Crop** choice (middle / top / bottom) to decide which part of a tall photo stays in view. Items without a photo show a neat "Photo coming soon" tile. There is also a **Delete** button, and "Visible on the menu" hides an item without deleting it.
- **Gallery:** add or remove the photos in the homepage gallery (up to 9 are shown).
- Only admin accounts can upload. Anyone can view the photos.
