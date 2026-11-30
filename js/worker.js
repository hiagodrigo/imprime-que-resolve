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
      /*
       * Abre só os arquivos .model. Texturas, prévias e G-code costumam ser a
       * maior parte de um 3MF de fatiador e não servem para o cálculo.
       */
      const zip = unzipSync(new Uint8Array(buffer), {
        filter: (arquivo) => /\.model$/i.test(arquivo.name),
      });

      const chaves = Object.keys(zip);
      if (!chaves.length) {
        throw new Error("O 3MF não tem um modelo dentro.");
      }

      let total = 0;
      for (const chave of chaves) total += zip[chave].length;
      if (total > 200 * 1024 * 1024) {
        throw new Error(
          "A geometria deste 3MF é grande demais para o navegador. Exporte a peça em STL.",
        );
      }

      const decodificador = new TextDecoder();
      const modelos = chaves.map((caminho) => ({
        caminho,
        xml: decodificador.decode(zip[caminho]),
      }));

      self.postMessage({ ok: true, tipo: "3mf", modelos });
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
