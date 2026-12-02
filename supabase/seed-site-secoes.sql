-- Conteúdo aprovado das seções novas da página pública (/reservar):
-- comodidades, regras da casa, 13 perguntas, anfitriã, Instagram, estadia mínima e energia.
-- NÃO faz parte das migrações: rodar em produção só com autorização do dono, DEPOIS de aplicar
-- a 0027_site_sections.sql. Pode ser rodado de novo sem duplicar as perguntas (só entram se a
-- dona ainda não tiver nenhuma), mas ele reescreve comodidades, regras e textos da anfitriã.
--
-- A frase em destaque da anfitriã (host_quote) fica NULA: a Cleide ainda não aprovou.
-- Quando ela aprovar, rode:
--
--   update site_settings
--      set host_quote = 'Eu sempre quis ter a minha casa em Guaratiba. Hoje divido esse sonho com quem vem passar uns dias aqui.'
--    where owner_id = (select id from profiles where business_name = 'Bangalôs da Cleide');
--
-- (ou cole a frase em Configurações › Página do site › A anfitriã › Frase em destaque.)
--
-- A foto da anfitriã não entra por aqui: a dona sobe em Configurações › Página do site › A anfitriã.

update site_settings set
  min_nights   = 2,
  energy_note  = 'a combinar',
  instagram_url = 'https://www.instagram.com/bangaloguaratibadacleide/',
  host_name    = 'Cleide',
  host_story   = 'Guaratiba sempre foi o lugar da Cleide. Por muitos anos, ela vinha para cá como hóspede, alugando casas de temporada, e foi assim que nasceu o sonho de ter um cantinho dela de frente para este mar.

Quando o sonho virou realidade, ela quis oferecer aos hóspedes o mesmo que sempre procurou: um lugar arrumado com carinho, pé na areia, para descansar sem pressa. Hoje é ela mesma quem recebe cada família e responde cada mensagem no WhatsApp.',
  host_quote   = null,
  amenities    = $json$[
    {"icon": "praia",         "title": "De frente para a praia",   "text": "No Condomínio Residencial Aurora, pé na areia."},
    {"icon": "piscina",       "title": "Piscina do condomínio",    "text": "Área comum com piscina para os hóspedes."},
    {"icon": "wifi",          "title": "Wi-Fi de alta velocidade", "text": "Dá para trabalhar e ver filmes sem travar."},
    {"icon": "ar",            "title": "Ar-condicionado e TV",     "text": "Ar em todos os cômodos."},
    {"icon": "cozinha",       "title": "Cozinha completa",         "text": "Geladeira, fogão, micro-ondas, liquidificador, panelas e louças. Café no coador."},
    {"icon": "churrasqueira", "title": "Churrasqueira própria",    "text": "Cada bangalô tem a sua."},
    {"icon": "rede",          "title": "Varanda com rede",         "text": "E uma mesa grande de madeira na frente."},
    {"icon": "cama",          "title": "Roupa de cama inclusa",    "text": "Toalhas não estão inclusas: traga as suas."},
    {"icon": "carro",         "title": "Estacionamento na rua",    "text": "Na rua do condomínio, sem limite de vagas e sem cobertura."}
  ]$json$::jsonb,
  house_rules  = $json$[
    {"label": "Hóspedes",                   "text": "Até 6 adultos por bangalô (regra do condomínio). Criança pequena: combine com a Cleide."},
    {"label": "Pets",                       "text": "Pequeno porte, conforme as regras do contrato."},
    {"label": "Fumo",                       "text": "Proibido fumar dentro do bangalô."},
    {"label": "Bebês",                      "text": "Não há berço nem cadeirão."},
    {"label": "Horários",                   "text": "Entrada às 12h e saída às 10h, flexíveis: combine com a Cleide."},
    {"label": "Silêncio, festas e visitas", "text": "Conforme o contrato da reserva."}
  ]$json$::jsonb
where owner_id = (select id from profiles where business_name = 'Bangalôs da Cleide');

-- As 13 perguntas, nesta ordem. Só entram se a dona ainda não tiver nenhuma.
insert into site_faqs (owner_id, question, answer, position)
select p.id, f.question, f.answer, f.position
  from profiles p
 cross join (values
  (1,  'Como faço a reserva?',
       'Escolha o bangalô e as datas no calendário deste site e toque em "Pedir orçamento". A conversa abre no WhatsApp da Cleide com a mensagem pronta. A reserva é confirmada com o pagamento do sinal.'),
  (2,  'Qual o valor do sinal e como pago o restante?',
       'O sinal é de 50% do total, para confirmar a reserva. O restante pode ser pago em Pix parcelado até a chegada, ou no dia da chegada.'),
  (3,  'Quais as formas de pagamento?',
       'Pix, à vista ou parcelado até a data da chegada.'),
  (4,  'E se eu precisar cancelar?',
       'A devolução segue as condições do contrato da reserva, combinadas entre você e a Cleide.'),
  (5,  'Tem estadia mínima?',
       'Sim, 2 noites.'),
  (6,  'E nos feriados?',
       'Nos feriados nacionais, como Réveillon, Carnaval e Semana Santa, a hospedagem é por pacote, com preço a combinar com a Cleide pelo WhatsApp.'),
  (7,  'Posso levar meu pet?',
       'Pets de pequeno porte são bem-vindos, conforme as regras do contrato da reserva.'),
  (8,  'Quantas pessoas cabem?',
       'Até 6 adultos por bangalô, regra do condomínio. Criança pequena além disso: combine com a Cleide.'),
  (9,  'Que horas é a entrada e a saída?',
       'Entrada às 12h e saída às 10h. Os horários são flexíveis: combine com a Cleide.'),
  (10, 'Preciso levar toalha?',
       'Sim. A roupa de cama está inclusa, mas as toalhas não.'),
  (11, 'Tem Wi-Fi?',
       'Sim, internet de alta velocidade em todos os bangalôs.'),
  (12, 'Qual o aeroporto mais próximo?',
       'O de Porto Seguro. O condomínio fica em Guaratiba, Prado – BA.'),
  (13, 'O que tem por perto?',
       'Os bangalôs ficam perto do comércio de Guaratiba: mercado, padaria, restaurantes e farmácia.')
 ) as f(position, question, answer)
 where p.business_name = 'Bangalôs da Cleide'
   and not exists (select 1 from site_faqs q where q.owner_id = p.id);

-- A taxa de R$ 250 passa a se chamar "Taxa de limpeza" (é dado, não código).
update fees set name = 'Taxa de limpeza'
 where name = 'Taxa'
   and owner_id = (select id from profiles where business_name = 'Bangalôs da Cleide');
