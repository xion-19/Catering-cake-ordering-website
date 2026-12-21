-- Tima's BAKES: Phase 3 database changes (server-side pricing, menu manager, reviews, payment fields)
-- Run ONCE in Supabase > SQL Editor, AFTER supabase/schema.sql. Safe to re-run.

-- ==================== Catalogue & settings (prices live on the server) ====================
create table if not exists products (
  id int primary key,
  name text not null,
  category text not null check (category in ('cakes','pastries','platters')),
  price int not null check (price >= 0),               -- TZS
  servings text not null default '',
  image text not null default '',
  description text not null default '',
  active boolean not null default true,
  sort int not null default 0
);
create table if not exists custom_sizes (
  id int primary key,
  label text not null,
  price int not null check (price >= 0),                -- TZS, "from" price
  active boolean not null default true,
  sort int not null default 0
);
create table if not exists settings (
  key text primary key,
  value int not null
);

insert into products (id, name, category, price, servings, image, description, sort) values
 (1,'Raspberry Opera Ganache Cake','cakes',195000,'Serves 8-10','https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&q=80&w=600','Layers of almond sponge soaked in coffee syrup, French buttercream, dark chocolate ganache, and fresh raspberry puree.',1),
 (2,'Golden Vanilla Bean Wedding Tier','cakes',410000,'Serves 20-25','https://images.unsplash.com/photo-1535141192574-5d4897c13136?auto=format&fit=crop&q=80&w=600','Signature Madagascar vanilla bean chiffon cake with silky Swiss meringue buttercream and edible 24k gold leaf details.',2),
 (3,'Artisan French Macaron Tower','pastries',240000,'36 pieces','https://images.unsplash.com/photo-1569864358642-9d1684040f43?auto=format&fit=crop&q=80&w=600','Assorted gourmet macarons including Pistachio, Salted Caramel, Passionfruit, Dark Chocolate, and Rose Petal.',3),
 (4,'Belgian Chocolate Truffle Tarts','pastries',135000,'Box of 12 mini tarts','https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&q=80&w=600','Buttery sweet pastry crust filled with silky single-origin dark chocolate ganache and sea salt flakes.',4),
 (5,'Corporate Catering Dessert Platter','platters',325000,'Serves 15-20 guests','https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&q=80&w=600','An exquisite assortment of mini fruit tarts, eclairs, opera slices, lemon meringue bites, and chocolate truffles.',5),
 (6,'Matcha Yuzu Chiffon Gateau','cakes',180000,'Serves 8-10','https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?auto=format&fit=crop&q=80&w=600','Uji ceremonial grade matcha sponge infused with bright citrus yuzu cream and white chocolate pearls.',6)
on conflict (id) do nothing;

insert into custom_sizes (id, label, price, sort) values
 (1,'Small gathering (10-15 guests)',215000,1),
 (2,'Medium celebration (20-30 guests)',350000,2),
 (3,'Large party (40-60 guests)',625000,3),
 (4,'Grand event / wedding (75+ guests)',950000,4),
 (5,'Assorted pastry catering platter',300000,5)
on conflict (id) do nothing;

insert into settings (key, value) values
 ('delivery_fee', 35000), ('free_delivery_over', 400000), ('custom_lead_days', 3), ('normal_lead_days', 1)
on conflict (key) do nothing;

alter table products enable row level security;
alter table custom_sizes enable row level security;
alter table settings enable row level security;

drop policy if exists "menu is public" on products;
create policy "menu is public" on products for select using (active);
drop policy if exists "admin manages products" on products;
create policy "admin manages products" on products for all using (is_admin()) with check (is_admin());

drop policy if exists "sizes are public" on custom_sizes;
create policy "sizes are public" on custom_sizes for select using (active);
drop policy if exists "admin manages sizes" on custom_sizes;
create policy "admin manages sizes" on custom_sizes for all using (is_admin()) with check (is_admin());

drop policy if exists "settings are public" on settings;
create policy "settings are public" on settings for select using (true);
drop policy if exists "admin manages settings" on settings;
create policy "admin manages settings" on settings for all using (is_admin()) with check (is_admin());

grant select on products, custom_sizes, settings to anon, authenticated;

-- ==================== Payment fields on orders ====================
alter table orders add column if not exists payment_ref text;      -- Flutterwave transaction id / reference
alter table orders add column if not exists paid_at timestamptz;
-- payment_status values: pending_payment | paid | awaiting_transfer | transfer_reported | pay_on_delivery | pay_on_pickup

-- ==================== place_order(): the server prices every order ====================
-- The browser sends WHAT was ordered (product ids, quantities, custom size ids). Prices, delivery fee,
-- totals, payment label and status are all decided here and cannot be tampered with from the browser.
create or replace function place_order(
  p_items jsonb, p_fulfilment text, p_address text, p_date date, p_time text,
  p_notes text, p_contact jsonb, p_method text, p_network text default null
) returns orders
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_qty int;
  v_p products;
  v_s custom_sizes;
  v_lines jsonb := '[]'::jsonb;
  v_sub int := 0;
  v_fee int := 0;
  v_has_custom boolean := false;
  v_desc text;
  v_occ text;
  v_free int;
  v_fee_setting int;
  v_lead int;
  v_today date := (now() at time zone 'Africa/Dar_es_Salaam')::date;
  v_label text;
  v_pstatus text;
  v_contact jsonb;
  v_code text;
  v_row orders;
  v_try int := 0;
begin
  if v_uid is null then raise exception 'Please sign in to place an order.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'Your cart is empty or invalid.'; end if;
  if p_fulfilment not in ('delivery','pickup') then raise exception 'Invalid delivery option.'; end if;
  if p_fulfilment = 'delivery' and length(trim(coalesce(p_address,''))) < 8 then
    raise exception 'Please enter your full delivery address.'; end if;
  if length(coalesce(p_time,'')) < 3 or length(p_time) > 60 then raise exception 'Please choose a time window.'; end if;

  v_contact := jsonb_build_object(
    'name',  left(trim(coalesce(p_contact->>'name','')), 100),
    'phone', left(trim(coalesce(p_contact->>'phone','')), 30),
    'email', left(trim(coalesce(p_contact->>'email','')), 120));
  if length(v_contact->>'name') < 2 then raise exception 'Please enter your name.'; end if;
  if length(regexp_replace(v_contact->>'phone', '\D', '', 'g')) < 9 then raise exception 'Please enter a valid phone number.'; end if;
  if (v_contact->>'email') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please enter a valid email.'; end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) <> 'object' then raise exception 'Invalid item.'; end if;
    v_qty := coalesce(nullif(v_item->>'qty','')::int, 1);
    if v_item->>'type' = 'product' then
      if v_qty < 1 or v_qty > 99 then raise exception 'Invalid quantity.'; end if;
      select * into v_p from products where id = nullif(v_item->>'id','')::int and active;
      if not found then raise exception 'An item in your cart is no longer available. Please review your cart.'; end if;
      v_lines := v_lines || jsonb_build_array(jsonb_build_object(
        'key', 'p' || v_p.id, 'type', 'product', 'id', v_p.id, 'name', v_p.name,
        'price', v_p.price, 'qty', v_qty, 'note', v_p.servings, 'image', v_p.image));
      v_sub := v_sub + v_p.price * v_qty;
    elsif v_item->>'type' = 'custom' then
      select * into v_s from custom_sizes where id = nullif(v_item->>'sizeId','')::int and active;
      if not found then raise exception 'A custom order size is no longer available. Please review your cart.'; end if;
      v_desc := left(trim(coalesce(v_item->>'description','')), 1000);
      if length(v_desc) < 15 then raise exception 'Please describe your custom order in a little more detail.'; end if;
      v_occ := left(trim(coalesce(nullif(v_item->>'occasion',''), 'Custom')), 60);
      v_lines := v_lines || jsonb_build_array(jsonb_build_object(
        'key', 'c' || md5(random()::text), 'type', 'custom', 'name', 'Custom order: ' || v_occ,
        'price', v_s.price, 'qty', 1, 'note', v_s.label, 'description', v_desc));
      v_sub := v_sub + v_s.price;
      v_has_custom := true;
    else
      raise exception 'Invalid item.';
    end if;
  end loop;

  select value into v_lead from settings where key = case when v_has_custom then 'custom_lead_days' else 'normal_lead_days' end;
  v_lead := coalesce(v_lead, case when v_has_custom then 3 else 1 end);
  if p_date is null or p_date < v_today + v_lead then
    raise exception 'Please choose a date at least % day(s) from today.', v_lead; end if;

  if p_fulfilment = 'delivery' then
    select value into v_fee_setting from settings where key = 'delivery_fee';
    select value into v_free from settings where key = 'free_delivery_over';
    if v_sub < coalesce(v_free, 400000) then v_fee := coalesce(v_fee_setting, 35000); end if;
  end if;

  if p_method = 'card' then v_label := 'Card'; v_pstatus := 'pending_payment';
  elsif p_method = 'mobile' then
    v_label := 'Mobile money' || case when coalesce(p_network,'') <> '' then ' (' || left(p_network, 40) || ')' else '' end;
    v_pstatus := 'pending_payment';
  elsif p_method = 'bank' then v_label := 'Bank transfer'; v_pstatus := 'awaiting_transfer';
  elsif p_method = 'cod' then
    v_label := case when p_fulfilment = 'delivery' then 'Pay on delivery' else 'Pay on pickup' end;
    v_pstatus := case when p_fulfilment = 'delivery' then 'pay_on_delivery' else 'pay_on_pickup' end;
  else raise exception 'Invalid payment method.'; end if;

  loop
    v_try := v_try + 1;
    v_code := 'TB-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    begin
      insert into orders (code, user_id, items, subtotal, fee, total, fulfilment, address, delivery_date, time_window,
                          notes, contact, payment_method, payment_status, status)
      values (v_code, v_uid, v_lines, v_sub, v_fee, v_sub + v_fee, p_fulfilment,
              case when p_fulfilment = 'delivery' then left(trim(p_address), 300) end, p_date, left(p_time, 60),
              nullif(left(trim(coalesce(p_notes,'')), 300), ''), v_contact, v_label, v_pstatus, 0)
      returning * into v_row;
      exit;
    exception when unique_violation then
      if v_try >= 5 then raise exception 'Could not create an order reference. Please try again.'; end if;
    end;
  end loop;
  return v_row;
end $$;

revoke all on function place_order(jsonb, text, text, date, text, text, jsonb, text, text) from public;
grant execute on function place_order(jsonb, text, text, date, text, text, jsonb, text, text) to authenticated;

-- Customers can no longer insert orders directly: everything goes through place_order()
drop policy if exists "create own orders" on orders;
revoke insert on orders from anon, authenticated;

-- ==================== Customer reviews (shown on the landing page once approved) ====================
create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) between 10 and 600),
  approved boolean not null default false,
  created_at timestamptz default now()
);
alter table reviews enable row level security;

drop policy if exists "approved reviews are public" on reviews;
create policy "approved reviews are public" on reviews for select using (approved);
drop policy if exists "read own reviews" on reviews;
create policy "read own reviews" on reviews for select using (user_id = auth.uid());
drop policy if exists "review own delivered orders" on reviews;
create policy "review own delivered orders" on reviews for insert to authenticated
  with check (
    user_id = auth.uid() and approved = false and
    exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid() and o.status = 4
            and o.payment_status in ('paid','pay_on_delivery','pay_on_pickup'))
  );
drop policy if exists "admin manages reviews" on reviews;
create policy "admin manages reviews" on reviews for all using (is_admin()) with check (is_admin());

grant select on reviews to anon, authenticated;
grant insert on reviews to authenticated;
