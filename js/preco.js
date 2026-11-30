/*
 * Cálculo de preço. As tarifas em dados.js já incluem perdas e markup,
 * então aqui só somamos e aplicamos o pedido mínimo.
 */
const D = () => window.DADOS;

export function pesoAPartirDoArquivo({ volumeMm3, areaMm2, material, preenchimento }) {
  const m = D().materiais[material];
  const volumeCm3 = volumeMm3 / 1000;
  const casca = Math.min(volumeMm3, areaMm2 * 1.2);
  const fracaoCasca = volumeMm3 > 0 ? casca / volumeMm3 : 0.3;
  const fracaoInfill = Math.max(0, Math.min(1, preenchimento / 100));
  const fracaoUtil = Math.min(1, fracaoCasca + (1 - fracaoCasca) * fracaoInfill);
  return volumeCm3 * m.densidade * fracaoUtil * (1 + D().preco.perdaSuporte);
}

export function pesoAPartirDasMedidas({ x, y, z, material, preenchimento }) {
  const m = D().materiais[material];
  const volumeCm3 = x * y * z * D().preco.fatorCaixa;
  const fracaoInfill = Math.max(0, Math.min(1, preenchimento / 100));
  return volumeCm3 * m.densidade * (0.25 + 0.75 * fracaoInfill) * (1 + D().preco.perdaSuporte);
}

export function calcularOrcamento({ pesoGramas, quantidade, material, camada }) {
  const d = D();
  const m = d.materiais[material];
  const qtd = Math.max(1, Math.round(quantidade));
  const fatorCamada = d.camadas[String(camada)] ?? 1;

  const horasPorPeca = (pesoGramas / m.gramasPorHora) * fatorCamada + m.aquecimento;
  const horasTotais = horasPorPeca * qtd;

  const materialCusto = pesoGramas * m.tarifaGrama;
  const energia = horasPorPeca * d.preco.energiaHora;
  const maquina = horasPorPeca * d.preco.maquinaHora;

  const pequena = pesoGramas <= d.preco.pequenaAteGramas;
  const minutosTrabalho = pequena
    ? d.preco.preparoPequenaMin + d.preco.acabamentoPequenaMin
    : d.preco.preparoMin + d.preco.acabamentoMin;
  const maoDeObra = (minutosTrabalho / 60) * d.preco.maoDeObraHora;

  const usaChaveiro = pesoGramas <= d.preco.chaveiroAteGramas;
  const insumosPorPeca =
    d.insumos.embalagem + (usaChaveiro ? d.insumos.chaveiro : 0);

  const porPeca = materialCusto + energia + maquina + insumosPorPeca;
  const bruto = porPeca * qtd + maoDeObra;

  const passo = d.preco.arredondarPara || 1;
  const total = Math.max(d.preco.minimo, Math.ceil(bruto / passo) * passo);

  return {
    total,
    porUnidade: total / qtd,
    minimoAplicado: total === d.preco.minimo && bruto < d.preco.minimo,
    pesoGramas,
    pesoTotal: pesoGramas * qtd,
    horasPorPeca,
    horasTotais,
    quantidade: qtd,
    material,
    usaChaveiro,
  };
}

export function formatarReais(valor, decimais = 0) {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: decimais,
    maximumFractionDigits: decimais,
  });
}

export function formatarTempo(horas) {
  const totalMin = Math.max(1, Math.round(horas * 60));
  const h = Math.floor(totalMin / 60);
  const min = totalMin % 60;
  if (!h) return `${min} min`;
  if (!min) return `${h}h`;
  return `${h}h${String(min).padStart(2, "0")}`;
}
