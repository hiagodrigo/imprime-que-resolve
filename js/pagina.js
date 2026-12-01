/* ==========================================================================
   Imprime que Resolve · comportamento de página
   Barra, link ativo, botão flutuante e o banner da Lily.
   A calculadora fica em js/app.js.
   ========================================================================== */

const barra = document.querySelector(".barra");
const progresso = document.querySelector(".barra__progresso");
const flutuante = document.querySelector(".whats-flutuante");
const linksMenu = Array.from(document.querySelectorAll(".barra__menu a"));
const secoes = linksMenu
  .map((link) => document.querySelector(link.getAttribute("href")))
  .filter(Boolean);

/* ---------------------------------------------------------------- banner -- */

const banner = document.querySelector("[data-banner]");

if (banner) {
  const slides = Array.from(banner.querySelectorAll("[data-slide]"));
  const passos = Array.from(document.querySelectorAll("[data-passos] button"));
  const contador = banner.querySelector("[data-contador]");
  const etapa = banner.querySelector("[data-etapa]");
  const medidor = banner.querySelector("[data-progresso]");
  const botaoPausa = banner.querySelector("[data-pausa]");
  const nomes = ["Referência", "Montagem", "Pronta", "Entregue"];
  const duracao = 2400;

  let atual = 0;
  let relogio = 0;
  let pausado = false;

  function reiniciarMedidor() {
    if (!medidor) return;
    medidor.style.animation = "none";
    void medidor.offsetWidth;
    medidor.style.animation = "";
  }

  function agendar() {
    window.clearTimeout(relogio);
    if (pausado) return;
    relogio = window.setTimeout(() => mostrar(atual + 1), duracao);
  }

  function mostrar(indice) {
    atual = (indice + slides.length) % slides.length;

    slides.forEach((slide, n) => {
      const ativo = n === atual;
      slide.classList.toggle("ativo", ativo);
      slide.setAttribute("aria-hidden", ativo ? "false" : "true");
    });

    passos.forEach((passo, n) => {
      if (n === atual) passo.setAttribute("aria-current", "step");
      else passo.removeAttribute("aria-current");
    });

    if (contador) {
      contador.textContent = `${String(atual + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
    }

    if (etapa) etapa.textContent = nomes[atual] || "";

    reiniciarMedidor();
    agendar();
  }

  function definirPausa(novoEstado) {
    pausado = novoEstado;
    banner.classList.toggle("pausado", pausado);

    if (pausado) {
      window.clearTimeout(relogio);
    } else {
      reiniciarMedidor();
      agendar();
    }

    if (botaoPausa) {
      botaoPausa.textContent = pausado ? "Continuar" : "Pausar";
      botaoPausa.setAttribute("aria-label", pausado ? "Continuar a troca automática" : "Pausar a troca automática");
      botaoPausa.setAttribute("aria-pressed", pausado ? "true" : "false");
    }
  }

  passos.forEach((passo) => {
    passo.addEventListener("click", () => {
      mostrar(Number(passo.dataset.ir) || 0);
    });
  });

  if (botaoPausa) {
    botaoPausa.addEventListener("click", () => definirPausa(!pausado));
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      window.clearTimeout(relogio);
    } else if (!pausado) {
      reiniciarMedidor();
      agendar();
    }
  });

  /* Começa no primeiro slide, sem herdar um estado antigo. */
  mostrar(0);
}

/* ------------------------------------------------- barra e botão flutuante -- */

let quadro = 0;

function medir() {
  quadro = 0;

  const y = window.scrollY || window.pageYOffset;
  barra.classList.toggle("barra--compacta", y > 24);

  if (flutuante) {
    flutuante.classList.toggle("visivel", y > window.innerHeight * 0.55);
  }

  if (progresso) {
    const curso = document.documentElement.scrollHeight - window.innerHeight;
    const parte = curso > 0 ? Math.min(Math.max(y / curso, 0), 1) : 0;
    progresso.style.transform = `scaleX(${parte.toFixed(4)})`;
  }

  const limite = barra.offsetHeight + 48;
  let ativa = null;

  for (const secao of secoes) {
    if (secao.getBoundingClientRect().top <= limite) ativa = secao;
  }

  for (const link of linksMenu) {
    const alvo = document.querySelector(link.getAttribute("href"));
    if (alvo === ativa) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
}

function pedirMedicao() {
  if (!quadro) quadro = window.requestAnimationFrame(medir);
}

window.addEventListener("scroll", pedirMedicao, { passive: true });
window.addEventListener("resize", pedirMedicao);
medir();
