# Plano — Seções novas da página pública (`/reservar`)

> **Para quem vai executar (Claude Code):** siga as etapas **na ordem**. Antes de editar cada arquivo, **leia o arquivo inteiro** e copie o estilo que já está lá: componentes de `src/features/site/components/site-ui.tsx`, tokens `site-*`, comentários em português, testes ao lado do código. Não invente APIs. Se um nome citado aqui não existir, procure o equivalente com `grep`. Quando o plano e o código discordarem, o código vence: anote o desvio em "Andamento".

## Andamento

- ✅ Etapa 0: preparação
- ✅ Etapa 1: banco (migração 0027)
- ✅ Etapa 2: domínio (estadia mínima, fotos da galeria, ícones)
- ✅ Etapa 3: dados, schemas e serviços
- ✅ Etapa 4: componentes públicos novos
- ✅ Etapa 5: ajustes nos componentes existentes
- ✅ Etapa 6: Configurações › Página do site (para a dona)
- ✅ Etapa 7 (sem o item 6: o PR não foi aberto, por ordem do dono): testes, conferência visual e PR
- ⬜ Etapa 8: conteúdo real e ativação (com o dono). Parcial: só o `supabase/seed-site-secoes.sql` escrito (item 1); falta autorização para aplicar a migração e rodar o seed em produção.

Desvios do plano (o código vence):

- A `origin/main` já tinha a `0026_commission_installments.sql` e o teste `21_commission_installments.test.sql`. Por isso a migração deste plano é a **`0027_site_sections.sql`** e o teste de banco é o **`22_site_sections.test.sql`**. Onde o plano diz "0026", leia "0027".
- Acrescentei à 0027 uma constraint `site_settings_host_photo_owner` (a foto da anfitriã precisa estar na pasta do dono), no mesmo espírito da `site_photos_path_owner`.

---

## 0. Contexto e regras que não podem ser quebradas

- **Base:** a página `/reservar` já está no ar (PRs #97 a #99), com a feature `src/features/site/` e a migração `0025_public_site.sql`. Este plano **acrescenta seções**; não refaça o que já existe.
- **Prévia aprovada pelo dono:** canvas "Página pública dos bangalôs — prévia" (https://claude.ai/artifact/2K6rYZXdMHF9UFN2bAfiMc). Os arquivos-fonte atualizados estão no repositório:
  - `docs/pagina-publica/prototipo-desktop.dc.html` (página inteira, desktop)
  - `docs/pagina-publica/prototipo-celular.dc.html` (página inteira, celular)
  - `docs/pagina-publica/prototipo-galeria-desktop.dc.html` e `docs/pagina-publica/prototipo-galeria-celular.dc.html` (galeria aberta em tela cheia)

  São HTML com estilos inline. Servem de **referência de textos, ordem, cores e comportamento**. Reconstrua tudo com componentes React e Tailwind; não copie o formato `.dc.html`.

- **Responsividade (pedido explícito do dono):** as seções novas têm que se comportar **igual às que já estão em produção**. Mobile first, com a quebra principal em `lg` (1024 px), os mesmos paddings (`px-5 lg:px-10`, `max-w-[1240px]`) e os mesmos tamanhos de título (`text-[36px] lg:text-[52px]` nas seções). **Nunca** use grade com número fixo de colunas sem uma versão de celular antes (ex.: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`). Abaixo de `lg`, tudo empilha como no protótipo do celular.
- **Identidade visual:** só os tokens `site-*` de `globals.css`, Fraunces nos títulos (400, itálico `text-site-sea` nos destaques) e Inter no texto. Ícones de traço (`lucide-react`, `stroke-width` 1.6, cor `text-site-sea`). **Nada de emoji.**
- **Privacidade:** o telefone do WhatsApp continua **sem aparecer escrito** na página, só dentro dos links. Nada de dados de hóspedes.
- **Segurança:** sem chave `service_role`. O acesso anônimo continua **só** pela função `public_site(...)`, com `security definer`. Nenhuma tabela nova ganha leitura para `anon`.
- **Banco de produção** (`ruaqwmecmvybmrsappgc`): **nunca** aplique migração nem rode `insert`/`update` sem o dono escrever que autoriza. Valide tudo no Supabase local (`npm run test:db`).
- **Fluxo:** branch → PR → CI verde → **perguntar ao dono**. Mesclar ou publicar só quando ele escrever "mescle", "publique" ou "faça" para aquele PR. Depois de publicar, conferir no celular (390 px) e voltar para o desktop.
- **Fora do escopo** (o dono pediu para tirar): **não** marcar feriados no calendário e **não** esconder a estimativa em feriado. O calendário mostra só livre, ocupado e a estadia escolhida.

### Conteúdo aprovado (vai no seed da etapa 8, não fixo no código)

**Comodidades ("Em todos os bangalôs"):**

| Ícone           | Título                   | Texto                                                                            |
| --------------- | ------------------------ | -------------------------------------------------------------------------------- |
| `praia`         | De frente para a praia   | No Condomínio Residencial Aurora, pé na areia.                                   |
| `piscina`       | Piscina do condomínio    | Área comum com piscina para os hóspedes.                                         |
| `wifi`          | Wi-Fi de alta velocidade | Dá para trabalhar e ver filmes sem travar.                                       |
| `ar`            | Ar-condicionado e TV     | Ar em todos os cômodos.                                                          |
| `cozinha`       | Cozinha completa         | Geladeira, fogão, micro-ondas, liquidificador, panelas e louças. Café no coador. |
| `churrasqueira` | Churrasqueira própria    | Cada bangalô tem a sua.                                                          |
| `rede`          | Varanda com rede         | E uma mesa grande de madeira na frente.                                          |
| `cama`          | Roupa de cama inclusa    | Toalhas não estão inclusas: traga as suas.                                       |
| `carro`         | Estacionamento na rua    | Na rua do condomínio, sem limite de vagas e sem cobertura.                       |

**Regras da casa:**

| Rótulo                     | Texto                                                                                   |
| -------------------------- | --------------------------------------------------------------------------------------- |
| Hóspedes                   | Até 6 adultos por bangalô (regra do condomínio). Criança pequena: combine com a Cleide. |
| Pets                       | Pequeno porte, conforme as regras do contrato.                                          |
| Fumo                       | Proibido fumar dentro do bangalô.                                                       |
| Bebês                      | Não há berço nem cadeirão.                                                              |
| Horários                   | Entrada às 12h e saída às 10h, flexíveis: combine com a Cleide.                         |
| Silêncio, festas e visitas | Conforme o contrato da reserva.                                                         |

Nota abaixo das regras: "Os detalhes vão no contrato da reserva."

**Perguntas frequentes (nesta ordem):**

1. **Como faço a reserva?** Escolha o bangalô e as datas no calendário deste site e toque em "Pedir orçamento". A conversa abre no WhatsApp da Cleide com a mensagem pronta. A reserva é confirmada com o pagamento do sinal.
2. **Qual o valor do sinal e como pago o restante?** O sinal é de 50% do total, para confirmar a reserva. O restante pode ser pago em Pix parcelado até a chegada, ou no dia da chegada.
3. **Quais as formas de pagamento?** Pix, à vista ou parcelado até a data da chegada.
4. **E se eu precisar cancelar?** A devolução segue as condições do contrato da reserva, combinadas entre você e a Cleide.
5. **Tem estadia mínima?** Sim, 2 noites.
6. **E nos feriados?** Nos feriados nacionais, como Réveillon, Carnaval e Semana Santa, a hospedagem é por pacote, com preço a combinar com a Cleide pelo WhatsApp.
7. **Posso levar meu pet?** Pets de pequeno porte são bem-vindos, conforme as regras do contrato da reserva.
8. **Quantas pessoas cabem?** Até 6 adultos por bangalô, regra do condomínio. Criança pequena além disso: combine com a Cleide.
9. **Que horas é a entrada e a saída?** Entrada às 12h e saída às 10h. Os horários são flexíveis: combine com a Cleide.
10. **Preciso levar toalha?** Sim. A roupa de cama está inclusa, mas as toalhas não.
11. **Tem Wi-Fi?** Sim, internet de alta velocidade em todos os bangalôs.
12. **Qual o aeroporto mais próximo?** O de Porto Seguro. O condomínio fica em Guaratiba, Prado – BA.
13. **O que tem por perto?** Os bangalôs ficam perto do comércio de Guaratiba: mercado, padaria, restaurantes e farmácia.

**A anfitriã:**

- Título: "Um sonho antigo _em Guaratiba_"
- Nome: Cleide
- História, em 2 parágrafos (o texto tem `\n\n` entre eles):
  - "Guaratiba sempre foi o lugar da Cleide. Por muitos anos, ela vinha para cá como hóspede, alugando casas de temporada, e foi assim que nasceu o sonho de ter um cantinho dela de frente para este mar."
  - "Quando o sonho virou realidade, ela quis oferecer aos hóspedes o mesmo que sempre procurou: um lugar arrumado com carinho, pé na areia, para descansar sem pressa. Hoje é ela mesma quem recebe cada família e responde cada mensagem no WhatsApp."
- Frase em destaque: "Eu sempre quis ter a minha casa em Guaratiba. Hoje divido esse sonho com quem vem passar uns dias aqui." ⚠️ **Aguardando aprovação da Cleide.** Se ela não aprovar, a seção funciona sem a frase.
- Foto: `C:\code\fotos-pagina-publica\10-cleide.jpg`. Descrição (alt): "Cleide, a anfitriã, sorrindo de chapéu de palha e óculos de sol".

**Outros dados:**

- **Instagram:** `https://www.instagram.com/bangaloguaratibadacleide/` (@bangaloguaratibadacleide).
- **Estadia mínima geral:** 2 noites.
- **Energia:** "a combinar".
- **Taxa:** renomear a taxa "Taxa" (R$ 250) para **"Taxa de limpeza"**. É dado, não código.

---

## Etapa 0 — Preparação

1. `git checkout main && git pull`. Confira que a última migração é a `0025_public_site.sql`; se houver outra depois, use o próximo número livre no lugar de `0026`.
2. Crie a branch `feat/site-secoes-novas`.
3. Leia, inteiros:
   - `docs/plano-pagina-publica.md` (o plano anterior, com as regras da feature)
   - `supabase/migrations/0025_public_site.sql`
   - tudo em `src/features/site/` (domain, data, schemas, services, components, actions)
   - `src/app/(site)/reservar/page.tsx` e `src/app/(app)/configuracoes/site/page.tsx`
   - o teste de banco da 0025 em `supabase/tests/`
   - `e2e/pagina-publica.spec.ts`
4. Abra os quatro protótipos citados na seção 0 e mantenha-os abertos durante as etapas 4 e 5.

---

## Etapa 1 — Banco: `supabase/migrations/0026_site_sections.sql`

### 1.1 Novas colunas em `site_settings`

```sql
alter table site_settings
  add column min_nights      int  not null default 2 check (min_nights between 1 and 30),
  add column energy_note     text check (length(btrim(energy_note)) between 1 and 40),     -- "a combinar"
  add column instagram_url   text check (instagram_url ~ '^https://(www\.)?instagram\.com/[A-Za-z0-9._]{1,30}/?$'),
  add column host_name       text check (length(btrim(host_name)) between 1 and 40),
  add column host_story      text check (length(btrim(host_story)) between 1 and 1500),
  add column host_quote      text check (length(btrim(host_quote)) between 1 and 240),
  add column host_photo_path text,                                                      -- em site-photos
  add column amenities       jsonb not null default '[]'::jsonb
    check (jsonb_typeof(amenities) = 'array' and jsonb_array_length(amenities) <= 12),
  add column house_rules     jsonb not null default '[]'::jsonb
    check (jsonb_typeof(house_rules) = 'array' and jsonb_array_length(house_rules) <= 10);
```

- `amenities`: lista de `{ "icon": "<chave>", "title": "...", "text": "..." }`. As chaves de ícone válidas ficam no domínio (2.3), e o banco só limita o tamanho. O zod valida o resto.
- `house_rules`: lista de `{ "label": "...", "text": "..." }`.
- `host_photo_path`: o mesmo padrão de caminho das fotos do site (`<owner_id>/<uuid>.jpg` no bucket `site-photos`). Valide no servidor como `photo.ts` já faz.

### 1.2 Fotos no Instagram

```sql
alter table site_photos add column in_instagram boolean not null default false;
```

A página mostra no máximo 6 fotos com `in_instagram`. O limite fica no zod e na tela, não no banco.

### 1.3 Perguntas frequentes: tabela `site_faqs`

```sql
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
```

### 1.4 `public_site` devolve os campos novos

Recrie a função (`create or replace`), mantendo **tudo** o que ela já devolve e acrescentando:

- `min_nights`, `energy_note`, `instagram_url`, `host_name`, `host_story`, `host_quote`, `host_photo_path`, `amenities`, `house_rules`
- em cada foto: `in_instagram`
- `faqs`: `[{ question, answer }]` ordenado por `position, created_at`

Mantenha `security definer`, o `search_path` e os `grant`/`revoke` iguais aos da 0025. Rode `revoke execute ... from public; grant execute ... to anon, authenticated;` de novo, porque recriar a função não preserva a assinatura se ela mudar.

### 1.5 Testes de banco

Crie `supabase/tests/<próximo>_site_sections.test.sql` no formato pgTAP dos existentes. Cubra:

1. `anon` **não** lê `site_faqs` direto.
2. `public_site` devolve `faqs` na ordem de `position`, e devolve `amenities`, `house_rules`, `min_nights` e `instagram_url`.
3. Check constraints: `min_nights = 0` falha; `instagram_url = 'https://evil.com/x'` falha; 13 comodidades falham.
4. Outro dono não vê as perguntas da Cleide.

Atualize `src/types/database.ts`, à mão se o `gen types` gerar diff enorme.

**Commit:** `feat(site): campos de comodidades, regras, perguntas, anfitriã e Instagram`.

---

## Etapa 2 — Domínio (`src/features/site/domain/`)

### 2.1 Estadia mínima geral

- Em `types.ts`, acrescente a `SiteData`: `minNights`, `energyNote`, `instagramUrl`, `host` (`{ name, story, quote, photo } | null`), `amenities`, `houseRules`, `faqs` e `instagramPhotos`.
- Em `estimate.ts`, `minNights` passa a ser o **maior** valor entre `site.minNights` e o `min_nights` das temporadas tocadas (hoje começa em 1). Mantenha o teste existente e acrescente:
  - sem temporada, com mínimo geral 2 → 1 noite fica `belowMinNights`;
  - temporada com 3 e mínimo geral 2 → vale 3.
- Em `availability.ts`, `nextSelection` recebe `minNights` e devolve `{ selection, warning: "min-nights" | null }`. Quando a pessoa escolhe uma saída com menos noites que o mínimo:
  - a entrada continua escolhida;
  - a saída **não** é aceita;
  - `warning = "min-nights"`.

  Ajuste os chamadores e os testes. Quem ainda espera só a seleção passa a usar `.selection`.

- O planejador mostra o aviso **"A estadia mínima é de N noites. Escolha outro dia de saída."** no lugar do texto de ajuda, até o próximo clique. O aviso âmbar "Nesta época a estadia mínima é de N noites." continua valendo para temporadas.

### 2.2 Fotos da galeria em tela cheia (`photo-order.ts` ou um arquivo novo `lightbox.ts`)

`lightboxPhotos(chalet, allPhotos)` devolve as fotos daquele bangalô, na ordem de `position`, seguidas das fotos de **área comum** (`chaletId = null`), com a capa por último entre as de área comum. Sem repetir.

Testes: um bangalô sem fotos próprias recebe só as de área comum; a ordem é preservada; nada se repete.

### 2.3 Ícones das comodidades (`amenity-icons.ts`)

Mapa fixo de chave → ícone do `lucide-react`. Confira os nomes no pacote instalado e use o mais parecido que existir:

| Chave           | Ícone                             |
| --------------- | --------------------------------- |
| `praia`         | `Waves`                           |
| `piscina`       | `WavesLadder` (ou `Waves`)        |
| `wifi`          | `Wifi`                            |
| `ar`            | `AirVent`                         |
| `tv`            | `Tv`                              |
| `cozinha`       | `CookingPot`                      |
| `churrasqueira` | `Flame`                           |
| `rede`          | `Armchair` (ou outro de descanso) |
| `cama`          | `BedDouble`                       |
| `carro`         | `Car`                             |
| `pet`           | `PawPrint`                        |
| `outro`         | `Check`                           |

Exporte `AMENITY_ICON_KEYS` para o zod e para o seletor da tela da dona. Uma chave desconhecida cai em `outro`.

**Commit:** `feat(site): estadia mínima geral, ordem da galeria e ícones`.

---

## Etapa 3 — Dados, schemas e serviços

1. **`schemas.ts`:** estenda `publicSiteSchema` com os campos novos. Itens inválidos de `amenities`, `house_rules` e `faqs` são **descartados**, sem derrubar a página, no mesmo padrão já usado para fotos e temporadas. Limites: no máximo 6 fotos de Instagram e no máximo 13 perguntas exibidas (as excedentes são ignoradas). Acrescente schemas de formulário para a etapa 6:
   - `amenitiesFormSchema`: lista de até 12 itens, título de 2 a 40 caracteres, texto de até 120, ícone em `AMENITY_ICON_KEYS`;
   - `houseRulesFormSchema`: até 10 itens;
   - `faqFormSchema`;
   - `hostFormSchema`;
   - `siteExtrasFormSchema`: estadia mínima, energia e Instagram (aceita `@usuario` ou a URL, e normaliza para a URL).
2. **`site.repository.ts`:** leitura e escrita de `site_faqs` (listar, criar, editar, remover, reordenar) e update dos campos novos de `site_settings`. Use `publicPhotoUrl` para `host_photo_path`.
3. **`get-public-site.ts`:** monte `host`, `instagramPhotos` (as fotos com `in_instagram`, até 6), `faqs`, `amenities`, `houseRules`, `minNights` e `energyNote`. Passe `minNights` e `energyNote` para o `BookingProvider`.
4. **`seo.ts` / `site-json-ld.tsx`:** acrescente um JSON-LD `FAQPage` com as perguntas, ao lado do `LodgingBusiness`, e `sameAs: [instagramUrl]` no `LodgingBusiness`.

**Commit:** `feat(site): dados e serviço das seções novas`.

---

## Etapa 4 — Componentes públicos novos (`src/features/site/components/`)

Todos são **Server Components**, exceto onde está marcado. Os textos vêm dos dados, nunca fixos no componente, exceto títulos e rótulos de seção.

| Componente                              | O que faz                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site-amenities.tsx`                    | `id="comodidades"`. Sobrescrito "EM TODOS OS BANGALÔS", título "Tudo pronto para _você chegar_" e o texto de apoio "Os bangalôs têm as mesmas comodidades e as mesmas regras. Escolha pelo jeito de cada um." (no celular, só a primeira frase). Lista `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`, `gap-x-10`. Cada item tem borda superior `border-site-line`, ícone de 26/28 px `text-site-sea` à esquerda, título em Fraunces 19/21 px e texto em 15 px `text-site-ink-soft`. Embaixo, o cartão `bg-site-paper rounded-[22px] lg:rounded-3xl` com "Regras da casa" (Fraunces 26/30 px) e um `<dl>` em `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` (rótulo `dt` em caixa alta 12/13 px `text-site-muted` com `tracking-[0.08em]`, texto `dd`). No fim, a nota "Os detalhes vão no contrato da reserva." Sem comodidades nem regras, a seção não aparece.                     |
| `site-host.tsx`                         | `id="anfitria"`. Desktop: foto à esquerda (`lg:flex-[1_1_420px]`, 560 px de altura, `rounded-[28px]`, `next/image` com `object-cover` e `object-position: center 35%`) e texto à direita. Celular: foto em cima (400 px, `rounded-3xl`, `center 30%`) e o texto embaixo. A foto leva a etiqueta "{nome}, a anfitriã" (pílula paper). Sobrescrito "A ANFITRIÃ", título "Um sonho antigo _em Guaratiba_", parágrafos da história (divididos por linha em branco), `blockquote` com borda esquerda `border-site-clay`, frase em Fraunces itálico 22/28 px `text-site-sea` e `cite` "— {nome}". Botão verde "Falar com a {nome}" com a mensagem geral. Sem história, a seção não aparece; sem foto, mostra o bloco de cor; sem frase, não mostra o `blockquote`.                                                                                                                    |
| `site-faq.tsx`                          | `id="perguntas"`. Desktop: coluna esquerda (`lg:flex-[1_1_340px]`) com sobrescrito "DÚVIDAS", título "Perguntas frequentes", o texto "Não achou o que procurava? A Cleide responde pelo WhatsApp." e o botão contornado "Perguntar no WhatsApp"; à direita (`lg:flex-[2_1_560px]`), a lista. Celular: título, lista e o botão embaixo. **Use `<details>`/`<summary>` nativos** (sem JS): a primeira pergunta abre com `open`; o `summary` tem pelo menos 56/64 px de altura, texto 16/18 px semibold e um círculo de 30/32 px com "+", que vira "−" quando aberto (`group-open:`); a resposta em 15/17 px `text-site-ink-soft`. Esconda o marcador padrão (`list-none`, `[&::-webkit-details-marker]:hidden`).                                                                                                                                                                  |
| `site-instagram.tsx`                    | `id="instagram"`. Sobrescrito "NO INSTAGRAM", título "Viva antes _de chegar_" e o botão contornado com ícone do Instagram e "@{usuario}" (extraído da URL). Grade `grid-cols-3 gap-1.5 lg:grid-cols-6 lg:gap-3` de fotos quadradas (`aspect-square`, `rounded-[14px] lg:rounded-[18px]`), cada uma com link para o perfil (`target="_blank" rel="noopener"`, `aria-label="Ver no Instagram: {alt}"`). No celular o botão fica embaixo da grade, com a largura toda. Sem `instagramUrl`, a seção não aparece; sem fotos, mostra só o título e o botão.                                                                                                                                                                                                                                                                                                                           |
| `photo-lightbox.tsx` (**cliente**)      | Galeria em tela cheia, como nos protótipos de galeria. Fundo `#141c1f`, topo com o nome do bangalô em Fraunces, contador "3 / 9" e botão X de 46/48 px. No centro, a foto com `object-contain`; no desktop, setas de 56 px nas laterais; no celular, setas de 44 px sobrepostas à foto, com fundo translúcido. Embaixo, a legenda, a dica "Deslize para o lado ou use as setas" (só no celular) e a faixa de miniaturas: a atual com borda `site-peach`, as outras com opacidade 0,55, rolagem horizontal no celular. Use `<dialog>` com `showModal()`. Esc fecha (nativo do `dialog`); ← e → trocam de foto **só com o diálogo aberto**; o foco volta ao botão que abriu. Deslizar com o dedo usa pointer events, com limiar de cerca de 40 px. A rolagem da página fica travada enquanto aberto. Só carregue a imagem atual e as vizinhas (`next/image` com `sizes="100vw"`). |
| `open-gallery-button.tsx` (**cliente**) | Pílula escura `bg-site-ink text-site-sand`, 40 px de altura, ícone `Images` e "Ver as N fotos", sobre a foto grande de cada bangalô (canto inferior direito no desktop, esquerdo no celular). Abre o `PhotoLightbox` com `lightboxPhotos(...)`. Só aparece quando há **2 ou mais** fotos.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

**Commit:** `feat(site): seções de comodidades, anfitriã, perguntas, Instagram e galeria em tela cheia`.

---

## Etapa 5 — Ajustes nos componentes existentes

1. **`public-site-page.tsx`:** a nova ordem, igual à do protótipo:
   - `SiteHero`
   - `BookingBar`
   - `SiteHighlights`
   - `ChaletShowcase`
   - `SiteGallery`
   - **`SiteAmenities`**
   - `BookingPlanner`
   - `HowToBook`
   - **`SiteHost`**
   - **`SiteFaq`**
   - `SiteLocation`
   - **`SiteInstagram`**
   - `FinalCta`
   - `SiteFooter`

   No ramo sem bangalôs (`!initial`), inclua comodidades, anfitriã, perguntas e Instagram também.

2. **`site-header.tsx` e `site-menu.tsx`:** links na ordem Bangalôs (`#bangalos`), Disponibilidade (`#reservar`), **Comodidades** (`#comodidades`), **Perguntas** (`#perguntas`) e Localização (`#local`). "Como reservar" sai do menu; a seção continua na página.
3. **`chalet-showcase.tsx`:** acrescente o `OpenGalleryButton` sobre a foto grande. As miniaturas também abrem o lightbox na foto correspondente.
4. **`site-gallery.tsx`:** tocar numa foto do mosaico abre o lightbox naquela foto (lista: todas as fotos da galeria).
5. **`booking-planner.tsx` / `booking-state.tsx`:**
   - passe `minNights` para `nextSelection` e mostre o aviso de mínimo (2.1);
   - a linha das taxas usa o nome da taxa (depois do seed: "Taxa de limpeza");
   - com `energyNote`, acrescente a linha **"Energia"** com o valor **"a combinar"** em `text-site-ink-soft`, sem somar no total (mesmo estilo de `pendingCharges`).
6. **`site-footer.tsx`:** com `instagramUrl`, um link para o Instagram: botão redondo de 44 px com o ícone no desktop; ícone e "@usuario" no celular.
7. **`mobile-booking-bar.tsx`:** nenhuma mudança de comportamento (ela continua aparecendo só com a estadia montada).

**Commit:** `feat(site): ordem das seções, menu, galeria nos bangalôs, estadia mínima e energia`.

---

## Etapa 6 — Configurações › Página do site (para a dona)

A dona usa o celular e tem pouca familiaridade com tecnologia. Uma coisa por cartão, textos simples, botões de pelo menos 44 px e o padrão de formulário das outras telas (`FormState`, `ConfirmSubmit` para remover).

1. **Cartão "Reservas":**
   - "Estadia mínima (noites)": número de 1 a 30;
   - "Energia": texto curto, com a dica "Ex.: a combinar. Deixe vazio para não mostrar."
2. **Cartão "Comodidades":** lista editável com ícone (seletor com os ícones de 2.3 desenhados, não só o nome), título e texto. Botões para adicionar (até 12), remover e mover com ↑ e ↓.
3. **Cartão "Regras da casa":** lista editável com rótulo e texto, até 10.
4. **Cartão "Perguntas frequentes":** lista de `site_faqs` com pergunta, resposta, ↑ ↓, editar e remover, e o botão "Adicionar pergunta".
5. **Cartão "A anfitriã":**
   - nome;
   - foto: envio com `shrinkImage` para `site-photos`, como as outras fotos;
   - história, num campo grande, com a dica "Deixe uma linha em branco entre os parágrafos.";
   - "Frase em destaque".
6. **Cartão "Instagram":** link do perfil (aceita `@usuario`). No cartão de fotos que já existe, cada foto ganha o interruptor **"Mostrar no Instagram"**, com o aviso de que só as 6 primeiras aparecem.
7. Todas as actions chamam `revalidatePath("/reservar")` (e a rota da prévia) depois de salvar.

**Commit:** `feat(site): configurações das seções novas`.

---

## Etapa 7 — Testes, conferência visual e PR

1. **Unitários:** domínio (2.1, 2.2, 2.3) e schemas (itens inválidos descartados, `@usuario` vira URL, limites).
2. **E2E**, em `e2e/pagina-publica.spec.ts`:
   - as seções Comodidades, Regras da casa, Perguntas frequentes, A anfitriã e Instagram aparecem, com os textos do seed de teste;
   - a primeira pergunta abre por padrão; clicar em outra abre a resposta;
   - "Ver as N fotos" abre o diálogo; → avança e o contador muda; Esc fecha e o foco volta ao botão;
   - escolher só 1 noite mostra "A estadia mínima é de 2 noites" e a saída não é aceita; 2 noites mostram a estimativa;
   - a linha "Energia: a combinar" aparece na estimativa;
   - o telefone continua sem aparecer em texto visível;
   - o JSON-LD `FAQPage` está na página.
3. **Comandos:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:db`, `npm run test:e2e`.
4. **Conferência visual** local em **390, 768, 1024 e 1440 px**, comparando com os protótipos:
   - nenhuma grade espremida: em 768 px as comodidades ficam em 2 colunas, em 390 px em 1;
   - nada estoura na horizontal;
   - abaixo de 1024 px a página inteira segue o layout de celular, como as seções que já existem;
   - a galeria em tela cheia funciona com o dedo (emulação de toque) e com o teclado.
5. Atualize `docs/arquitetura.md` (componentes novos) e `docs/seguranca.md` (`site_faqs` e os campos novos de `public_site`).
6. Abra o PR com prints em 390 e 1440 px e a lista do que precisa de autorização:
   - aplicar a 0026 em produção;
   - rodar `supabase/seed-site-secoes.sql`.

**Não mescle.** Pergunte ao dono.

---

## Etapa 8 — Conteúdo real e ativação (com o dono)

1. Escreva `supabase/seed-site-secoes.sql` (fora da migração) com **todo o conteúdo aprovado** da seção 0:
   - em `site_settings`: `min_nights = 2`, `energy_note = 'a combinar'`, `instagram_url`, `host_name`, `host_story`, `host_quote`, `amenities` e `house_rules`;
   - as 13 perguntas em `site_faqs`, com `position` de 1 a 13;
   - a troca de nome: `update fees set name = 'Taxa de limpeza' where name = 'Taxa' and owner_id = <dono>`.

   Use o `owner_id` do perfil "Bangalôs da Cleide" como no seed anterior. **A frase da anfitriã só entra se o dono confirmar que a Cleide aprovou**; senão, deixe `host_quote` nulo.

2. **Com autorização:** aplicar a 0026 em produção e rodar o seed.
3. Mesclar quando o dono disser "mescle".
4. A dona (ou o dono) sobe a foto `C:\code\fotos-pagina-publica\10-cleide.jpg` em **Configurações › Página do site › A anfitriã** e marca "Mostrar no Instagram" em 6 fotos. A prévia usou, nesta ordem: capa (piscina e mar), quarto, sala de jantar, jardim com o mar, luminárias da sala e piscina do condomínio.
5. Conferir em produção no **celular** (navegador embutido, 390 px) e depois no desktop:
   - cada seção nova aparece;
   - a galeria abre e fecha;
   - a estadia mínima funciona;
   - a linha de energia aparece;
   - o link do Instagram abre o perfil.
6. Marque todas as etapas como concluídas em "Andamento".
