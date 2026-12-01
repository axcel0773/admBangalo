-- =====================================================================
-- 0025 — Página pública de reservas (/reservar)
-- Configuração da página, campos do bangalô para o site, fotos públicas
-- (bucket "site-photos") e duas funções security definer lidas sem login.
-- Nenhuma tabela ganha política para anon: o visitante só chega aos dados
-- pelas funções public_site e public_site_busy (mesmo padrão de ical_feed).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Configuração da página: uma linha por dono.
-- ---------------------------------------------------------------------
create table site_settings (
  owner_id       uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  slug           text not null unique
                 check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 40),
  enabled        boolean not null default false,                         -- página no ar?
  whatsapp_phone text check (whatsapp_phone ~ '^55[0-9]{10,11}$'),        -- só dígitos, com DDI 55
  address_line   text check (length(btrim(address_line)) between 1 and 160),
  maps_query     text check (length(btrim(maps_query)) between 1 and 120),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create trigger t_site_settings_upd before update on site_settings for each row execute function set_updated_at();

alter table site_settings enable row level security;
create policy "owner access" on site_settings for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- Campos do bangalô para o site.
-- ---------------------------------------------------------------------
alter table chalets
  add column site_subtitle   text check (length(btrim(site_subtitle)) between 1 and 80),
  add column site_highlights text[] not null default '{}' check (cardinality(site_highlights) <= 6),
  add column show_on_site    boolean not null default true;

-- ---------------------------------------------------------------------
-- Fotos do site: escolhidas uma a uma pela dona, num bucket público à parte.
-- O bucket chalet-photos continua privado.
-- ---------------------------------------------------------------------
create table site_photos (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chalet_id   uuid references chalets(id) on delete cascade,               -- null = área comum / geral
  path        text not null unique,                                         -- <owner_id>/<uuid>.jpg
  caption     text check (length(btrim(caption)) between 1 and 40),         -- etiqueta na foto
  alt         text not null check (length(btrim(alt)) between 3 and 160),   -- leitor de tela
  position    int  not null default 0,
  is_hero     boolean not null default false,                               -- foto da capa
  in_gallery  boolean not null default false,                               -- mosaico "Por dentro"
  created_at  timestamptz not null default now(),
  -- O arquivo precisa estar na pasta do dono (o bucket também confere).
  constraint site_photos_path_owner check (path like owner_id::text || '/%')
);
create unique index site_photos_one_hero on site_photos (owner_id) where is_hero;
create index on site_photos (owner_id, chalet_id, position);

alter table site_photos enable row level security;
create policy "owner access" on site_photos for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- O bangalô da foto precisa ser do mesmo dono (padrão da 0018; chalet_id nulo passa).
create trigger aa_owner_refs before insert or update of chalet_id, owner_id on site_photos
  for each row execute function check_chalet_owner();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-photos', 'site-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Bucket público: a URL /storage/v1/object/public/... serve o arquivo sem política.
-- Não há política para anon, então ninguém LISTA o bucket. A política de leitura do dono
-- existe porque o Storage precisa dela para apagar e substituir arquivos.
drop policy if exists "site-photos: dono lê" on storage.objects;
drop policy if exists "site-photos: dono envia" on storage.objects;
drop policy if exists "site-photos: dono altera" on storage.objects;
drop policy if exists "site-photos: dono apaga" on storage.objects;

create policy "site-photos: dono lê" on storage.objects
  for select to authenticated
  using (bucket_id = 'site-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "site-photos: dono envia" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'site-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "site-photos: dono altera" on storage.objects
  for update to authenticated
  using (bucket_id = 'site-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'site-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "site-photos: dono apaga" on storage.objects
  for delete to authenticated
  using (bucket_id = 'site-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------
-- Dados da página. security definer porque o visitante não tem login.
-- Nunca devolve hóspedes, reservas ou valores de reserva.
-- Página desligada → null; com p_preview, a própria dona logada vê mesmo desligada.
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
        'is_hero', ph.is_hero, 'in_gallery', ph.in_gallery) order by ph.position, ph.created_at)
      from site_photos ph where ph.owner_id = s.owner_id), '[]'::jsonb),
    'packages', coalesce((
      select jsonb_agg(jsonb_build_object('name', k.name, 'nights', k.nights, 'total', k.total) order by k.nights)
      from stay_packages k where k.owner_id = s.owner_id), '[]'::jsonb),
    'fees', coalesce((
      select jsonb_agg(jsonb_build_object(
        'chalet_id', f.chalet_id, 'name', f.name, 'kind', f.kind, 'mode', f.mode, 'amount', f.amount))
      from fees f where f.owner_id = s.owner_id and f.active and f.auto_apply), '[]'::jsonb)
  )
  from s;
$$;
revoke execute on function public_site(text, boolean) from public;
grant  execute on function public_site(text, boolean) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Datas ocupadas dos bangalôs da página (ends_on exclusivo = dia da saída).
-- Ao contrário de ical_feed, entram TODOS os bloqueios (inclusive os importados do
-- Airbnb/Booking): a página precisa mostrar tudo que está ocupado.
-- Sem id, nome, motivo ou origem no retorno.
-- ---------------------------------------------------------------------
create or replace function public_site_busy(p_slug text, p_from date, p_to date, p_preview boolean default false)
returns table (chalet_id uuid, starts_on date, ends_on date)
language sql stable security definer set search_path = public, pg_temp as $$
  with s as (
    select st.owner_id from site_settings st
     where st.slug = p_slug
       and (st.enabled or (p_preview and st.owner_id = (select auth.uid())))
       and p_to > p_from and p_to - p_from <= 400
  ), c as (
    select ch.id from chalets ch join s on ch.owner_id = s.owner_id where ch.active and ch.show_on_site
  )
  select r.chalet_id, r.check_in, r.check_out
    from reservations r join c on c.id = r.chalet_id
   where r.status <> 'cancelled' and r.check_out > p_from and r.check_in < p_to
  union all
  select b.chalet_id, b.starts_on, b.ends_on
    from chalet_blocks b join c on c.id = b.chalet_id
   where b.ends_on > p_from and b.starts_on < p_to;
$$;
revoke execute on function public_site_busy(text, date, date, boolean) from public;
grant  execute on function public_site_busy(text, date, date, boolean) to anon, authenticated;
