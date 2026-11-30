-- 0023: corretores com telefone (pedido da usuária: "salvar o número da Débora").
-- A reserva continua guardando broker_name (nome no momento da reserva) e ganha broker_id.

create table brokers (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (length(btrim(name)) between 1 and 80),
  phone      text check (phone is null or length(regexp_replace(phone, '\D', '', 'g')) between 10 and 13),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Um corretor por nome (sem diferenciar maiúsculas).
create unique index brokers_owner_name_uq on brokers (owner_id, lower(btrim(name)));

create trigger t_brokers_upd before update on brokers for each row execute function set_updated_at();

alter table brokers enable row level security;
create policy "owner access" on brokers for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Reserva aponta para o corretor (ao apagar o corretor, a reserva mantém o nome).
alter table reservations
  add column broker_id uuid references brokers(id) on delete set null;

create index reservations_broker_idx on reservations (broker_id) where broker_id is not null;

-- Consistência de dono: a reserva só pode apontar para corretor do mesmo dono.
create or replace function check_reservation_refs_owner() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform assert_same_owner('chalets', new.chalet_id, new.owner_id);
  perform assert_same_owner('guests', new.main_guest_id, new.owner_id);
  perform assert_same_owner('brokers', new.broker_id, new.owner_id);
  return new;
end $$;

drop trigger aa_owner_refs on reservations;
create trigger aa_owner_refs before insert or update of chalet_id, main_guest_id, broker_id, owner_id on reservations
  for each row execute function check_reservation_refs_owner();

-- Aproveita os nomes já usados: cada nome distinto vira um corretor (sem telefone).
insert into brokers (owner_id, name)
select distinct on (owner_id, lower(btrim(broker_name))) owner_id, btrim(broker_name)
from reservations
where broker_name is not null and btrim(broker_name) <> ''
order by owner_id, lower(btrim(broker_name)), created_at
on conflict do nothing;

update reservations r set broker_id = b.id
from brokers b
where r.broker_name is not null
  and b.owner_id = r.owner_id
  and lower(btrim(b.name)) = lower(btrim(r.broker_name));

-- create_reservation: versão da 0022 (status fixo em 'confirmed') + corretor reaproveitado pelo nome.
CREATE OR REPLACE FUNCTION public.create_reservation(payload jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_main_guest uuid := nullif(payload->>'main_guest_id', '')::uuid;
  v_new_guest  jsonb := payload->'new_guest';
  v_reservation uuid;
  v_companion jsonb;
  v_broker uuid;
  v_broker_name text := nullif(btrim(payload#>>'{commission,broker_name}'), '');
  v_broker_phone text := nullif(btrim(payload#>>'{commission,broker_phone}'), '');
begin
  -- 1. Hóspede responsável: existente ou cadastrado agora.
  if v_main_guest is null then
    if nullif(trim(v_new_guest->>'full_name'), '') is null then
      raise exception 'Informe o nome do hóspede responsável' using errcode = 'check_violation';
    end if;

    insert into guests (full_name, phone, document)
    values (
      trim(v_new_guest->>'full_name'),
      nullif(trim(v_new_guest->>'phone'), ''),
      nullif(trim(v_new_guest->>'document'), '')
    )
    returning id into v_main_guest;
  end if;

  -- Corretor: reaproveita pelo nome (sem diferenciar maiúsculas) e guarda o telefone se veio.
  if v_broker_name is not null then
    insert into brokers (name, phone) values (v_broker_name, v_broker_phone)
    on conflict (owner_id, lower(btrim(name)))
      do update set phone = coalesce(excluded.phone, brokers.phone)
    returning id into v_broker;
  end if;

  -- 2. Reserva (triggers aplicam capacidade e taxas automáticas).
  insert into reservations (
    chalet_id, main_guest_id, check_in, check_out, adults, children,
    nightly_rate, discount, package_name, package_total, status, source, notes,
    broker_id, broker_name, commission_amount, commission_paid_on, commission_method
  )
  values (
    (payload->>'chalet_id')::uuid,
    v_main_guest,
    (payload->>'check_in')::date,
    (payload->>'check_out')::date,
    coalesce((payload->>'adults')::int, 1),
    coalesce((payload->>'children')::int, 0),
    (payload->>'nightly_rate')::numeric,
    coalesce((payload->>'discount')::numeric, 0),
    nullif(trim(payload->>'package_name'), ''),
    (payload->>'package_total')::numeric,
    'confirmed'::reservation_status,
    coalesce((payload->>'source')::reservation_source, 'direct'),
    nullif(trim(payload->>'notes'), ''),
    v_broker,
    v_broker_name,
    (payload#>>'{commission,amount}')::numeric,
    (payload#>>'{commission,paid_on}')::date,
    (payload#>>'{commission,method}')::payment_method
  )
  returning id into v_reservation;

  -- 3. Pessoas da estadia: responsável + acompanhantes com nome.
  insert into reservation_guests (reservation_id, guest_id, full_name, document, is_main)
  select v_reservation, g.id, g.full_name, g.document, true
  from guests g
  where g.id = v_main_guest;

  for v_companion in select * from jsonb_array_elements(coalesce(payload->'companions', '[]'::jsonb))
  loop
    if nullif(trim(v_companion->>'full_name'), '') is not null then
      insert into reservation_guests (reservation_id, full_name, document, is_child)
      values (
        v_reservation,
        trim(v_companion->>'full_name'),
        nullif(trim(v_companion->>'document'), ''),
        coalesce((v_companion->>'is_child')::boolean, false)
      );
    end if;
  end loop;

  return v_reservation;
end $function$;

revoke execute on function create_reservation(jsonb) from public, anon;
grant  execute on function create_reservation(jsonb) to authenticated;
