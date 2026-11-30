-- Corretores: telefone guardado, reaproveitado pelo nome, RLS, consistência de dono e create_reservation.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'dono-a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'dono-b@teste.local');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
insert into chalets (id, name, max_guests, base_guests, base_nightly_rate)
values ('aaaaaaaa-0000-0000-0000-000000000001', 'Bangalô A', 4, 2, 350);
insert into guests (id, full_name) values ('bbbbbbbb-0000-0000-0000-000000000001', 'Maria');

-- Primeira reserva cria o corretor com telefone.
select lives_ok($$ select create_reservation(jsonb_build_object(
  'chalet_id', 'aaaaaaaa-0000-0000-0000-000000000001', 'main_guest_id', 'bbbbbbbb-0000-0000-0000-000000000001',
  'check_in', '2030-01-10', 'check_out', '2030-01-12', 'adults', 2, 'nightly_rate', 600,
  'commission', jsonb_build_object('broker_name', 'Débora', 'broker_phone', '(73) 99812-3456', 'amount', 300))) $$,
  'create_reservation aceita corretor com telefone');
select is((select count(*)::int from brokers where phone = '(73) 99812-3456'), 1, 'corretor criado com telefone');
select is((select count(*)::int from reservations r join brokers b on b.id = r.broker_id
  where r.check_in = '2030-01-10' and b.name = 'Débora'), 1, 'reserva aponta para o corretor');
select is((select status::text from reservations where check_in = '2030-01-10'), 'confirmed', 'reserva continua confirmada');

-- Segunda reserva, outro caso de maiúsculas e sem telefone: reaproveita e mantém o telefone.
select lives_ok($$ select create_reservation(jsonb_build_object(
  'chalet_id', 'aaaaaaaa-0000-0000-0000-000000000001', 'main_guest_id', 'bbbbbbbb-0000-0000-0000-000000000001',
  'check_in', '2030-02-10', 'check_out', '2030-02-12', 'adults', 2, 'nightly_rate', 600,
  'commission', jsonb_build_object('broker_name', 'débora', 'amount', 100))) $$, 'segunda reserva com o mesmo corretor');
select is((select count(*)::int from brokers), 1, 'não cria outro corretor');
select is((select phone from brokers), '(73) 99812-3456', 'telefone continua');

-- Telefone novo atualiza.
select lives_ok($$ select create_reservation(jsonb_build_object(
  'chalet_id', 'aaaaaaaa-0000-0000-0000-000000000001', 'main_guest_id', 'bbbbbbbb-0000-0000-0000-000000000001',
  'check_in', '2030-03-10', 'check_out', '2030-03-12', 'adults', 2, 'nightly_rate', 600,
  'commission', jsonb_build_object('broker_name', 'Débora', 'broker_phone', '(73) 98888-7777', 'amount', 100))) $$,
  'terceira reserva com telefone novo');
select is((select phone from brokers), '(73) 98888-7777', 'telefone atualizado');

-- Telefone curto demais.
select throws_ok($$ insert into brokers (name, phone) values ('Curto', '123') $$, '23514', null, 'telefone com menos de 10 dígitos');

-- Dono B não vê o corretor de A, nem aponta para ele.
select set_config('t.broker_a', (select id::text from brokers), true);
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from brokers), 0, 'B não vê corretor de A');
insert into chalets (id, name, max_guests, base_guests, base_nightly_rate)
values ('aaaaaaaa-0000-0000-0000-000000000002', 'Bangalô B', 4, 2, 350);
insert into guests (id, full_name) values ('bbbbbbbb-0000-0000-0000-000000000002', 'Joana');
select throws_ok($$ insert into reservations (chalet_id, main_guest_id, check_in, check_out, nightly_rate, broker_id)
  values ('aaaaaaaa-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', '2030-04-10', '2030-04-12', 600,
    current_setting('t.broker_a')::uuid) $$, '23503', null, 'B não usa corretor de A');

-- Apagar o corretor mantém o nome na reserva e zera o vínculo.
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
delete from brokers;
select is((select count(*)::int from reservations where broker_id is not null), 0, 'apagar o corretor zera broker_id');
select is((select count(*)::int from reservations where broker_name = 'Débora'), 2, 'a reserva mantém o nome');

select * from finish();
rollback;
