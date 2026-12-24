-- Tima's BAKES: photo uploads from the admin page
-- Run ONCE in Supabase > SQL Editor. It only ADDS new things, so it is safe to run at any time and safe to re-run.
-- (Needs supabase/schema.sql to have been run first: it uses the is_admin() function.)

-- 1) A storage bucket for menu and gallery photos: anyone can VIEW them, only admins can add/change/remove
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-photos', 'site-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "admin adds site photos" on storage.objects;
create policy "admin adds site photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-photos' and is_admin());
drop policy if exists "admin changes site photos" on storage.objects;
create policy "admin changes site photos" on storage.objects for update to authenticated
  using (bucket_id = 'site-photos' and is_admin()) with check (bucket_id = 'site-photos' and is_admin());
drop policy if exists "admin removes site photos" on storage.objects;
create policy "admin removes site photos" on storage.objects for delete to authenticated
  using (bucket_id = 'site-photos' and is_admin());

-- 2) The homepage gallery
create table if not exists gallery_photos (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  sort int not null default 0,
  created_at timestamptz default now()
);
alter table gallery_photos enable row level security;
drop policy if exists "gallery is public" on gallery_photos;
create policy "gallery is public" on gallery_photos for select using (true);
drop policy if exists "admin manages gallery" on gallery_photos;
create policy "admin manages gallery" on gallery_photos for all using (is_admin()) with check (is_admin());
grant select on gallery_photos to anon, authenticated;
