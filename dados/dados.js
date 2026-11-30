/*
 * Dados do site. Editar este arquivo é o suficiente para mudar preço,
 * contato e prazo. Os valores abaixo já incluem perdas e markup, então
 * são preços de venda, não custo.
 */
window.DADOS = {
  marca: {
    nome: "Imprime que Resolve",
    regiao: "Brasília, DF e Entorno",
    prazo: "2 dias úteis",
  },

  contato: {
    whatsapp: "5561994085062",
    whatsappExibicao: "(61) 99408-5062",
    instagram: "ImprimeQueResolve",
    instagramUrl: "https://instagram.com/ImprimeQueResolve",
  },

  preco: {
    minimo: 20,
    energiaHora: 0.72,
    maquinaHora: 3.15,
    maoDeObraHora: 65.63,
    preparoMin: 15,
    acabamentoMin: 10,
    // Peças pequenas levam menos tempo de preparo e acabamento.
    pequenaAteGramas: 30,
    preparoPequenaMin: 5,
    acabamentoPequenaMin: 2,
    perdaSuporte: 0.08,
    arredondarPara: 1,
    // Peças leves normalmente levam chaveiro.
    chaveiroAteGramas: 30,
    // Estimativa para quem só informa as medidas: fração da caixa ocupada.
    fatorCaixa: 0.35,
  },

  materiais: {
    petg: {
      nome: "PETG",
      tarifaGrama: 0.184,
      densidade: 1.27,
      gramasPorHora: 24,
      aquecimento: 0.15,
      cor: "#f9a21a",
    },
    pla: {
      nome: "PLA",
      tarifaGrama: 0.236,
      densidade: 1.24,
      gramasPorHora: 26,
      aquecimento: 0.12,
      cor: "#8fc7ff",
    },
  },

  camadas: {
    "0.28": 0.85,
    "0.2": 1,
    "0.12": 1.25,
  },

  insumos: {
    chaveiro: 0.79,
    embalagem: 0.79,
  },
};
