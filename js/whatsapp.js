const D = () => window.DADOS;

export function linkWhatsApp(mensagem) {
  const numero = D().contato.whatsapp;
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
}

export const MENSAGENS = {
  geral() {
    return "Olá! Vim pelo site da Imprime que Resolve e quero um orçamento.";
  },

  orcamento({ origem, material, quantidade, tamanho, peso, preco, porUnidade }) {
    const linhas = [
      "Olá! Fiz um orçamento no site.",
      `Peça: ${origem}`,
      `Material: ${material}`,
      `Quantidade: ${quantidade}`,
    ];
    if (tamanho) linhas.push(`Tamanho: ${tamanho}`);
    if (peso) linhas.push(`Peso aprox.: ${peso}`);
    linhas.push(`Estimativa: a partir de ${preco}`);
    if (quantidade > 1 && porUnidade) linhas.push(`Por unidade: ${porUnidade}`);
    linhas.push("Pode confirmar prazo e valor final?");
    return linhas.join("\n");
  },

  ideia(texto) {
    const base = "Olá! Quero um orçamento na Imprime que Resolve.";
    if (!texto) return `${base} Vou contar o que preciso por aqui.`;
    return `${base}\n\n${texto}`;
  },
};

export function aplicarLinksWhatsApp() {
  const links = document.querySelectorAll("[data-whats]");
  const href = linkWhatsApp(MENSAGENS.geral());
  links.forEach((el) => {
    el.setAttribute("href", href);
    el.setAttribute("target", "_blank");
    el.setAttribute("rel", "noopener");
  });
  return links;
}
