-- Página pública (/reservar): o visitante só lê pelas funções, sem hóspedes nem valores de reserva.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'dono-a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'dono-b@teste.local');

-- Dono A: página desligada, dois bangalôs no site, um escondido e um inativo.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
update profiles set business_name = 'Bangalôs Teste' where id = '11111111-1111-1111-1111-111111111111';
insert into site_settings (slug, whatsapp_phone, address_line, maps_query)
values ('bangalos-teste', '5573999866477', 'Rua do Mar, 1', 'Bangalôs Teste');
insert into chalets (id, name, max_guests, base_guests, base_nightly_rate, site_highlights) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Bangalô Sora', 6, 6, 550, '{Piscina}'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'Bangalô Asahi', 6, 6, 600, '{}');
insert into chalets (id, name, max_guests, base_guests, base_nightly_rate, show_on_site)
values ('aaaaaaaa-0000-0000-0000-000000000003', 'Bangalô Escondido', 4, 2, 300, false);
insert into chalets (id, name, max_guests, base_guests, base_nightly_rate, active)
values ('aaaaaaaa-0000-0000-0000-000000000004', 'Bangalô Inativo', 4, 2, 300, false);
insert into fees (name, kind, mode, amount) values ('Taxa', 'other', 'per_stay', 250);
insert into fees (name, kind, mode, amount, active) values ('Taxa velha', 'other', 'per_stay', 99, false);
insert into fees (name, kind, mode, amount, auto_apply) values ('Pet', 'other', 'per_stay', 80, false);
insert into guests (id, full_name) values ('bbbbbbbb-0000-0000-0000-000000000001', 'Hóspede Teste');
insert into reservations (chalet_id, main_guest_id, check_in, check_out, adults, nightly_rate) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '2030-01-10', '2030-01-13', 2, 550);
insert into reservations (chalet_id, main_guest_id, check_in, check_out, adults, nightly_rate, status) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '2030-02-10', '2030-02-13', 2, 550, 'cancelled');
insert into chalet_ical_sources (id, chalet_id, label, url)
values ('eeeeeeee-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002', 'Airbnb', 'https://www.airbnb.com/calendar/ical/1.ics');
insert into chalet_blocks (chalet_id, starts_on, ends_on, reason, source, ical_source_id, external_uid)
values ('aaaaaaaa-0000-0000-0000-000000000002', '2030-01-20', '2030-01-22', 'Airbnb', 'ical', 'eeeeeeee-0000-0000-0000-000000000001', 'x@airbnb');
insert into chalet_blocks (chalet_id, starts_on, ends_on, reason)
values ('aaaaaaaa-0000-0000-0000-000000000003', '2030-01-20', '2030-01-22', 'Pintura');
insert into site_photos (path, chalet_id, alt, is_hero)
values ('11111111-1111-1111-1111-111111111111/capa.jpg', null, 'Piscina com o mar ao fundo', true);

-- 6) Só uma capa por dono.
select throws_ok(
  $$insert into site_photos (path, alt, is_hero) values ('11111111-1111-1111-1111-111111111111/outra.jpg', 'Outra capa', true)$$,
  '23505', null, 'uma segunda capa do mesmo dono falha');
select throws_ok(
  $$insert into site_photos (path, alt) values ('22222222-2222-2222-2222-222222222222/x.jpg', 'Pasta de outro dono')$$,
  '23514', null, 'foto precisa estar na pasta do dono');

-- 7) Slug e WhatsApp inválidos.
select throws_ok($$update site_settings set slug = 'A B'$$, '23514', null, 'slug inválido falha');
select throws_ok($$update site_settings set whatsapp_phone = '73999'$$, '23514', null, 'WhatsApp inválido falha');

-- 2) Prévia da dona com a página desligada.
select isnt(public_site('bangalos-teste', true), null, 'dona vê a prévia com a página desligada');
select is(public_site('bangalos-teste'), null, 'sem prévia, página desligada não aparece nem para a dona');

-- Dono B: bangalô próprio com uma reserva; a prévia de A não abre para ele.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is(public_site('bangalos-teste', true), null, 'outro usuário com prévia recebe null');
select is((select count(*)::int from site_settings), 0, 'B não vê a configuração de A');
select throws_ok(
  $$insert into site_photos (path, chalet_id, alt) values ('22222222-2222-2222-2222-222222222222/x.jpg', 'aaaaaaaa-0000-0000-0000-000000000001', 'Bangalô alheio')$$,
  '23503', null, 'foto não aponta para bangalô de outro dono');

-- 1) Visitante sem login não lê nenhuma tabela.
reset role;
set local role anon;
select throws_ok($$select * from site_settings$$, '42501', null, 'anon não lê site_settings');
select throws_ok($$select * from site_photos$$, '42501', null, 'anon não lê site_photos');
select throws_ok($$select * from chalets$$, '42501', null, 'anon não lê chalets');
select throws_ok($$select * from reservations$$, '42501', null, 'anon não lê reservations');
select throws_ok($$select * from chalet_blocks$$, '42501', null, 'anon não lê chalet_blocks');
select is(public_site('bangalos-teste', true), null, 'anon com prévia e página desligada recebe null');

-- Liga a página.
reset role;
update site_settings set enabled = true where slug = 'bangalos-teste';
set local role anon;

-- 3) Só bangalôs ativos e no site; só taxas ativas e automáticas.
select is(
  (select array_agg(c->>'name' order by c->>'name') from jsonb_array_elements(public_site('bangalos-teste')->'chalets') c),
  array['Bangalô Asahi', 'Bangalô Sora'], 'só bangalôs ativos e marcados para o site');
select is(
  (select array_agg(f->>'name') from jsonb_array_elements(public_site('bangalos-teste')->'fees') f),
  array['Taxa'], 'só taxas ativas e automáticas');
select is(public_site('bangalos-teste')->>'business_name', 'Bangalôs Teste', 'traz o nome do negócio');

-- 5) Nada do hóspede no retorno.
select is(position('Hóspede Teste' in public_site('bangalos-teste')::text), 0, 'o JSON não tem o nome do hóspede');

-- 4) Datas ocupadas: reserva ativa e bloqueio iCal; sem cancelada nem bangalô escondido.
select set_eq(
  $$select chalet_id::text, starts_on::text, ends_on::text from public_site_busy('bangalos-teste', '2030-01-01', '2030-03-01')$$,
  $$values ('aaaaaaaa-0000-0000-0000-000000000001', '2030-01-10', '2030-01-13'),
           ('aaaaaaaa-0000-0000-0000-000000000002', '2030-01-20', '2030-01-22')$$,
  'reserva ativa e bloqueio importado; sem cancelada nem bangalô fora do site');
select is((select count(*)::int from public_site_busy('bangalos-teste', '2030-01-01', '2031-03-01')), 0,
  'intervalo maior que 400 dias volta vazio');
select is((select count(*)::int from public_site_busy('nao-existe', '2030-01-01', '2030-03-01')), 0,
  'slug inexistente volta vazio');

select * from finish();
rollback;
