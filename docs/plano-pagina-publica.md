# Plano — Página pública de reservas (`/reservar`)

> **Para quem vai executar (Claude Code):** siga as etapas **na ordem**. Antes de editar cada arquivo, **leia o arquivo inteiro** e copie o estilo que já está lá: nomes, imports, comentários em português, testes ao lado do código. Não invente APIs. Se um nome citado aqui não existir, procure com `grep` o equivalente e use o que existe. Quando este plano e o código discordarem, o código vence: anote o desvio na seção "Andamento".

## Andamento

- ✅ Etapa 0 — preparação
- ✅ Etapa 1 — banco (migração 0025)
- ✅ Etapa 2 — domínio da página (funções puras + testes)
- ✅ Etapa 3 — dados e serviços
- ✅ Etapa 4 — rota `/reservar`, segurança e SEO
- ✅ Etapa 5 — componentes da página (desktop e celular)
- ✅ Etapa 6 — Configurações › Página do site (para a dona)
- ✅ Etapa 7 — testes E2E e conferência visual
- ✅ Etapa 8 — conteúdo real, ativação e Google Empresa (migração 0025 e conteúdo em produção em 01/12/2026; 9 fotos do Sora e da área comum; página no ar em /reservar; Asahi 03 ainda sem fotos; falta só a dona pôr o link no perfil do Google)

### Desvios do plano (o código venceu)

- **Cache:** a página é dinâmica (`connection()`), sem ISR de 5 min. Pré-renderizar no build congelaria um 404 (no build do CI não há banco nem `SITE_SLUG`) e datas velhas; as duas funções do banco são leves.
- **Prévia:** rota própria `/reservar/previa` (pede login, `noindex`, bloqueada no `robots.txt`), em vez de `/reservar?previa=1`, para a página pública nunca ler cookies.
- **Storage `site-photos`:** além de inserir, trocar e apagar, a dona tem política de **leitura** na própria pasta (o Storage exige para apagar). O `anon` não tem nenhuma política; as fotos abrem pela URL pública do bucket.
- **`monthGrid`** devolve semanas (`(IsoDate | null)[][]`), não uma lista plana. As datas da mensagem usam `formatShortDate` ("05/12"); `formatDayMonth` não existe.
- **Fotos:** `next/image` com `unoptimized` e sem `remotePatterns` (o Next 16 recusa otimizar imagens de IP local, e as fotos já sobem reduzidas a 1600 px).
- **Calendário:** dias indisponíveis usam `aria-disabled` (não `disabled`), para continuar navegáveis pelo teclado. O dia de entrada de uma reserva continua clicável como **saída**.
- **Ordem dos bangalôs:** `public_site` ordena por `created_at` e nome; na página, bangalô com fotos vem primeiro (e é o escolhido no planejador).
- **Campos "No site" do bangalô:** o schema fica em `features/chalets/schemas.ts` (são colunas de `chalets`). Os destaques vão num campo só, um por linha.
- **Endereço (slug):** a dona não escolhe. Na primeira vez que ela salva sem a linha do seed, usa `SITE_SLUG` ou `pagina-<início do id>`. A tela avisa quando o `SITE_SLUG` não aponta para a página dela.
- **Fotos da dona:** a primeira foto enviada já vira a capa. "Usar na capa" é um botão (`aria-pressed`) em cada foto, porque cada foto tem o próprio formulário. A descrição é conferida antes do envio do arquivo.
- **Isolamento do app (pedido do dono):** quem chega pelo Google não pode ir para o app. A página pública não tem o manifest do PWA (ele saiu da convenção `app/manifest.ts`, que o põe em todas as páginas, e virou rota comum), não registra o service worker (`register: false` no Serwist + `ServiceWorkerRegistration`, que pula `/reservar`), e o Google só indexa `/reservar`: `robots.txt` sem `/login` e `X-Robots-Tag: noindex` no resto do app.
- **Porta do app (pedido do dono):** além da página isolada, a tela de login só abre para quem usou o link secreto `/acesso/<LOGIN_ACCESS_KEY>`; para os outros, o app inteiro responde 404. Precisa da variável `LOGIN_ACCESS_KEY` na Vercel (etapa 8).
- **`proxy.ts`:** `sitemap.xml` saiu do matcher (senão ia para o login).
- **`.lintstagedrc.json`:** `--no-warn-ignored`, porque o pre-commit falhava em arquivo ignorado (`src/types/database.ts`).
- **Problema antigo encontrado (fora do escopo):** a cor padrão de `chalets` no banco (`#2f6f4f`) não está na paleta do formulário. Bangalô criado fora do app só salva depois de escolher uma cor.

---

## 0. Contexto e regras que não podem ser quebradas

- **Projeto:** `axcel0773/admBangalo`. Next.js 16 (App Router), React 19, TypeScript, Supabase (`@supabase/ssr`), Vercel (plano gratuito), **zod v4**, Tailwind v4 com tokens em `src/app/globals.css`, ícones `lucide-react`, testes com Vitest, Playwright e `npm run test:db`.
- **O que é:** uma landing page pública dos bangalôs, sem login, em `https://admbangalo.vercel.app/reservar`. Ela vai no campo "Site" do perfil do Google Empresa ("Bangalo Guaratiba da Cleide"). A pessoa vê fotos, os bangalôs, as datas livres e uma **estimativa** de preço, e pede o orçamento **pelo WhatsApp**: um link `wa.me` abre a conversa com uma mensagem pronta. **Não há formulário nem gravação no banco a partir da página**, então a v1 não tem spam para tratar.
- **Prévia aprovada pelo dono:** o canvas "Página pública dos bangalôs — prévia" (https://claude.ai/artifact/2K6rYZXdMHF9UFN2bAfiMc). Os arquivos-fonte estão em `docs/pagina-publica/prototipo-desktop.dc.html` e `docs/pagina-publica/prototipo-celular.dc.html`. Eles são HTML com estilos inline e servem de **referência de layout, cores, textos e comportamento**. Não copie o formato `.dc.html`: reconstrua com componentes React e Tailwind.
- **Privacidade:** a página **nunca** mostra nomes de hóspedes, valores de reservas, ids de reserva ou a origem de um bloqueio (Airbnb, Booking, manual). O calendário mostra só "livre" ou "ocupado". O telefone do WhatsApp **não aparece escrito** em lugar nenhum, só dentro do link dos botões. Esse é um pedido do dono.
- **Segurança:** o app não tem chave `service_role` e não vai ter. O acesso anônimo é **só** por funções `security definer` com `grant execute ... to anon` (o mesmo padrão de `ical_feed` em `0006_availability.sql`). Nenhuma tabela ganha política de leitura para `anon`.
- **Banco de produção** (ref `ruaqwmecmvybmrsappgc`): **nunca** aplique migração nem rode `insert`/`update` sem o dono escrever que autoriza. Valide tudo no Supabase local (`npx supabase start`, `npm run test:db`).
- **Fluxo de trabalho:** branch → PR → CI verde → **perguntar ao dono**. Só mescle ou publique quando ele escrever "mescle", "publique" ou "faça" para aquele PR. Nunca commite direto na `main`.
- **Depois de publicar:** confira no celular (navegador embutido, 390 px), depois volte para o tamanho desktop.
- **Idioma:** textos da interface, comentários e mensagens de commit em português.
- **A página é separada do app:** usa a própria paleta (areia, petróleo e terracota, na etapa 5.1), não usa `BottomNav`/`Sidebar` e é sempre clara (não segue o tema escuro do app).

### Dados reais (produção, 01/12/2026)

| Item                               | Valor                                                                                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Negócio (`profiles.business_name`) | Bangalôs da Cleide                                                                                                                                                  |
| Bangalô Sora                       | R$ 550/noite, até 6 pessoas (base 6), entrada 12h, saída 10h. Frente para o mar, Parte Italiana de Guaratiba, Condomínio Residencial Aurora (piscina e área comum). |
| Bangalô Asahi 03                   | R$ 600/noite, até 6 pessoas (base 6), entrada 12h, saída 10h. Quarto com banheiro.                                                                                  |
| Bangalô Namie                      | **ainda não cadastrado** no app (não aparece na página até ser cadastrado)                                                                                          |
| Temporadas (`chalet_rates`)        | nenhuma cadastrada                                                                                                                                                  |
| Pacotes (`stay_packages`)          | nenhum cadastrado                                                                                                                                                   |
| Taxas (`fees`)                     | uma: "Taxa", `other`, `per_stay`, R$ 250, ativa, para todos os bangalôs                                                                                             |
| WhatsApp                           | (73) 99986-6477 → `5573999866477`                                                                                                                                   |
| Endereço                           | R. Villagge Azzurra, Guaratiba – Prado, BA, 45980-000                                                                                                               |
| Busca do Google Maps               | `Bangalo Guaratiba da Cleide`                                                                                                                                       |

---

## Etapa 0 — Preparação

1. `git checkout main && git pull`. A cópia local estava no commit #89, com `0023_brokers.sql` como a migração mais recente, mas em produção já existe `0024_change_main_guest`. **Depois do pull, confira o número da última migração** em `supabase/migrations/` e use o próximo. O plano chama de `0025`; se já existir, use o próximo livre e ajuste os nomes.
2. Crie a branch `feat/pagina-publica-reservas`.
3. Leia, inteiros, antes de começar: `docs/padroes.md`, `docs/arquitetura.md`, `docs/seguranca.md`, `src/lib/supabase/middleware.ts`, `src/lib/security-headers.ts` (e o teste), `next.config.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `supabase/migrations/0006_availability.sql`, `supabase/migrations/0004_receipts.sql`, `src/features/reservations/domain/{pricing,seasons,lodging,types}.ts`, `src/features/availability/domain/blocks.ts`, `src/lib/dates.ts`, `src/lib/format.ts`, `src/lib/images.ts`, `src/lib/supabase/storage.ts` e `src/features/chalets/` (photo.ts, repository, form).
4. Copie os protótipos para `docs/pagina-publica/` se ainda não estiverem lá (o dono deixou uma cópia em `docs/pagina-publica/`).

---

## Etapa 1 — Banco: `supabase/migrations/0025_public_site.sql`

### 1.1 Configuração da página: `site_settings`

Uma linha por dono.

```sql
create table site_settings (
  owner_id       uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 40),
  enabled        boolean not null default false,          -- página no ar?
  whatsapp_phone text check (whatsapp_phone ~ '^55[0-9]{10,11}$'),  -- só dígitos, com DDI 55
  address_line   text check (length(btrim(address_line)) between 1 and 160),
  maps_query     text check (length(btrim(maps_query)) between 1 and 120),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create trigger t_site_settings_upd before update on site_settings for each row execute function set_updated_at();
alter table site_settings enable row level security;
create policy "owner access" on site_settings for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
```

### 1.2 Campos do bangalô para o site (em `chalets`)

```sql
alter table chalets
  add column site_subtitle   text check (length(btrim(site_subtitle)) between 1 and 80),
  add column site_highlights text[] not null default '{}'
    check (cardinality(site_highlights) <= 6),
  add column show_on_site    boolean not null default true;
```

- `site_subtitle`: a linha pequena acima do nome. Ex.: "Frente para o mar · Condomínio Residencial Aurora".
- `site_highlights`: as etiquetas. Ex.: `{Até 6 pessoas, Piscina no condomínio, Ar-condicionado, Cozinha equipada}`. Valide no zod também (cada item com 1 a 30 caracteres).

### 1.3 Fotos públicas: tabela `site_photos` + bucket público `site-photos`

**Não** torne público o bucket `chalet-photos`: ele continua privado. As fotos do site são escolhidas uma a uma pela dona e ficam num bucket público separado.

```sql
create table site_photos (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chalet_id   uuid references chalets(id) on delete cascade,   -- null = área comum / geral
  path        text not null unique,                             -- <owner_id>/<uuid>.jpg em site-photos
  caption     text check (length(btrim(caption)) between 1 and 40),   -- etiqueta na foto ("Quarto")
  alt         text not null check (length(btrim(alt)) between 3 and 160), -- descrição para leitor de tela
  position    int  not null default 0,
  is_hero     boolean not null default false,   -- foto da capa
  in_gallery  boolean not null default false,   -- aparece no mosaico "Por dentro"
  created_at  timestamptz not null default now()
);
create unique index site_photos_one_hero on site_photos (owner_id) where is_hero;
create index on site_photos (owner_id, chalet_id, position);
alter table site_photos enable row level security;
create policy "owner access" on site_photos for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
-- O bangalô precisa ser do mesmo dono (copie o padrão de consistência de dono de 0018_owner_consistency.sql).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-photos', 'site-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
```

Políticas de `storage.objects` para `site-photos`, copiando `0004_receipts.sql`: insert, update e delete só para `authenticated` e quando `(storage.foldername(name))[1] = (select auth.uid())::text`. **Não crie política de select para anon**: um bucket público já serve os arquivos pela URL `/storage/v1/object/public/...`, e sem essa política ninguém consegue **listar** o bucket.

### 1.4 Função pública com os dados da página

```sql
create or replace function public_site(p_slug text, p_preview boolean default false)
returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with s as (
    select st.*, p.business_name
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
        'seasons', coalesce((select jsonb_agg(jsonb_build_object(
            'id', r.id, 'label', r.label, 'period', r.period::text,
            'nightly_rate', r.nightly_rate, 'min_nights', r.min_nights) order by lower(r.period))
          from chalet_rates r where r.chalet_id = c.id and upper(r.period) > current_date), '[]'::jsonb)
      ) order by c.name)
      from chalets c where c.owner_id = s.owner_id and c.active and c.show_on_site), '[]'::jsonb),
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'path', ph.path, 'chalet_id', ph.chalet_id, 'caption', ph.caption, 'alt', ph.alt,
        'is_hero', ph.is_hero, 'in_gallery', ph.in_gallery) order by ph.position, ph.created_at)
      from site_photos ph where ph.owner_id = s.owner_id), '[]'::jsonb),
    'packages', coalesce((select jsonb_agg(jsonb_build_object('name', k.name, 'nights', k.nights, 'total', k.total) order by k.nights)
      from stay_packages k where k.owner_id = s.owner_id), '[]'::jsonb),
    'fees', coalesce((select jsonb_agg(jsonb_build_object(
        'chalet_id', f.chalet_id, 'name', f.name, 'kind', f.kind, 'mode', f.mode, 'amount', f.amount))
      from fees f where f.owner_id = s.owner_id and f.active and f.auto_apply), '[]'::jsonb)
  )
  from s;
$$;
revoke execute on function public_site(text, boolean) from public;
grant  execute on function public_site(text, boolean) to anon, authenticated;
```

- Retorna `null` quando o slug não existe ou a página está desligada. A exceção é a **prévia**: com `p_preview = true`, a própria dona logada vê a página mesmo desligada.
- Confira os nomes de colunas contra o banco real. Se `chalet_rates.label` ou `min_nights` forem anuláveis, trate no zod.
- Taxas `metered` (energia por medidor) vêm na lista: a tela as mostra como "cobrada pelo consumo" e não soma na estimativa.

### 1.5 Função pública com as datas ocupadas

```sql
create or replace function public_site_busy(p_slug text, p_from date, p_to date, p_preview boolean default false)
returns table (chalet_id uuid, starts_on date, ends_on date)   -- ends_on exclusivo (dia da saída)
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
```

- Ao contrário de `ical_feed`, aqui entram **todos** os bloqueios, inclusive os importados do Airbnb/Booking: a página precisa mostrar tudo que está ocupado.
- Nada de id, nome, motivo ou origem no retorno.

### 1.6 Testes de banco: `supabase/tests/<próximo número>_public_site.test.sql`

Copie o formato dos testes existentes (pgTAP). Cubra:

1. `anon` **não** consegue `select` em `site_settings`, `site_photos`, `chalets`, `reservations` nem `chalet_blocks`.
2. Com a página desligada, `public_site(slug)` como anon retorna `null`. A dona com `p_preview = true` recebe os dados, e outro usuário com `p_preview = true` recebe `null`.
3. Com a página ligada, `public_site` traz só bangalôs `active and show_on_site` e só taxas `active and auto_apply`.
4. `public_site_busy` traz reserva confirmada e bloqueio `ical`, mas não traz reserva cancelada nem bangalô de outro dono. Um intervalo maior que 400 dias retorna vazio.
5. O texto JSON de `public_site` não contém o nome de um hóspede de teste (`position('Hóspede Teste' in result::text) = 0`).
6. `site_photos_one_hero`: uma segunda capa do mesmo dono falha.
7. Slug inválido (`'A B'`) e WhatsApp inválido (`'73999'`) falham no check.

### 1.7 Tipos

Atualize `src/types/database.ts` com as tabelas, colunas e funções novas. Se o `gen types` local gerar um diff enorme, **edite à mão** como foi feito no plano dos corretores. Rode `npm run typecheck`.

### 1.8 Conteúdo inicial: `supabase/seed-site.sql`, só para rodar com autorização

**Não coloque isso na migração.** Deixe num arquivo à parte, para o dono autorizar e aplicar em produção:

```sql
insert into site_settings (owner_id, slug, enabled, whatsapp_phone, address_line, maps_query)
select id, 'bangalos-da-cleide', false, '5573999866477',
       'R. Villagge Azzurra, Guaratiba – Prado, BA, 45980-000', 'Bangalo Guaratiba da Cleide'
  from profiles where business_name = 'Bangalôs da Cleide'
on conflict (owner_id) do nothing;

update chalets set site_subtitle = 'Frente para o mar · Condomínio Residencial Aurora',
  site_highlights = '{Até 6 pessoas,Piscina no condomínio,Ar-condicionado,Cozinha equipada}'
 where name = 'Bangalô Sora';
update chalets set site_subtitle = 'Quarto com banheiro privativo',
  site_highlights = '{Até 6 pessoas,Dois banheiros,Ar-condicionado,Cozinha equipada}'
 where name = 'Bangalô Asahi 03';
```

**Commit da etapa:** `feat(site): tabelas, bucket e funções públicas da página de reservas`.

---

## Etapa 2 — Domínio: `src/features/site/domain/` (funções puras e testadas)

Feature nova: `src/features/site/`, com as mesmas pastas das outras (`domain/`, `data/`, `services/`, `components/`, `schemas.ts`, `index.ts`, `client.ts`). O domínio **não importa** Next, React nem Supabase.

### 2.1 `types.ts`

```ts
export interface SiteChalet {
  id: string;
  name: string;
  description: string | null;
  subtitle: string | null;
  highlights: string[];
  maxGuests: number;
  baseGuests: number;
  baseNightlyRate: number;
  checkInTime: string;
  checkOutTime: string;
  seasons: SeasonRate[];
  photos: SitePhoto[];
}
export interface SitePhoto {
  url: string;
  chaletId: string | null;
  caption: string | null;
  alt: string;
  isHero: boolean;
  inGallery: boolean;
}
export interface SiteData {
  businessName: string;
  whatsappPhone: string | null;
  addressLine: string | null;
  mapsQuery: string | null;
  chalets: SiteChalet[];
  hero: SitePhoto | null;
  gallery: SitePhoto[];
  packages: { name: string; nights: number; total: number }[];
  fees: SiteFee[];
}
export interface BusyRange {
  chaletId: string;
  startsOn: IsoDate;
  endsOn: IsoDate;
} // endsOn exclusivo
```

Reaproveite `SeasonRate` de `features/reservations/domain/seasons.ts` e `FeeRule` de `types.ts`. Importe pelo `index.ts` da feature, nunca por caminho interno, se a regra do ESLint exigir.

### 2.2 `availability.ts`

- `busyNights(ranges: BusyRange[], chaletId: string): Set<IsoDate>` monta o conjunto de **noites** ocupadas: cada dia de `startsOn` até `endsOn - 1`.
- `isNightFree(day, busy)`.
- `canStay(checkIn, checkOut, busy): boolean` é verdadeiro quando todas as noites de `checkIn` até `checkOut - 1` estão livres. **O dia da saída pode ser o dia de entrada de outra reserva.**
- `nextSelection(state, clickedDay, busy, today)` concentra a regra de clique do calendário e devolve `{ checkIn, checkOut }`:
  - Dias antes de `today` não fazem nada.
  - Sem entrada, ou com o intervalo já completo: o clique vira a nova entrada, **desde que a noite desse dia esteja livre**.
  - Com entrada e sem saída: um clique depois da entrada vira a saída se `canStay`. Se não puder, o clique vira nova entrada (quando livre). Um clique igual ou antes da entrada também vira nova entrada.
- `dayState(day, busy, selection, today): "past" | "busy" | "free" | "checkout-only" | "selected-start" | "selected-middle" | "selected-end"`. Use `"checkout-only"` para um dia ocupado que, com uma entrada já escolhida, ainda pode ser a saída (a noite anterior está livre). Esse dia fica clicável.

### 2.3 `calendar.ts`

- `monthGrid(monthStart: IsoDate): (IsoDate | null)[]` devolve semanas começando no **domingo**, com `null` nas casas vazias. Use `startOfMonth`, `daysInMonth` e `addDays` de `src/lib/dates.ts`.
- `monthTitle(monthStart)` → "Dezembro 2026". Use `Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })` e deixe a primeira letra maiúscula.
- `monthsAhead(today, count = 12)`: meses navegáveis. O mês atual é o primeiro, e não dá para voltar antes dele.

### 2.4 `estimate.ts`

`estimateStay({ chalet, checkIn, checkOut, guests, fees, packages })` devolve:

```ts
{ nights: number;
  breakdown: NightlyBreakdown;              // de nightlyBreakdown() (temporadas)
  lodging: number;
  charges: ChargeLine[];                    // de buildChargeLines(), só taxas do bangalô ou gerais (chalet_id null)
  pendingCharges: string[];                 // nomes das taxas "metered": "cobrada pelo consumo"
  total: number;                            // lodging + charges (sem metered)
  minNights: number;                        // maior min_nights das temporadas tocadas (1 se nenhuma)
  belowMinNights: boolean;
  matchingPackage: { name: string; total: number } | null } // pacote com nights == noites (só informativo)
```

- Use `nightlyBreakdown` (seasons.ts) e `quoteStay`/`buildChargeLines` (pricing.ts). **Não reescreva** cálculo de preço.
- `StayContext`: `{ nights, guests, includedGuests: chalet.baseGuests }`.
- `fromPrice(chalet, today)`: o menor valor entre a diária base e as temporadas futuras. É o "a partir de R$ X / noite".

### 2.5 `whatsapp.ts`

- `whatsappUrl(phoneDigits, text)` → `https://wa.me/${phone}?text=${encodeURIComponent(text)}`.
- `bookingMessage({ chaletName, checkIn, checkOut, nights, guests })` gera o texto. Sem datas: `"Olá! Vi o site e gostaria de um orçamento para o Bangalô Sora."`. Com datas: `"Olá! Vi o site e gostaria de um orçamento para o Bangalô Sora, de 05/12 a 08/12 (3 noites), para 2 pessoas."`. Use `formatDayMonth` e `pluralize` do projeto. Não inclua o valor estimado na mensagem: o preço final é da dona.
- `generalMessage(businessName)` → `"Olá! Vi o site dos Bangalôs da Cleide e gostaria de mais informações."` (usada no botão "Falar no WhatsApp" do topo e da chamada final).
- `mapsEmbedUrl(query)` → `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`. `mapsLinkUrl(query)` → `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`.

### 2.6 Testes: `src/features/site/domain/*.test.ts`

Cubra pelo menos:

- `busyNights` com um intervalo de 3 noites, a saída fora do conjunto e dois intervalos colados.
- `canStay`: a saída no dia de entrada de outra reserva é permitida, e atravessar uma noite ocupada não é.
- `nextSelection`: cada caminho descrito em 2.2, incluindo dia passado e "checkout-only".
- `monthGrid` de dezembro/2026 com 2 casas vazias (1º é terça) e de janeiro/2027 com 5 (1º é sexta).
- `estimateStay` com os dados reais: Sora, 3 noites, 2 pessoas, taxa R$ 250 → hospedagem 1.650, total 1.900. Também: temporada com `min_nights = 3` e estadia de 2 → `belowMinNights`, taxa `metered` → vai para `pendingCharges`, pacote de 3 noites → `matchingPackage`.
- `bookingMessage`: singular e plural ("1 noite" / "1 pessoa").
- `whatsappUrl`: acentos e espaços codificados.

**Commit:** `feat(site): regras puras do calendário, estimativa e WhatsApp`.

---

## Etapa 3 — Dados e serviços

### 3.1 Cliente Supabase público: `src/lib/supabase/public.ts`

```ts
import "server-only";
import { createClient } from "@supabase/supabase-js";
// Cliente anônimo SEM cookies: permite cache/ISR da página pública.
export function createSupabasePublicClient() {
  /* env.NEXT_PUBLIC_SUPABASE_URL + ANON_KEY,
  auth: { persistSession: false, autoRefreshToken: false } */
}
```

Só a chave anon. O ESLint permite `@supabase/*` só em `src/lib/supabase`, então este arquivo fica lá.

### 3.2 `src/features/site/data/site.repository.ts`

- `fetchPublicSite(db, slug, preview)` chama `rpc("public_site", …)`.
- `fetchBusyRanges(db, slug, from, to, preview)` chama `rpc("public_site_busy", …)`.
- `publicPhotoUrl(path)`: monte a URL pública com `db.storage.from("site-photos").getPublicUrl(path)`. Esse método não faz chamada de rede.
- Funções da dona (etapa 6): `getSiteSettings`, `upsertSiteSettings`, `listSitePhotos`, `insertSitePhoto`, `updateSitePhoto`, `deleteSitePhoto`, `reorderSitePhotos`, mais o upload pelo `uploadToBucket` de `src/lib/supabase/storage.ts`.

### 3.3 `src/features/site/schemas.ts` (zod v4)

- `publicSiteSchema`: valida o JSON de `public_site` e converte de snake_case para o formato de `SiteData`. Um campo inválido **não pode derrubar a página**: use `.catch()` nos campos opcionais e descarte fotos ou temporadas inválidas, como faz `parseQuoteLines`.
- `siteSettingsFormSchema`: slug, `enabled`, WhatsApp (aceita "(73) 99986-6477" e normaliza para `5573999866477` com `src/lib/masks.ts`, se tiver o helper), endereço e busca do mapa.
- `sitePhotoFormSchema`: legenda, descrição (alt), bangalô ou área comum, capa e galeria.
- `chaletSiteFieldsSchema`: subtítulo e destaques (até 6, com 1 a 30 caracteres cada).

### 3.4 `src/features/site/services/`

- `get-public-site.ts` → `getPublicSite({ slug, preview })`:
  1. Busca `public_site` e `public_site_busy` **em paralelo** (`Promise.all`), de `todayIso()` até `todayIso() + 365`.
  2. Valida com o schema, converte `path` em URL e separa `hero`, as fotos de cada bangalô e `gallery`.
  3. Devolve `{ site: SiteData, busy: BusyRange[], today: IsoDate }` ou `null`.
- `site-settings.ts`: os serviços da dona, chamados pelas actions da etapa 6.

### 3.5 Variável de ambiente

Acrescente o `SITE_SLUG` em um módulo **server-only**, por exemplo `src/lib/site-env.ts` com zod (`z.string().regex(...)`). Não use `NEXT_PUBLIC_`. Valor em produção: `bangalos-da-cleide`. Documente no `docs/deploy.md` e peça ao dono para adicionar a variável na Vercel; não adicione sozinho.

**Commit:** `feat(site): repositório e serviço da página pública`.

---

## Etapa 4 — Rota, segurança e SEO

### 4.1 Rota fora do app logado

- `src/app/(site)/layout.tsx`: layout próprio, sem `BottomNav`/`Sidebar`, `lang="pt-BR"` já vem do root, fundo `bg-site-sand`. Verifique o que o `src/app/layout.tsx` (root) injeta, como o tema e o `KeyboardManager`. A página precisa ficar **sempre clara**: aplique a paleta `site-*` direto, sem os tokens do tema.
- `src/app/(site)/reservar/page.tsx` é um Server Component:
  - `const preview = (await searchParams).previa === "1"`. Na prévia, use o cliente com cookies (`createSupabaseServerClient`) para o `auth.uid()` funcionar. Fora da prévia, use o cliente público.
  - `getPublicSite(...)`; se `null` → `notFound()`.
  - `export const revalidate = 300`, para as datas ocupadas atualizarem a cada 5 minutos. Com `?previa=1`, a rota tem que ficar dinâmica. Se misturar os dois modos complicar, faça a prévia numa rota separada, `src/app/(app)/configuracoes/site/previa/page.tsx`, reaproveitando os mesmos componentes.
- `src/lib/supabase/middleware.ts`: acrescente `"/reservar"` em `PUBLIC_PATHS`, com um comentário ("página pública do site: só dados do bangalô e datas ocupadas"). Atualize ou crie o teste da lista de rotas públicas, se existir.

### 4.2 CSP: o mapa do Google precisa de `frame-src`

Hoje `frame-src 'none'` em `src/lib/security-headers.ts` bloqueia o mapa.

- Acrescente em `SecurityHeadersInput` uma opção `allowMapsFrame?: boolean`. Com ela, `frame-src` passa a `https://www.google.com https://maps.google.com`. **Só** para `/reservar`.
- Em `next.config.ts`, faça duas regras em `headers()`: uma para `source: "/reservar"` com `allowMapsFrame: true` e a regra geral para as outras rotas. **Atenção:** se duas regras casarem a mesma rota, o Next envia os dois cabeçalhos. A regra geral precisa de lookahead negativo, por exemplo `source: "/((?!reservar(?:/|$)).*)"`. Confira com `curl -I` no `next start` local que `/reservar` recebe **um** CSP só, e que `/` continua com `frame-src 'none'`.
- Atualize `security-headers.test.ts` com os dois casos.
- `img-src` já inclui a origem do Supabase, então as fotos públicas funcionam. As fontes do `next/font` são servidas pelo próprio app.

### 4.3 Imagens

- Use `next/image` nas fotos. Em `next.config.ts`, acrescente `images.remotePatterns` para `https://<ref>.supabase.co/storage/v1/object/public/site-photos/**`, montado a partir de `NEXT_PUBLIC_SUPABASE_URL`. Se o otimizador de imagens da Vercel no plano gratuito virar problema de cota, use `unoptimized` e confie no tamanho já reduzido no envio (1600 px, JPEG 0,8).
- A capa leva `priority` e `sizes="(min-width: 1024px) 50vw, 100vw"`. As demais carregam com lazy.

### 4.4 SEO e compartilhamento

- `generateMetadata`:
  - title: `"Bangalôs da Cleide — bangalôs de praia em Guaratiba, Prado (BA)"`
  - description: `"Bangalôs para até 6 pessoas em Guaratiba, Prado – BA, com ar-condicionado, mezanino e cozinha. Veja as datas livres e peça seu orçamento pelo WhatsApp."`
  - `openGraph` com a foto da capa (`locale: "pt_BR"`, `type: "website"`), `alternates.canonical`, `robots: { index: true }`.
- JSON-LD `LodgingBusiness` num `<script type="application/ld+json">`: name, address (`streetAddress`, `addressLocality: "Prado"`, `addressRegion: "BA"`, `postalCode: "45980-000"`, `addressCountry: "BR"`), image, url e `priceRange` (por exemplo "R$ 550–600"). **Sem `telephone`**, porque o dono não quer o número exposto.
- `robots.txt`: confira se existe (`public/robots.txt` ou `src/app/robots.ts`). O resto do app pode continuar `noindex`, mas `/reservar` precisa estar **liberado**. Se não existir nada, crie `src/app/robots.ts` com `allow: ["/reservar"]`, `disallow: ["/"]` e o `sitemap`. Crie também `src/app/sitemap.ts` só com `/reservar`.

**Commit:** `feat(site): rota pública /reservar, CSP do mapa e SEO`.

---

## Etapa 5 — Componentes da página (mobile first)

Siga a prévia **à risca** em textos, ordem e proporções. Estilo base para 390 px; `md:` e `lg:` ampliam para tablet e desktop, com a quebra principal em `lg` (1024 px). Use `min-h-dvh`, `pb-safe` e alvos de toque de pelo menos 44 px.

### 5.1 Tokens (em `globals.css`, dentro do `@theme`)

```css
/* Página pública (site) — paleta própria, sempre clara */
--color-site-sand: #f4ede1; /* fundo */
--color-site-paper: #fffaf2; /* cartões, botões claros */
--color-site-ink: #1e2a2e; /* texto e seção escura */
--color-site-ink-soft: #3f4a4c; /* parágrafos */
--color-site-muted: #5a5348; /* rótulos pequenos */
--color-site-line: #d9cbb2; /* divisórias, bordas */
--color-site-sea: #1f5e73; /* "sem pressa.", ícones, links */
--color-site-clay: #c0643a; /* botões principais, faixa final */
--color-site-clay-ink: #a24f2b; /* rótulos em caixa alta (sobrescritos) */
--color-site-night: #26353a; /* fundo do calendário */
--color-site-night-2: #2b3a3f; /* seletor de bangalô */
--color-site-night-line: #4b5b5f; /* borda de dia livre */
--color-site-busy: #3a4a4f; /* dia ocupado */
--color-site-peach: #f0a47c; /* estadia selecionada, rótulo da seção escura */
--color-whatsapp: #177a42; /* botão do WhatsApp (contraste AA com branco) */
```

**Fontes:** `Fraunces` hoje carrega só os pesos 500 e 600 (`src/app/layout.tsx`). A página usa **400 e itálico 400**, então acrescente `weight: ["400", "500", "600"]` e `style: ["normal", "italic"]`. Confira que o app não muda de aparência com isso.

### 5.2 Estrutura de arquivos (`src/features/site/components/`)

| Componente               | Tipo                                   | O que faz                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------ | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site-header.tsx`        | server + folha cliente `site-menu.tsx` | Nome do negócio (Fraunces 24/21 px) e "GUARATIBA · PRADO · BAHIA" (caixa alta, 12/11 px, `tracking-[0.14em]`). Desktop: links âncora (Bangalôs `#bangalos`, Disponibilidade `#reservar`, Como reservar `#como`, Localização `#local`) e o botão-pílula escuro "Reservar". Celular: botão de menu de 46 px, redondo, que abre uma lista simples com as mesmas âncoras (`<details>` ou um estado mínimo, com `aria-expanded`).                                                                                                                                                                             |
| `site-hero.tsx`          | server                                 | Celular: foto primeiro (420 px, `rounded-[26px]`) e depois o texto. Desktop: duas colunas, texto à esquerda e foto à direita com 560 px de altura e `rounded-[28px]`. Sobrescrito "BANGALÔS DE PRAIA NO SUL DA BAHIA" (clay-ink). H1 "Pé na areia, _sem pressa._" (Fraunces 400, 76 px no desktop e 48 px no celular, a parte em itálico na cor `site-sea`). Parágrafo do protótipo. Botões "Ver datas livres" (clay → `#reservar`) e "Falar no WhatsApp" (contorno, só no desktop, com `generalMessage`). Etiqueta sobre a foto com a legenda da capa.                                                  |
| `booking-bar.tsx`        | cliente                                | **Só `lg:`**. Cartão claro sobreposto à foto (`-mt-11`, sombra suave) com Bangalô, Entrada, Saída e Pessoas lidos do estado do planejador, mais o botão escuro "Escolher datas" (→ `#reservar`). Clicar em qualquer campo também rola até `#reservar`.                                                                                                                                                                                                                                                                                                                                                   |
| `site-highlights.tsx`    | server                                 | Três itens com ícone de traço `site-sea`, título em Fraunces 22 px e texto: "De frente para o mar", "Espaço para a família", "Reserva direta" (textos do protótipo). Grade de 3 colunas no desktop e lista no celular. **Se nenhum bangalô tiver um destaque com "mar", troque o primeiro item** por um texto neutro como "Pertinho da praia", para não prometer o que não é verdade.                                                                                                                                                                                                                    |
| `chalet-showcase.tsx`    | server + botão cliente                 | `id="bangalos"`. Título "Escolha o seu canto". Um bloco por bangalô; **no desktop os lados alternam** (foto à esquerda no 1º, à direita no 2º). Fotos: 1 grande (400 px no desktop, 280 px no celular) e uma fileira de 3 menores (150/104 px), cada uma com a etiqueta (`caption`). Subtítulo em caixa alta, nome em Fraunces 44/32 px, descrição, destaques (lista em 2 colunas no desktop, chips com borda no celular), "a partir de R$ X / noite" (`fromPrice`) e o botão "Ver datas do {nome curto}", que escolhe o bangalô no planejador e rola até `#reservar`. Nome curto = nome sem "Bangalô ". |
| `site-gallery.tsx`       | server                                 | `id="fotos"`. Só aparece se houver `gallery`. Título "Por dentro do {nome}" quando todas as fotos da galeria forem do mesmo bangalô ou da área comum dele; senão "Por dentro dos bangalôs". Desktop: mosaico de 4 colunas e 2 linhas de 280 px (1ª foto ocupando 2 linhas, 2ª duas colunas, 3ª 2 linhas, 4ª duas colunas), igual ao protótipo. Celular: 2 colunas (1ª e 2ª largas, 3ª e 4ª lado a lado). Mais de 4 fotos: mostre as 4 primeiras.                                                                                                                                                         |
| `booking-planner.tsx`    | **cliente**                            | Seção escura `id="reservar"`, descrita em 5.3.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `how-to-book.tsx`        | server                                 | `id="como"`. "Reservar é simples", 3 passos com números grandes em clay (textos do protótipo).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `site-location.tsx`      | server + `maps-embed.tsx` cliente      | `id="local"`. Sobrescrito "ONDE ESTAMOS", título "Guaratiba, Prado – BA" e **só o endereço** (`address_line`), **sem telefone**. Lista com Entrada "a partir das 12h", Saída "até as 10h" (dos bangalôs; se forem diferentes, "varia por bangalô"), Capacidade "até {max} pessoas" e Pagamento "Pix, sinal + saldo". Botão "Abrir no Google Maps" (`mapsLinkUrl`, `target="_blank" rel="noopener"`).                                                                                                                                                                                                     |
| `maps-embed.tsx`         | cliente                                | `<iframe title="Mapa: {business}" src={mapsEmbedUrl} loading="lazy" referrerPolicy="no-referrer-when-downgrade">` com `rounded-3xl`, 360 px no desktop e 220 px no celular. **Só monta o iframe quando a seção entra na tela** (`IntersectionObserver`). Antes disso, mostra um bloco `bg-[#dfe7e2]` com o pino.                                                                                                                                                                                                                                                                                         |
| `final-cta.tsx`          | server                                 | Faixa clay arredondada: "Tem uma data em mente?", o texto de apoio e o botão claro "Falar no WhatsApp" (`generalMessage`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `site-footer.tsx`        | server                                 | Nome em Fraunces, o endereço e "Reservas pelo WhatsApp". **Sem telefone.** Reserve espaço no fim (`pb-28` no celular) para a barra fixa não cobrir o conteúdo.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `mobile-booking-bar.tsx` | cliente                                | **Só no celular** (`lg:hidden`), `fixed bottom-0` com `pb-safe`, fundo paper e borda superior. À esquerda: sem datas, "{Bangalô}" e "a partir de R$ X/noite"; com datas, "{curto} · 05/12 a 08/12" e "Estimativa R$ 1.900". À direita, o botão verde "Pedir orçamento" com o link do WhatsApp do estado atual.                                                                                                                                                                                                                                                                                           |
| `site-photo.tsx`         | server                                 | Envolve `next/image` com `fill` e `object-cover`, cantos arredondados e a etiqueta opcional. Sem foto, mostra um bloco de cor (`#e3d3b8`) com o nome do bangalô, **nunca uma ilustração**.                                                                                                                                                                                                                                                                                                                                                                                                               |

**Estado compartilhado:** o planejador, a `BookingBar` e a `MobileBookingBar` usam o mesmo estado. Crie `booking-state.tsx` (`"use client"`) com um Context (`BookingProvider`) que guarda `{ chaletId, checkIn, checkOut, guests, month }` e expõe ações. A página envolve **só** essas peças com o provider: o resto continua Server Component.

**Estado na URL:** sincronize com `?bangalo=<id>&entrada=YYYY-MM-DD&saida=YYYY-MM-DD&pessoas=N` usando `history.replaceState`, para quem compartilhar o link abrir a mesma seleção. Valide os parâmetros com zod e ignore os inválidos.

### 5.3 `booking-planner.tsx` (o coração da página)

- Fundo `site-ink`, texto `site-sand`, padding 80 px no desktop e 48 px no celular.
- Sobrescrito "DISPONIBILIDADE" (peach) e título "Monte sua estadia".
- **Seletor de bangalô:** controle segmentado redondo (`bg-site-night-2`) com um botão por bangalô. O selecionado fica `bg-site-sand text-site-ink`. No celular, usa o nome curto, em 2 colunas. Use `role="radiogroup"`/`aria-checked`, ou botões com `aria-pressed`. Trocar de bangalô limpa as datas e limita as pessoas ao `maxGuests` do novo bangalô.
- **Calendário:** desktop mostra **2 meses lado a lado**; celular mostra **1 mês**, com setas de 44 px. Dá para navegar 12 meses, sem voltar antes do mês atual. Cabeçalho D S T Q Q S S. Cada dia é um `<button>` de 42 px com `aria-label="5 de dezembro, livre"`. Estados:
  - livre: borda `site-night-line`, texto sand
  - ocupado: `bg-site-busy`, texto `#8e9a9b`, riscado, `disabled`
  - passado: texto apagado, `disabled`
  - "checkout-only": aparência de ocupado, mas clicável
  - selecionado: `bg-site-peach text-site-ink font-semibold`
  - legenda: Livre, Ocupado, Sua estadia
- **Navegação por teclado:** as setas movem o foco entre os dias (roving tabindex) e Enter/Espaço escolhe. Se ficar complexo, aceite Tab entre os dias como mínimo e anote o desvio.
- **Resumo** (cartão paper, ao lado no desktop e embaixo no celular):
  - nome do bangalô (só no desktop)
  - Entrada / Saída: "Escolha" ou `dd/mm`
  - Pessoas: botões − e + (de 1 até `maxGuests`)
  - sem datas: "Escolha a entrada e a saída no calendário para ver a estimativa." Só com a entrada: "Agora escolha o dia da saída."
  - com datas: uma linha por grupo de `breakdown`, por exemplo "3 noites × R$ 550" ou "2 noites × R$ 700 (Réveillon)"; uma linha por taxa; as taxas `metered` aparecem como "Energia: cobrada pelo consumo"; e "Estimativa" com o total em Fraunces 34 px
  - aviso: "Valor aproximado. O preço final vem no orçamento, com a chave Pix para o sinal."
  - `belowMinNights`: aviso âmbar "Nesta época a estadia mínima é de N noites." (não bloqueia o WhatsApp)
  - `matchingPackage`: linha "Pacote {nome}: R$ X" como alternativa
  - botão verde "Pedir orçamento no WhatsApp" (56 px, redondo, ícone `MessageCircle`), `target="_blank" rel="noopener"`
  - caixa "Mensagem pronta: …" com o texto que vai ser enviado
- Sem `whatsapp_phone` cadastrado, esconda os botões de WhatsApp e mostre "Contato em breve". Isso não deve acontecer em produção.

### 5.4 Página

```tsx
// src/app/(site)/reservar/page.tsx (esboço)
<SiteHeader />
<SiteHero />
<BookingProvider initial={...}>
  <BookingBar />            {/* lg */}
  <SiteHighlights />
  <ChaletShowcase />        {/* botões "Ver datas" usam o provider */}
  <SiteGallery />
  <BookingPlanner />
  <HowToBook />
  <SiteLocation />
  <FinalCta />
  <SiteFooter />
  <MobileBookingBar />      {/* celular */}
</BookingProvider>
```

Componentes server dentro do provider funcionam (são passados como children). Só os que usam o estado precisam ser cliente.

### 5.5 Testes de componente

Siga o padrão do projeto (jsdom/Testing Library, se houver). Se o ambiente não subir o worker de jsdom ("reading 'bind'"), o problema é do ambiente: anote e confie nos testes de domínio e no E2E.

**Commit:** `feat(site): página pública com bangalôs, galeria, calendário e WhatsApp`.

---

## Etapa 6 — Configurações › Página do site (para a dona)

A dona usa o celular e tem pouca familiaridade com tecnologia. Textos simples, uma coisa por cartão.

1. `src/app/(app)/configuracoes/site/page.tsx` e um item "Página do site" na lista de `configuracoes/page.tsx` (ícone `Globe`).
2. **Cartão "Endereço da página":** o link `https://admbangalo.vercel.app/reservar`, um botão "Copiar link" e um botão "Ver como fica" (abre a prévia, `?previa=1`). Um interruptor "Página no ar" (`enabled`), com a explicação "Quando desligado, ninguém vê a página."
3. **Cartão "Contato":** WhatsApp com máscara `(73) 99986-6477`, endereço e o "nome no Google Maps" (com a dica "o nome que aparece no seu perfil do Google").
4. **Cartão "Fotos do site":**
   - Agrupe por bangalô e por "Área comum". Cada foto tem miniatura, legenda, "Descrição da foto" (obrigatória; a dica explica que é para quem não enxerga), setas ↑↓ para ordenar, "Usar na capa" (rádio), "Mostrar na galeria" (interruptor) e "Remover" com `ConfirmSubmit`.
   - Envio: `shrinkImage` (1600 px, 0,8) antes do upload, aceitando jpeg/png/webp de até 2 MB depois de reduzir. Caminho `<owner_id>/<uuid>.jpg` em `site-photos`. Valide o caminho no servidor, como `isOwnChaletPhotoPath`.
   - Ao remover, apague o arquivo do bucket e a linha.
5. **No formulário do bangalô** (`chalet-form.tsx`): uma seção "No site" com "Mostrar no site" (`show_on_site`), "Frase curta" (`site_subtitle`, até 80 caracteres) e "Destaques" (até 6 etiquetas curtas, adicionar e remover).
6. Actions (`"use server"`) com `revalidatePath("/reservar")` depois de salvar qualquer coisa, para a página atualizar na hora.

**Commit:** `feat(site): configurações da página do site e fotos`.

---

## Etapa 7 — Testes E2E e conferência visual

1. `e2e/pagina-publica.spec.ts` (Playwright, **sem login**). Use o seed do E2E com uma página ligada, 2 bangalôs, uma reserva confirmada com um hóspede "Hóspede Secreto" e um bloqueio iCal:
   - `GET /reservar` responde 200 e mostra os nomes dos bangalôs. O HTML **não contém** "Hóspede Secreto" nem o número do WhatsApp em texto visível (só no `href`).
   - Em 390×844: escolhe entrada e saída livres, vê a estimativa e confere que o `href` do botão "Pedir orçamento" começa com `https://wa.me/55` e contém o texto codificado com as datas.
   - Não deixa atravessar um dia ocupado: o clique vira nova entrada.
   - Em 1440×900: os 2 meses aparecem lado a lado e a barra de reserva da capa reflete as datas escolhidas.
   - Com a página desligada, `/reservar` responde 404.
   - O cabeçalho `Content-Security-Policy` de `/reservar` contém `frame-src https://www.google.com`; o de `/login` contém `frame-src 'none'`.
2. Rode tudo: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:db`, `npm run test:e2e`.
3. Conferência visual local (`npm run dev`), com prints em 390, 768 e 1440 px, comparando com a prévia aprovada:
   - Ordem das seções e textos iguais.
   - Nada estoura na horizontal em 390 px.
   - A barra fixa do celular não cobre o rodapé.
   - Fluxo só com teclado: Tab chega ao calendário, escolhe datas e chega ao botão do WhatsApp.
   - Contraste AA: atenção aos textos pequenos `site-muted` sobre `site-sand` e `#b9c2c0` sobre `site-night`.
4. Atualize `docs/seguranca.md` (as funções públicas novas, o bucket público, o CSP do mapa) e `docs/arquitetura.md` (a feature `site`).
5. Abra o PR com descrição, prints e a lista do que precisa de autorização:
   - aplicar a 0025 em produção
   - rodar `seed-site.sql`
   - criar `SITE_SLUG` na Vercel

**Não mescle.** Pergunte ao dono.

---

## Etapa 8 — Conteúdo real, ativação e Google Empresa (com o dono)

1. Com autorização: aplicar a 0025 em produção, rodar `seed-site.sql` e adicionar `SITE_SLUG=bangalos-da-cleide` na Vercel.
2. Mesclar o PR quando o dono disser "mescle".
3. Subir as fotos pela tela **Configurações › Página do site**, como a dona faria. As fotos já tratadas estão em `C:\code\fotos-pagina-publica\` (fora do repositório; **não** commitar fotos no repositório). A ordem sugerida, tirada da prévia aprovada, é:

   | Arquivo                   | Bangalô / área      | Legenda                      | Capa | Galeria | Descrição (alt)                                                    |
   | ------------------------- | ------------------- | ---------------------------- | ---- | ------- | ------------------------------------------------------------------ |
   | `01-capa-piscina-mar.jpg` | Área comum (Sora)   | Piscina do Condomínio Aurora | ✅   |         | Piscina do condomínio cercada de coqueiros, com a praia ao fundo   |
   | `02-jardim-mar.jpg`       | Sora (1ª, a grande) | Vista do jardim para o mar   |      |         | Jardim com coqueiros, a lagoa e a praia ao fundo                   |
   | `03-quarto.jpg`           | Sora                | Quarto                       |      |         | Quarto com cama de casal, cama de solteiro e luminárias de macramê |
   | `04-luminarias-sala.jpg`  | Sora                | Sala                         |      |         | Luminárias de bambu sobre o painel de madeira                      |
   | `05-banheiro-pedra.jpg`   | Sora                | Banheiro                     |      |         | Banheiro com parede de pedra e box de vidro                        |
   | `06-piscina-casas.jpg`    | Área comum (Sora)   | Piscina do condomínio        |      | ✅      | Piscina do condomínio com casas de telhado de cerâmica e coqueiros |
   | `07-cozinha.jpg`          | Sora                | Cozinha                      |      | ✅      | Cozinha com bancada de mármore, cooktop e geladeira                |
   | `08-banheiro-espelho.jpg` | Sora                | Banheiro                     |      | ✅      | Banheiro com espelho grande e luminárias de bambu                  |
   | `09-sala-jantar.jpg`      | Sora                | Sala de jantar               |      | ✅      | Mesa de jantar em mármore com painel ripado de madeira             |

   ⚠️ **Confirme com o dono** se todas essas fotos são mesmo do Sora. O Asahi 03 ainda não tem fotos; até lá ele aparece com o bloco de cor.

4. Ligar "Página no ar".
5. Conferir em produção no **celular** (navegador embutido, 390 px): capa, fotos, calendário com as datas reais, o botão do WhatsApp abrindo `wa.me/5573999866477` com a mensagem e o mapa carregando ao rolar. Depois, conferir no desktop.
6. Testar o link no WhatsApp: colar `https://admbangalo.vercel.app/reservar` numa conversa e ver se a prévia mostra a foto da capa e o título.
7. Passar ao dono a instrução para o Google Empresa: editar o perfil → Contato → Site → `https://admbangalo.vercel.app/reservar`.
8. Marcar todas as etapas como concluídas em "Andamento".

---

## Fora do escopo da v1 (anotar, não fazer)

- Gravar o pedido como orçamento "Pedido do site" antes de abrir o WhatsApp (exigiria proteção contra spam).
- Pagamento do sinal na própria página.
- Domínio próprio (ex.: `bangalosdacleide.com.br`); o código não muda, só o DNS e a URL canônica.
- Página em inglês/espanhol.
- Avaliações do Google na página (não inventar depoimentos).
