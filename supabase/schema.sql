-- Digital Menu database setup for Supabase.
-- Run this entire file in Supabase Dashboard > SQL Editor > New query.

create table if not exists public.menu_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  product_code text not null default '',
  category text not null default 'Products',
  collection text not null default '',
  description text not null default '',
  price numeric(10,2) not null default 0 check (price >= 0),
  compare_at_price numeric(10,2) check (compare_at_price is null or compare_at_price >= 0),
  image_url text not null default '',
  stock_status text not null default 'available' check (stock_status in ('available','out','preorder','restocking')),
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.menu_collection_images (
  collection_name text primary key,
  image_url text not null default '',
  storage_path text not null default '',
  display_order integer not null default 0,
  updated_at timestamptz not null default now()
);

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

-- Safe for projects created before collection and sale-price fields were added.
alter table public.products add column if not exists collection text not null default '';
alter table public.products add column if not exists compare_at_price numeric(10,2) check (compare_at_price is null or compare_at_price >= 0);
alter table public.products add column if not exists product_code text not null default '';

create or replace function public.is_menu_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.menu_admins where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_menu_admin() from public;
grant execute on function public.is_menu_admin() to anon, authenticated;

create or replace function public.set_product_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at
before update on public.products
for each row execute function public.set_product_updated_at();

alter table public.products enable row level security;
alter table public.menu_admins enable row level security;
alter table public.menu_collection_images enable row level security;
alter table public.product_gallery_images enable row level security;

drop policy if exists "Anyone can view menu products" on public.products;
create policy "Anyone can view menu products"
  on public.products for select to anon, authenticated using (true);

drop policy if exists "Menu admins can add products" on public.products;
create policy "Menu admins can add products"
  on public.products for insert to authenticated
  with check (public.is_menu_admin());

drop policy if exists "Menu admins can edit products" on public.products;
create policy "Menu admins can edit products"
  on public.products for update to authenticated
  using (public.is_menu_admin()) with check (public.is_menu_admin());

drop policy if exists "Menu admins can remove products" on public.products;
create policy "Menu admins can remove products"
  on public.products for delete to authenticated using (public.is_menu_admin());

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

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

-- Public menu photos; only signed-in menu admins can upload, replace, or remove them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can view product photos" on storage.objects;
create policy "Anyone can view product photos"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists "Menu admins can upload product photos" on storage.objects;
create policy "Menu admins can upload product photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_menu_admin());

drop policy if exists "Menu admins can update product photos" on storage.objects;
create policy "Menu admins can update product photos"
  on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_menu_admin())
  with check (bucket_id = 'product-images' and public.is_menu_admin());

drop policy if exists "Menu admins can remove product photos" on storage.objects;
create policy "Menu admins can remove product photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_menu_admin());
