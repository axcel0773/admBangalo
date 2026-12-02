-- Seções novas da página pública: perguntas, comodidades, regras, estadia mínima e Instagram.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'dono-a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'dono-b@teste.local');

-- Dono A: página ligada, com comodidades, regras e três perguntas fora de ordem.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
update profiles set business_name = 'Bangalôs Teste' where id = '11111111-1111-1111-1111-111111111111';
insert into site_settings (slug, enabled, whatsapp_phone, min_nights, instagram_url, amenities, house_rules)
values ('bangalos-teste', true, '5573999866477', 2, 'https://www.instagram.com/bangalo.teste/',
  '[{"icon":"wifi","title":"Wi-Fi","text":"Rápido"}]'::jsonb,
  '[{"label":"Pets","text":"Pequeno porte"}]'::jsonb);
insert into site_faqs (question, answer, position) values
  ('Terceira pergunta?', 'Resposta 3', 3),
  ('Primeira pergunta?', 'Resposta 1', 1),
  ('Segunda pergunta?', 'Resposta 2', 2);
insert into site_photos (path, alt, in_instagram)
values ('11111111-1111-1111-1111-111111111111/a.jpg', 'Foto para o Instagram', true);

-- 2) public_site devolve os campos novos.
select is(public_site('bangalos-teste')->>'min_nights', '2', 'public_site devolve a estadia mínima');
select is(public_site('bangalos-teste')->>'instagram_url', 'https://www.instagram.com/bangalo.teste/', 'devolve o Instagram');
select is(public_site('bangalos-teste')->'amenities'->0->>'title', 'Wi-Fi', 'devolve as comodidades');
select is(public_site('bangalos-teste')->'house_rules'->0->>'label', 'Pets', 'devolve as regras da casa');
select is(
  (select array_agg(q->>'question') from jsonb_array_elements(public_site('bangalos-teste')->'faqs') q),
  array['Primeira pergunta?', 'Segunda pergunta?', 'Terceira pergunta?'], 'perguntas na ordem de position');
select is(public_site('bangalos-teste')->'photos'->0->>'in_instagram', 'true', 'a foto traz in_instagram');

-- 3) Check constraints.
select throws_ok($$update site_settings set min_nights = 0$$, '23514', null, 'estadia mínima 0 falha');
select throws_ok($$update site_settings set instagram_url = 'https://evil.com/x'$$, '23514', null, 'Instagram de outro site falha');
select throws_ok(
  $$update site_settings set amenities = (select jsonb_agg(jsonb_build_object('icon', 'outro', 'title', 'Item ' || n, 'text', 'x')) from generate_series(1, 13) n)$$,
  '23514', null, '13 comodidades falham');

-- 4) Dono B não vê nem lê as perguntas de A.
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from site_faqs), 0, 'outro dono não vê as perguntas');

-- 1) Visitante sem login não lê a tabela direto.
reset role;
set local role anon;
select throws_ok($$select * from site_faqs$$, '42501', null, 'anon não lê site_faqs');
select is(jsonb_array_length(public_site('bangalos-teste')->'faqs'), 3, 'mas lê as perguntas pela função');

select * from finish();
rollback;
