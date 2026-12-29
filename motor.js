/* Motor de cálculo do orçamento ARKE. Sem tela: só contas, para poder ser testado sozinho. */
(function (raiz) {
  // Materiais: espessura e tamanho da chapa em mm. Preço, margem e taxa não ficam neste arquivo: vêm do banco, que só entrega a quem pode ver.
  const M = [];
  const add = (cor, nome, lista) => lista.forEach(([esp, W = 2000, H = 1000]) =>
    M.push({ id: cor + "-" + String(esp).replace(".", "_"), cor, nome: nome + " " + String(esp).replace(".", ",") + " mm", esp, p: null, W, H }));
  add("cristal", "Cristal", [[2], [3], [4], [5], [6], [8], [10], [15], [25]]);
  add("preto", "Preto", [[2], [3], [4], [5], [6], [8], [10]]);
  add("branco", "Branco", [[2], [3], [5], [6], [8], [10]]);
  add("espelhado", "Espelhado prata", [[2]]);
  add("dourado", "Dourado espelhado", [[2]]);
  add("espcolorido", "Espelhado colorido", [[2]]);
  add("colorido", "Colorido", [[2], [5]]);
  add("fume", "Fumê", [[3]]);
  add("holografico", "Holográfico", [[2]]);
  add("psamarelo", "PS amarelo", [[2]]);
  add("psbranco", "PS branco", [[3]]);
  add("mdf", "MDF", [[3], [6], [14]]);
  add("mdfbp", "MDF BP preto", [[6, 2750, 1850], [15, 2750, 1850]]);
  add("metal", "Lâmina metal", [[1.3, 1220, 610]]);
  add("abs", "ABS metalizado", [[1.3, 1200, 600]]);
  M.push({ id: "especial", cor: "especial", nome: "Especial (glitter, escovado, marmorizado)", esp: null, p: null, W: 2000, H: 1000 });

  const PADRAO = { fonte: "", perda: 0, margemUV: 0, manual: {}, nf: {}, margens: [], mo: 0, corte: 0, cola: 0, tinta: 0, horas: {}, montagem: "fora", montPor: "trofeu", reajuste: 0, tabela: {}, molduras: {}, imp: {}, fita: {}, bases: {}, itens: {} };
  // ref = preços e taxas da planilha 2026, guardados no banco e lidos só pela direção
  const carrega = ref => { M.forEach(m => { m.p = ref.p[m.id] ?? null; }); Object.assign(PADRAO, JSON.parse(JSON.stringify(ref.padrao))); };
  const NOMES = {
    imp: { serigrafia: "Serigrafia", vinil: "Vinil impresso", recorte: "Vinil recortado", uv: "Impressão UV", resinado: "Adesivo resinado", papel: "Adesivo papel", gravacao: "Gravação a laser" },
    bases: { marmore: "Base de mármore" },
    parte: { "": "Troféu", base: "Base reta", caixa: "Base caixa" },
    linha: { essencial: "Essencial", especial: "Especial", premium: "Premium", diamond: "Diamond", quadro: "Quadro" },
    itens: { botao: "Botão francês", cetim: "Fita de cetim" },
    linhas: { acrilico: "Acrílico e chapas", corte: "Corte a laser", impressao: "Impressão", pintura: "Pintura", tupia: "Tupia da base caixa", cola: "Cola", montagem: "Montagem e usinagem", polimento: "Polimento", fita: "Fita dupla face", embalagem: "Embalagem e miudezas", bases: "Base de mármore", extras: "Outros itens" },
  };
  const n = v => (Number.isFinite(+v) && +v > 0 ? +v : 0);
  // Polimento lateral de uma peça: base caixa sempre; o resto só nas linhas Premium e Diamond e, sem escolha, só de 5 mm para cima.
  const pole = linha => linha === "premium" || linha === "diamond";
  const polimento = (p, linha, esp) => p.parte === "caixa" ? "n" : !pole(linha) || p.pl === "0" ? "" : p.pl || (esp >= 5 ? "n" : "");
  const ESPELHO = ["espelhado", "dourado", "espcolorido"]; // espelhados vão com fita dupla face no lugar da cola
  const comFita = (p, c) => p.df === "1" || (p.df !== "0" && !!c.fitaPadrao && ESPELHO.includes(mat(p.mat)?.cor));
  /* Horas de uma unidade. Digitada vale como está; vazia, sai do tempo da linha e nível, que já inclui usinagem e fica menor em pedido maior. */
  function horasDe(o, c) {
    if (o.horas !== "" && o.horas != null) return { h: n(o.horas), auto: false };
    const k = o.linha + "-" + o.nivel, soMarmore = (o.bases || []).some(b => n(b.q)) && !(o.pecas || []).some(p => p.parte);
    const b = (soMarmore ? c.horas[k + "-marmore"] : null) ?? c.horas[k] ?? c.horas[o.linha]; if (b == null) return { h: 0, auto: true, falta: true };
    const Q = Math.max(1, Math.round(n(o.qtd)) || 1), g = n(c.ganho?.[o.linha]) / 100; return { h: b * (1 - g * Math.min(1, (Q - 1) / 9)), auto: true, base: b };
  }
  const mat = id => M.find(m => m.id === id);

  // R$ por mm² de um material, e de onde veio o preço
  function precoMm2(m, c) {
    if (!m) return { v: null, de: "" };
    const man = c.manual[m.id];
    if (n(man)) return { v: man / (m.W * m.H), de: "manual" };
    const nf = (c.fonte === "nf" || c.fonte === "max3") && c.nf[m.id], base = nf && (c.fonte === "max3" && n(nf.m3) ? nf.m3 : nf.mm2);
    if (n(base)) return { v: base * (1 + (+c.perda || 0) / 100), de: "notas" };
    if (n(m.p)) return { v: m.p / (m.W * m.H), de: "planilha" };
    return { v: null, de: "" };
  }

  function calcular(o, cfg) {
    const c = cfg || PADRAO, Q = Math.max(1, Math.round(n(o.qtd)) || 1), L = {}, P = {}, avisos = [], itens = []; let faltam = 0, parte = 0;
    for (const k in NOMES.linhas) { L[k] = 0; P[k] = 0; }
    const vaziaP = p => !p.d && !p.mat && !n(p.w) && !n(p.h), cheias = (o.pecas || []).some(p => !vaziaP(p));
    (o.pecas || []).forEach((p, i) => {
      if (cheias && vaziaP(p)) return;
      const nome = p.d || "Peça " + (i + 1), w = n(p.w), h = n(p.h), q = n(p.q) * Q, m = mat(p.mat);
      if (!w || !h || !q) { if (!vaziaP(p)) faltam++; avisos.push(nome + ": falta largura, altura ou quantidade, então ela não entrou na conta."); return; }
      if (!m) { faltam++; avisos.push(nome + ": escolha o material. Sem ele, nada desta peça entrou na conta."); return; }
      const esp = n(p.esp) || m.esp;
      if (!esp) faltam++, avisos.push(nome + ": informe a espessura, porque o corte depende dela.");
      if (!p.medido && Math.max(w, h) < 50) avisos.push(nome + ": medida menor que 50 mm. Confira se não foi digitada em centímetros.");
      if (Math.max(w, h) > Math.max(m.W, m.H) || Math.min(w, h) > Math.min(m.W, m.H)) avisos.push(nome + ": não cabe na chapa de " + m.W + " x " + m.H + " mm.");
      const pr = precoMm2(m, c), area = w * h * q, per = 2 * (w + h);
      if (pr.v == null) faltam++, avisos.push(nome + ": " + m.nome + " está sem preço.");
      L.acrilico += area * (pr.v || 0);
      P.acrilico += area * (m.p || 0) / 2e6; // a planilha sempre divide por uma chapa de 1 x 2 m
      const corte = (per + n(p.int)) * (esp || 0) * c.corte * q;
      itens.push({ nome, mat: m, parte: p.parte || "", w, h, esp, q: q / Q, valor: area * (pr.v || 0) / Q, corte: p.corte === false ? 0 : corte / Q });
      if (p.corte !== false) { L.corte += corte; P.corte += corte; }
      if (comFita(p, c)) { const v = area * c.fita[c.fitaPadrao || "9767"] / 1e6; L.fita += v; P.fita += area * PADRAO.fita["9767"] / 1e6; }
      const nasHoras = c.usinagem === "horas"; // tupia e polimento comum já estão no tempo de montagem; só o polimento escolhido à mão é extra
      if (p.parte === "caixa" && !nasHoras) { const hs = per * (esp || 0) * 0.1 * q / 3600; L.tupia += hs * c.mo; P.tupia += hs * PADRAO.mo; } // tupia nas 4 bordas
      const pl = nasHoras && !(p.pl && p.pl !== "0") ? "" : nasHoras ? p.pl : polimento(p, o.linha, esp);
      if (pl) { // polimento lateral: perímetro x 25 mm x passadas x segundos/mm²
        const cabem = Math.floor(30 / (esp || 1)), passadas = q / Math.max(1, cabem);
        const hs = per * 25 * passadas * (pl === "p" ? 0.13 : 0.03) / 3600;
        L.polimento += hs * c.mo;
        P.polimento += Math.ceil(hs - 1e-9) * PADRAO.mo * hs; // erro da planilha: horas entram duas vezes
        if (!cabem) avisos.push(nome + ": mais grossa que os 30 mm da politriz. Contei uma peça por passada; a planilha daria erro.");
      }
    });
    (o.imps || []).forEach((x, i) => {
      const a = n(x.w) * n(x.h) * n(x.q) * Q, r = c.imp[x.t];
      if (!a || r == null) { faltam++; avisos.push("Impressão " + (i + 1) + ": falta tipo, medida ou quantidade, então ela não entrou na conta."); return; }
      if (!x.medido && Math.max(n(x.w), n(x.h)) < 50) avisos.push("Impressão " + (i + 1) + ": medida menor que 50 mm. Confira se não está em centímetros.");
      // UV: a máquina imprime o retângulo todo, mais uma margem em volta para o corte
      const mg = x.t === "uv" ? 2 * n(c.margemUV) : 0, area = (n(x.w) + mg) * (n(x.h) + mg) * n(x.q) * Q;
      L.impressao += area * r / 1e6; P.impressao += a * PADRAO.imp[x.t] / 1e6;
    });
    (o.pint || []).forEach(x => { const a = n(x.w) * n(x.h) * n(x.q) * Q; L.pintura += a * c.tinta / 1e6; P.pintura += a * PADRAO.tinta / 1e6; });
    (o.fita || []).forEach(x => {
      const a = n(x.w) * n(x.h) * n(x.q) * Q; L.fita += a * (c.fita[x.t] || 0) / 1e6;
      if (x.t === "9767") P.fita += a * PADRAO.fita["9767"] / 1e6; // a 4905 fica fora do total na planilha
    });
    const autoCol = (o.pecas || []).reduce((s, p) => s + (n(p.w) && n(p.h) && !(c.fitaPadrao && comFita(p, c)) ? n(p.q) : 0), 0), col = o.col === "" || o.col == null ? autoCol : n(o.col); // vazio = uma colagem por peça que não vai com fita
    L.cola = col * Q * c.cola; P.cola = col * Q * PADRAO.cola;
    const H = horasDe(o, c), prep = H.h ? n(c.prep) : 0; L.montagem = (H.h * (c.montPor === "pedido" ? 1 : Q) + prep) * (c.moMont ?? c.mo); // prep = separar material e abrir o arquivo, uma vez por pedido
    L.embalagem = n(c.embalagem) * Q;
    (o.bases || []).forEach(x => { if (NOMES.bases[x.id] && c.bases[x.id] != null) L.bases += c.bases[x.id] * n(x.q) * Q; });
    (o.extras || []).forEach(x => {
      const mold = x.mold && c.molduras[x.mold], q = n(x.q) || 1;
      if (x.por === "parte") { if (!n(x.v)) { faltam++; avisos.push((x.d || "Item à parte") + ": falta o valor."); return; } parte += n(x.v) * q * Q; return; } // cobrado à parte, valor cheio, sem margem
      if (c.venda && !x.id && !mold) { if (!x.d && !n(x.v)) return; faltam++; avisos.push((x.d || "Item") + ": este valor só a direção calcula."); return; }
      if (x.exige && !x.id && !mold && !n(x.v)) { faltam++; avisos.push((x.d || "Item") + ": falta o valor, então ela não entrou na conta."); return; }
      const v = mold || (x.id ? c.itens[x.id] || 0 : n(x.v)), t = x.por === "pedido" ? v * q : v * q * Q; L.extras += t;
    });
    if (o.linha !== "quadro" && !(o.bases || []).length && !(o.pecas || []).some(p => p.parte)) avisos.push("Nenhuma base informada. Marque as peças da base ou adicione a base de mármore.");
    const semLinha = !o.linha && !n(o.horas), semNivel = !semLinha && !!H.falta; if (semLinha) avisos.push("Escolha a linha do troféu, porque ela define a mão de obra de montagem."); else if (semNivel) avisos.push(o.nivel ? "Este nível não tem tempo de montagem cadastrado. Digite as horas." : "Escolha o nível, porque ele define o tempo de montagem.");
    const soma = x => Object.values(x).reduce((a, b) => a + b, 0), total = soma(L), totalP = soma(P), tr = n(o.transp), fora = c.montagem === "dentro" ? 0 : L.montagem;
    return {
      Q, unid: o.linha === "quadro" ? "quadro" : "troféu", fora: fora / Q, linhas: L, planilha: P, total, unit: total / Q, totalP, unitP: totalP / Q, autoCol, semMont: (total - L.montagem) / Q, faltam, semLinha, semNivel, horas: H.h, prep, incompleto: faltam > 0 || semLinha || semNivel || !(L.acrilico || L.impressao || L.extras), transp: tr, parte, urg: o.urgente ? n(c.urgente) : 0, itens, avisos,
      precos: c.margens.map(m => ({ ...m, unit: ((total - fora) * m.mk + fora) / Q, unitSem: (total - L.montagem) * m.mk / Q, total: (total - fora) * m.mk + fora, comTransp: (total - fora) * m.mk + fora + tr, unitP: totalP * m.mk / Q })),
    };
  }

  // Fecha o pedido a partir do preço de uma unidade: urgência sobre os troféus, e itens à parte e frete por fora
  const fecha = (unit, r) => { const sub = unit * r.Q, urg = sub * r.urg / 100; return { sub, urg, total: sub + urg + r.parte + r.transp }; };
  /* Regras para o comercial: cada taxa já sai multiplicada pela maior margem. O preço final é idêntico, e o arquivo que o comercial recebe não traz custo, margem nem multiplicador. */
  function vendaDe(c) {
    const mk = c.margens[0].mk, x = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, v * mk])), manual = {};
    M.forEach(m => { const p = precoMm2(m, c); if (p.v != null) manual[m.id] = p.v * mk * m.W * m.H; });
    const { usinagem, fitaPadrao, ganho, prep, reajuste, reajusteDe, margemUV, horas, montPor, tabela, urgente, urgDias, descMax, validade, alteracoes } = c;
    return { venda: true, fonte: "", perda: 0, nf: {}, manual, margens: [{ mk: 1 }], mo: c.mo * mk, moMont: c.montagem === "dentro" ? c.mo * mk : c.mo, corte: c.corte * mk, cola: c.cola * mk, tinta: c.tinta * mk, imp: x(c.imp), fita: x(c.fita), bases: x(c.bases), itens: x(c.itens), molduras: x(c.molduras), embalagem: n(c.embalagem) * mk, usinagem, fitaPadrao, ganho, prep, montagem: "fora", reajuste, reajusteDe, margemUV, horas, montPor, tabela, urgente, urgDias, descMax, validade, alteracoes };
  }

  /* Margem que um preço por unidade dá. Entre duas faixas, interpola pelo peso do custo no preço (1/multiplicador), que é quase reto na tabela de margens.
     Fora das faixas não inventa número: devolve só "acima" ou "abaixo". */
  function margem(preco, r, c) {
    const base = r.unit - r.fora, mk = base > 0 ? (n(preco) - r.fora) / base : 0; if (!n(preco) || base <= 0) return null;
    const F = [...c.margens].sort((a, b) => a.mk - b.mk), u = F[F.length - 1];
    if (preco < r.unit) return { mk, pct: null, onde: "custo" };
    if (mk < F[0].mk - 0.005) return { mk, pct: null, onde: "abaixo", lim: F[0].pct };
    if (mk >= u.mk - 0.005) return { mk, pct: mk <= u.mk + 0.005 ? u.pct : null, onde: mk <= u.mk + 0.005 ? "faixa" : "acima", lim: u.pct };
    const i = F.findIndex((f, k) => mk >= f.mk - 0.005 && mk < F[k + 1].mk - 0.005), a = F[i], b = F[i + 1], t = Math.max(0, (1 / a.mk - 1 / mk) / (1 / a.mk - 1 / b.mk));
    return { mk, pct: a.pct + (b.pct - a.pct) * t, onde: "faixa" };
  }

  /* ---------- notas do Bling ---------- */
  const num = s => parseFloat(String(s).replace(",", "."));
  // Reconhece chapa pela descrição da nota. Devolve null quando não é chapa ou quando há dúvida.
  function lerChapa(desc) {
    const s = desc.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const abs = /\bABS\b/.test(s), mdf = /\bMDF\b/.test(s);
    if (!abs && !mdf && !/\b(ACR|ACRILIC[OA]|PS|POLIESTIRENO)\b/.test(s)) return null;
    const nums = (s.match(/\d+(?:[.,]\d+)?(?=\s*(?:MM)?\s*(?:X|$|\s|2F))/g) || []).map(num);
    let trio = s.match(/(\d+(?:[.,]\d+)?)\s*(?:MM)?\s*X\s*(\d+(?:[.,]\d+)?)\s*(?:MM)?\s*X\s*(\d+(?:[.,]\d+)?)/), v;
    if (trio) v = trio.slice(1, 4).map(num);
    else {
      const par = s.match(/(\d{3,4})\s*(?:MM)?\s*X\s*(\d{3,4})/), e = s.match(/(\d+(?:[.,]\d+)?)\s*MM(?!\s*X\s*\d{3,4}\s*X)/);
      if (!par || !e) return null; v = [num(e[1]), num(par[1]), num(par[2])];
    }
    const esp = Math.min(...v), lados = v.filter((x, i) => i !== v.indexOf(esp)).sort((a, b) => b - a);
    let [W, H] = lados, corrigida = false;
    if (H === 200 && W === 1000) { W = 2000; H = 1000; corrigida = true; } // "1000X200" é 1000x2000 com um zero a menos
    if (esp > 40 || W < 300 || H < 300) return null;
    let cor = null;
    if (abs) cor = "abs"; else if (mdf) cor = /\bBP\b/.test(s) ? (/PRETO/.test(s) ? "mdfbp" : null) : /LACC?A/.test(s) ? null : "mdf";
    else if (/HOLOGR/.test(s)) cor = "holografico";
    else if (/GLIT|MARMOR|ESCOV/.test(s)) cor = "especial";
    else if (/DOURAD/.test(s) && !/\bABS\b/.test(s)) cor = "dourado"; else if (/PRATA/.test(s)) cor = "espelhado";
    else if (/ESPELH|\bAES\d/.test(s)) cor = /BRONZE|VERMELH|AZUL|VERDE|AMAREL|LARANJA|ROS[AE]|ROXO|CINZA|LILAS|PRETO|COBRE/.test(s) || /\bAES\d/.test(s) ? "espcolorido" : "espelhado";
    else if (/CRISTAL|INCOLOR/.test(s)) cor = "cristal"; else if (/PRETO/.test(s)) cor = "preto";
    else if (/LEITOS|BRANCO/.test(s)) cor = "branco"; else if (/FUME/.test(s)) cor = "fume";
    else if (/VERMELH|AZUL|VERDE|AMAREL|LARANJA|ROSA|ROXO|CINZA|BRONZE|LILAS/.test(s)) cor = "colorido";
    if (!cor) return { id: null, esp, W, H, corrigida };
    const id = cor === "especial" ? cor : cor + "-" + String(esp).replace(".", "_");
    return { id: mat(id) ? id : null, chave: id, esp, W, H, corrigida };
  }
  // Rateia imposto por fora (só nas chapas) e frete (por valor) e devolve o custo real de cada item
  function custoItens(nota) {
    const its = nota.itens.map(i => ({ ...i, t: i.q * i.v, ch: lerChapa(i.d) })), soma = its.reduce((a, i) => a + i.t, 0);
    const imp = nota.total - (nota.frete || 0) - soma;
    // ABS paga 15% e acrílico 9,75% por fora; cola e massa não pagam. O imposto da nota é dividido nessa proporção.
    const peso = i => (i.ch ? (i.ch.chave || "").startsWith("abs") ? 15 : 9.75 : /^(MINI|TARUGO|KIT MINI)\b.*ACRILIC/i.test(i.d) ? 9.75 : 0);
    const div = its.reduce((a, i) => a + i.t * peso(i), 0);
    return its.map(i => { const taxa = div ? imp * peso(i) / div : soma ? imp / soma : 0; return { ...i, taxa, custo: i.t * (1 + taxa) + (soma ? i.t / soma * (nota.frete || 0) : 0) }; });
  }
  function medias(notas, hoje = new Date()) {
    const L3 = new Date(hoje); L3.setMonth(L3.getMonth() - 3); const corte3 = L3.toLocaleDateString("sv-SE");
    const g = {}, duvidas = [];
    notas.forEach(nt => custoItens(nt).forEach(i => {
      if (!i.ch) return;
      if (i.taxa < -0.1 || i.taxa > 0.2) { duvidas.push({ nt, d: i.d, por: "imposto de " + (i.taxa * 100).toFixed(1).replace(".", ",") + "%, fora do normal" }); return; }
      if (!i.ch.id) { duvidas.push({ nt, d: i.d, por: "chapa que não existe na tabela" }); return; }
      const area = i.ch.W * i.ch.H * i.q, r = i.custo / area;
      if (!area) return;
      (g[i.ch.id] = g[i.ch.id] || []).push({ r, area, custo: i.custo, data: nt.data, num: nt.num, forn: nt.forn, d: i.d, corrigida: i.ch.corrigida });
    }));
    const out = {};
    for (const id in g) {
      let a = g[id]; const ord = a.map(x => x.r).sort((x, y) => x - y), med = ord[ord.length >> 1];
      const fora = a.filter(x => x.r > med * 1.6 || x.r < med * 0.6); // preço muito longe da mediana: não entra na média, vai para conferência
      fora.forEach(x => duvidas.push({ nt: x, d: x.d, por: "preço muito diferente das outras compras" }));
      a = a.filter(x => !fora.includes(x)).sort((x, y) => (x.data < y.data ? -1 : 1));
      const area = a.reduce((s, x) => s + x.area, 0), m = mat(id), ch = m.W * m.H;
      out[id] = { mm2: a.reduce((s, x) => s + x.custo, 0) / area, compras: a.length, chapa: a.reduce((s, x) => s + x.custo, 0) / area * ch, min: Math.min(...a.map(x => x.r)) * ch, max: Math.max(...a.map(x => x.r)) * ch, ultima: a[a.length - 1].r * ch, dataUltima: a[a.length - 1].data };
      // maior preço dos últimos três meses; sem compra no período, vale a última
      const no3 = a.filter(x => x.data >= corte3), md3 = no3.map(x => x.r).sort((x, y) => x - y)[no3.length >> 1], u3 = no3.filter(x => x.r <= md3 * 1.25);
      no3.filter(x => x.r > md3 * 1.25).forEach(x => duvidas.push({ nt: x, d: x.d, por: `preço ${Math.round((x.r / md3 - 1) * 100)}% acima das outras compras dos últimos três meses` }));
      const t = u3.length ? u3.reduce((p, x) => (x.r > p.r ? x : p)) : a[a.length - 1];
      Object.assign(out[id], { m3: t.r, chapa3: t.r * ch, data3: t.data, num3: t.num, compras3: u3.length });
    }
    return { precos: out, duvidas };
  }
  raiz.Motor = { horasDe, comFita, carrega, vendaDe, fecha, margem, pole, polimento, M, PADRAO, NOMES, mat, precoMm2, calcular, lerChapa, custoItens, medias };
})(typeof window !== "undefined" ? window : globalThis);
