import { parseSTL } from "./parse/stl.js";
import { parseOBJ } from "./parse/obj.js";
import { metricas, validarMetricas } from "./geometria.js";
import { unzipSync } from "../vendor/fflate.js";

self.onmessage = (evento) => {
  const { buffer, nome } = evento.data;

  try {
    const extensao = (nome.split(".").pop() || "").toLowerCase();

    if (extensao === "stl") {
      const malha = parseSTL(buffer);
      const m = metricas(malha.vertices, malha.indices);
      validarMetricas(m);
      self.postMessage({ ok: true, tipo: "stl", ...m });
      return;
    }

    if (extensao === "obj") {
      const texto = new TextDecoder().decode(buffer);
      const malha = parseOBJ(texto);
      const m = metricas(malha.vertices, malha.indices);
      validarMetricas(m);
      self.postMessage({ ok: true, tipo: "obj", ...m });
      return;
    }

    if (extensao === "3mf") {
      const zip = unzipSync(new Uint8Array(buffer));
      const chaves = Object.keys(zip);
      const chave =
        chaves.find((k) => /^3D\/.*\.model$/i.test(k)) ||
        chaves.find((k) => /\.model$/i.test(k));

      if (!chave) {
        throw new Error("O 3MF não tem um modelo dentro.");
      }

      const xml = new TextDecoder().decode(zip[chave]);
      self.postMessage({ ok: true, tipo: "3mf", xml });
      return;
    }

    throw new Error("Formato não suportado.");
  } catch (erro) {
    self.postMessage({
      ok: false,
      erro: erro && erro.message ? erro.message : "Não conseguimos ler o arquivo.",
    });
  }
};
