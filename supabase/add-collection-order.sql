-- Add persistent ordering for collection tiles and collection filters.
-- Run once in Supabase SQL Editor for an existing menu database.

alter table public.menu_collection_images
  add column if not exists display_order integer not null default 0;
