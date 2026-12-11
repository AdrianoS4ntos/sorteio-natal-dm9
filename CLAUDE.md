# Sorteio de Fim de Ano - RH DM9

Apresentação dos participantes elegíveis para o evento de 22 de dezembro de 2026, exibida na TV em tela cheia.

## Telas

O header (logo, data, som, engrenagem, tela cheia e total) aparece em todas. Só uma tela fica visível por vez, e a troca é feita por `irPara()` em `js/app.js`.

1. **Capa** (`#tela-capa`): emblema "DM" com troféu de 9 vazado (formando DM9), título "SORTEIO FIM DE ANO" e subtítulo "DM9 • CELEBRAÇÃO 2026". Só avança se houver participantes. Com a lista vazia, o botão "INICIAR APRESENTAÇÃO" fica escondido e não aparece mensagem.
2. **Carrossel 3D** (`#tela-carrossel`): um participante em foco e os vizinhos nas laterais. Só até 5 cartões existem na página por vez.
3. **Ver todos** (`#tela-grade`): todos os participantes em uma tela, com busca e lista de ganhadores. Clicar em um cartão o abre no carrossel.

Atalhos: `→` ou `Enter` na capa; `←`, `→`, `Espaço` (Auto-Play) e `Esc` (ver todos) no carrossel; `Esc` volta da grade; `F` liga e desliga a tela cheia em qualquer tela.

Embaralhar (`⇄ EMBARALHAR`, na barra do carrossel e na engrenagem): `embaralhar()` em `js/app.js` reordena os participantes com Fisher-Yates e volta ao primeiro cartão. Muda só a ordem de exibição, não escolhe ninguém, e não é salva: recarregar a página volta à ordem da lista. As marcações de ganhador continuam valendo.

Identidade visual: gala corporativa em preto e dourado (fundo `#08080A` a `#0D0D11`, cartões `#131317`, ouro `#D4AF37`, `#C8A96A`, `#F3C623` e `#B5944E`, texto `#F5F5F7`). Nada de elementos natalinos: sem pinheiro, neve, vermelho, gorro ou sininho. Confetes só em ouro, champanhe e prata. Fontes só locais: Bodoni MT nos títulos e números, Bahnschrift no texto, com alternativas do sistema.

Desempenho: o painel precisa rodar em PCs com placa de vídeo antiga. Anime só `transform` e `opacity`, e não ponha degradês grandes no `body`. Exceções conscientes: o spotlight e a inclinação do cartão central só reagem com o mouse sobre ele (desligados com "reduzir movimento"), e o vidro fosco (`backdrop-filter`) fica só na barra de controles e no fundo do modal.

## Dinâmica

- O sorteio é feito **no papel, em urna física, pelo RH**. O painel não sorteia ninguém: não adicione roleta nem escolha aleatória.
- A marcação de ganhador é manual e opcional: clique no cartão central do carrossel e confirme. A ordem de marcação define 1º, 2º, 3º...
- As marcações ficam no `localStorage` do navegador, nunca em `js/participantes.js`.
- A engrenagem permite colar uma lista de nomes no próprio painel. Essa lista também fica no `localStorage` e **tem prioridade** sobre `js/participantes.js`.

## Regras permanentes

- **Projeto 100% estático**: HTML5, CSS3 e Vanilla JS, rodando direto no navegador ou no Live Server. Sem dependências externas (nada de CDN, npm, fontes ou áudios remotos).
- **Participantes isolados**: no código, ficam exclusivamente em `js/participantes.js`, no formato:

  ```js
  const PARTICIPANTES = [
    { nome: "Nome Sobrenome", setor: "Setor" },
    { nome: "Outro Nome" }, // setor é opcional
  ];
  ```

  O array fica vazio até o RH definir os nomes. Não adicione nomes fictícios.

- **Regra crítica do dia 22**: quando o usuário colar uma lista de nomes, preencha `js/participantes.js` **imediatamente**, sem pedir confirmação, e deixe o arquivo pronto para uso.
  - Vale qualquer formato, inclusive uma lista simples só com nomes. Sem setor, use `{ nome: "Nome Sobrenome" }`. Nunca invente setores.
  - Inclua todos os nomes, na ordem recebida, e informe o total. Avise se houver repetidos, sem removê-los.
  - Altere **APENAS** o array, mantendo a estrutura intacta. Não mexa em layout, CSS, HTML ou `js/app.js`.
  - Lembre o usuário de recarregar a página. Se os nomes não mudarem, há uma lista colada no navegador: engrenagem > **Voltar para a lista do arquivo**.
- **Segurança**: nunca commitar dados sensíveis (CPFs, matrículas, e-mails, senhas). Se a lista colada tiver esses dados, use só nome e setor.
- **Controle Git**: nunca faça `git push` automático sem a confirmação do usuário.
