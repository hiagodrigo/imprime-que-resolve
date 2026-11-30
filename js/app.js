import { parse3MF } from "./parse/threemf.js";
import { metricas, validarMetricas } from "./geometria.js";
import {
  pesoAPartirDoArquivo,
  pesoAPartirDasMedidas,
  calcularOrcamento,
  formatarReais,
  formatarTempo,
} from "./preco.js";
import { linkWhatsApp, MENSAGENS, aplicarLinksWhatsApp } from "./whatsapp.js";

const D = window.DADOS;
const $ = (seletor) => document.querySelector(seletor);
const $$ = (seletor) => Array.from(document.querySelectorAll(seletor));

const estado = {
  modo: "arquivo",
  arquivo: null,
  nome: "",
  metrica: null,
  pedido: 0,
  processando: false,
};

const abas = $$(".abas button");
const paineis = {
  arquivo: $("#painel-arquivo"),
  medidas: $("#painel-medidas"),
  ideia: $("#painel-ideia"),
};
const form = $("#form-orcamento");
const entradaArquivo = $("#arquivo");
const soltaArquivo = $("#solta-arquivo");
const arquivoEscolhido = $("#arquivo-escolhido");
const aviso = $("#aviso");
const blocoOpcoes = $("#bloco-opcoes");
const botaoCalcular = $("#calcular");
const resultado = $("#resultado");

let worker = null;

function iniciar() {
  aplicarLinksWhatsApp();
  prepararAbas();
  prepararArquivo();
  prepararQuantidade();
  prepararFormulario();
  prepararAvancado();
  criarWorker();
}

/* Abas */

function prepararAbas() {
  abas.forEach((aba) => {
    aba.addEventListener("click", () => trocarModo(aba.dataset.modo));
    aba.addEventListener("keydown", (evento) => {
      if (evento.key !== "ArrowLeft" && evento.key !== "ArrowRight") return;
      evento.preventDefault();
      const atual = abas.findIndex((b) => b === aba);
      const proximo = evento.key === "ArrowRight"
        ? (atual + 1) % abas.length
        : (atual - 1 + abas.length) % abas.length;
      abas[proximo].focus();
      trocarModo(abas[proximo].dataset.modo);
    });
  });
}

function trocarModo(modo) {
  estado.modo = modo;
  abas.forEach((aba) => {
    const ativa = aba.dataset.modo === modo;
    aba.setAttribute("aria-selected", String(ativa));
    aba.tabIndex = ativa ? 0 : -1;
  });
  Object.entries(paineis).forEach(([nome, painel]) => {
    painel.hidden = nome !== modo;
  });

  const ehIdeia = modo === "ideia";
  blocoOpcoes.hidden = ehIdeia;
  botaoCalcular.textContent = ehIdeia ? "Falar no WhatsApp" : "Calcular";
  $("#ajuda-calcular").textContent = ehIdeia
    ? "A gente responde com valor e prazo."
    : "O valor final é confirmado no WhatsApp.";
  resultado.hidden = true;
  mostrarAviso("");
}

/* Quantidade */

function prepararQuantidade() {
  const campo = $("#quantidade");

  $("#menos").addEventListener("click", () => ajustarQuantidade(-1));
  $("#mais").addEventListener("click", () => ajustarQuantidade(1));

  campo.addEventListener("change", () => {
    campo.value = String(Math.max(1, Math.min(999, parseInt(campo.value, 10) || 1)));
    recalcularSePossivel();
  });
}

function ajustarQuantidade(delta) {
  const campo = $("#quantidade");
  const atual = Math.max(1, parseInt(campo.value, 10) || 1);
  campo.value = String(Math.max(1, Math.min(999, atual + delta)));
  recalcularSePossivel();
}

/* Arquivo */

function prepararArquivo() {
  entradaArquivo.addEventListener("change", () => {
    const arquivo = entradaArquivo.files && entradaArquivo.files[0];
    if (arquivo) receberArquivo(arquivo);
  });

  ["dragenter", "dragover"].forEach((nome) => {
    soltaArquivo.addEventListener(nome, (evento) => {
      evento.preventDefault();
      soltaArquivo.classList.add("arrastando");
    });
  });

  ["dragleave", "drop"].forEach((nome) => {
    soltaArquivo.addEventListener(nome, (evento) => {
      evento.preventDefault();
      soltaArquivo.classList.remove("arrastando");
    });
  });

  soltaArquivo.addEventListener("drop", (evento) => {
    const arquivo = evento.dataTransfer && evento.dataTransfer.files && evento.dataTransfer.files[0];
    if (arquivo) receberArquivo(arquivo);
  });
}

const EXTENSOES = ["stl", "3mf", "obj"];
const TAMANHO_MAXIMO = 100 * 1024 * 1024;

function receberArquivo(arquivo) {
  const extensao = (arquivo.name.split(".").pop() || "").toLowerCase();

  if (!EXTENSOES.includes(extensao)) {
    mostrarAviso("Aceitamos STL, 3MF e OBJ. Para outro formato, chame no WhatsApp.", true);
    return;
  }

  if (arquivo.size > TAMANHO_MAXIMO) {
    mostrarAviso("O arquivo passa de 100 MB. Para peças desse tamanho, chame no WhatsApp.", true);
    return;
  }

  estado.arquivo = arquivo;
  estado.nome = arquivo.name;
  estado.metrica = null;
  mostrarAviso("Lendo o arquivo...");
  resultado.hidden = true;
  mostrarArquivoEscolhido(arquivo);
  analisar(arquivo);
}

function mostrarArquivoEscolhido(arquivo) {
  arquivoEscolhido.hidden = false;
  arquivoEscolhido.textContent = "";

  const nome = document.createElement("span");
  nome.textContent = `${arquivo.name} (${formatarTamanho(arquivo.size)})`;

  const remover = document.createElement("button");
  remover.type = "button";
  remover.textContent = "Trocar";
  remover.addEventListener("click", () => {
    entradaArquivo.value = "";
    estado.arquivo = null;
    estado.metrica = null;
    arquivoEscolhido.hidden = true;
    resultado.hidden = true;
    mostrarAviso("");
  });

  arquivoEscolhido.append(nome, remover);
}

function formatarTamanho(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

function criarWorker() {
  try {
    worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    worker.onmessage = aoReceberDoWorker;
    worker.onerror = () => {
      mostrarAviso("O navegador não conseguiu processar arquivos. Use a aba Tenho as medidas ou chame no WhatsApp.", true);
    };
  } catch (erro) {
    worker = null;
  }
}

async function analisar(arquivo) {
  if (!worker) {
    mostrarAviso('Seu navegador não conseguiu processar o arquivo. Use a aba Tenho as medidas ou chame no WhatsApp.', true);
    return;
  }

  const pedido = ++estado.pedido;
  estado.processando = true;
  botaoCalcular.disabled = true;

  try {
    const buffer = await arquivo.arrayBuffer();
    if (pedido !== estado.pedido) return;
    worker.postMessage({ buffer, nome: arquivo.name }, [buffer]);
  } catch (erro) {
    estado.processando = false;
    botaoCalcular.disabled = false;
    mostrarAviso("Não conseguimos abrir o arquivo. Tente de novo.", true);
  }
}

function aoReceberDoWorker(evento) {
  const dados = evento.data;
  estado.processando = false;
  botaoCalcular.disabled = false;

  if (!dados.ok) {
    mostrarAviso(`${dados.erro} Use a aba Tenho as medidas e seguimos por ali.`, true);
    return;
  }

  try {
    let m = dados;
    if (dados.tipo === "3mf") {
      const malha = parse3MF(dados.modelos);
      m = metricas(malha.vertices, malha.indices);
      validarMetricas(m);
    }
    estado.metrica = m;
    mostrarAviso("");
    calcular();
  } catch (erro) {
    estado.metrica = null;
    mostrarAviso(`${erro.message} Use a aba Tenho as medidas e seguimos por ali.`, true);
  }
}

function mostrarAviso(texto, erro = false) {
  aviso.textContent = texto;
  aviso.classList.toggle("erro", Boolean(erro) && Boolean(texto));
}

/* Formulário */

function prepararFormulario() {
  form.addEventListener("submit", (evento) => {
    evento.preventDefault();

    if (estado.modo === "ideia") {
      const texto = $("#ideia-texto").value.trim();
      window.open(linkWhatsApp(MENSAGENS.ideia(texto)), "_blank", "noopener");
      return;
    }

    calcular(true);
  });

  $$('input[name="material"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      marcarMaterial();
      recalcularSePossivel();
    });
  });

  $("#recalcular").addEventListener("click", () => {
    resultado.hidden = true;
    $("#orcamento").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  ["#med-x", "#med-y", "#med-z"].forEach((seletor) => {
    $(seletor).addEventListener("input", recalcularSePossivel);
  });
}

function prepararAvancado() {
  $("#camada").addEventListener("change", recalcularSePossivel);
  $("#preenchimento").addEventListener("change", recalcularSePossivel);
}

function marcarMaterial() {
  $$(".material").forEach((rotulo) => {
    const radio = rotulo.querySelector("input");
    rotulo.classList.toggle("marcado", Boolean(radio && radio.checked));
  });
}

function materialEscolhido() {
  const marcado = $('input[name="material"]:checked');
  return marcado ? marcado.value : "petg";
}

function opcoes() {
  return {
    material: materialEscolhido(),
    quantidade: Math.max(1, parseInt($("#quantidade").value, 10) || 1),
    camada: $("#camada").value,
    preenchimento: parseInt($("#preenchimento").value, 10) || 20,
  };
}

/* Cálculo */

function recalcularSePossivel() {
  if (resultado.hidden) return;
  calcular();
}

function calcular(rolar = false) {
  const op = opcoes();

  if (estado.modo === "arquivo" && !estado.metrica) {
    if (estado.processando) return;
    mostrarAviso(
      estado.arquivo
        ? 'Ainda não conseguimos ler esse arquivo. Use a aba Tenho as medidas.'
        : 'Escolha um arquivo ou use a aba Tenho as medidas.',
      true
    );
    return;
  }

  if (estado.modo === "medidas" && !medidasValidas()) {
    mostrarAviso("Informe as três medidas, em centímetros.", true);
    return;
  }

  let peso;
  let tamanho = "";
  let origem = "peça sob medida";

  if (estado.modo === "arquivo") {
    peso = pesoAPartirDoArquivo({
      volumeMm3: estado.metrica.volume,
      areaMm2: estado.metrica.area,
      material: op.material,
      preenchimento: op.preenchimento,
    });
    const b = estado.metrica.bbox;
    tamanho = `${Math.round(b.x)} × ${Math.round(b.y)} × ${Math.round(b.z)} mm`;
    origem = estado.nome;
  } else {
    const medidas = lerMedidas();
    peso = pesoAPartirDasMedidas({
      x: medidas.x,
      y: medidas.y,
      z: medidas.z,
      material: op.material,
      preenchimento: op.preenchimento,
    });
    tamanho = `${formatarNumero(medidas.x)} × ${formatarNumero(medidas.y)} × ${formatarNumero(medidas.z)} cm`;
    origem = `peça de ${tamanho}`;
  }

  const orc = calcularOrcamento({
    pesoGramas: peso,
    quantidade: op.quantidade,
    material: op.material,
    camada: op.camada,
  });
  renderizar(orc, op, origem, tamanho);
  mostrarAviso("");

  if (rolar) {
    resultado.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function medidasValidas() {
  const { x, y, z } = lerMedidas();
  return x > 0 && y > 0 && z > 0;
}

function lerMedidas() {
  return {
    x: parseFloat($("#med-x").value) || 0,
    y: parseFloat($("#med-y").value) || 0,
    z: parseFloat($("#med-z").value) || 0,
  };
}

function formatarNumero(valor) {
  return Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

function renderizar(orc, op, origem, tamanho) {
  const m = D.materiais[op.material];

  $("#resultado-preco").textContent = `a partir de ${formatarReais(orc.total)}`;

  const dados = [];
  dados.push(["Tamanho", tamanho]);
  dados.push(["Peso aprox.", `${Math.round(orc.pesoGramas)} g`]);
  dados.push([
    "Impressão",
    formatarTempo(orc.quantidade > 1 ? orc.horasTotais : orc.horasPorPeca),
  ]);
  if (orc.quantidade > 1) {
    dados.push(["Peças", String(orc.quantidade)]);
    dados.push(["Por unidade", formatarReais(orc.porUnidade, 2)]);
  }
  dados.push(["Material", m.nome]);

  const dl = $("#resultado-dados");
  dl.textContent = "";
  for (const [rotulo, valor] of dados) {
    const div = document.createElement("div");
    const dt = document.createElement("dt");
    dt.textContent = rotulo;
    const dd = document.createElement("dd");
    dd.textContent = valor;
    div.append(dt, dd);
    dl.append(div);
  }

  const nota = $("#resultado-nota");
  const conferencia =
    estado.modo === "arquivo" ? "depois de ver o arquivo" : "depois de conferir as medidas";
  nota.textContent = orc.minimoAplicado
    ? `O pedido mínimo é ${formatarReais(D.preco.minimo)}. O valor final é confirmado no WhatsApp, ${conferencia}.`
    : `Valor final confirmado no WhatsApp, ${conferencia}.`;

  $("#resultado-prazo").textContent =
    `Pronto em ${D.marca.prazo} a partir da confirmação.`;

  const mensagem = MENSAGENS.orcamento({
    origem,
    material: m.nome,
    quantidade: orc.quantidade,
    tamanho,
    peso: `${Math.round(orc.pesoGramas)} g`,
    preco: formatarReais(orc.total),
    porUnidade: orc.quantidade > 1 ? formatarReais(orc.porUnidade, 2) : "",
  });

  const link = $("#resultado-whats");
  link.href = linkWhatsApp(mensagem);
  link.target = "_blank";
  link.rel = "noopener";

  resultado.hidden = false;
}

iniciar();
marcarMaterial();
