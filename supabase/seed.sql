-- =====================================================================
-- APF – KCFA 2026 starter data
-- Run AFTER both migrations. Safe to re-run.
--
-- Everything below comes from material supplied by the organisers:
--   * the two payment accounts and the account rule, and
--   * the seven official KCFA 2026 nominee posters (brand names, photos).
--
-- Nothing is invented. Categories, biographies, personal names and
-- competition dates were NOT supplied, so they are left empty; the website
-- shows clearly labelled placeholders until an administrator fills them in.
-- Every nominee starts with 0 votes. Votes are only ever added by approving
-- a verified payment.
-- =====================================================================

-- Payment accounts ------------------------------------------------------
--   * OPay (default)  – used by every nominee without an explicit assignment
--   * Moniepoint      – assigned ONLY to StrongXMedia
insert into public.payment_accounts (id, label, bank_name, account_number, account_name, is_default, is_active, notes)
values
  ('a1f0c2d4-0000-4000-8000-000000000001', 'OPay – Default account', 'OPay', '8111234190',
   'Omale Armstrong O.', true, true, 'Default account for every nominee without a specific assignment.'),
  ('a1f0c2d4-0000-4000-8000-000000000002', 'Moniepoint – StrongXMedia', 'Moniepoint', '9114644158',
   'Solomon Ojonugwa David', false, true, 'Exclusive account for StrongXMedia. Never shown for any other nominee.')
on conflict (id) do update
  set label = excluded.label,
      bank_name = excluded.bank_name,
      account_number = excluded.account_number,
      account_name = excluded.account_name,
      notes = excluded.notes;

-- Nominees (brand names exactly as printed on the posters) ----------------
-- sort_order is alphabetical so no nominee is favoured by position.
insert into public.contestants
  (id, slug, name, photo_url, poster_url, payment_account_id, is_active, is_featured, sort_order)
values
  ('d7b3f9e2-0000-4000-8000-000000000003', 'davids-frame-hub',   'David''s Frame Hub',  '/nominees/davids-frame-hub.jpg',   '/posters/davids-frame-hub.jpg',   null, true, false, 1),
  ('d7b3f9e2-0000-4000-8000-000000000005', 'faves-frame-world',  'Fave''s Frame World', '/nominees/faves-frame-world.jpg',  '/posters/faves-frame-world.jpg',  null, true, false, 2),
  ('d7b3f9e2-0000-4000-8000-000000000002', 'favesimagery',       'FavesImagery',        '/nominees/favesimagery.jpg',       '/posters/favesimagery.jpg',       null, true, false, 3),
  ('d7b3f9e2-0000-4000-8000-000000000001', 'marys-framework',    'Mary''s Framework',   '/nominees/marys-framework.jpg',    '/posters/marys-framework.jpg',    null, true, false, 4),
  ('d7b3f9e2-0000-4000-8000-000000000007', 'meelah-frame-world', 'Meelah Frame World',  '/nominees/meelah-frame-world.jpg', '/posters/meelah-frame-world.jpg', null, true, false, 5),
  ('d7b3f9e2-0000-4000-8000-000000000006', 'sanky-photo',        'Sanky Photo',         '/nominees/sanky-photo.jpg',        '/posters/sanky-photo.jpg',        null, true, false, 6),
  ('d7b3f9e2-0000-4000-8000-000000000004', 'strongxmedia',       'StrongXMedia',        '/nominees/strongxmedia.jpg',       '/posters/strongxmedia.jpg',
   'a1f0c2d4-0000-4000-8000-000000000002', true, false, 7)
on conflict (id) do update
  set poster_url = coalesce(public.contestants.poster_url, excluded.poster_url);

-- StrongXMedia → Moniepoint must hold even if the row already existed.
update public.contestants
   set payment_account_id = 'a1f0c2d4-0000-4000-8000-000000000002'
 where slug = 'strongxmedia'
   and payment_account_id is distinct from 'a1f0c2d4-0000-4000-8000-000000000002';

-- ---------------------------------------------------------------------
-- Clean-up for databases created with the FIRST version of this seed,
-- which added two categories and template descriptions that the
-- organisers never supplied. Only untouched seed text is removed;
-- anything an administrator has edited is left alone.
-- ---------------------------------------------------------------------
update public.contestants
   set short_description = null
 where short_description in (
         'Official KCFA 2026 nominee — Frame Brand of the Year.',
         'Official KCFA 2026 nominee — Photography & Media Brand of the Year.');

update public.contestants
   set bio = null
 where bio = name || ' is an official nominee for KCFA – Kogi Creative Frame Award 2026. Show your support by voting for this brand.';

update public.contestants c
   set category_id = null
  from public.categories cat
 where c.category_id = cat.id
   and cat.id in ('c4a7e0b1-0000-4000-8000-000000000001', 'c4a7e0b1-0000-4000-8000-000000000002')
   and cat.name in ('Frame Brand of the Year', 'Photography & Media Brand of the Year')
   and cat.updated_at = cat.created_at;

delete from public.categories cat
 where cat.id in ('c4a7e0b1-0000-4000-8000-000000000001', 'c4a7e0b1-0000-4000-8000-000000000002')
   and cat.name in ('Frame Brand of the Year', 'Photography & Media Brand of the Year')
   and cat.updated_at = cat.created_at
   and not exists (select 1 from public.contestants c where c.category_id = cat.id);
