# Plano — Corretores com telefone e comissão sobre a hospedagem

> **Para quem vai executar:** siga as etapas **na ordem**. Antes de editar cada arquivo, **leia o arquivo inteiro** e copie o estilo que já está lá (nomes, imports, comentários em português). Não invente APIs: se um nome citado aqui não existir, procure com `grep` o equivalente e use o que existe.

## Andamento (atualizado em 30/11/2026 — etapas 1 a 6 concluídas localmente)

- **Branch local** `feat/corretores-telefone-base-hospedagem` (a partir da `main` `23be6de`). **Sem push, sem PR.** A 0023 **não** foi aplicada em produção.
- ✅ **1.1 a 1.5** — `0023_brokers.sql` e `18_brokers.test.sql` validados no Supabase local: `npm run test:db` passou (18 arquivos, 135 testes).
- ✅ **1.6** tipos — editados à mão (`brokers` e `broker_id`); o `gen types` local sai em outro formato e o diff seria enorme.
- ✅ **2 a 6** — domínio, schemas, repositório, services, ações, telas da comissão (WhatsApp, quadrinho Hospedagem/Taxas, botão de WhatsApp), Configurações › Corretores, busca, testes unitários e E2E "comissão do corretor" (passou local, 3 testes do fluxo principal).
- ✅ `npm run lint`, `npm run typecheck`, `npm run test:db` e E2E passam; `npm test`: 336 testes passam, mas 4 arquivos de componente (jsdom) não sobem o worker neste Node/undici ("reading 'bind'") — problema do ambiente, não do código.
- ⚠️ **Desvios do plano:** (1) `updateBroker` também atualiza o `broker_name` das reservas ligadas ao corretor (se isso falhar, o cadastro volta ao nome/telefone antigos) e o formulário avisa: "Mudar o nome também atualiza as reservas deste corretor."; (2) o telefone só é preenchido sozinho quando o campo está vazio ou já veio de um corretor salvo, e é limpo quando o nome deixa de bater (`phoneForBrokerName` em `domain.ts`); (3) o plano pedia `onPick` no campo de nome, trocado por essa regra nos formulários.
- ⬜ **7 e 8** pendentes (conferência visual e entrega).

---

## 0. Contexto e regras que não podem ser quebradas

- **Projeto:** `axcel0773/admBangalo` — Next.js 16 (App Router), TypeScript, Supabase, Vercel, **zod v4**.
- **Usuária principal:** a mãe do dono, usa no **celular**. Telas pensadas para 375 px, letra mínima 13 px, alvos de toque ≥ 40 px, textos simples.
- **O que falta (áudio da usuária):**
  1. **Guardar o telefone da corretora** (ex.: "Débora") e reaproveitar nas próximas reservas.
  2. **Comissão é só sobre a hospedagem, sem as taxas.** Ex.: reserva R$ 6.250 = R$ 6.000 hospedagem + R$ 250 taxa → comissão de 5% = R$ 300 (sobre 6.000). Hoje o app usa o total (mostra "4,8% do total" e o atalho de 5% daria R$ 313).
- **Camadas da feature:** `domain → schemas → data (repository) → services (server-only) → actions ("use server") → components → index.ts` (+ `client.ts` só com o que é seguro para componente de cliente).
- **Banco de produção** (`admbangalo-prod`, ref `ruaqwmecmvybmrsappgc`): **nunca** aplicar migração sem o dono escrever que autoriza. Até lá, tudo fica só no PR.
- **Migração `0022_reservation_hardening` já está em produção** e fixa `status = 'confirmed'` dentro de `create_reservation`. A nova versão da função **tem que manter isso**.
- **Fluxo:** branch → PR → CI verde → **perguntar ao dono antes de mesclar**. Nunca commitar direto na `main`.
- **Não renomear/remover** as colunas `broker_name`, `commission_amount`, `commission_paid_on`, `commission_method` de `reservations` (Despesas, Financeiro e a busca usam).
- **Visual:** só tokens do Tailwind (`bg-surface`, `text-ink-muted`, `bg-primary-soft`…), ícones `lucide-react`, `grid-cols-[minmax(0,1fr)]` para não estourar no celular.
- **Prévia aprovada** (artifact "Corretora e comissão"): sugestões com telefone ao digitar o nome, quadrinho "Hospedagem / Taxas (não entram)", botão de WhatsApp no cartão, lista em Configurações › Corretores.

**Branch:** `feat/corretores-telefone-base-hospedagem`

---

## 1. Banco — migração `0023_brokers.sql`

Arquivo novo: `supabase/migrations/0023_brokers.sql`.
**Leia antes:** `0014_expenses.sql` (padrão de tabela/RLS/`updated_at`), `0018_owner_consistency.sql` (`assert_same_owner` e gatilhos `aa_owner_refs`), `0020_broker_commission.sql` e `0022_reservation_hardening.sql` (versão atual de `create_reservation`).

### 1.1 Tabela `brokers`

```sql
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
```

> Confira em `0014` se a função se chama `set_updated_at` e se a policy é exatamente nesse formato; copie igual.

### 1.2 Ligar a reserva ao corretor

```sql
alter table reservations
  add column broker_id uuid references brokers(id) on delete set null;

create index reservations_broker_idx on reservations (broker_id) where broker_id is not null;
```

**Consistência de dono** (a reserva só pode apontar para corretor do mesmo dono). Em `0018`, o gatilho `aa_owner_refs` de `reservations` chama `check_reservation_refs_owner()`:

- recrie essa função acrescentando `perform assert_same_owner('brokers', new.broker_id, new.owner_id);`
- recrie o gatilho incluindo `broker_id`:
  `drop trigger aa_owner_refs on reservations;`
  `create trigger aa_owner_refs before insert or update of chalet_id, main_guest_id, broker_id, owner_id on reservations for each row execute function check_reservation_refs_owner();`
- Copie a assinatura exata de `0018` (`language plpgsql security definer set search_path = public, pg_temp`).

### 1.3 Aproveitar os nomes já usados (backfill)

```sql
-- Cada nome distinto vira um corretor (sem telefone); as reservas apontam para ele.
insert into brokers (owner_id, name)
select distinct on (owner_id, lower(btrim(broker_name))) owner_id, btrim(broker_name)
from reservations
where broker_name is not null
order by owner_id, lower(btrim(broker_name)), created_at
on conflict do nothing;

update reservations r set broker_id = b.id
from brokers b
where r.broker_name is not null
  and b.owner_id = r.owner_id
  and lower(btrim(b.name)) = lower(btrim(r.broker_name));
```

### 1.4 `create_reservation` passa a gravar o corretor

Copie **inteira** a função de `0022_reservation_hardening.sql` (não a de 0020). Mantenha `'confirmed'::reservation_status` e os `revoke`/`grant` do fim. Acrescente:

1. No `declare`:
   ```sql
   v_broker uuid;
   v_broker_name text := nullif(btrim(payload#>>'{commission,broker_name}'), '');
   v_broker_phone text := nullif(btrim(payload#>>'{commission,broker_phone}'), '');
   ```
2. Antes do `insert into reservations`:
   ```sql
   -- Corretor: reaproveita pelo nome (sem diferenciar maiúsculas) e guarda o telefone se veio.
   if v_broker_name is not null then
     insert into brokers (name, phone) values (v_broker_name, v_broker_phone)
     on conflict (owner_id, lower(btrim(name)))
       do update set phone = coalesce(excluded.phone, brokers.phone)
     returning id into v_broker;
   end if;
   ```
3. No `insert into reservations`: acrescente a coluna `broker_id` com o valor `v_broker`, e use `v_broker_name` no lugar de `nullif(trim(payload#>>'{commission,broker_name}'), '')`.

> A função é `security invoker` (confira na 0022): o `default auth.uid()` de `brokers.owner_id` pega o dono logado. Se for `definer`, passe `owner_id` explicitamente.

### 1.5 Teste de banco (pgTAP)

Arquivo novo: `supabase/tests/database/18_brokers.test.sql` — copie a estrutura de `16_broker_commission.test.sql` (begin, `plan(n)`, dois donos, `set local role authenticated`, `request.jwt.claims`, rollback). Casos:

- [x] `create_reservation` com `commission: {broker_name:'Débora', broker_phone:'(73) 99812-3456', amount:300}` cria 1 broker com telefone e a reserva tem `broker_id`.
- [x] Segunda reserva com `broker_name:'débora'` sem telefone **não** cria outro broker (`count = 1`) e o telefone continua.
- [x] Terceira com telefone novo atualiza o telefone.
- [x] Telefone com menos de 10 dígitos → `throws_ok` código `23514`.
- [x] Dono B não vê o broker do dono A (`count = 0`).
- [x] Dono B não consegue pôr na reserva dele o `broker_id` do dono A → `throws_ok` `23503`.
- [x] Apagar o broker deixa `reservations.broker_id` nulo e **mantém** `broker_name`.
- [x] A reserva criada continua com `status = 'confirmed'`.

### 1.6 Tipos

Editar `src/types/database.ts` à mão (o `npm run db:types` precisa do Supabase ligado; use se estiver disponível):

- tabela `brokers` (`Row`/`Insert`/`Update`/`Relationships: []`) no mesmo formato das outras;
- `broker_id: string | null` em `reservations` (`Row`; opcional em `Insert`/`Update`).

---

## 2. Domínio e validação — `src/features/commissions/`

### 2.1 `domain.ts`

1. **Base da comissão = hospedagem.** Substituir `describeCommissionShare`:
   ```ts
   /** "10% da hospedagem", "7,5% da hospedagem"; nada quando não há hospedagem para comparar. */
   export function describeCommissionShare(amount: number, lodging: number): string | null {
     if (!(lodging > 0) || !(amount > 0)) return null;
     const percent = Math.round((amount / lodging) * 1000) / 10;
     return `${percent.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% da hospedagem`;
   }
   ```
   `commissionForPercent(total, percent)` continua igual; **renomeie o parâmetro** para `lodging` e ajuste o JSDoc ("% da hospedagem, em reais inteiros").
2. **`Commission`** ganha `brokerId: string | null` e `brokerPhone: string | null`. `commissionOf(row, phone?: string | null)` lê `broker_id` e usa `brokerPhone: phone ?? null`. Inclua `broker_id` em `CommissionColumns`.
3. **Novo:**
   ```ts
   export interface Broker {
     id: string;
     name: string;
     phone: string | null;
   }

   /** Corretor já cadastrado com esse nome (sem diferenciar maiúsculas e espaços). */
   export function findBrokerByName(
     brokers: Broker[],
     name: string,
     exceptId?: string,
   ): Broker | null {
     const key = name.trim().toLocaleLowerCase("pt-BR");
     if (!key) return null;
     return (
       brokers.find((b) => b.id !== exceptId && b.name.trim().toLocaleLowerCase("pt-BR") === key) ??
       null
     );
   }
   ```
   Remova `uniqueBrokerNames` só depois de trocar todos os usos (`grep -rn uniqueBrokerNames src`).

### 2.2 `schemas.ts` (zod v4 — use `{ error: ... }`, **não** `required_error`)

- Importar o validador `phone` de `@/lib/validation` (ver linha ~62 como ele é usado/opcional).
- `commissionSchema` (edição no cartão) ganha `broker_phone` opcional.
- `newReservationCommissionFields` ganha `broker_phone: z.string().trim().max(20).optional()`.
- `NewReservationCommissionInput` ganha `broker_phone?: string`; `CommissionPayload` ganha `broker_phone: string | null`.
- `resolveNewReservationCommission`: validar o telefone com `phoneProblem` (`@/lib/masks`); se houver problema, `ctx?.addIssue({ code: "custom", path: ["broker_phone"], message })`. Devolver `broker_phone` aparado ou `null`.

### 2.3 `src/features/reservations/schemas.ts`

Em `toCreateReservationPayload`, incluir `broker_phone: commission.broker_phone` no objeto `commission`.

### 2.4 Testes

`src/features/commissions/domain.test.ts`:

- [x] `describeCommissionShare(300, 6000)` → `"5% da hospedagem"`; `(300, 0)` → `null`.
- [x] `commissionForPercent(6000, 5)` → `300`; `(6000, 10)` → `600` (caso do áudio).
- [x] `findBrokerByName([{name:"Débora"}], " débora ")` acha; `""` → `null`; com `exceptId` do próprio → `null`.
- [x] Atualizar o teste antigo que esperava `"10% do total"`.

`src/features/reservations/schemas.test.ts` (bloco "comissão do corretor"):

- [x] payload leva `broker_phone`;
- [x] telefone inválido dá erro no caminho `broker_phone`.

---

## 3. Dados, serviços e ações

### 3.1 `data/commissions.repository.ts`

Novos métodos (mesmos helpers do arquivo: `unwrapList`, `assertMutation`, `MutationError`):

```ts
/** Corretores do dono, em ordem alfabética. */
async listBrokers(): Promise<Broker[]>            // select id, name, phone from brokers order by name
/** Acha pelo nome (sem diferenciar maiúsculas) ou cria; telefone novo substitui, vazio não apaga. */
async upsertBroker(name: string, phone: string | null): Promise<string>   // devolve o id
async createBroker(input), updateBroker(id, input), deleteBroker(id)
async countReservationsByBroker(): Promise<Map<string, number>>  // select broker_id where not null; conta em JS
```

- **`upsertBroker` sem `on conflict` por expressão** (o supabase-js não suporta): `listBrokers()` → `findBrokerByName` → se achou e veio telefone diferente, `update phone`; se não achou, `insert` e devolver `id`.
- `save(reservationId, input)`: `upsertBroker(input.broker_name, input.broker_phone ?? null)` e gravar `broker_id`, `broker_name`, `commission_amount`.
- `remove(reservationId)`: zerar também `broker_id: null`.

### 3.2 `services.ts`

- Trocar `listBrokerNames()` por `listBrokers(): Promise<Broker[]>`. Ajustar **todos** os usos (`grep -rn listBrokerNames src`): página da reserva e `getNewReservationContext` em `src/features/reservations/services.ts` (`NewReservationContext.brokers: Broker[]`).
- Exportar no `index.ts`. `Broker` e `findBrokerByName` também no `client.ts` (são puros).

### 3.3 `actions.ts`

- `saveCommission`: nada muda além do schema (o repositório resolve).
- Novas: `createBroker`, `updateBroker` (`.bind(null, id)`), `deleteBroker` (`.bind(null, id)`) — copiar o padrão de `src/features/packages/actions.ts` (validação, `invalidFormState`, `revalidatePath`, `redirect` para a lista).
- Ao salvar nome de corretor no cadastro: se `findBrokerByName(lista, nome, id)` achar outro, erro no campo nome: **"Já existe um corretor com esse nome."**

---

## 4. Telas da comissão

### 4.1 `components/commission-fields.tsx`

- **`BrokerNameField`**: recebe `brokers: Broker[]`. `<datalist>` com `<option value={b.name} label={b.phone ?? "sem telefone"} />`. Nova prop `onPick?: (broker: Broker) => void`: no `onChange`, se `findBrokerByName(brokers, value)` achar, chamar `onPick(broker)` (preenche o telefone sozinho).
- **Novo `BrokerPhoneField`:**
  ```tsx
  <Field
    label="WhatsApp do corretor"
    name={name}
    type="tel"
    inputMode="tel"
    mask="phone"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    validate={phoneProblem}
    placeholder="(11) 98765-4321"
    error={error}
    hint="Preenchido sozinho para quem já foi salvo. Fica guardado para as próximas reservas."
  />
  ```
- **`CommissionAmountField`**: trocar a prop `total` por `lodging: number` + `chargesTotal?: number`. Atalhos usam `commissionForPercent(lodging, %)` e só aparecem com `lodging > 0`. `hint` = `describeCommissionShare(valor, lodging)`. **Quadrinho da conta** abaixo dos atalhos (quando `lodging > 0`):
  ```tsx
  <div className="border-line-strong bg-subtle rounded-xl border border-dashed px-3 py-2.5 text-[13.5px] leading-relaxed">
    <div className="flex justify-between">
      <span>Hospedagem</span>
      <strong>{formatCurrency(lodging)}</strong>
    </div>
    {chargesTotal > 0 ? (
      <div className="text-ink-muted flex justify-between">
        <span>Taxas (não entram)</span>
        <span>{formatCurrency(chargesTotal)}</span>
      </div>
    ) : null}
    <p className="text-ink-muted mt-1">A comissão é calculada só sobre a hospedagem.</p>
  </div>
  ```

### 4.2 Nova reserva — `components/new-reservation-commission.tsx`

- `CommissionDraft` ganha `brokerPhone: string` (`emptyCommissionDraft` → `brokerPhone: ""`).
- Props `total` → `lodging` + `chargesTotal`; `brokers: Broker[]`.
- Ordem: Nome → WhatsApp → Comissão → Situação.
- `onPick={(b) => set({ brokerName: b.name, brokerPhone: b.phone ?? draft.brokerPhone })}`.
- Telefone com `name="broker_phone"` e `error={error("broker_phone")}`.

Em `src/features/reservations/components/new-reservation/new-reservation-form.tsx`:

- `total={quote?.total ?? 0}` → `lodging={quote?.lodging ?? 0}` e `chargesTotal={quote?.chargesTotal ?? 0}` (confira os nomes no retorno em `reservations/domain/pricing.ts`: `lodging`, `chargesTotal`, `total`).
- Em `FIELD_STEP`, acrescentar `broker_phone: 1`.
- `ReviewCard` (quadro "Confira"): corretor como `"Débora · (73) 99812-3456"` quando houver telefone.

### 4.3 Tela da reserva

`src/app/(app)/reservas/[id]/page.tsx`:

- `listBrokerNames()` → `listBrokers()`.
- `CommissionCard`: `lodging={financials.lodging_total}` e `chargesTotal={roundMoney(financials.grand_total - financials.lodging_total)}` no lugar de `total={financials.grand_total}`.
- Telefone: `commissionOf(reservation, brokers.find((b) => b.id === reservation.broker_id)?.phone ?? null)`.

`components/commission-card.tsx`:

- Linha abaixo do nome: `[share, commission.brokerPhone].filter(Boolean).join(" · ")` → "5% da hospedagem · (73) 99812-3456".
- **Botão WhatsApp** (só com telefone), entre o selo "A pagar" e "Marcar como paga":
  ```tsx
  const wa = whatsappUrl(
    commission.brokerPhone,
    `Olá, ${commission.brokerName}! Sobre a comissão da reserva: ${formatCurrency(commission.amount)}.`,
  );
  {
    wa ? (
      <a
        href={wa}
        target="_blank"
        rel="noreferrer"
        className={buttonVariants({ variant: "soft", block: true })}
      >
        <MessageCircle aria-hidden="true" /> Falar com {commission.brokerName} no WhatsApp
      </a>
    ) : null;
  }
  ```
  `whatsappUrl(phone, text?)` está em `@/features/guests/domain` — importe direto de lá (não do `index` de guests).

`components/commission-forms.tsx` (lápis e "Adicionar comissão"): incluir `BrokerPhoneField` (`name="broker_phone"`, inicial `initial.brokerPhone`), passar `onPick`, trocar `total` por `lodging`/`chargesTotal`.

---

## 5. Configurações › Corretores

Copie a estrutura de **Pacotes** (`src/app/(app)/configuracoes/pacotes/` e `src/features/packages/components/`).

1. **Rotas** (`src/components/layout/navigation.ts`): em `routes`, `brokers: "/configuracoes/corretores"`; em `paths`, `broker: (id: string) => \`${routes.brokers}/${id}\``.
2. **Páginas:**
   - `src/app/(app)/configuracoes/corretores/page.tsx` — lista: avatar com inicial, nome e subtítulo `"(73) 99812-3456 · 3 reservas"` ou `"sem telefone · 1 reserva"`; botão "Novo corretor". Vazio: "Nenhum corretor ainda. Eles aparecem aqui quando você registra uma comissão."
   - `.../corretores/novo/page.tsx` e `.../corretores/[id]/page.tsx` — formulário **Nome** (obrigatório) e **WhatsApp** (opcional, `mask="phone"`). Na edição, **Excluir** com `ConfirmSubmit`: "Excluir este corretor? As reservas continuam mostrando o nome, só perdem o telefone."
   - `PageHeader` com `back={{ href: routes.settings, label: "Configurações" }}` (como Pacotes).
3. **Componentes:** `src/features/commissions/components/broker-form.tsx` (cliente, `useActionState`) e `broker-list.tsx`.
4. **Configurações** (`src/app/(app)/configuracoes/page.tsx`): `ListRow` depois de Pacotes — ícone `Handshake`, título "Corretores", subtítulo "Nome e WhatsApp de quem traz hóspedes".
5. **Busca** (`src/features/search/pages.ts`): página "Corretores" com palavras "corretor", "corretora", "comissão".

---

## 6. Testes automáticos

- [x] Unitários da etapa 2.4.
- [ ] (Opcional, não feito: jsdom não sobe neste Node) `CommissionAmountField` com `lodging=6000`, `chargesTotal=250` mostra "Taxas (não entram)".
- [x] **E2E** `e2e/fluxo-principal.spec.ts`, teste "comissão do corretor" (reserva 2 × R$ 350, sem taxas — o 10% continua `70,00`):
  - depois de "Nome do corretor", preencher `getByLabel("WhatsApp do corretor")` com `"(73) 99812-3456"`;
  - no cartão: `card.getByText(/10% da hospedagem/)` e `card.getByRole("link", { name: /WhatsApp/ })`;
  - abrir `/configuracoes/corretores` e esperar "Carlos E2E" com o telefone.
- [x] Banco: `18_brokers.test.sql` (etapa 1.5).

**Rodar antes do PR:** `npm run lint`, `npm run typecheck`, `npm test` e, com Supabase local, `npm run test:db`. E2E roda no CI.

---

## 7. Conferência visual (celular 375 px, claro e escuro)

- [ ] Nova reserva, passo 2: ligar "Veio por corretor", digitar "Déb" → sugestão; ao escolher, telefone preenchido. Atalho 10% numa reserva de R$ 6.000 + R$ 250 de taxa = **R$ 600,00**; quadrinho mostra "Taxas (não entram) R$ 250,00".
- [ ] Reserva da Débora (`fc7c1a80-…`, Zelicássio, 29/12): cartão mostra **"5% da hospedagem"** (hoje "4,8% do total"); comissão continua R$ 300,00.
- [ ] Configurações › Corretores: "Debora" aparece (backfill) como "sem telefone · 1 reserva"; editar e salvar o telefone faz o botão de WhatsApp aparecer no cartão.
- [ ] Em todas as telas, `document.documentElement.scrollWidth === 375`.

---

## 8. Entrega

1. Commits em português. PR: `feat(corretores): telefone do corretor e comissão sobre a hospedagem`. No corpo: **"a migração `0023_brokers.sql` precisa ser aplicada em produção antes do merge"**.
2. CI verde.
3. **Parar e perguntar ao dono:** "Autoriza aplicar a 0023 no banco de produção e publicar?"
4. Com o "sim":
   - aplicar a 0023 com o Supabase MCP (`apply_migration`, nome `0023_brokers`);
   - conferir: `select count(*) from brokers` (≥ 1, a "Debora") e `select broker_id is not null from reservations where broker_name is not null`;
   - mesclar o PR (squash) e acompanhar o deploy da Vercel até "success".
5. Conferência da etapa 7 em produção.
6. Atualizar `docs/melhorias.md` com **25. Corretores com telefone e comissão sobre a hospedagem ✅** (o que foi feito, PRs, migração `0023`).

---

## 9. Armadilhas conhecidas

- **Não reaplicar a 0022** nem copiar `create_reservation` de migração antiga — use a da 0022 (status fixo + comissão).
- **`on conflict` com índice de expressão** funciona no SQL (dentro de `create_reservation`), **não** no supabase-js: no repositório, buscar e depois `insert`/`update`.
- **Comissões antigas não mudam de valor** — muda só o texto do percentual e a conta dos atalhos.
- **Não deixar "do total" em lugar nenhum:** `grep -rn "do total" src/features/commissions` tem que voltar vazio.
- **Despesas e Financeiro não mudam:** continuam somando `commission_amount` por `commission_paid_on`.
- **Busca por corretor** (`search.repository.ts`) continua por `broker_name` — não precisa mudar.
- **Telefone:** mesma máscara e validação do hóspede (`mask="phone"`, `phoneProblem`). Não criar validação nova.
