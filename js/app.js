(() => {
  "use strict";

  const CHAVE_GANHADORES = "sorteio-natal-dm9:ganhadores";
  const CHAVE_MUDO = "sorteio-natal-dm9:mudo";
  const TROCAS_DE_NOME = 42; // cerca de 5,5 segundos de giro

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
      // Sem localStorage o sorteio funciona, mas não sobrevive a um recarregamento.
    }
  }

  /* ---------- Dados ---------- */
  const normalizar = (texto) =>
    texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

  function iniciais(nome) {
    const partes = nome.split(/\s+/);
    const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
    return (partes[0][0] + ultima).toUpperCase();
  }

  // O id vem do nome e do setor (não da posição), para que reordenar a lista não troque ganhadores.
  function carregarParticipantes() {
    if (typeof PARTICIPANTES === "undefined" || !Array.isArray(PARTICIPANTES)) return null;
    const repetidos = new Map();
    return PARTICIPANTES
      .filter((p) => p && String(p.nome ?? "").trim())
      .map((p) => {
        const nome = String(p.nome).trim();
        const setor = String(p.setor ?? "").trim();
        const base = normalizar(nome) + "|" + normalizar(setor);
        const vez = (repetidos.get(base) ?? 0) + 1;
        repetidos.set(base, vez);
        return { id: vez > 1 ? `${base}#${vez}` : base, nome, setor };
      });
  }

  const carregados = carregarParticipantes();
  const participantes = carregados ?? [];
  const porId = new Map(participantes.map((p) => [p.id, p]));

  const salvos = ler(CHAVE_GANHADORES, []);
  let idsGanhadores = Array.isArray(salvos) ? salvos : [];
  let girando = false;

  // Ignora ganhadores de uma lista anterior (por exemplo, os nomes de teste).
  const ganhadores = () => idsGanhadores.map((id) => porId.get(id)).filter(Boolean);
  const elegiveis = () => participantes.filter((p) => !idsGanhadores.includes(p.id));

  /* ---------- Som (Web Audio API) ---------- */
  let audio = null;
  let mudo = ler(CHAVE_MUDO, false) === true;

  function nota(frequencia, inicio, duracao, volume, tipo) {
    if (mudo || !audio) return;
    const t = audio.currentTime + inicio;
    const oscilador = audio.createOscillator();
    const ganho = audio.createGain();
    oscilador.type = tipo;
    oscilador.frequency.value = frequencia;
    ganho.gain.setValueAtTime(volume, t);
    ganho.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
    oscilador.connect(ganho).connect(audio.destination);
    oscilador.start(t);
    oscilador.stop(t + duracao);
  }

  // O navegador só libera áudio depois de um clique.
  function prepararAudio() {
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return;
    audio ??= new Contexto();
    audio.resume();
  }

  const somRoleta = (progresso) => nota(620 + progresso * 420, 0, 0.06, 0.12, "triangle");

  function somVitoria() {
    [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.13, 0.35, 0.16, "triangle"));
    [523, 659, 784, 1047, 1568].forEach((f) => nota(f, 0.56, 1.8, 0.09, "triangle"));
    [2093, 2637, 3136, 2637, 3136].forEach((f, i) => nota(f, 0.7 + i * 0.12, 0.4, 0.04, "sine"));
  }

  function mostrarSom() {
    $("botao-som").textContent = mudo ? "SOM MUDO" : "SOM LIGADO";
    $("botao-som").dataset.mudo = mudo;
  }

  /* ---------- Tela ---------- */
  function criar(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto !== undefined) el.textContent = texto;
    return el;
  }

  const cartoes = new Map();

  function montarGrade() {
    participantes.forEach((p, i) => {
      const item = criar("li", "participante");
      const dados = criar("div");
      const selo = criar("span", "selo");
      const avatar = criar("span", "avatar", iniciais(p.nome));
      avatar.setAttribute("aria-hidden", "true");
      dados.append(criar("span", "nome", p.nome), selo);
      item.append(criar("span", "numero", i + 1), avatar, dados);
      $("grade").append(item);
      cartoes.set(p.id, { item, selo, busca: normalizar(`${p.nome} ${p.setor}`) });
    });
  }

  function atualizar() {
    const vencedores = ganhadores();
    const restantes = elegiveis().length;

    $("total").textContent = participantes.length;
    $("total-detalhe").textContent =
      `${restantes} ${restantes === 1 ? "elegível" : "elegíveis"}, ` +
      `${vencedores.length} ${vencedores.length === 1 ? "sorteado" : "sorteados"}`;

    for (const [id, { item, selo }] of cartoes) {
      const sorteado = idsGanhadores.includes(id);
      item.classList.toggle("sorteado", sorteado);
      selo.textContent = sorteado ? "SORTEADO" : "ELEGÍVEL";
    }

    // Mais recente primeiro.
    $("lista-ganhadores").replaceChildren(
      ...vencedores.map((p, i) => {
        const li = criar("li");
        li.append(criar("b", "", `${i + 1}º`), p.nome, criar("span", "", p.setor));
        return li;
      }).reverse()
    );
    $("sem-ganhadores").hidden = vencedores.length > 0;

    $("botao-sortear").disabled = girando || restantes === 0;
    $("botao-sortear").textContent = girando
      ? "SORTEANDO..."
      : participantes.length > 0 && restantes === 0 ? "TODOS JÁ FORAM SORTEADOS" : "INICIAR SORTEIO";
    $("botao-resetar").disabled = girando || vencedores.length === 0;
  }

  function mostrarRoleta(anterior, atual, proximo) {
    $("nome-anterior").textContent = anterior;
    $("nome-atual").textContent = atual;
    $("nome-proximo").textContent = proximo;
  }

  function filtrar() {
    const termo = normalizar($("busca").value);
    let visiveis = 0;
    for (const { item, busca } of cartoes.values()) {
      item.hidden = !busca.includes(termo);
      if (!item.hidden) visiveis++;
    }
    if (participantes.length === 0) return;
    $("sem-resultado").textContent = "Nenhum participante encontrado.";
    $("sem-resultado").hidden = visiveis > 0;
  }

  /* ---------- Sorteio ---------- */
  // Inteiro uniforme em [0, limite), descartando valores que criariam viés.
  function aleatorio(limite) {
    const teto = Math.floor(2 ** 32 / limite) * limite;
    const buffer = new Uint32Array(1);
    do crypto.getRandomValues(buffer); while (buffer[0] >= teto);
    return buffer[0] % limite;
  }

  // Nomes exibidos no giro, sem repetir o mesmo em seguida; o vencedor é o penúltimo.
  function montarSequencia(lista, vencedor) {
    const sequencia = [];
    for (let i = 0; i <= TROCAS_DE_NOME; i++) {
      const vizinhos = [sequencia[i - 1]];
      if (i === TROCAS_DE_NOME - 2) vizinhos.push(vencedor);
      const opcoes = lista.filter((p) => !vizinhos.includes(p));
      const origem = opcoes.length ? opcoes : lista;
      sequencia.push(i === TROCAS_DE_NOME - 1 ? vencedor : origem[aleatorio(origem.length)]);
    }
    return sequencia;
  }

  const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

  async function sortear() {
    const lista = elegiveis();
    if (girando || lista.length === 0) return;

    girando = true;
    prepararAudio();
    $("sorteador").classList.remove("venceu");
    $("sorteador").classList.add("girando");
    $("anuncio").textContent = "";
    atualizar();

    const vencedor = lista[aleatorio(lista.length)];
    const sequencia = montarSequencia(lista, vencedor);

    for (let i = 0; i < TROCAS_DE_NOME; i++) {
      const progresso = i / TROCAS_DE_NOME;
      mostrarRoleta(sequencia[i - 1]?.nome ?? "", sequencia[i].nome, sequencia[i + 1].nome);
      somRoleta(progresso);
      await esperar(50 + 400 * progresso ** 4);
    }

    girando = false;
    idsGanhadores.push(vencedor.id);
    gravar(CHAVE_GANHADORES, idsGanhadores);

    mostrarRoleta("Parabéns!", vencedor.nome, vencedor.setor);
    $("sorteador").classList.remove("girando");
    $("sorteador").classList.add("venceu");
    $("anuncio").textContent = `Sorteado: ${vencedor.nome}`;
    atualizar();

    const { item } = cartoes.get(vencedor.id);
    const grade = $("grade");
    grade.scrollTo({
      top: item.offsetTop - (grade.clientHeight - item.offsetHeight) / 2,
      behavior: poucoMovimento ? "auto" : "smooth",
    });
    somVitoria();
    soltarConfete();
  }

  function resetar() {
    idsGanhadores = [];
    gravar(CHAVE_GANHADORES, idsGanhadores);
    $("sorteador").classList.remove("venceu");
    $("anuncio").textContent = "";
    mostrarRoleta("", "Boa sorte!", "");
    atualizar();
  }

  /* ---------- Efeitos ---------- */
  let quadroConfete = 0;

  function soltarConfete() {
    if (poucoMovimento) return;
    cancelAnimationFrame(quadroConfete);
    const tela = $("confete");
    const ctx = tela.getContext("2d");
    tela.width = innerWidth;
    tela.height = innerHeight;

    const origem = $("roleta").getBoundingClientRect();
    const cores = ["#f3c623", "#d4af37", "#fff0b0", "#b3202a", "#2e8b57", "#ffffff"];
    const papeis = Array.from({ length: 190 }, () => {
      const angulo = -Math.PI * Math.random();
      const forca = 250 + Math.random() * 750;
      return {
        x: origem.left + origem.width / 2,
        y: origem.top + origem.height / 2,
        vx: Math.cos(angulo) * forca,
        vy: Math.sin(angulo) * forca,
        giro: Math.random() * 6,
        tamanho: 5 + Math.random() * 7,
        cor: cores[Math.floor(Math.random() * cores.length)],
      };
    });

    const DURACAO = 4;
    const inicio = performance.now();
    let anterior = inicio;

    function quadro(agora) {
      const dt = Math.min((agora - anterior) / 1000, 0.05);
      const tempo = (agora - inicio) / 1000;
      anterior = agora;
      ctx.clearRect(0, 0, tela.width, tela.height);
      if (tempo >= DURACAO) return;
      ctx.globalAlpha = Math.max(0, Math.min(1, DURACAO - tempo));
      for (const p of papeis) {
        p.vx *= 1 - 1.1 * dt;
        p.vy = p.vy * (1 - 1.1 * dt) + 620 * dt;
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

  function montarNeve() {
    for (let i = 0; i < 45; i++) {
      const floco = document.createElement("i");
      const tamanho = 2 + Math.random() * 4;
      const duracao = 12 + Math.random() * 16;
      floco.style.cssText =
        `left:${Math.random() * 100}%;width:${tamanho}px;height:${tamanho}px;` +
        `opacity:${0.15 + Math.random() * 0.4};--deriva:${Math.random() * 120 - 60}px;` +
        `animation-duration:${duracao}s;animation-delay:${-Math.random() * duracao}s`;
      $("neve").append(floco);
    }
  }

  function montarGuirlanda() {
    const VAO = 240;
    const altura = (x) => 8 + 26 * Math.sin((Math.PI * (x % VAO)) / VAO);
    const verdes = ["#14532d", "#1f6b3a", "#2e8b57"];
    const ramos = ["", "", ""];
    let enfeites = "";
    const largura = Math.max(screen.width, innerWidth, 1920) * 2;

    for (let x = 0, i = 0; x < largura; x += 2, i++) {
      const angulo = Math.random() * Math.PI * 2;
      const raio = 8 + Math.random() * 7;
      const dx = (Math.cos(angulo) * raio).toFixed(1);
      const dy = (Math.sin(angulo) * raio).toFixed(1);
      ramos[i % 3] += `M${x} ${altura(x).toFixed(1)}l${dx} ${dy}`;
    }
    const cores = ["#f3c623", "#e5484d", "#fff0b0"];
    for (let x = 20, i = 0; x < largura; x += 40, i++) {
      const y = altura(x) + (i % 2 ? 5 : -2);
      enfeites += i % 3 === 1
        ? `<circle cx="${x}" cy="${y + 5}" r="8" fill="url(#${i % 2 ? "g-vermelho" : "g-dourado"})"/>`
        : `<g class="luz"><circle cx="${x}" cy="${y}" r="8" fill="${cores[i % 3]}" opacity=".25"/>` +
          `<circle cx="${x}" cy="${y}" r="3.5" fill="${cores[i % 3]}"/></g>`;
    }
    $("guirlanda").innerHTML =
      ramos.map((d, i) => `<path d="${d}" stroke="${verdes[i]}" stroke-width="2" stroke-linecap="round"/>`).join("") +
      enfeites;
  }

  /* ---------- Início ---------- */
  $("botao-sortear").addEventListener("click", sortear);
  $("busca").addEventListener("input", filtrar);
  $("botao-som").addEventListener("click", () => {
    mudo = !mudo;
    gravar(CHAVE_MUDO, mudo);
    mostrarSom();
    prepararAudio();
    somRoleta(1);
  });
  $("botao-resetar").addEventListener("click", () => {
    $("dialogo-reset").returnValue = "";
    $("dialogo-reset").showModal();
  });
  $("dialogo-reset").addEventListener("close", () => {
    if ($("dialogo-reset").returnValue === "resetar") resetar();
  });

  montarNeve();
  montarGuirlanda();
  montarGrade();
  mostrarSom();
  atualizar();

  if (participantes.length === 0) {
    $("sem-resultado").textContent = carregados
      ? "Nenhum participante cadastrado. Adicione os nomes em js/participantes.js."
      : "Não foi possível ler js/participantes.js. Confira se há aspas, chaves ou vírgulas faltando.";
    $("sem-resultado").hidden = false;
  }
})();
