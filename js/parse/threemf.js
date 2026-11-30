/*
 * Leitor de 3MF.
 *
 * A geometria pode estar em um único arquivo (3D/3dmodel.model) ou espalhada
 * em vários .model dentro do pacote, ligados pelo atributo p:path da extensão
 * de produção. Bambu Studio, Orca, PrusaSlicer e Anycubic usam o segundo
 * formato. Por isso o leitor recebe todos os .model e resolve as referências
 * entre eles.
 *
 * Entrada: [{ caminho, xml }]. Saída: vértices e índices em milímetros.
 * Roda na thread principal porque DOMParser não existe dentro de Web Worker.
 */
const ESCALAS = {
  micron: 0.001,
  millimeter: 1,
  centimeter: 10,
  inch: 25.4,
  foot: 304.8,
  meter: 1000,
};

export function parse3MF(modelos) {
  if (!Array.isArray(modelos) || !modelos.length) {
    throw new Error("O 3MF não tem um modelo dentro.");
  }

  const arquivos = new Map();
  for (const modelo of modelos) {
    if (!modelo || typeof modelo.xml !== "string") continue;
    const caminho = normalizarCaminho(modelo.caminho || "");
    if (!caminho) continue;
    arquivos.set(caminho.toLowerCase(), { caminho, xml: modelo.xml });
  }
  if (!arquivos.size) {
    throw new Error("O 3MF não tem um modelo dentro.");
  }

  const cache = new Map();

  function carregar(caminho) {
    const chave = normalizarCaminho(caminho).toLowerCase();
    if (cache.has(chave)) return cache.get(chave);

    const arquivo = arquivos.get(chave);
    if (!arquivo) {
      cache.set(chave, null);
      return null;
    }

    const doc = new DOMParser().parseFromString(arquivo.xml, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) {
      throw new Error("O 3MF tem um XML inválido.");
    }

    const raiz = doc.documentElement;
    if (!raiz || raiz.localName !== "model") {
      cache.set(chave, null);
      return null;
    }

    const unidade = (raiz.getAttribute("unit") || "millimeter").toLowerCase();
    const escala = ESCALAS[unidade] ?? 1;
    const objetos = new Map();

    const listaObjetos = doc.getElementsByTagName("object");
    for (let i = 0; i < listaObjetos.length; i++) {
      const obj = listaObjetos[i];
      const id = obj.getAttribute("id");
      if (!id) continue;

      const malha = filhosPorNome(obj, "mesh")[0];

      if (malha) {
        const listaVertices = malha.getElementsByTagName("vertex");
        const listaTriangulos = malha.getElementsByTagName("triangle");
        const vertices = new Float64Array(listaVertices.length * 3);
        const indices = new Uint32Array(listaTriangulos.length * 3);

        for (let v = 0; v < listaVertices.length; v++) {
          const el = listaVertices[v];
          vertices[v * 3] = Number(el.getAttribute("x"));
          vertices[v * 3 + 1] = Number(el.getAttribute("y"));
          vertices[v * 3 + 2] = Number(el.getAttribute("z"));
        }

        for (let t = 0; t < listaTriangulos.length; t++) {
          const el = listaTriangulos[t];
          indices[t * 3] = Number(el.getAttribute("v1"));
          indices[t * 3 + 1] = Number(el.getAttribute("v2"));
          indices[t * 3 + 2] = Number(el.getAttribute("v3"));
        }

        objetos.set(id, { vertices, indices });
        continue;
      }

      const componentes = filhosPorNome(obj, "components")[0];
      if (componentes) {
        const itens = filhosPorNome(componentes, "component").map((c) => ({
          alvo: c.getAttribute("objectid"),
          caminho: caminhoDoElemento(c),
          matriz: lerMatriz(c.getAttribute("transform")),
        }));
        objetos.set(id, { componentes: itens });
      }
    }

    const build = filhosPorNome(raiz, "build")[0] || null;
    const modelo = { caminho: arquivo.caminho, escala, objetos, build };
    cache.set(chave, modelo);
    return modelo;
  }

  function temItens(modelo) {
    return Boolean(modelo && modelo.build && filhosPorNome(modelo.build, "item").length);
  }

  let principal = carregar("3D/3dmodel.model");

  if (!temItens(principal)) {
    for (const arquivo of arquivos.values()) {
      const modelo = carregar(arquivo.caminho);
      if (temItens(modelo)) {
        principal = modelo;
        break;
      }
    }
  }

  if (!principal) {
    for (const arquivo of arquivos.values()) {
      const modelo = carregar(arquivo.caminho);
      if (modelo) {
        principal = modelo;
        break;
      }
    }
  }

  if (!principal) {
    throw new Error("O 3MF não tem um modelo válido.");
  }

  const vertices = [];
  const indices = [];

  function adicionar(caminho, id, matriz, profundidade) {
    if (!id || profundidade > 16) return;

    const modelo = carregar(caminho);
    if (!modelo) return;

    const obj = modelo.objetos.get(String(id));
    if (!obj) return;

    if (obj.vertices) {
      const base = vertices.length / 3;
      const escala = modelo.escala;

      for (let v = 0; v < obj.vertices.length; v += 3) {
        let x = obj.vertices[v];
        let y = obj.vertices[v + 1];
        let z = obj.vertices[v + 2];
        if (matriz) {
          const [nx, ny, nz] = aplicar(x, y, z, matriz);
          x = nx; y = ny; z = nz;
        }
        vertices.push(x * escala, y * escala, z * escala);
      }

      for (let i = 0; i < obj.indices.length; i++) {
        indices.push(base + obj.indices[i]);
      }
      return;
    }

    if (obj.componentes) {
      for (const componente of obj.componentes) {
        const alvo = componente.caminho
          ? resolverCaminho(modelo.caminho, componente.caminho)
          : modelo.caminho;
        adicionar(
          alvo,
          componente.alvo,
          combinarMatrizes(matriz, componente.matriz),
          profundidade + 1,
        );
      }
    }
  }

  const itens = principal.build ? filhosPorNome(principal.build, "item") : [];

  if (itens.length) {
    for (const item of itens) {
      const caminhoDoItem = caminhoDoElemento(item);
      const caminho = caminhoDoItem
        ? resolverCaminho(principal.caminho, caminhoDoItem)
        : principal.caminho;
      adicionar(caminho, item.getAttribute("objectid"), lerMatriz(item.getAttribute("transform")), 0);
    }
  } else {
    const referenciados = new Set();
    for (const obj of principal.objetos.values()) {
      if (!obj.componentes) continue;
      for (const c of obj.componentes) {
        if (!c.caminho) referenciados.add(c.alvo);
      }
    }
    for (const id of principal.objetos.keys()) {
      if (!referenciados.has(id)) adicionar(principal.caminho, id, null, 0);
    }
  }

  /*
   * Alguns projetos de fatiador deixam o item da mesa sem referência válida.
   * Nesse caso, tenta os objetos de todos os arquivos que ninguém referencia.
   */
  if (!indices.length) {
    for (const arquivo of arquivos.values()) {
      const modelo = carregar(arquivo.caminho);
      if (!modelo) continue;
      for (const [id, obj] of modelo.objetos) {
        if (obj.vertices) adicionar(modelo.caminho, id, null, 0);
      }
    }
  }

  if (!indices.length) {
    throw new Error("O 3MF não tem geometria para calcular.");
  }
  if (indices.length / 3 > 20000000) {
    throw new Error("O 3MF tem triângulos demais para este orçamento.");
  }

  return {
    vertices: Float64Array.from(vertices),
    indices: Uint32Array.from(indices),
  };
}

function filhosPorNome(elemento, nome) {
  const saida = [];
  for (let i = 0; i < elemento.children.length; i++) {
    if (elemento.children[i].localName === nome) saida.push(elemento.children[i]);
  }
  return saida;
}

/* Lê p:path sem depender do prefixo do namespace. */
function caminhoDoElemento(elemento) {
  for (let i = 0; i < elemento.attributes.length; i++) {
    const atributo = elemento.attributes[i];
    if (atributo.localName === "path" && atributo.value) return atributo.value;
  }
  return null;
}

function normalizarCaminho(caminho) {
  const partes = [];
  const texto = String(caminho).replace(/\\/g, "/");
  for (const parte of texto.split("/")) {
    if (!parte || parte === ".") continue;
    if (parte === "..") partes.pop();
    else partes.push(parte);
  }
  return partes.join("/");
}

function resolverCaminho(atual, referencia) {
  const ref = String(referencia).replace(/\\/g, "/").trim();
  if (!ref) return atual;
  if (ref.startsWith("/")) return normalizarCaminho(ref);
  const pasta = atual.split("/").slice(0, -1).join("/");
  return normalizarCaminho(`${pasta}/${ref}`);
}

/*
 * O 3MF usa uma matriz 4x3 em ordem de linha e vetores de linha.
 * x' = x*m0 + y*m3 + z*m6 + m9, e assim por diante.
 */
function lerMatriz(texto) {
  if (!texto) return null;
  const n = texto.trim().split(/\s+/).map(Number);
  if (n.length !== 12 || n.some((v) => !Number.isFinite(v))) return null;
  return n;
}

function aplicar(x, y, z, m) {
  return [
    x * m[0] + y * m[3] + z * m[6] + m[9],
    x * m[1] + y * m[4] + z * m[7] + m[10],
    x * m[2] + y * m[5] + z * m[8] + m[11],
  ];
}

function combinarMatrizes(pai, filho) {
  if (!pai) return filho;
  if (!filho) return pai;
  return multiplicar(pai, filho);
}

function multiplicar(a, b) {
  const r = new Array(12);
  for (let linha = 0; linha < 4; linha++) {
    for (let coluna = 0; coluna < 3; coluna++) {
      let soma = 0;
      for (let k = 0; k < 3; k++) {
        soma += a[linha * 3 + k] * b[k * 3 + coluna];
      }
      if (linha === 3) soma += b[9 + coluna];
      r[linha * 3 + coluna] = soma;
    }
  }
  return r;
}
