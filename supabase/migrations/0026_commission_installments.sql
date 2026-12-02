-- 0026: comissão do corretor em parcelas (pedido da usuária: "a gente só paga conforme o que entra").
--
-- A reserva continua guardando o total da comissão (commission_amount). As parcelas dizem quanto e
-- quando pagar; cada uma é marcada como paga com data, forma e comprovante.
-- commission_paid_on / commission_method na reserva viram um resumo mantido pelo banco:
-- preenchidos só quando todas as parcelas estão pagas (data e forma da última paga).

create table commission_installments (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reservation_id uuid not null references reservations(id) on delete cascade,
  position       smallint not null check (position between 1 and 24),
  amount         numeric(12,2) not null check (amount > 0),
  due_date       date not null,
  paid_on        date,
  method         payment_method,
  receipt_path   text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint commission_installments_paid_method check (paid_on is not null or (method is null and receipt_path is null)),
  constraint commission_installments_receipt_owner check (receipt_path is null or receipt_path like owner_id::text || '/%')
);

create index commission_installments_reservation_idx on commission_installments (reservation_id, position);
create index commission_installments_paid_idx on commission_installments (owner_id, paid_on) where paid_on is not null;

create trigger t_commission_installments_upd before update on commission_installments
  for each row execute function set_updated_at();

alter table commission_installments enable row level security;
create policy "owner access" on commission_installments for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Reserva do mesmo dono (padrão da 0018).
create trigger aa_owner_refs before insert or update of reservation_id, owner_id on commission_installments
  for each row execute function check_reservation_owner();

-- Resumo na reserva: paga = todas as parcelas pagas.
create or replace function sync_commission_paid() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v_reservation uuid := coalesce(new.reservation_id, old.reservation_id);
  v_total int;
  v_open int;
  v_last record;
begin
  select count(*), count(*) filter (where paid_on is null)
    into v_total, v_open
    from commission_installments where reservation_id = v_reservation;

  if v_total > 0 and v_open = 0 then
    select paid_on, method into v_last
      from commission_installments where reservation_id = v_reservation
      order by paid_on desc, position desc limit 1;
    update reservations set commission_paid_on = v_last.paid_on, commission_method = v_last.method
      where id = v_reservation
        and (commission_paid_on is distinct from v_last.paid_on or commission_method is distinct from v_last.method);
  else
    update reservations set commission_paid_on = null, commission_method = null
      where id = v_reservation and (commission_paid_on is not null or commission_method is not null);
  end if;
  return null;
end $$;

create trigger zz_sync_commission_paid after insert or update or delete on commission_installments
  for each row execute function sync_commission_paid();

-- Comissão criada, alterada ou removida na reserva (inclusive pelo create_reservation):
-- sem parcelas → cria uma, com a data de pagamento que vier; removida → apaga as parcelas;
-- valor novo com uma parcela só, ainda em aberto → a parcela acompanha.
create or replace function sync_commission_installments() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v_count int;
begin
  if new.commission_amount is null then
    if tg_op = 'UPDATE' and old.commission_amount is not null then
      delete from commission_installments where reservation_id = new.id;
    end if;
    return null;
  end if;

  select count(*) into v_count from commission_installments where reservation_id = new.id;
  if v_count = 0 then
    insert into commission_installments (owner_id, reservation_id, position, amount, due_date, paid_on, method)
    values (new.owner_id, new.id, 1, new.commission_amount,
            coalesce(new.commission_paid_on, new.check_in), new.commission_paid_on,
            case when new.commission_paid_on is null then null else new.commission_method end);
  elsif v_count = 1 and tg_op = 'UPDATE' and new.commission_amount is distinct from old.commission_amount then
    update commission_installments set amount = new.commission_amount
      where reservation_id = new.id and paid_on is null;
  end if;
  return null;
end $$;

create trigger zz_sync_commission_installments after insert or update of commission_amount on reservations
  for each row execute function sync_commission_installments();

-- Comissões que já existem: uma parcela cada, como estão hoje.
insert into commission_installments (owner_id, reservation_id, position, amount, due_date, paid_on, method)
select r.owner_id, r.id, 1, r.commission_amount,
       coalesce(r.commission_paid_on, r.check_in), r.commission_paid_on,
       case when r.commission_paid_on is null then null else r.commission_method end
  from reservations r
 where r.commission_amount is not null;
