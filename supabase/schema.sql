-- Tima's BAKES: Supabase schema (Phase 2)
-- Run this whole file once in Supabase > SQL Editor > New query > Run.
-- Safe to re-run.

-- ---------- Tables ----------
create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  phone text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,                       -- human-friendly reference, e.g. TB-4F9K2A
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  items jsonb not null,
  subtotal int not null, fee int not null, total int not null,   -- TZS
  fulfilment text not null check (fulfilment in ('delivery','pickup')),
  address text,
  delivery_date date not null,
  time_window text not null,
  notes text,
  contact jsonb not null,
  payment_method text not null,                    -- display label, e.g. 'Mobile money (M-Pesa (Vodacom))'
  payment_status text not null,                    -- paid | awaiting_transfer | transfer_reported | pay_on_delivery | pay_on_pickup
  status smallint not null default 0 check (status between 0 and 4),   -- tracking stage 0..4
  created_at timestamptz default now()
);
create index if not exists orders_user_idx on orders (user_id, created_at desc);

-- ---------- Helpers ----------
create or replace function is_admin() returns boolean
language sql security definer set search_path = public stable
as $$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

-- Create a profile automatically when someone signs up
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public
as $$ begin
  insert into profiles (id, full_name, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.raw_user_meta_data->>'phone')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Lets a customer tell the bakery "I've made the bank transfer" (they cannot update orders directly)
create or replace function report_transfer(order_code text) returns void
language sql security definer set search_path = public
as $$
  update orders set payment_status = 'transfer_reported'
  where code = order_code and user_id = auth.uid() and payment_status = 'awaiting_transfer';
$$;
revoke all on function report_transfer(text) from public;
grant execute on function report_transfer(text) to authenticated;

-- ---------- Row Level Security ----------
alter table profiles enable row level security;
alter table orders enable row level security;

drop policy if exists "read own profile" on profiles;
create policy "read own profile" on profiles for select using (id = auth.uid() or is_admin());

drop policy if exists "read own orders" on orders;
create policy "read own orders" on orders for select using (user_id = auth.uid() or is_admin());

drop policy if exists "create own orders" on orders;
create policy "create own orders" on orders for insert with check (user_id = auth.uid() and status = 0);

drop policy if exists "admin updates orders" on orders;
create policy "admin updates orders" on orders for update using (is_admin()) with check (is_admin());

-- ---------- Realtime (live tracking) ----------
do $$ begin
  alter publication supabase_realtime add table orders;
exception when duplicate_object then null; end $$;

-- ---------- Make YOURSELF the admin (run after you have signed up & confirmed your email) ----------
-- update profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR_EMAIL_HERE');
