-- Os tópicos passam a ser os 4 domínios da prova AWS Certified Cloud Practitioner (CLF-C02).
-- Só o tópico muda: os ids continuam, e com eles as respostas, favoritas, reportes e provas.
UPDATE questoes SET topico = CASE topico
  WHEN 'Conceitos da nuvem' THEN 'Conceitos de nuvem'
  WHEN 'Segurança, identidade e conformidade' THEN 'Segurança e conformidade'
  WHEN 'Cobrança, preços e suporte' THEN 'Faturamento, preços e suporte'
  ELSE 'Tecnologia e serviços em nuvem'
END
WHERE topico IN (
  'Conceitos da nuvem',
  'Segurança, identidade e conformidade',
  'Cobrança, preços e suporte',
  'Computação',
  'Armazenamento',
  'Banco de dados',
  'Redes e entrega de conteúdo',
  'Gerenciamento e governança',
  'Integração de aplicações',
  'IA, machine learning e analytics',
  'Migração e transferência',
  'Outros serviços'
);

-- Estas estavam em um tópico que não é o do domínio que as cobra no guia oficial
UPDATE questoes SET topico = 'Segurança e conformidade' WHERE enunciado IN (
  'Qual serviço da AWS é usado para rastrear, registrar e auditar alterações de configuração feitas nos recursos da AWS?',
  'Uma empresa precisa rastrear a atividade em suas contas da AWS e saber quando uma chamada de API é feita em seus recursos. Qual serviço da AWS atende a esses requisitos?',
  'Qual serviço permite que os clientes auditem as chamadas de API feitas em suas contas da AWS?',
  'Uma instância do Amazon EC2 foi encerrada, e a empresa precisa descobrir quem fez a solicitação e quando. Qual serviço da AWS fornece essas informações?',
  'Quais ações do cliente ajudam a proteger os dados armazenados em volumes do Amazon EBS? (escolha duas)',
  'Em quais opções a AWS assume a maior parte da instalação e da manutenção da infraestrutura do serviço? (escolha duas)',
  'Os clientes reclamam que uma aplicação hospedada em várias instâncias do Amazon EC2 às vezes não responde. Qual serviço permite acompanhar o desempenho das instâncias, como o uso de CPU, para investigar o problema?',
  'Qual serviço registra as chamadas de API feitas na conta, mostrando quem fez o quê e quando?',
  'Qual serviço coleta métricas e dispara alarmes sobre recursos da AWS?',
  'Qual serviço registra o histórico de configuração dos recursos e avalia se seguem as regras definidas?'
);

UPDATE questoes SET topico = 'Faturamento, preços e suporte' WHERE enunciado IN (
  'Uma empresa vai manter um questionário online no ar por um único dia, sem poder sofrer interrupções. Qual opção de compra do Amazon EC2 é a mais adequada?',
  'Uma empresa precisa gerar miniaturas de milhões de imagens. O trabalho pode ser interrompido e retomado depois, sem prazo rígido. Qual opção de compra do Amazon EC2 custa menos?',
  'O que o AWS Health Dashboard oferece? (escolha duas)',
  'Uma empresa quer economizar com uma instância reservada do Amazon EC2 por três anos, mas talvez precise trocá-la por outra de uma família diferente durante o contrato. Qual tipo ela deve escolher?',
  'Qual serviço recomenda melhorias de custo, segurança e desempenho para a conta?'
);

UPDATE questoes SET topico = 'Tecnologia e serviços em nuvem' WHERE enunciado IN (
  'Uma empresa criou uma loja virtual na AWS e quer o mais alto nível de disponibilidade, inclusive se uma região inteira ficar fora do ar. Como ela deve implantar a aplicação?',
  'Uma empresa japonesa hospeda sua aplicação em instâncias do Amazon EC2 na região de Tóquio. Depois de abrir filiais nos Estados Unidos, os usuários de lá reclamam da lentidão. Como reduzir a latência para eles sem grande investimento inicial?',
  'O que é uma zona de disponibilidade?',
  'Quais fatores devem ser considerados ao escolher uma região da AWS? (escolha duas)',
  'Qual prática aumenta a disponibilidade de uma aplicação?'
);

UPDATE questoes SET topico = 'Conceitos de nuvem' WHERE enunciado IN (
  'Uma empresa deseja proteger suas informações, seus sistemas e seus ativos na Nuvem AWS enquanto avalia e reduz riscos. Qual pilar do AWS Well-Architected Framework corresponde a essas metas?'
);
