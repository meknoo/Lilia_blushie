-- Add optional customer-facing product reference codes.
-- Existing products remain valid with an empty code.
alter table public.products
  add column if not exists product_code text not null default '';
