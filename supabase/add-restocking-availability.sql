-- Allow Restocking Soon in existing product catalogs.
-- Run once in the Supabase SQL Editor before selecting this status.
alter table public.products
  drop constraint if exists products_stock_status_check;

alter table public.products
  add constraint products_stock_status_check
  check (stock_status in ('available', 'out', 'preorder', 'restocking'));
