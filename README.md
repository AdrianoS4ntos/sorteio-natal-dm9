# Sorteio de Fim de Ano - RH DM9

Apresentação dos participantes elegíveis para o evento de 22 de dezembro de 2026. O sorteio acontece no papel, na urna do RH. O painel fica na TV, mostra quem está concorrendo e registra os ganhadores.

Funciona direto no navegador, sem instalação e sem internet.

## Como abrir

Dê dois cliques em `index.html` ou, no VS Code, use a extensão Live Server. Na TV, clique no ícone de tela cheia no canto superior direito ou pressione `F`.

## As três telas

1. **Capa:** abertura do evento. O botão **INICIAR APRESENTAÇÃO** aparece quando há participantes.
2. **Carrossel:** um participante em destaque por vez. O **AUTO-PLAY** avança a cada 4 segundos.
3. **Ver todos:** todos os participantes em uma tela. Clique em um cartão para abri-lo no carrossel.

A página sempre abre na capa.

## Atalhos do teclado

| Tela | Tecla | O que faz |
| --- | --- | --- |
| Capa | `→` ou `Enter` | Inicia a apresentação |
| Carrossel | `←` e `→` | Participante anterior e próximo |
| Carrossel | `Espaço` | Liga ou pausa o Auto-Play |
| Carrossel | `Esc` | Mostra todos |
| Ver todos | `Esc` | Volta ao carrossel |
| Qualquer uma | `F` | Liga ou desliga a tela cheia |

## Botões extras

- **Tela cheia:** ícone ao lado da engrenagem, no canto superior direito. Faz o mesmo que a tecla `F`.
- **⇄ EMBARALHAR:** fica na barra do carrossel e na engrenagem. Mistura a ordem de exibição e volta ao primeiro cartão. Não sorteia ninguém, e quem já foi marcado continua ganhador. Ao recarregar a página, a ordem original volta.

## Como adicionar os participantes

O painel começa vazio. Há duas formas de incluir os nomes:

**Pelo painel (mais rápido):** clique na engrenagem no canto superior direito, cole um nome por linha (do Excel ou do WhatsApp) e clique em **Atualizar Painel**. A lista fica salva só naquele navegador.

**Pelo arquivo:** preencha `js/participantes.js` e recarregue a página. O setor é opcional.

```js
const PARTICIPANTES = [
  { nome: "Nome Sobrenome", setor: "Setor" },
  { nome: "Outro Nome" },
];
```

A lista colada no painel tem prioridade sobre o arquivo. Para usar o arquivo de novo, abra a engrenagem e clique em **Voltar para a lista do arquivo**.

Use apenas nome e setor. Não inclua CPF, matrícula, e-mail ou senha.

## Antes do evento

1. Confira o total de participantes no computador ligado à TV.
2. Se houver ganhadores de teste, abra a engrenagem e clique em **Limpar ganhadores**.
3. Clique no botão de som até ouvir o toque de teste.

## Marcar um ganhador (opcional)

1. Sorteie um papel na urna.
2. Abra **VER TODOS**, encontre a pessoa e clique no cartão dela.
3. No carrossel, clique no cartão central e em **Confirmar ganhador**.

Marcou a pessoa errada? Clique no cartão central dela de novo e em **Desfazer marcação**.

## Cuidados

- Os ganhadores ficam salvos no navegador. Use o mesmo navegador e o mesmo modo de abrir (arquivo ou Live Server) durante todo o evento.
- Se você corrigir o nome de quem já ganhou, ou trocar o setor por outro, a marcação se perde e precisa ser refeita.
- Os confetes não aparecem se os efeitos de animação estiverem desligados no Windows.
- Os títulos usam a fonte Bodoni MT, que vem com o Microsoft Office. Sem ela, o painel usa Palatino Linotype, presente em todo Windows.

## Logo

Salve o logo como `assets/logo-dm9.png`. Sem esse arquivo, o painel mostra "DM9" em texto dourado.

## Arquivos

| Arquivo | Conteúdo |
| --- | --- |
| `index.html` | Estrutura da página |
| `css/style.css` | Visual |
| `js/participantes.js` | Lista de participantes |
| `js/app.js` | Telas, carrossel, ganhadores, sons e efeitos |
| `CLAUDE.md` | Regras do projeto para o Claude Code |
