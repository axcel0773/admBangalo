-- Trocar o responsável da reserva: existente ou novo, manter ou tirar o anterior, RLS.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'dono-a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'dono-b@teste.local');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into chalets (id, name, max_guests, base_guests, base_nightly_rate)
values ('aaaaaaaa-0000-0000-0000-000000000001', 'Bangalô A', 4, 2, 350);
insert into guests (id, full_name, document) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Dilma', '111'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'Carlos', '222');

select set_config('t.res', create_reservation(jsonb_build_object(
  'chalet_id', 'aaaaaaaa-0000-0000-0000-000000000001', 'main_guest_id', 'bbbbbbbb-0000-0000-0000-000000000001',
  'check_in', '2030-01-10', 'check_out', '2030-01-12', 'adults', 2, 'nightly_rate', 600))::text, true);
insert into payments (reservation_id, kind, method, amount, paid_at)
values (current_setting('t.res')::uuid, 'deposit', 'pix', 300, '2029-12-01');

-- 1. Pessoa nova, tirando a anterior.
select lives_ok($$ select change_main_guest(current_setting('t.res')::uuid, null,
  jsonb_build_object('full_name', ' Zelicássio ', 'phone', '(11) 98888-2222'), false) $$, 'troca para pessoa nova');
select is((select g.full_name from reservations r join guests g on g.id = r.main_guest_id
  where r.id = current_setting('t.res')::uuid), 'Zelicássio', 'reserva aponta para o novo responsável');
select is((select count(*)::int from reservation_guests where reservation_id = current_setting('t.res')::uuid), 1,
  'anterior saiu da lista');
select is((select full_name from reservation_guests where reservation_id = current_setting('t.res')::uuid and is_main),
  'Zelicássio', 'novo responsável na lista');
select is((select count(*)::int from guests where full_name = 'Dilma'), 1, 'cadastro da Dilma continua');
select is((select count(*)::int from payments where reservation_id = current_setting('t.res')::uuid), 1, 'pagamento continua');

-- 2. Existente, mantendo o anterior como acompanhante.
select lives_ok($$ select change_main_guest(current_setting('t.res')::uuid, 'bbbbbbbb-0000-0000-0000-000000000002', null, true) $$,
  'troca para pessoa cadastrada mantendo a anterior');
select is((select count(*)::int from reservation_guests where reservation_id = current_setting('t.res')::uuid), 2,
  'anterior ficou como acompanhante');
select is((select full_name from reservation_guests where reservation_id = current_setting('t.res')::uuid and is_main),
  'Carlos', 'Carlos é o responsável');

-- 3. Voltar para quem já está na lista (promove, não duplica).
select lives_ok($$ select change_main_guest(current_setting('t.res')::uuid,
  (select guest_id from reservation_guests where reservation_id = current_setting('t.res')::uuid and not is_main), null, true) $$,
  'promove o acompanhante');
select is((select count(*)::int from reservation_guests where reservation_id = current_setting('t.res')::uuid), 2,
  'sem duplicar');

-- 4. Nome vazio.
select throws_ok($$ select change_main_guest(current_setting('t.res')::uuid, null, jsonb_build_object('full_name', ' '), false) $$,
  '23514', null, 'nome obrigatório');

-- 5. Outro dono não troca.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select throws_ok($$ select change_main_guest(current_setting('t.res')::uuid, null, jsonb_build_object('full_name', 'Intruso'), false) $$,
  'P0002', null, 'B não troca reserva de A');

select * from finish();
rollback;
