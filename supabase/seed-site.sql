-- Conteúdo inicial da página pública (/reservar).
-- NÃO faz parte das migrações: rodar em produção só com autorização do dono,
-- depois de aplicar a 0025. A página começa DESLIGADA (enabled = false);
-- a dona liga em Configurações › Página do site, depois de subir as fotos.

insert into site_settings (owner_id, slug, enabled, whatsapp_phone, address_line, maps_query)
select id, 'bangalos-da-cleide', false, '5573999866477',
       'R. Villagge Azzurra, Guaratiba – Prado, BA, 45980-000', 'Bangalo Guaratiba da Cleide'
  from profiles where business_name = 'Bangalôs da Cleide'
on conflict (owner_id) do nothing;

update chalets set site_subtitle = 'Frente para o mar · Condomínio Residencial Aurora',
  site_highlights = '{Até 6 pessoas,Piscina no condomínio,Ar-condicionado,Cozinha equipada}'
 where name = 'Bangalô Sora'
   and owner_id = (select id from profiles where business_name = 'Bangalôs da Cleide');
update chalets set site_subtitle = 'Quarto com banheiro privativo',
  site_highlights = '{Até 6 pessoas,Dois banheiros,Ar-condicionado,Cozinha equipada}'
 where name = 'Bangalô Asahi 03'
   and owner_id = (select id from profiles where business_name = 'Bangalôs da Cleide');
