-- Add collection browsing and optional crossed-out original prices.
-- Run once in Supabase SQL Editor; existing products and selling prices are preserved.
alter table public.products
  add column if not exists collection text not null default '';

alter table public.products
  add column if not exists compare_at_price numeric(10,2)
  check (compare_at_price is null or compare_at_price >= 0);
