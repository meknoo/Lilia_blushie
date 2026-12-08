-- Add extra photos for product detail galleries without changing product data.
-- Run once in Supabase SQL Editor for an existing menu database.

create table if not exists public.product_gallery_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  image_url text not null,
  storage_path text not null default '',
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists product_gallery_images_order_idx
  on public.product_gallery_images(product_id, display_order, created_at);

alter table public.product_gallery_images enable row level security;

drop policy if exists "Anyone can view product gallery photos" on public.product_gallery_images;
create policy "Anyone can view product gallery photos"
  on public.product_gallery_images for select to anon, authenticated using (true);

drop policy if exists "Menu admins can add product gallery photos" on public.product_gallery_images;
create policy "Menu admins can add product gallery photos"
  on public.product_gallery_images for insert to authenticated
  with check (public.is_menu_admin());

drop policy if exists "Menu admins can edit product gallery photos" on public.product_gallery_images;
create policy "Menu admins can edit product gallery photos"
  on public.product_gallery_images for update to authenticated
  using (public.is_menu_admin()) with check (public.is_menu_admin());

drop policy if exists "Menu admins can remove product gallery photos" on public.product_gallery_images;
create policy "Menu admins can remove product gallery photos"
  on public.product_gallery_images for delete to authenticated
  using (public.is_menu_admin());

grant select on public.product_gallery_images to anon, authenticated;
grant insert, update, delete on public.product_gallery_images to authenticated;
