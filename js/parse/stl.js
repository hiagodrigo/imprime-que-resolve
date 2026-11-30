/*
 * Leitor de STL binário e ASCII. Devolve vértices e índices.
 */
export function parseSTL(buffer) {
  if (buffer.byteLength < 84) {
    throw new Error("O arquivo STL está incompleto.");
  }

  const dv = new DataView(buffer);
  const total = dv.getUint32(80, true);
  const binario = total > 0 && 84 + total * 50 === buffer.byteLength;

  if (binario) {
    if (total > 20000000) {
      throw new Error("O STL tem triângulos demais para este orçamento.");
    }
    const vertices = new Float32Array(total * 9);
    const indices = new Uint32Array(total * 3);

    for (let t = 0; t < total; t++) {
      const base = 84 + t * 50 + 12;
      const v = t * 9;
      vertices[v] = dv.getFloat32(base, true);
      vertices[v + 1] = dv.getFloat32(base + 4, true);
      vertices[v + 2] = dv.getFloat32(base + 8, true);
      vertices[v + 3] = dv.getFloat32(base + 12, true);
      vertices[v + 4] = dv.getFloat32(base + 16, true);
      vertices[v + 5] = dv.getFloat32(base + 20, true);
      vertices[v + 6] = dv.getFloat32(base + 24, true);
      vertices[v + 7] = dv.getFloat32(base + 28, true);
      vertices[v + 8] = dv.getFloat32(base + 32, true);

      indices[t * 3] = v / 3;
      indices[t * 3 + 1] = v / 3 + 1;
      indices[t * 3 + 2] = v / 3 + 2;
    }

    return { vertices, indices };
  }

  return parseSTLTexto(new TextDecoder().decode(buffer));
}

function parseSTLTexto(texto) {
  const vertices = [];
  const indices = [];
  const re = /vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/g;
  let achado;

  while ((achado = re.exec(texto)) !== null) {
    const x = Number(achado[1]);
    const y = Number(achado[2]);
    const z = Number(achado[3]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      continue;
    }
    const i = vertices.length / 3;
    vertices.push(x, y, z);
    if (i % 3 === 2) {
      indices.push(i - 2, i - 1, i);
    }
  }

  if (!indices.length) {
    throw new Error("Não encontramos triângulos nesse STL.");
  }

  return {
    vertices: Float64Array.from(vertices),
    indices: Uint32Array.from(indices),
  };
}
