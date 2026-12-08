-- Replace the old Unavailable status with Pre-order.
-- Existing Unavailable items are carried over as Out of stock.

update public.products
set stock_status = 'out'
where stock_status = 'unavailable';

alter table public.products
  drop constraint if exists products_stock_status_check;

alter table public.products
  add constraint products_stock_status_check
  check (stock_status in ('available', 'out', 'preorder'));
