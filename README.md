# Sorteio de Fim de Ano - RH DM9

Painel de sorteio para o evento de 22 de dezembro de 2026. Funciona direto no navegador, sem instalação e sem internet.

## Como abrir

Dê dois cliques em `index.html` ou, no VS Code, use a extensão Live Server.

## No dia do evento

1. Substitua os nomes em `js/participantes.js`, mantendo o formato:

   ```js
   const PARTICIPANTES = [
     { nome: "Nome Sobrenome", setor: "Setor" },
   ];
   ```

2. Recarregue a página e confira o total de participantes.
3. Se houver ganhadores de teste na tela, clique em **Resetar sorteio**.
4. Clique em **INICIAR SORTEIO** a cada prêmio. Quem já ganhou não é sorteado de novo.

Use apenas nome e setor. Não inclua CPF, matrícula, e-mail ou senha.

Os ganhadores ficam salvos no navegador em que o sorteio foi feito. Use o mesmo navegador e o mesmo modo de abrir (arquivo ou Live Server) durante todo o evento.

## Logo

Salve o logo como `assets/logo-dm9.png`. Sem esse arquivo, o painel mostra "DM9" em texto dourado.

## Arquivos

| Arquivo | Conteúdo |
| --- | --- |
| `index.html` | Estrutura da página |
| `css/style.css` | Visual |
| `js/participantes.js` | Lista de participantes |
| `js/app.js` | Sorteio, sons e efeitos |
| `CLAUDE.md` | Regras do projeto para o Claude Code |
