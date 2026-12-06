-- Add optional collection cover photos without changing existing products.
-- Run once in Supabase SQL Editor for an existing menu database.

create table if not exists public.menu_collection_images (
  collection_name text primary key,
  image_url text not null default '',
  storage_path text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.menu_collection_images enable row level security;

drop policy if exists "Anyone can view collection photos" on public.menu_collection_images;
create policy "Anyone can view collection photos"
  on public.menu_collection_images for select to anon, authenticated using (true);

drop policy if exists "Menu admins can add collection photos" on public.menu_collection_images;
create policy "Menu admins can add collection photos"
  on public.menu_collection_images for insert to authenticated
  with check (public.is_menu_admin());

drop policy if exists "Menu admins can edit collection photos" on public.menu_collection_images;
create policy "Menu admins can edit collection photos"
  on public.menu_collection_images for update to authenticated
  using (public.is_menu_admin()) with check (public.is_menu_admin());

drop policy if exists "Menu admins can remove collection photos" on public.menu_collection_images;
create policy "Menu admins can remove collection photos"
  on public.menu_collection_images for delete to authenticated
  using (public.is_menu_admin());

grant select on public.menu_collection_images to anon, authenticated;
grant insert, update, delete on public.menu_collection_images to authenticated;
