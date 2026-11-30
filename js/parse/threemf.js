/*
 * Leitor de 3MF. Recebe o XML do modelo já descompactado e devolve
 * vértices e índices em milímetros. Roda na thread principal porque
 * DOMParser não existe dentro de Web Worker.
 */
const ESCALAS = {
  micron: 0.001,
  millimeter: 1,
  centimeter: 10,
  inch: 25.4,
  foot: 304.8,
  meter: 1000,
};

export function parse3MF(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) {
    throw new Error("O 3MF tem um XML inválido.");
  }

  const raiz = doc.documentElement;
  if (!raiz || raiz.localName !== "model") {
    throw new Error("O 3MF não tem um modelo válido.");
  }

  const escala = ESCALAS[raiz.getAttribute("unit") || "millimeter"] ?? 1;
  const objetos = new Map();
  const referenciados = new Set();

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
      const itens = filhosPorNome(componentes, "component").map((c) => {
        const alvo = c.getAttribute("objectid");
        if (alvo) referenciados.add(alvo);
        return { alvo, matriz: lerMatriz(c.getAttribute("transform")) };
      });
      objetos.set(id, { componentes: itens });
    }
  }

  const vertices = [];
  const indices = [];

  function adicionar(id, matriz, profundidade) {
    if (!id || profundidade > 12) return;
    const obj = objetos.get(id);
    if (!obj) return;

    if (obj.vertices) {
      const base = vertices.length / 3;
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
      for (const c of obj.componentes) {
        adicionar(c.alvo, matriz && c.matriz ? multiplicar(matriz, c.matriz) : (c.matriz || matriz), profundidade + 1);
      }
    }
  }

  const build = doc.getElementsByTagName("build")[0];
  const itens = build ? filhosPorNome(build, "item") : [];

  if (itens.length) {
    for (const item of itens) {
      adicionar(item.getAttribute("objectid"), lerMatriz(item.getAttribute("transform")), 0);
    }
  } else {
    for (const id of objetos.keys()) {
      if (!referenciados.has(id)) adicionar(id, null, 0);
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
