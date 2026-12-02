-- =====================================================================
-- 0027 — Seções novas da página pública (/reservar)
-- Comodidades, regras da casa, perguntas frequentes, anfitriã, Instagram e
-- estadia mínima geral. O visitante continua lendo SÓ pela função public_site:
-- nenhuma tabela nova ganha leitura para anon.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Novas colunas da configuração da página.
-- amenities: [{ "icon": "<chave>", "title": "...", "text": "..." }]; as chaves de ícone
-- válidas ficam no código (domain/amenity-icons.ts) e o banco só limita o tamanho.
-- house_rules: [{ "label": "...", "text": "..." }].
-- ---------------------------------------------------------------------
alter table site_settings
  add column min_nights      int  not null default 2 check (min_nights between 1 and 30),
  add column energy_note     text check (length(btrim(energy_note)) between 1 and 40),     -- "a combinar"
  add column instagram_url   text check (instagram_url ~ '^https://(www\.)?instagram\.com/[A-Za-z0-9._]{1,30}/?$'),
  add column host_name       text check (length(btrim(host_name)) between 1 and 40),
  add column host_story      text check (length(btrim(host_story)) between 1 and 1500),
  add column host_quote      text check (length(btrim(host_quote)) between 1 and 240),
  add column host_photo_path text,                                                          -- em site-photos
  add column amenities       jsonb not null default '[]'::jsonb
    check (jsonb_typeof(amenities) = 'array' and jsonb_array_length(amenities) <= 12),
  add column house_rules     jsonb not null default '[]'::jsonb
    check (jsonb_typeof(house_rules) = 'array' and jsonb_array_length(house_rules) <= 10);

-- A foto da anfitriã segue o mesmo padrão de caminho das fotos do site: pasta do dono.
alter table site_settings
  add constraint site_settings_host_photo_owner
  check (host_photo_path is null or host_photo_path like owner_id::text || '/%');

-- ---------------------------------------------------------------------
-- Fotos que aparecem na faixa do Instagram (a página mostra no máximo 6).
-- ---------------------------------------------------------------------
alter table site_photos add column in_instagram boolean not null default false;

-- ---------------------------------------------------------------------
-- Perguntas frequentes.
-- ---------------------------------------------------------------------
create table site_faqs (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question   text not null check (length(btrim(question)) between 3 and 120),
  answer     text not null check (length(btrim(answer)) between 1 and 600),
  position   int  not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on site_faqs (owner_id, position);
create trigger t_site_faqs_upd before update on site_faqs for each row execute function set_updated_at();

alter table site_faqs enable row level security;
create policy "owner access" on site_faqs for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- public_site: tudo o que já devolvia, mais os campos novos.
-- security definer porque o visitante não tem login. Nunca devolve hóspedes,
-- reservas ou valores de reserva. Mesma assinatura da 0025.
-- ---------------------------------------------------------------------
create or replace function public_site(p_slug text, p_preview boolean default false)
returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with s as (
    select st.*, coalesce(p.business_name, '') as business_name
      from site_settings st
      join profiles p on p.id = st.owner_id
     where st.slug = p_slug
       and (st.enabled or (p_preview and st.owner_id = (select auth.uid())))
  )
  select jsonb_build_object(
    'business_name', s.business_name,
    'whatsapp_phone', s.whatsapp_phone,
    'address_line', s.address_line,
    'maps_query', s.maps_query,
    'min_nights', s.min_nights,
    'energy_note', s.energy_note,
    'instagram_url', s.instagram_url,
    'host_name', s.host_name,
    'host_story', s.host_story,
    'host_quote', s.host_quote,
    'host_photo_path', s.host_photo_path,
    'amenities', s.amenities,
    'house_rules', s.house_rules,
    'chalets', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'description', c.description,
        'subtitle', c.site_subtitle, 'highlights', c.site_highlights,
        'max_guests', c.max_guests, 'base_guests', c.base_guests,
        'base_nightly_rate', c.base_nightly_rate,
        'check_in_time', c.check_in_time, 'check_out_time', c.check_out_time,
        'seasons', coalesce((
          select jsonb_agg(jsonb_build_object(
              'id', r.id, 'label', r.label, 'period', r.period::text,
              'nightly_rate', r.nightly_rate, 'min_nights', r.min_nights) order by lower(r.period))
            from chalet_rates r
           where r.chalet_id = c.id and (upper_inf(r.period) or upper(r.period) > current_date)), '[]'::jsonb)
      ) order by c.created_at, c.name)
      from chalets c where c.owner_id = s.owner_id and c.active and c.show_on_site), '[]'::jsonb),
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'path', ph.path, 'chalet_id', ph.chalet_id, 'caption', ph.caption, 'alt', ph.alt,
        'is_hero', ph.is_hero, 'in_gallery', ph.in_gallery, 'in_instagram', ph.in_instagram)
        order by ph.position, ph.created_at)
      from site_photos ph where ph.owner_id = s.owner_id), '[]'::jsonb),
    'packages', coalesce((
      select jsonb_agg(jsonb_build_object('name', k.name, 'nights', k.nights, 'total', k.total) order by k.nights)
      from stay_packages k where k.owner_id = s.owner_id), '[]'::jsonb),
    'fees', coalesce((
      select jsonb_agg(jsonb_build_object(
        'chalet_id', f.chalet_id, 'name', f.name, 'kind', f.kind, 'mode', f.mode, 'amount', f.amount))
      from fees f where f.owner_id = s.owner_id and f.active and f.auto_apply), '[]'::jsonb),
    'faqs', coalesce((
      select jsonb_agg(jsonb_build_object('question', q.question, 'answer', q.answer)
        order by q.position, q.created_at)
      from site_faqs q where q.owner_id = s.owner_id), '[]'::jsonb)
  )
  from s;
$$;
revoke execute on function public_site(text, boolean) from public;
grant  execute on function public_site(text, boolean) to anon, authenticated;
