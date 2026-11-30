# Imprime que Resolve

Site institucional com calculadora de orçamento que roda no navegador, para a **Imprime que Resolve** — impressão 3D, modelagem e peças sob medida em Brasília-DF.

**No ar:** <https://hiagodrigo.github.io/imprime-que-resolve/>

## O que o site faz

- Orçamento automático por arquivo **STL, 3MF ou OBJ**, por **medidas** ou **só a ideia**.
- O arquivo não é enviado a nenhum servidor: a leitura e o cálculo acontecem no navegador, em um Web Worker.
- Mostra o total como **"a partir de"**, com prazo de 2 dias úteis e botão de WhatsApp com a mensagem já preenchida.
- Pedido mínimo de R$ 20 e preço por unidade menor em lote.
- Material escolhido pelo uso: PETG para esforço, calor e área externa; PLA para decoração e detalhe fino.

Não há backend, banco de dados, build ou dependência instalada. O site é publicado como arquivos estáticos pelo GitHub Pages.

## Estrutura

```text
.
├── index.html
├── site.webmanifest
├── assets/            ícones, favicon e imagem social
├── css/estilo.css
├── dados/dados.js     preços, contatos e prazo (edite aqui)
├── js/
│   ├── app.js         interface e fluxo do orçamento
│   ├── preco.js       cálculo do preço
│   ├── geometria.js   volume, área e caixa da malha
│   ├── whatsapp.js    links e mensagens
│   ├── worker.js      leitura de arquivos em segundo plano
│   └── parse/         leitores de STL, OBJ e 3MF
└── vendor/fflate.js   descompactação do 3MF (Apache-2.0)
```

## Alterar preços, contatos e prazo

Tudo em `dados/dados.js`. Os valores são **tarifas de venda**, já com perdas de 5% e markup de 150% aplicados. Não há custo nem margem no arquivo publicado.

Para recalcular uma tarifa a partir do custo: `custo × 1,05 × 2,5`.

| Campo | O que é |
|---|---|
| `preco.minimo` | Pedido mínimo |
| `materiais.petg.tarifaGrama` / `materiais.pla.tarifaGrama` | Preço do material por grama |
| `preco.energiaHora`, `preco.maquinaHora`, `preco.maoDeObraHora` | Tarifas por hora |
| `insumos.chaveiro`, `insumos.embalagem` | Insumos por peça |
| `contato.whatsapp`, `contato.instagram` | Contatos |
| `marca.prazo` | Prazo exibido |

## Rodar na sua máquina

O navegador bloqueia módulos e Web Worker quando o arquivo é aberto com duplo clique (`file://`). Use um servidor estático local:

```bash
python -m http.server 8787
```

Depois abra `http://127.0.0.1:8787`. Nenhum Python fica no site: ele só serve os arquivos durante o teste.

## Publicação

O workflow `.github/workflows/static.yml` publica o conteúdo do branch `main` no GitHub Pages a cada push. Não é preciso configurar nada além de enviar as alterações:

```bash
git add .
git commit -m "Ajusta preços"
git push
```

Em cerca de um minuto o site é atualizado.

## Trocar o logo

Os arquivos originais recebidos são artes de QR code, não o logo limpo. A marca atual é tipográfica, com um cubo em `#f9a21a`. Para usar o logo definitivo, substitua `assets/cubo.svg` e regenere `assets/favicon.svg`, `assets/icone-32/180/192/512.png` e `assets/og.png`.
