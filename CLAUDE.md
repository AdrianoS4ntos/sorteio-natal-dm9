# Sorteio de Fim de Ano - RH DM9

Painel de sorteio para o evento de 22 de dezembro de 2026.

## Regras permanentes

- **Projeto 100% estático**: HTML5, CSS3 e Vanilla JS, rodando direto no navegador ou no Live Server. Sem dependências externas (nada de CDN, npm, fontes ou áudios remotos).
- **Participantes isolados**: ficam exclusivamente em `js/participantes.js`, no formato:

  ```js
  const PARTICIPANTES = [
    { nome: "Nome Sobrenome", setor: "Setor" },
  ];
  ```

- **Regra crítica do dia 22**: quando o usuário colar uma lista de nomes, altere **APENAS** o array em `js/participantes.js`, mantendo a estrutura intacta. Não mexa em layout, CSS, HTML ou `js/app.js`.
- **Segurança**: nunca commitar dados sensíveis (CPFs, matrículas, e-mails, senhas). Se a lista colada tiver esses dados, use só nome e setor.
- **Controle Git**: nunca faça `git push` automático sem a confirmação do usuário.
