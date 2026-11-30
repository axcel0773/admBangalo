-- 0024: trocar o hóspede responsável de uma reserva sem apagá-la.
-- Pedido da usuária: a reserva foi criada no nome de quem fez o contato e precisava
-- passar para quem vai se hospedar; sem esta função, ela apagou e refez a reserva.
-- Tudo numa transação: responsável na reserva + lista "quem vem".

create or replace function public.change_main_guest(
  p_reservation   uuid,
  p_guest         uuid,
  p_new_guest     jsonb,
  p_keep_previous boolean
) returns uuid
language plpgsql
set search_path to 'public', 'pg_temp'
as $$
declare
  v_old uuid;
  v_new uuid := p_guest;
  v_guest guests%rowtype;
begin
  -- RLS: só enxerga a própria reserva.
  select main_guest_id into v_old from reservations where id = p_reservation for update;
  if not found then
    raise exception 'Reserva não encontrada' using errcode = 'no_data_found';
  end if;

  -- Novo responsável: existente ou cadastrado agora.
  if v_new is null then
    if nullif(trim(p_new_guest->>'full_name'), '') is null then
      raise exception 'Informe o nome do novo responsável' using errcode = 'check_violation';
    end if;
    insert into guests (full_name, phone, document)
    values (
      trim(p_new_guest->>'full_name'),
      nullif(trim(p_new_guest->>'phone'), ''),
      nullif(trim(p_new_guest->>'document'), '')
    )
    returning id into v_new;
  end if;

  select * into v_guest from guests where id = v_new;
  if not found then
    raise exception 'Hóspede não encontrado' using errcode = 'no_data_found';
  end if;

  if v_new = v_old then
    return v_new;
  end if;

  -- Trigger aa_owner_refs garante o mesmo dono.
  update reservations set main_guest_id = v_new where id = p_reservation;

  -- Quem era responsável: vira acompanhante ou sai da lista.
  if coalesce(p_keep_previous, false) then
    update reservation_guests set is_main = false
     where reservation_id = p_reservation and is_main;
  else
    delete from reservation_guests
     where reservation_id = p_reservation and is_main;
  end if;

  -- Novo responsável: promove se já estava na lista; senão entra nela.
  update reservation_guests
     set is_main = true, is_child = false, full_name = v_guest.full_name, document = v_guest.document
   where id = (
     select id from reservation_guests
      where reservation_id = p_reservation and guest_id = v_new
      limit 1
   );
  if not found then
    insert into reservation_guests (reservation_id, guest_id, full_name, document, is_main)
    values (p_reservation, v_new, v_guest.full_name, v_guest.document, true);
  end if;

  return v_new;
end $$;

revoke execute on function public.change_main_guest(uuid, uuid, jsonb, boolean) from public, anon;
grant  execute on function public.change_main_guest(uuid, uuid, jsonb, boolean) to authenticated;
