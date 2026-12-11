(() => {
  "use strict";

  const CHAVE_GANHADORES = "sorteio-natal-dm9:ganhadores";
  const CHAVE_LISTA = "sorteio-natal-dm9:lista";
  const CHAVE_MUDO = "sorteio-natal-dm9:mudo";
  const TEMPO_AUTO_PLAY = 4000; // ms entre um participante e outro

  const $ = (id) => document.getElementById(id);
  const poucoMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Armazenamento ---------- */
  function ler(chave, padrao) {
    try {
      return JSON.parse(localStorage.getItem(chave)) ?? padrao;
    } catch {
      return padrao;
    }
  }

  function gravar(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
    } catch {
      // Sem localStorage o mural funciona, mas não sobrevive a um recarregamento.
    }
  }

  /* ---------- Dados ---------- */
  const normalizar = (texto) =>
    texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

  function iniciais(nome) {
    const partes = nome.split(/\s+/);
    const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
    return (partes[0][0] + ultima).toUpperCase();
  }

  const limpar = (texto) => String(texto ?? "").replace(/\s+/g, " ").trim();

  // O id vem do nome e do setor (não da posição), para que reordenar a lista não troque ganhadores.
  function prepararLista(lista) {
    const repetidos = new Map();
    return lista
      .filter((p) => p && limpar(p.nome))
      .map((p) => {
        const nome = limpar(p.nome);
        const setor = limpar(p.setor);
        const base = normalizar(nome) + "|" + normalizar(setor);
        const vez = (repetidos.get(base) ?? 0) + 1;
        repetidos.set(base, vez);
        return { id: vez > 1 ? `${base}#${vez}` : base, nome, setor };
      });
  }

  // Se o setor foi incluído ou retirado da lista, reconhece a pessoa pelo nome, desde que ele seja único.
  function localizarGanhadores(ids, lista) {
    const encontrados = ids.map((id) => {
      const exato = lista.find((p) => p.id === id);
      if (exato) return exato;
      const [nome, setor] = String(id).replace(/#\d+$/, "").split("|");
      const mesmoNome = lista.filter((p) => normalizar(p.nome) === nome);
      return mesmoNome.length === 1 && (!setor || !mesmoNome[0].setor) ? mesmoNome[0] : null;
    });
    return [...new Set(encontrados.filter(Boolean))];
  }

  // Lê o texto colado do Excel ou do WhatsApp e descarta numeração, e-mails, CPFs, matrículas e telefones.
  function interpretarTexto(texto) {
    return texto
      .replace(/[\u200b-\u200f\u202a-\u202e\u2060]/g, "")
      .split(/\r?\n/)
      .map((linha) => {
        const [nome = "", setor = ""] = linha
          .replace(/^\s*\[[^\]]*\][^:]*:/, "") // "[10:32, 22/12/2026] Contato:"
          .replace(/\S+@\S+|\+?\(?\d[\d() .\/-]{3,}\d/g, "")
          .split(/\t|;|\s[-–—]\s/)
          .filter((parte) => /[a-zÀ-ÿ]/i.test(parte));
        return { nome: limpar(nome.replace(/^[\s\d.)ºª°:*•·–—-]+|[\s*,:–—-]+$/g, "")), setor: limpar(setor) };
      })
      .filter(({ nome }) => nome && !/^(nomes?|nome completo|participantes?|matr[ií]cula|cpf)$/i.test(nome));
  }

  const listaArquivo = typeof PARTICIPANTES !== "undefined" && Array.isArray(PARTICIPANTES) ? PARTICIPANTES : null;

  // A lista colada na engrenagem tem prioridade sobre o arquivo.
  const listaSalva = ler(CHAVE_LISTA, null);
  let listaColada = Array.isArray(listaSalva) ? listaSalva : null;
  const idsLidos = ler(CHAVE_GANHADORES, []);
  let idsSalvos = Array.isArray(idsLidos) ? idsLidos : [];

  let participantes = [];
  let ganhadores = []; // na ordem em que foram marcados

  /* ---------- Som (Web Audio API) ---------- */
  let audio = null;
  let ruido = null;
  let mudo = ler(CHAVE_MUDO, false) === true;

  // Criado ao abrir a página, porque demora e travaria a primeira animação.
  function prepararAudio() {
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return;
    audio = new Contexto();
    ruido = audio.createBuffer(1, audio.sampleRate * 0.8, audio.sampleRate);
    const amostras = ruido.getChannelData(0);
    for (let i = 0; i < amostras.length; i++) amostras[i] = Math.random() * 2 - 1;
  }

  function nota(frequencia, inicio, duracao, volume) {
    const t = audio.currentTime + inicio;
    const oscilador = audio.createOscillator();
    const ganho = audio.createGain();
    oscilador.type = "triangle";
    oscilador.frequency.value = frequencia;
    ganho.gain.setValueAtTime(volume, t);
    ganho.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
    oscilador.connect(ganho).connect(audio.destination);
    oscilador.start(t);
    oscilador.stop(t + duracao);
  }

  // Ruído filtrado que sobe e desce, como um sopro de vento.
  function vento() {
    const t = audio.currentTime;
    const fonte = audio.createBufferSource();
    const filtro = audio.createBiquadFilter();
    const ganho = audio.createGain();
    fonte.buffer = ruido;
    filtro.type = "bandpass";
    filtro.frequency.setValueAtTime(300, t);
    filtro.frequency.exponentialRampToValueAtTime(1500, t + 0.25);
    filtro.frequency.exponentialRampToValueAtTime(350, t + 0.7);
    ganho.gain.setValueAtTime(0.0001, t);
    ganho.gain.exponentialRampToValueAtTime(0.22, t + 0.2);
    ganho.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    fonte.connect(filtro).connect(ganho).connect(audio.destination);
    fonte.start(t);
  }

  function tocar(notas, comVento = false) {
    // Antes do primeiro clique ou tecla o navegador guarda os sons e toca todos juntos depois.
    if (mudo || !audio || navigator.userActivation?.hasBeenActive === false) return;
    audio.resume();
    notas.forEach((n) => nota(...n));
    if (comVento) vento();
  }

  // Cada nota: frequência, início, duração e volume.
  const SOM_CLIQUE = [[1047, 0, 0.08, 0.06]];
  // Fanfarra curta em acorde maior, grave e encorpada, como abertura de premiação.
  const SOM_GANHADOR = [
    [392, 0, 0.22, 0.14], [523, 0.12, 0.22, 0.14], [659, 0.24, 0.22, 0.14],
    [262, 0.38, 1.8, 0.1], [523, 0.38, 1.8, 0.1], [659, 0.38, 1.8, 0.09], [784, 0.38, 1.8, 0.09], [1047, 0.38, 1.6, 0.06],
  ];

  function mostrarSom() {
    $("botao-som").textContent = mudo ? "SOM MUDO" : "SOM LIGADO";
    $("botao-som").dataset.mudo = mudo;
  }

  /* ---------- Telas ---------- */
  let tela = "capa"; // capa, carrossel ou grade

  function irPara(nova) {
    if (nova === tela) return;
    tela = nova;
    definirAutoPlay(false);

    const trocar = () => {
      for (const t of ["capa", "carrossel", "grade"]) $(`tela-${t}`).hidden = t !== tela;
      $("controles").hidden = tela === "capa";
      $("controles").classList.toggle("na-grade", tela === "grade");
      $("ver-todos").textContent = tela === "grade" ? "VER CARROSSEL" : "■ VER TODOS";
      if (document.activeElement.closest("[hidden]")) document.activeElement.blur();
      if (tela === "grade") filtrar();
    };
    if (poucoMovimento || !document.startViewTransition) trocar();
    else document.startViewTransition(trocar).ready.catch(() => {}); // rejeita se outra troca começar antes do fim
  }

  function carregarLista() {
    participantes = prepararLista(listaColada ?? listaArquivo ?? []);
    ganhadores = localizarGanhadores(idsSalvos, participantes);
    indice = 0;
    cartoes.clear();
    $("tela-carrossel").replaceChildren();
    $("busca").value = "";

    const total = participantes.length;
    $("total").textContent = `TOTAL: ${total} ${total === 1 ? "PARTICIPANTE" : "PARTICIPANTES"}`;
    $("iniciar").hidden = total === 0;
    document.querySelector(".pilula .embaralhar").hidden = total < 2;
    montarGrade();
    mostrarGanhadores();
    if (total === 0) irPara("capa");
  }

  /* ---------- Carrossel ---------- */
  const cartoes = new Map(); // posição na lista -> cartão na tela
  let indice = 0;
  let autoPlay = false;
  let relogioAutoPlay = 0;

  const seloGanhador = (p) => `★ ${ganhadores.indexOf(p) + 1}º GANHADOR`;

  function criarCartao(i) {
    const p = participantes[i];
    const total = participantes.length;
    const cartao = document.createElement("button");
    cartao.type = "button";
    cartao.className = "cartao";
    cartao.innerHTML =
      '<span class="cartao-dados"><span class="numero"></span><span class="monograma" aria-hidden="true"></span>' +
      '<strong></strong><span class="setor"></span><span class="selo"></span></span>';
    cartao.querySelector(".numero").textContent = `#${String(i + 1).padStart(2, "0")} DE ${String(total).padStart(2, "0")}`;
    cartao.querySelector(".monograma").textContent = iniciais(p.nome);
    cartao.querySelector("strong").textContent = p.nome;
    cartao.querySelector("strong").classList.toggle("longo", p.nome.length > 22);
    cartao.querySelector(".setor").textContent = p.setor;
    cartao.querySelector(".setor").hidden = !p.setor;
    cartao.addEventListener("click", () => {
      if (i === indice) alternarGanhador(p);
      else mudarPara(i);
    });
    return cartao;
  }

  // Luz e inclinação discreta (até 3°) do cartão central seguindo o mouse. Fica desligado com "reduzir movimento".
  let inclinado = null;
  let quadro = 0;
  function soltar(cartao) {
    if (!cartao) return;
    cartao.classList.remove("inclinado");
    cartao.style.rotate = "";
    if (inclinado === cartao) inclinado = null;
  }
  if (!poucoMovimento) {
    $("tela-carrossel").addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const cartao = e.target.closest('.cartao[data-pos="0"]');
      if (cartao !== inclinado) soltar(inclinado);
      cancelAnimationFrame(quadro);
      if (!cartao) return;
      inclinado = cartao;
      quadro = requestAnimationFrame(() => {
        if (inclinado !== cartao) return;
        const caixa = cartao.getBoundingClientRect();
        const x = Math.min(Math.max((e.clientX - caixa.left) / caixa.width, 0), 1);
        const y = Math.min(Math.max((e.clientY - caixa.top) / caixa.height, 0), 1);
        const giroX = (0.5 - y) * 6;
        const giroY = (x - 0.5) * 6;
        cartao.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
        cartao.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
        cartao.style.setProperty("--px", ((x - 0.5) * 2).toFixed(3));
        const angulo = Math.hypot(giroX, giroY);
        cartao.style.rotate = angulo < 0.01 ? "0deg" : `${giroX.toFixed(3)} ${giroY.toFixed(3)} 0 ${angulo.toFixed(2)}deg`;
        cartao.classList.add("inclinado");
      });
    });
    $("tela-carrossel").addEventListener("pointerleave", () => {
      cancelAnimationFrame(quadro);
      soltar(inclinado);
    });
  }

  // Mantém na tela só o cartão central e dois de cada lado. Os mais distantes ficam invisíveis, prontos para entrar.
  function mostrarCarrossel() {
    const total = participantes.length;
    if (total === 0) return;
    const posicoes = new Map();
    for (const distancia of [0, 1, -1, 2, -2]) {
      const i = (((indice + distancia) % total) + total) % total;
      if (!posicoes.has(i)) posicoes.set(i, distancia);
    }
    for (const [i, cartao] of cartoes) {
      if (posicoes.has(i)) continue;
      cartao.remove();
      cartoes.delete(i);
    }
    for (const [i, posicao] of posicoes) {
      if (!cartoes.has(i)) {
        cartoes.set(i, criarCartao(i));
        $("tela-carrossel").append(cartoes.get(i));
      }
      const cartao = cartoes.get(i);
      const ganhou = ganhadores.includes(participantes[i]);
      cartao.dataset.pos = posicao;
      cartao.tabIndex = posicao === 0 ? 0 : -1;
      cartao.ariaHidden = posicao === 0 ? null : "true";
      cartao.title = posicao !== 0 ? "" : ganhou ? "Clique para desfazer a marcação" : "Clique para marcar como ganhador";
      cartao.classList.toggle("ganhou", ganhou);
      if (posicao !== 0) soltar(cartao);
      cartao.querySelector(".selo").textContent = ganhou ? seloGanhador(participantes[i]) : "PARTICIPANTE ELEGÍVEL";
    }

    // Um ponto por pessoa até 12. Acima disso, os pontos mostram o avanço proporcional.
    const pontos = Math.min(total, 12);
    const ativo = total > 1 ? Math.round((indice / (total - 1)) * (pontos - 1)) : 0;
    if ($("pontos").childElementCount !== pontos) {
      $("pontos").replaceChildren(...Array.from({ length: pontos }, () => document.createElement("i")));
    }
    [...$("pontos").children].forEach((ponto, i) => ponto.classList.toggle("ativo", i === ativo));
  }

  function mudarPara(novo) {
    const total = participantes.length;
    indice = (novo + total) % total;
    mostrarCarrossel();
    tocar(SOM_CLIQUE, true);
    programarAutoPlay();
  }

  function abrirCarrossel(i) {
    if (participantes.length === 0) return;
    indice = i;
    mostrarCarrossel();
    irPara("carrossel");
    tocar(SOM_CLIQUE, true);
  }

  function programarAutoPlay() {
    clearTimeout(relogioAutoPlay);
    if (!autoPlay) return;
    relogioAutoPlay = setTimeout(() => {
      if (document.querySelector("dialog[open]")) programarAutoPlay();
      else mudarPara(indice + 1);
    }, TEMPO_AUTO_PLAY);
  }

  function definirAutoPlay(ligado) {
    autoPlay = ligado;
    $("auto-play").textContent = autoPlay ? "❚❚ PAUSAR" : "▶︎ AUTO-PLAY";
    $("auto-play").setAttribute("aria-pressed", autoPlay);
    programarAutoPlay();
  }

  // Muda só a ordem de exibição (Fisher-Yates). Não escolhe ninguém: o sorteio continua sendo na urna.
  function embaralhar() {
    if (participantes.length < 2) return;
    const lista = [...participantes];
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    $("gerenciar").close();
    const trocar = () => {
      participantes = lista; // os mesmos objetos, então as marcações de ganhador continuam valendo
      indice = 0;
      cartoes.clear();
      $("tela-carrossel").replaceChildren();
      montarGrade();
      mostrarGanhadores();
      if (tela === "grade") filtrar();
    };
    if (poucoMovimento || !document.startViewTransition || tela === "capa") trocar();
    else document.startViewTransition(trocar).ready.catch(() => {});
    tocar(SOM_CLIQUE, true);
    programarAutoPlay();
  }

  /* ---------- Tela cheia ---------- */
  function alternarTelaCheia() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  }

  function mostrarTelaCheia() {
    const ativa = Boolean(document.fullscreenElement);
    $("tela-cheia").classList.toggle("ativa", ativa);
    $("tela-cheia").ariaLabel = $("tela-cheia").title = ativa ? "Sair da tela cheia (F)" : "Tela cheia (F)";
  }

  /* ---------- Grade com todos ---------- */
  const itens = new Map(); // participante -> item da grade

  function montarGrade() {
    itens.clear();
    $("grade").replaceChildren(...participantes.map((p, i) => {
      const item = document.createElement("li");
      item.innerHTML =
        '<button type="button"><span class="numero"></span><span class="monograma" aria-hidden="true"></span>' +
        '<span><span class="nome"></span><span class="selo"></span></span></button>';
      item.querySelector(".numero").textContent = i + 1;
      item.querySelector(".monograma").textContent = iniciais(p.nome);
      item.querySelector(".nome").textContent = p.nome;
      item.firstChild.addEventListener("click", () => abrirCarrossel(i));
      itens.set(p, item);
      return item;
    }));
  }

  function filtrar() {
    const termo = normalizar($("busca").value);
    let visiveis = 0;
    for (const [p, item] of itens) {
      item.hidden = !normalizar(`${p.nome} ${p.setor}`).includes(termo);
      if (!item.hidden) visiveis++;
    }
    $("aviso").hidden = visiveis > 0;
    ajustarGrade(visiveis);
  }

  // Escolhe as colunas que deixam a letra maior com todos na tela. Se ficaria ilegível, a grade rola.
  function ajustarGrade(quantidade) {
    const LARGURA = 16.8; // cartão mais espaço, em em
    const ALTURA = 5.1;
    const grade = $("grade");
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const minimo = Math.max(11, rem * 0.7);
    let letra = 0;
    let colunas = 1;
    for (let c = 1; c <= quantidade; c++) {
      const linhas = Math.ceil(quantidade / c);
      const tamanho = Math.min(grade.clientWidth / (c * LARGURA), grade.clientHeight / (linhas * ALTURA));
      if (tamanho > letra) [letra, colunas] = [tamanho, c];
    }
    if (letra < minimo) {
      letra = minimo;
      colunas = Math.max(1, Math.floor(grade.clientWidth / (LARGURA * minimo)));
    }
    grade.style.fontSize = `${Math.min(letra, rem * 1.5)}px`;
    grade.style.setProperty("--colunas", colunas);
  }

  /* ---------- Ganhadores (marcação manual) ---------- */
  function mostrarGanhadores() {
    for (const [p, item] of itens) {
      const ganhou = ganhadores.includes(p);
      item.classList.toggle("ganhou", ganhou);
      item.querySelector(".selo").textContent = ganhou ? seloGanhador(p) : "";
    }
    $("ganhadores").hidden = ganhadores.length === 0;
    $("lista-ganhadores").replaceChildren(...ganhadores.map((p, i) => {
      const li = document.createElement("li");
      const ordem = document.createElement("b");
      ordem.textContent = `${i + 1}º`;
      li.append(ordem, p.nome);
      return li;
    }));
    mostrarCarrossel();
  }

  function salvarGanhadores(lista) {
    ganhadores = lista;
    idsSalvos = ganhadores.map((p) => p.id);
    gravar(CHAVE_GANHADORES, idsSalvos);
    mostrarGanhadores();
  }

  function confirmar(titulo, texto, acao, foco) {
    const dialogo = $("dialogo");
    $("dialogo-titulo").textContent = titulo;
    $("dialogo-texto").textContent = texto;
    $("dialogo-sim").textContent = acao;
    dialogo.returnValue = "";
    dialogo.showModal();
    $(foco).focus();
    return new Promise((resolver) => {
      dialogo.addEventListener("close", () => resolver(dialogo.returnValue === "sim"), { once: true });
    });
  }

  async function alternarGanhador(p) {
    definirAutoPlay(false);
    if (ganhadores.includes(p)) {
      const texto = "A pessoa deixa de ser ganhadora e a ordem dos demais é ajustada.";
      if (await confirmar(p.nome, texto, "Desfazer marcação", "dialogo-nao")) {
        salvarGanhadores(ganhadores.filter((g) => g !== p));
      }
      return;
    }
    const texto = `Marcar como ${ganhadores.length + 1}º ganhador?`;
    if (!(await confirmar(p.nome, texto, "Confirmar ganhador", "dialogo-sim"))) return;
    salvarGanhadores([...ganhadores, p]);
    if (!poucoMovimento) {
      cartoes.get(indice).firstChild.animate(
        [{ transform: "scale(.8)" }, { transform: "scale(1.08)" }, { transform: "none" }],
        { duration: 700, easing: "ease-out" }
      );
    }
    tocar(SOM_GANHADOR);
    soltarConfete();
  }

  /* ---------- Teclado ---------- */
  function usarTeclado(evento) {
    const { key } = evento;
    const foco = document.activeElement;
    if (evento.repeat || evento.ctrlKey || evento.altKey || evento.metaKey) return;
    if (document.querySelector("dialog[open]") || foco.matches("input")) return;
    if ((key === "Enter" || key === " ") && foco.matches("button")) return; // o botão em foco responde sozinho

    const atalhos = {
      capa: { ArrowRight: () => abrirCarrossel(0), Enter: () => abrirCarrossel(0) },
      carrossel: {
        ArrowRight: () => mudarPara(indice + 1),
        ArrowLeft: () => mudarPara(indice - 1),
        " ": () => definirAutoPlay(!autoPlay),
        Escape: () => irPara("grade"),
      },
      grade: { Escape: () => abrirCarrossel(indice) },
    };
    const acao = key === "f" || key === "F" ? alternarTelaCheia : atalhos[tela][key];
    if (!acao) return;
    evento.preventDefault();
    acao();
  }

  /* ---------- Gerenciar participantes ---------- */
  function mostrarResumo() {
    const lista = prepararLista(interpretarTexto($("nomes").value));
    const repetidos = lista.length - new Set(lista.map((p) => normalizar(p.nome))).size;
    const perdidos = ganhadores.length - localizarGanhadores(ganhadores.map((p) => p.id), lista).length;
    const partes = [`${lista.length} ${lista.length === 1 ? "nome" : "nomes"}`];
    if (repetidos > 0) partes.push(`${repetidos} ${repetidos === 1 ? "repetido" : "repetidos"}`);
    let resumo = partes.join(", ") + ".";
    if (lista.length > 0 && perdidos > 0) {
      resumo += perdidos === 1
        ? " Atenção: 1 ganhador não está nesta lista e sairá do painel."
        : ` Atenção: ${perdidos} ganhadores não estão nesta lista e sairão do painel.`;
    }
    $("resumo").textContent = resumo;
    $("atualizar-painel").disabled = lista.length === 0;
  }

  function trocarLista(lista) {
    listaColada = lista;
    gravar(CHAVE_LISTA, lista);
    $("gerenciar").close();
    carregarLista();
  }

  function abrirGerenciar() {
    $("nomes").value = participantes.map((p) => (p.setor ? `${p.nome}; ${p.setor}` : p.nome)).join("\n");
    $("usar-arquivo").hidden = !listaColada;
    $("limpar-ganhadores").hidden = ganhadores.length === 0;
    document.querySelector(".extras .embaralhar").hidden = participantes.length < 2;
    mostrarResumo();
    $("gerenciar").showModal();
    $("nomes").focus();
    $("nomes").select(); // colar substitui a lista atual
  }

  /* ---------- Efeitos ---------- */
  let quadroConfete = 0;

  function soltarConfete() {
    if (poucoMovimento) return;
    cancelAnimationFrame(quadroConfete);
    const tela = $("confete");
    const ctx = tela.getContext("2d");
    const L = (tela.width = innerWidth);
    const A = (tela.height = innerHeight);
    const cores = ["#f3c623", "#d4af37", "#c8a96a", "#b5944e", "#f7e7b4", "#d9dce1", "#aeb3bb"]; // ouro, champanhe e prata

    // Metade sai de cada canto inferior, em direção ao centro.
    const papeis = Array.from({ length: 260 }, (_, i) => {
      const lado = i % 2 ? 1 : -1;
      return {
        x: lado === 1 ? 0 : L,
        y: A,
        vx: lado * L * (0.05 + Math.random() * 0.75),
        vy: -A * (0.8 + Math.random() * 1.1),
        giro: Math.random() * 6,
        tamanho: (A / 1080) * (9 + Math.random() * 10),
        cor: cores[i % cores.length],
      };
    });

    const DURACAO = 4.5;
    let inicio, anterior;

    function quadro(agora) {
      // O tempo conta do primeiro quadro: criar o áudio pode atrasar a página nesse momento.
      inicio ??= agora;
      anterior ??= agora;
      const dt = Math.min((agora - anterior) / 1000, 0.05);
      const tempo = (agora - inicio) / 1000;
      anterior = agora;
      ctx.clearRect(0, 0, L, A);
      if (tempo >= DURACAO) return;
      ctx.globalAlpha = Math.max(0, Math.min(1, DURACAO - tempo));
      for (const p of papeis) {
        p.vx *= 1 - dt;
        p.vy = p.vy * (1 - dt) + A * 0.65 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.giro += 6 * dt;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.giro);
        ctx.scale(1, Math.cos(p.giro * 1.7));
        ctx.fillStyle = p.cor;
        ctx.fillRect(-p.tamanho / 2, -p.tamanho / 3, p.tamanho, p.tamanho * 0.66);
        ctx.restore();
      }
      quadroConfete = requestAnimationFrame(quadro);
    }
    quadroConfete = requestAnimationFrame(quadro);
  }

  /* ---------- Início ---------- */
  $("iniciar").addEventListener("click", () => abrirCarrossel(0));
  $("inicio").addEventListener("click", () => irPara("capa"));
  $("anterior").addEventListener("click", () => mudarPara(indice - 1));
  $("proximo").addEventListener("click", () => mudarPara(indice + 1));
  $("auto-play").addEventListener("click", () => definirAutoPlay(!autoPlay));
  $("ver-todos").addEventListener("click", () => (tela === "grade" ? abrirCarrossel(indice) : irPara("grade")));
  $("busca").addEventListener("input", filtrar);
  document.querySelectorAll(".embaralhar").forEach((botao) => botao.addEventListener("click", embaralhar));
  $("tela-cheia").hidden = !document.fullscreenEnabled;
  $("tela-cheia").addEventListener("click", alternarTelaCheia);
  document.addEventListener("fullscreenchange", mostrarTelaCheia);
  $("botao-som").addEventListener("click", () => {
    mudo = !mudo;
    gravar(CHAVE_MUDO, mudo);
    mostrarSom();
    tocar(SOM_CLIQUE, true);
  });
  $("botao-gerenciar").addEventListener("click", abrirGerenciar);
  $("nomes").addEventListener("input", mostrarResumo);
  $("atualizar-painel").addEventListener("click", () => trocarLista(interpretarTexto($("nomes").value)));
  $("usar-arquivo").addEventListener("click", async () => {
    const total = prepararLista(listaArquivo ?? []).length;
    const texto = `A lista colada neste navegador será apagada. O arquivo tem ${total} ${total === 1 ? "nome" : "nomes"}.`;
    if (await confirmar("Voltar para a lista do arquivo?", texto, "Usar arquivo", "dialogo-nao")) trocarLista(null);
  });
  $("limpar-ganhadores").addEventListener("click", async () => {
    const texto = "Todas as marcações de ganhador serão apagadas.";
    if (!(await confirmar("Limpar ganhadores?", texto, "Limpar ganhadores", "dialogo-nao"))) return;
    salvarGanhadores([]);
    $("gerenciar").close();
  });
  addEventListener("keydown", usarTeclado);
  addEventListener("resize", () => {
    if (tela === "grade") filtrar();
  });
  // Clicar com o mouse não deixa o botão em foco, para o teclado continuar controlando a apresentação.
  addEventListener("mousedown", (evento) => {
    if (evento.target.closest("button")) evento.preventDefault();
  });

  prepararAudio();
  definirAutoPlay(false);
  $("ver-todos").textContent = "■ VER TODOS";
  carregarLista();
  mostrarSom();

  if (!listaArquivo) {
    $("espera").hidden = false;
    $("espera").textContent =
      "Não foi possível ler js/participantes.js. Confira se há aspas, chaves ou vírgulas faltando.";
  }
})();
