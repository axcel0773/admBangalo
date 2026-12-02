-- Comissão em parcelas: parcela criada sozinha, resumo "paga" na reserva, remoção e RLS.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'dono-a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'dono-b@teste.local');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into chalets (id, name, max_guests, base_guests, base_nightly_rate)
values ('aaaaaaaa-0000-0000-0000-000000000001', 'Bangalô A', 4, 2, 300);
insert into guests (id, full_name) values ('bbbbbbbb-0000-0000-0000-000000000001', 'Maria');
select set_config('t.res', create_reservation(jsonb_build_object(
  'chalet_id', 'aaaaaaaa-0000-0000-0000-000000000001', 'main_guest_id', 'bbbbbbbb-0000-0000-0000-000000000001',
  'check_in', '2030-01-10', 'check_out', '2030-01-12', 'adults', 2, 'nightly_rate', 3000,
  'commission', jsonb_build_object('broker_name', 'Débora', 'amount', 600)))::text, true);

select is((select count(*)::int from commission_installments where reservation_id = current_setting('t.res')::uuid), 1,
  'comissão nova vira uma parcela');
select is((select due_date from commission_installments where reservation_id = current_setting('t.res')::uuid), '2030-01-10'::date,
  'parcela vence na entrada');

-- Divide em duas: 300 + 300.
delete from commission_installments where reservation_id = current_setting('t.res')::uuid;
insert into commission_installments (reservation_id, position, amount, due_date) values
  (current_setting('t.res')::uuid, 1, 300, '2029-12-01'),
  (current_setting('t.res')::uuid, 2, 300, '2030-01-10');

update commission_installments set paid_on = '2029-12-01', method = 'pix'
 where reservation_id = current_setting('t.res')::uuid and position = 1;
select is((select commission_paid_on from reservations where id = current_setting('t.res')::uuid), null,
  'meia paga: reserva continua a pagar');

update commission_installments set paid_on = '2030-01-10', method = 'cash'
 where reservation_id = current_setting('t.res')::uuid and position = 2;
select is((select commission_paid_on from reservations where id = current_setting('t.res')::uuid), '2030-01-10'::date,
  'tudo pago: reserva marcada com a data da última');
select is((select commission_method::text from reservations where id = current_setting('t.res')::uuid), 'cash',
  'forma da última parcela');

update commission_installments set paid_on = null, method = null
 where reservation_id = current_setting('t.res')::uuid and position = 2;
select is((select commission_paid_on from reservations where id = current_setting('t.res')::uuid), null,
  'desfazer uma parcela volta a reserva para a pagar');

select throws_ok($$ update commission_installments set paid_on = null, method = 'pix'
  where reservation_id = current_setting('t.res')::uuid and position = 1 $$,
  '23514', null, 'forma sem data de pagamento é recusada');

-- Outro dono não vê.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from commission_installments), 0, 'B não vê parcelas de A');
select throws_ok($$ insert into commission_installments (reservation_id, position, amount, due_date)
  values (current_setting('t.res')::uuid, 3, 10, '2030-01-10') $$, null, null, 'B não cria parcela na reserva de A');

-- Remover a comissão apaga as parcelas.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
update reservations set broker_id = null, broker_name = null, commission_amount = null, commission_paid_on = null, commission_method = null
 where id = current_setting('t.res')::uuid;
select is((select count(*)::int from commission_installments where reservation_id = current_setting('t.res')::uuid), 0,
  'sem comissão, sem parcelas');

select * from finish();
rollback;
