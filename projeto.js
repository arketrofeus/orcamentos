/* Lê o projeto no padrão da ARKE: título com o material e, abaixo dele, os contornos das peças.
   O troféu montado (desenho preenchido) não entra na conta; serve só de referência. */
(function (raiz) {
  const limpa = s => String(s || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  // "BASE CAIXA Preto 3mm" -> { tipo, mat, parte, esp, duvida }
  function lerTitulo(txt) {
    const M = raiz.Motor.M, s = limpa(txt), e = s.match(/(\d+(?:[.,]\d+)?)\s*MM\b/), esp = e ? parseFloat(e[1].replace(",", ".")) : null;
    if (/MONTAD|REFERENCIA|PERSPECTIVA|VISTA/.test(s)) return { tipo: "outro" };
    if (/IMPRESS|SERIGRAF|\bSILK\b|ADESIVO|VINIL|RESINAD/.test(s)) return { tipo: "impressao", t: /SERIGRAF|\bSILK\b/.test(s) ? "serigrafia" : /RESINAD/.test(s) ? "resinado" : /RECORTAD/.test(s) ? "recorte" : /VINIL|ADESIVO/.test(s) && !/IMPRESS|PAPEL/.test(s) ? "recorte" : /VINIL|ADESIVO/.test(s) && !/PAPEL/.test(s) ? "vinil" : /PAPEL/.test(s) ? "papel" : /\bUV\b/.test(s) ? "uv" : null };
    const parte = /BASE\s*CAIXA|\bCAIXA\b/.test(s) ? "caixa" : /\bBASE\b/.test(s) ? "base" : "";
    if (/MARMORE|GRANITO/.test(s) && !/MARMORIZ/.test(s)) return { tipo: "marmore" };
    const CORES = /BRONZE|VERMELH|AZUL|VERDE|AMAREL|LARANJA|ROS[AE]|ROXO|CINZA|LILAS|COBRE|PINK|VINHO/;
    let cor = null;
    if (/\bMDF\b/.test(s)) cor = /\bBP\b|PRETO/.test(s) ? "mdfbp" : "mdf"; else if (/\bABS\b|\bLAMINA/.test(s)) cor = "abs"; else if (/\bPS\b/.test(s)) cor = /AMAREL/.test(s) ? "psamarelo" : "psbranco";
    else if (/HOLOGR/.test(s)) cor = "holografico"; else if (/GLIT|MARMORIZ|ESCOVAD/.test(s)) cor = "especial";
    else if (/DOURAD/.test(s)) cor = "dourado"; else if (/ESPELH/.test(s)) cor = CORES.test(s) || /PRETO/.test(s) ? "espcolorido" : "espelhado"; else if (/PRATA/.test(s)) cor = "espelhado";
    else if (/CRISTAL|TRANSPAR|INCOLOR/.test(s)) cor = "cristal"; else if (/PRETO/.test(s)) cor = "preto"; else if (/BRANCO|LEITOS/.test(s)) cor = "branco"; else if (/FUME/.test(s)) cor = "fume"; else if (CORES.test(s)) cor = "colorido";
    if (!cor) return null;
    const op = M.filter(m => m.cor === cor), m = cor === "especial" ? op[0] : esp ? op.find(x => x.esp === esp) : op.length === 1 ? op[0] : null;
    return { tipo: "material", mat: m ? m.id : "", esp: esp || (m && m.esp) || "", parte, df: /DUPLA\s*FACE/.test(s) && !/SEM\s+DUPLA/.test(s) ? "1" : /SEM\s+DUPLA/.test(s) ? "0" : "", duvida: m ? "" : esp ? `não há ${op[0].nome.replace(/ [\d,]+ mm$/, "")} de ${String(esp).replace(".", ",")} mm na tabela` : "o título não diz a espessura" };
  }
  // Junta pedaços de texto em linhas e linhas em títulos. itens: { s, x, y (topo), w, h } em mm
  function titulos(itens, pag) {
    let L = [];
    for (const i of itens.filter(i => i.s.trim() && i.h > 0).sort((a, b) => a.y - b.y || a.x - b.x)) {
      const l = L.find(l => Math.abs(l.y + l.h - i.y - i.h) < i.h * 0.35 && i.x - (l.x + l.w) < i.h * 1.2 && l.x - (i.x + i.w) < i.h * 1.2 && Math.abs(l.h - i.h) < i.h * 0.4);
      if (l) { l.p.push(i); const x2 = Math.max(l.x + l.w, i.x + i.w); l.x = Math.min(l.x, i.x); l.w = x2 - l.x; } else L.push({ x: i.x, y: i.y, w: i.w, h: i.h, p: [i] });
    }
    L.forEach(l => l.s = l.p.sort((a, b) => a.x - b.x).map((i, k, a) => (k && i.x - (a[k - 1].x + a[k - 1].w) > i.h * 0.12 && !/\s$/.test(a[k - 1].s) ? " " : "") + i.s).join("").trim());
    const T = [];
    for (const l of L.sort((a, b) => a.y - b.y)) {
      const t = T.find(t => l.y - (t.y + t.h) < l.h * 1.5 && l.y > t.y && Math.min(t.x + t.w, l.x + l.w) - Math.max(t.x, l.x) > 0 && Math.abs(t.lh - l.h) < l.h * 0.4);
      if (t) { const x2 = Math.max(t.x + t.w, l.x + l.w); t.s += " " + l.s; t.x = Math.min(t.x, l.x); t.w = x2 - t.x; t.h = l.y + l.h - t.y; } else T.push({ s: l.s, x: l.x, y: l.y, w: l.w, h: l.h, lh: l.h, pag });
    }
    return T.map((t, i) => ({ ...t, id: `T${pag}-${i + 1}` }));
  }
  const dentroPt = (p, poly) => { let d = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, e] = poly[j]; if ((b > p[1]) !== (e > p[1]) && p[0] < (c - a) * (p[1] - b) / (e - b) + a) d = !d; } return d; };
  function dentro(f, g) { // f está dentro do contorno de g?
    if (f === g || f.w * f.h >= g.w * g.h || f.x < g.x - .3 || f.y < g.y - .3 || f.x + f.w > g.x + g.w + .3 || f.y + f.h > g.y + g.h + .3) return false;
    const c = [f.x + f.w / 2, f.y + f.h / 2], P = f.poly.filter((_, i, a) => i % Math.ceil(a.length / 12) === 0).map(p => [p[0] + (c[0] - p[0]) * .03, p[1] + (c[1] - p[1]) * .03]);
    return P.filter(p => dentroPt(p, g.poly)).length >= P.length * .7;
  }
  // Só as formas de fora: letras e detalhes dentro de uma peça não viram outra peça
  const externas = fs => fs.filter(f => !fs.some(g => dentro(f, g) && !(f.tipo === "só contorno" && g.tipo !== "só contorno")));
  // Corte além do retângulo largura x altura: o contorno real, se for maior, e os recortes de dentro da peça
  // Linha azul de cor diferente do contorno da peça é marcação de posição ou gravação, não corte
  const azul = g => { const c = /^#(..)(..)(..)$/.exec(g.cor || ""); if (!c) return false; const [r, v, b] = c.slice(1).map(x => parseInt(x, 16)); return b > 90 && b > r * 1.5 && b > v * 1.15; };
  const clara = g => azul(g) && parseInt(g.cor.slice(3, 5), 16) > 110, marca = (g, f) => azul(g) && g.cor !== f.cor;
  const internos = (f, todas) => { const r = 2 * (f.w + f.h); return Math.max(r, f.len || 0) - r + todas.reduce((s, g) => s + (g.tipo === "só contorno" && !marca(g, f) && dentro(g, f) ? g.len || 0 : 0), 0); };
  const toca = (a, b, t = 0) => a.x < b.x + b.w + t && b.x < a.x + a.w + t && a.y < b.y + b.h + t && b.y < a.y + a.h + t;
  /* pag: { larg, alt, formas, titulos }  ia (opcional): { titulos: {id: leitura}, montado: [ids], nomes: {id: nome} } */
  // Liga cada forma ao título do seu bloco: o título puxa a forma mais próxima abaixo dele, e ela puxa as vizinhas do mesmo bloco.
  function blocos(fs, tit) {
    const dist = (a, b) => Math.hypot(Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w), Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h));
    const C = fs.map(() => 1e9), D = fs.map(() => null), feito = fs.map(() => false);
    fs.forEach((f, i) => tit.forEach(t => { const dy = f.y - (t.y + t.h); if (dy < -Math.min(t.lh, f.h * .5)) return; const v = Math.max(0, dy) + 2 * Math.max(0, t.x - (f.x + f.w), f.x - (t.x + t.w)); if (v < C[i]) { C[i] = v; D[i] = t; } }));
    for (;;) {
      let u = -1; for (let i = 0; i < fs.length; i++) if (!feito[i] && D[i] && (u < 0 || C[i] < C[u])) u = i;
      if (u < 0) break; feito[u] = true;
      for (let i = 0; i < fs.length; i++) if (!feito[i]) { const v = Math.max(C[u], dist(fs[u], fs[i])) + 1e-6; if (v < C[i]) { C[i] = v; D[i] = D[u]; } }
    }
    return new Map(fs.map((f, i) => [f, D[i] ? { t: D[i], custo: C[i] } : null]));
  }
  function montar(pag, ia = {}) {
    // moldura: contorno que tem título dentro. Não é peça; se o título for só "BASE", vale para o que está dentro dela
    const cabe = (t, f) => t.x >= f.x - 2 && t.y >= f.y - 2 && t.x + t.w <= f.x + f.w + 2 && t.y + t.h <= f.y + f.h + 2;
    const lidosT = pag.titulos.filter(t => lerTitulo(t.s) || (ia.titulos || {})[t.id]);
    const mold = pag.formas.filter(f => f.tipo === "só contorno" && lidosT.some(t => cabe(t, f)));
    pag = { ...pag, formas: pag.formas.filter(f => !mold.includes(f)) };
    const herda = t => { for (const f of mold) if (cabe(t, f)) { const b = pag.titulos.find(x => x !== t && cabe(x, f) && /^BASES?( CAIXA)?$/.test(limpa(x.s))); if (b) return /CAIXA/.test(limpa(b.s)) ? "caixa" : "base"; } return ""; };
    const avisos = [], tit = pag.titulos.map(t => ({ ...t, orig: t, l: lerTitulo(t.s) || (ia.titulos || {})[t.id] || null })).filter(t => t.l);
    const cont = externas(pag.formas.filter(f => f.tipo === "só contorno")), cheias = externas(pag.formas.filter(f => f.tipo !== "só contorno")), mont = new Set(ia.montado || []);
    const porT = new Map(tit.map(t => [t.id, []])), imp = new Map(tit.map(t => [t.id, []])), fora = [], ref = [];
    tit.forEach(t => { if (t.l.tipo === "material" && !t.l.parte) t.l = { ...t.l, parte: herda(t.orig) }; });
    const dono = new Map([...blocos(cont, tit), ...blocos(cheias, tit)]), alvo = f => dono.get(f)?.t || null;
    const temCont = cont.some(f => alvo(f)?.l.tipo === "material");
    for (const f of cheias) { const t = alvo(f); if (t && t.l.tipo === "impressao" && !mont.has(f.id) && dono.get(f).custo < 12 * t.lh) imp.get(t.id).push(f); else if (temCont || mont.has(f.id) || !t || t.l.tipo === "outro") ref.push(f); else porT.get(t.id).push(f); }
    const perto = Math.min(15, Math.max(pag.larg, pag.alt) * .01), vizinhas = [];
    // grupo do troféu montado: tudo que encosta no desenho preenchido
    for (const f of cont) {
      const t = alvo(f); const g = ref.find(g => g.tipo !== "só contorno" && toca(f, g, perto));
      if (g) { ref.push(f); if (Math.min(f.w, f.h) > 8 && !ref.some(h => h.tipo !== "só contorno" && toca(f, h))) vizinhas.push(f.id); continue; }
      if (!t) fora.push(f); else if (t.l.tipo === "outro") ref.push(f); else (t.l.tipo === "impressao" ? imp : porT).get(t.id).push(f);
    }
    if (vizinhas.length) avisos.push(`${vizinhas.join(", ")}: contorno colado no troféu montado, então ficou de fora. Se for peça, afaste do desenho montado.`);
    const borda = f => f.x < .4 || f.y < .4 || f.x + f.w > pag.larg - .4 || f.y + f.h > pag.alt - .4, nome = f => (ia.nomes || {})[f.id] || "";
    const pecas = [], imps = []; let marmore = 0;
    for (const t of tit) {
      const fs = porT.get(t.id).sort((a, b) => b.w * b.h - a.w * a.h);
      if (t.l.tipo === "marmore") { marmore += Math.max(1, fs.length); continue; }
      if (t.l.tipo === "material") {
        if (!fs.length) avisos.push(`"${t.s}": não achei nenhuma forma abaixo deste título.`);
        const gr = [];
        for (const f of fs) { const g = gr.find(g => (Math.abs(g.f.w - f.w) < .4 && Math.abs(g.f.h - f.h) < .4) || (Math.abs(g.f.w - f.h) < .4 && Math.abs(g.f.h - f.w) < .4)); if (g) g.ids.push(f.id); else gr.push({ f, ids: [f.id] }); }
        for (const g of gr) pecas.push({ d: nome(g.f), titulo: t.s, mat: t.l.mat || "", esp: t.l.esp || "", parte: t.l.parte || "", df: t.l.df || "", w: g.f.w, h: g.f.h, int: fs.reduce((s, f) => s + (g.ids.includes(f.id) ? internos(f, pag.formas) : 0), 0) / g.ids.length, q: g.ids.length, forma: g.f.id, ids: g.ids, duvida: [t.l.duvida, fs.some(f => g.ids.includes(f.id) && borda(f)) && "encosta na borda da página; veja se não foi cortada"].filter(Boolean).join(". ") || undefined });
      } else if (t.l.tipo === "impressao") {
        let gs = imp.get(t.id).map(f => ({ x: f.x, y: f.y, w: f.w, h: f.h, ids: [f.id], a: f.w * f.h, id: f.id })), mudou = true;
        while (mudou) { mudou = false; for (let i = 0; i < gs.length && !mudou; i++) for (let j = i + 1; j < gs.length; j++) if (toca(gs[i], gs[j])) { const a = gs[i], b = gs[j], x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); gs[i] = { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y, ids: [...a.ids, ...b.ids], a: Math.max(a.a, b.a), id: a.a >= b.a ? a.id : b.id }; gs.splice(j, 1); mudou = true; break; } }
        if (!gs.length) avisos.push(`"${t.s}": não achei nenhuma arte abaixo deste título.`);
        if (t.l.t === "uv" && gs.length > 1) { // UV imprime o retângulo que cobre todas as artes
          const x = Math.min(...gs.map(g => g.x)), y = Math.min(...gs.map(g => g.y)), n = gs.length;
          gs = [{ x, y, w: Math.max(...gs.map(g => g.x + g.w)) - x, h: Math.max(...gs.map(g => g.y + g.h)) - y, ids: gs.flatMap(g => g.ids), id: "", nome: `Retângulo total das ${n} artes` }];
        }
        gs.sort((a, b) => b.w * b.h - a.w * a.h).forEach(g => imps.push({ d: g.nome || (ia.nomes || {})[g.id] || g.ids.map(i => (ia.nomes || {})[i]).find(Boolean) || "", titulo: t.s, t: t.l.t || "uv", w: g.w, h: g.h, x: g.x, y: g.y, q: 1, forma: g.id, ids: g.ids, duvida: t.l.t ? undefined : `tipo "${t.s}", usei UV` }));
      }
    }
    if (!tit.some(t => t.l.tipo === "material")) avisos.push("Não achei nenhum título de material nesta página.");
    // azul-claro é marcação para colagem; só pergunta quando o projeto fala em gravação
    if (pag.titulos.some(t => /\bGRAVA/.test(limpa(t.s)))) for (const t of tit) { const fs = porT.get(t.id) || []; if (fs.some(f => pag.formas.some(g => g.tipo === "só contorno" && clara(g) && marca(g, f) && dentro(g, f)))) avisos.push(`O projeto fala em gravação e há linhas azul-claras em "${t.s}". Se forem gravação a laser, some em Impressão, no tipo Gravação.`); }
    if (pecas.length && !tit.some(t => t.l.tipo === "impressao" && t.l.t !== "recorte")) avisos.push("O PDF não tem título de impressão. Se o troféu leva impressão UV, inclua a medida no orçamento.");
    for (const t of tit) if (/\bGABARITO/.test(limpa(t.s))) avisos.push(`"${t.s}" entrou como material. Se o gabarito só ajuda na montagem, exclua a peça ou deixe 1 por pedido.`);
    if (fora.length) avisos.push(`${fora.length === 1 ? "1 forma não está" : fora.length + " formas não estão"} abaixo de nenhum título e ficou de fora: ${fora.slice(0, 6).map(f => f.id).join(", ")}.`);
    return { pecas, imps, marmore, avisos, ref: ref.map(f => f.id), titulos: tit };
  }
  raiz.Projeto = { lerTitulo, titulos, montar, externas, internos };
})(typeof window !== "undefined" ? window : globalThis);
