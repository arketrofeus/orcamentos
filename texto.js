/* Descrição do produto para o cliente ou para o Bling. Nunca leva custo, margem nem preço de material. */
(function (raiz) {
  const { NOMES, mat, polimento } = raiz.Motor, ACR = ["cristal", "preto", "branco", "espelhado", "dourado", "espcolorido", "colorido", "fume", "holografico"];
  const nomeMat = m => ACR.includes(m.cor) ? "acrílico " + m.nome.toLowerCase() : m.nome.replace(/^Lâmina|^Especial/, s => s.toLowerCase());
  const k = v => String(+(+v).toFixed(1)).replace(".", ","), lam = (q, m) => m.cor.startsWith("mdf") ? (q === 1 ? "1 peça" : q + " peças") : q === 1 ? "1 lâmina" : q + " lâminas";
  function grupos(L, comMedida) {
    const G = new Map();
    for (const p of L) { const m = mat(p.mat), c = [p.mat, comMedida ? [p.w, p.h] : ""].join(); const g = G.get(c) || { m, p, q: 0, d: new Set() }; g.q += +p.q || 0; if (p.d) g.d.add(p.d); G.set(c, g); }
    return [...G.values()];
  }
  function parte(rotulo, L) {
    if (!L.length) return []; let g = grupos(L, true), med = true; if (g.length > 6) { g = grupos(L, false); med = false; }
    const nome = x => { const d = [...x.d][0]; return x.d.size === 1 && d && !raiz.Projeto?.lerTitulo(d) && !/^(corpo|base|peça)/i.test(d) ? d + ": " : ""; };
    const T = g.map(x => `${nome(x)}${lam(x.q, x.m)} em ${nomeMat(x.m)}${med ? `, ${k(x.p.w)} x ${k(x.p.h)} mm` : ""}`);
    return T.length === 1 ? [`${rotulo}: ${T[0]}`] : [rotulo + ":", ...T.map(t => "- " + t)];
  }
  function descricao(o, titulo, c) {
    const P = (o.pecas || []).filter(p => !/gabarito/i.test(p.d || p.titulo || "") && mat(p.mat) && +p.w && +p.h && +p.q), de = x => P.filter(p => (p.parte || "") === x), q = o.linha === "quadro", L = [titulo];
    if (o.tam) L.push("Tamanho final: " + o.tam);
    L.push(...parte(q ? "Composição" : "Corpo", de("")), ...parte("Base", de("base")), ...parte("Base caixa", de("caixa")));
    for (const b of o.bases || []) if (+b.q) L.push(NOMES.bases[b.id] + (b.tam ? `, ${b.tam} x 2 cm` : "") + (+b.q > 1 ? `: ${b.q} unidades` : ""));
    const im = [...new Set((o.imps || []).filter(x => +x.w && +x.h).map(x => NOMES.imp[x.t]))]; if (im.length) L.push("Personalização: " + im.join(", "));
    const ac = []; if (P.some(p => polimento(p, o.linha, +p.esp || mat(p.mat).esp))) ac.push("polimento lateral"); if ((o.pint || []).some(x => +x.w && +x.h)) ac.push("pintura"); if (ac.length) L.push("Acabamento: " + ac.join(" e "));
    const ex = (o.extras || []).filter(x => x.id || x.d).map(x => x.id ? NOMES.itens[x.id] : x.d + (x.mold ? " " + x.mold.replace("x", " x ") + " cm" : "")); if (ex.length) L.push("Inclui: " + ex.join(", "));
    const cond = []; if (c.validade) cond.push(`Orçamento válido por ${c.validade} dias.`); if (c.alteracoes) cond.push(`Inclui até ${c.alteracoes} alterações de layout.`);
    cond.push("Frete, estojo ou embalagem especial e taxa de cartão ou parcelamento são cobrados à parte.");
    return L.join("\n") + "\n\n" + cond.join("\n");
  }
  raiz.Texto = { descricao };
})(typeof window !== "undefined" ? window : globalThis);
