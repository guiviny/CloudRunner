-- Os tópicos passam a ser uma lista fixa, com os nomes do guia da prova AWS Certified Cloud Practitioner (CLF-C02).
-- Os ids não mudam, então respostas, favoritas e reportes continuam ligados às questões.

-- O guia põe o CloudTrail em gerenciamento, onde já estão as outras questões sobre ele
UPDATE questoes SET topico = 'Gerenciamento'
WHERE topico = 'Segurança' AND enunciado = 'Qual serviço registra as chamadas de API feitas na conta, mostrando quem fez o quê e quando?';

UPDATE questoes SET topico = CASE topico
  WHEN 'Conceitos de nuvem' THEN 'Conceitos da nuvem'
  WHEN 'Segurança' THEN 'Segurança, identidade e conformidade'
  WHEN 'Bancos de dados' THEN 'Banco de dados'
  WHEN 'Redes' THEN 'Redes e entrega de conteúdo'
  WHEN 'Gerenciamento' THEN 'Gerenciamento e governança'
  WHEN 'Integração' THEN 'Integração de aplicações'
  WHEN 'Custos' THEN 'Cobrança, preços e suporte'
END
WHERE topico IN ('Conceitos de nuvem', 'Segurança', 'Bancos de dados', 'Redes', 'Gerenciamento', 'Integração', 'Custos');
