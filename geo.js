/* Mede as formas vetoriais de uma página de PDF, em mm. Um PDF em escala real guarda 1 ponto = 25,4/72 mm. */
(function (raiz) {
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const corta = (a, b) => a && b ? [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])] : a || b;
  // base: matriz que leva pontos do PDF para mm, com a origem no canto superior esquerdo
  function formas(lista, OPS, base, larg, alt) {
    const N = {}; for (const k in OPS) N[OPS[k]] = k;
    let s = { m: base, cor: "#000000", tr: "#000000", clip: null }, pilha = [], subs = [], clipar = false, oculto = 0, grupos = [];
    const out = [], hex = a => typeof a[0] === "string" ? a[0] : "#" + [a[0], a[1], a[2]].map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
    const caixa = () => { let b = null; for (const q of subs) for (const [x, y] of q.p) b = b ? [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)] : [x, y, x, y]; return b; };
    const maior = () => { let m = null, a = -1; for (const q of subs) { const X = q.p.map(z => z[0]), Y = q.p.map(z => z[1]), t = (Math.max(...X) - Math.min(...X)) * (Math.max(...Y) - Math.min(...Y)); if (t > a) { a = t; m = q.p; } } return m; };
    const compr = () => subs.reduce((t, q) => { for (let i = 1; i < q.p.length; i++) t += Math.hypot(q.p[i][0] - q.p[i - 1][0], q.p[i][1] - q.p[i - 1][1]); const a = q.p[0], z = q.p[q.p.length - 1]; return t + (q.p.length > 2 ? Math.hypot(a[0] - z[0], a[1] - z[1]) : 0); }, 0);
    const poe = (b, cor, tipo, poly) => { if (oculto || !b) return; b = corta(b, s.clip); const w = b[2] - b[0], h = b[3] - b[1]; if (!(w > 0) || !(h > 0)) return; out.push({ x: b[0], y: b[1], w, h, cor, tipo, len: poly ? compr() : 2 * (w + h), poly: poly || [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]] }); };
    const fecha = () => { if (clipar) { const b = caixa(); if (b) s.clip = corta(s.clip, b); clipar = false; } subs = []; };
    function caminho(ops, c) {
      let i = 0, cur = [0, 0], q = null; const P = (x, y) => [s.m[0] * x + s.m[2] * y + s.m[4], s.m[1] * x + s.m[3] * y + s.m[5]];
      const novo = () => { q = { p: [] }; subs.push(q); }, curva = (a, b, d) => { const o = cur; for (let t = 1; t <= 32; t++) { const u = t / 32, v = 1 - u, f = k => v * v * v * o[k] + 3 * v * v * u * a[k] + 3 * v * u * u * b[k] + u * u * u * d[k]; q.p.push(P(f(0), f(1))); } cur = d; };
      for (const op of ops) switch (N[op]) {
        case "moveTo": novo(); cur = [c[i++], c[i++]]; q.p.push(P(...cur)); break;
        case "lineTo": if (!q) novo(); cur = [c[i++], c[i++]]; q.p.push(P(...cur)); break;
        case "curveTo": { if (!q) novo(); const v = c.slice(i, i += 6); curva([v[0], v[1]], [v[2], v[3]], [v[4], v[5]]); break; }
        case "curveTo2": { if (!q) novo(); const v = c.slice(i, i += 4); curva(cur, [v[0], v[1]], [v[2], v[3]]); break; }
        case "curveTo3": { if (!q) novo(); const v = c.slice(i, i += 4); curva([v[0], v[1]], [v[2], v[3]], [v[2], v[3]]); break; }
        case "rectangle": { const [x, y, w, h] = c.slice(i, i += 4); novo(); q.p.push(P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)); cur = [x, y]; break; }
      }
      // um "moveTo" solto no fim não faz parte da forma
      subs = subs.filter(z => z.p.length > 1);
    }
    lista.fnArray.forEach((fn, k) => {
      const a = lista.argsArray[k] || [], nome = N[fn];
      switch (nome) {
        case "save": pilha.push({ ...s }); break;
        case "restore": if (pilha.length) s = pilha.pop(); break;
        case "transform": s.m = mul(s.m, a); break;
        case "paintFormXObjectBegin": pilha.push({ ...s }); if (a[0]) s.m = mul(s.m, a[0]); break;
        case "paintFormXObjectEnd": if (pilha.length) s = pilha.pop(); break;
        case "beginGroup": { const m = !!(a[0] && a[0].smask); grupos.push(m); if (m) oculto++; break; }
        case "endGroup": if (grupos.pop()) oculto--; break;
        case "setFillRGBColor": s.cor = hex(a); break;
        case "setStrokeRGBColor": s.tr = hex(a); break;
        case "setFillColorN": s.cor = "degradê"; break;
        case "setStrokeColorN": s.tr = "degradê"; break;
        case "constructPath": caminho(Array.from(a[0]), Array.from(a[1])); break;
        case "clip": case "eoClip": clipar = true; break;
        case "fill": case "eoFill": case "fillStroke": case "eoFillStroke": case "closeFillStroke": case "closeEOFillStroke": poe(caixa(), s.cor, "preenchida", maior()); fecha(); break;
        case "stroke": case "closeStroke": poe(caixa(), s.tr, "só contorno", maior()); fecha(); break;
        case "endPath": fecha(); break;
        case "shadingFill": poe(s.clip, "degradê", "preenchida"); break;
        case "paintImageXObject": case "paintInlineImageXObject": case "paintImageMaskXObject": case "paintJpegXObject": {
          const p = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => [s.m[0] * x + s.m[2] * y + s.m[4], s.m[1] * x + s.m[3] * y + s.m[5]]), X = p.map(z => z[0]), Y = p.map(z => z[1]);
          poe([Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)], "imagem", "imagem");
        }
      }
    });
    const un = [];
    for (const f of out) {
      if (Math.max(f.w, f.h) < 5 || Math.min(f.w, f.h) < 0.8) continue; // letras miúdas, linhas de cota e fios
      if (f.w > larg * 0.98 && f.h > alt * 0.98) continue; // fundo da página
      const igual = un.find(g => Math.abs(g.x - f.x) < 0.4 && Math.abs(g.y - f.y) < 0.4 && Math.abs(g.w - f.w) < 0.6 && Math.abs(g.h - f.h) < 0.6);
      if (igual) { if (igual.tipo === "só contorno" && f.tipo !== "só contorno") { igual.cor = f.cor; igual.tipo = f.tipo; } continue; }
      un.push(f);
    }
    return un.sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 2000).sort((a, b) => a.y - b.y || a.x - b.x);
  }
  raiz.Geo = { formas };
})(typeof window !== "undefined" ? window : globalThis);
