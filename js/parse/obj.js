/*
 * Leitor de OBJ. Só precisamos de vértices e faces.
 */
export function parseOBJ(texto) {
  const vertices = [];
  const indices = [];
  const linhas = texto.split(/\r?\n/);

  for (let l = 0; l < linhas.length; l++) {
    const linha = linhas[l].trim();
    if (!linha || linha[0] === "#") continue;

    const partes = linha.split(/\s+/);
    const tipo = partes[0];

    if (tipo === "v") {
      const x = Number(partes[1]);
      const y = Number(partes[2]);
      const z = Number(partes[3]);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        vertices.push(x, y, z);
      }
      continue;
    }

    if (tipo === "f") {
      const total = vertices.length / 3;
      const face = [];

      for (let k = 1; k < partes.length; k++) {
        const bruto = parseInt(partes[k].split("/")[0], 10);
        if (!Number.isFinite(bruto) || bruto === 0) continue;
        const indice = bruto < 0 ? total + bruto : bruto - 1;
        if (indice >= 0 && indice < total) face.push(indice);
      }

      for (let k = 1; k < face.length - 1; k++) {
        indices.push(face[0], face[k], face[k + 1]);
      }
    }
  }

  if (!indices.length) {
    throw new Error("Não encontramos faces nesse OBJ.");
  }

  return {
    vertices: Float64Array.from(vertices),
    indices: Uint32Array.from(indices),
  };
}
