# Como contribuir

Obrigado pelo interesse no CloudRunner. Toda ajuda é bem-vinda: correções, ideias, testes e documentação.

## Antes de começar

- Para algo pequeno, como um erro de texto, abra direto o pull request.
- Para uma função nova ou uma mudança grande, abra antes uma issue, para combinarmos o caminho.
- Encontrou uma falha de segurança, ou um jeito de ver o gabarito? Não abra issue. Use
  [Report a vulnerability](https://github.com/guiviny/CloudRunner/security/advisories/new), que só a equipe vê.

## Rodar o projeto

Você precisa do Node.js e do npm. Não é preciso ter conta na Cloudflare: o banco roda na sua máquina.

    cd backend
    npm install
    npm run db:migrar
    npm run db:exemplo     # 6 questões de exemplo
    npm run dev            # http://localhost:8787/api/docs

O login com Google e as provas de visitante precisam do `.dev.vars`; veja "Login com Google" em
[backend/README.md](backend/README.md).

## Enviar uma mudança

1. Faça um fork e crie uma branch a partir da `main`.
2. Faça a mudança, com testes quando mexer em uma regra.
3. Confira se tudo passa:

       cd backend
       npm test
       npm run typecheck

4. Abra o pull request para a `main`, dizendo o que mudou e por quê.

Todo pull request passa por revisão antes de entrar.

## Padrões

- Siga a divisão em módulos e camadas de [backend/README.md](backend/README.md). O teste de arquitetura falha se ela for quebrada.
- Mudou a estrutura do banco? Crie uma migração nova, sem editar as que já existem.
- Não envie o banco de questões do site, porque ele tem o gabarito. Para sugerir uma questão, escreva uma original: não
  copie provas, simulados ou cursos.
- Escreva código, comentários e commits em português, como no restante do projeto.
- Não envie senhas, chaves, arquivos `.dev.vars` nem dados de pessoas reais.

## Licença

O projeto não é open source: o fork serve para contribuir, não para publicar outra versão. Ao enviar uma contribuição,
você continua autor dela e aceita os termos do item 3 da [licença](LICENSE).
