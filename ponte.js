/* Liga o aplicativo ao script do Google: entrada com usuário e senha, dados, comentários e equipe.
   Nada de custo aqui. O script só entrega custo e margem para quem é da direção. */
window.ARKE_SITE = true;
(function () {
  const API = window.ARKE_API || "", CH = "arke-sessao", $ = i => document.getElementById(i), esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let token = null, desde = 0, eu = null, nomes = {}, docs = {}, ia = false, comentarios = [], equipe = [], ocupado = 0, entrou, foto = null, fotoCom = {}; const orcs = new Map(), ouv = { doc: [], col: [] }, pronto = new Promise(s => entrou = s);
  try { token = localStorage.getItem(CH); } catch {}
  const guarda = t => { token = t; try { t ? localStorage.setItem(CH, t) : localStorage.removeItem(CH); } catch {} };
  const MSG = { senha: "Usuário ou senha incorretos.", bloqueado: "Muitas tentativas erradas. Espere 15 minutos e tente de novo.", sessao: "Sua sessão terminou. Entre de novo.", rede: "Sem conexão agora. Confira a internet e tente de novo.", sem_permissao: "Só a direção pode fazer isso.", texto: "Escreva o que está errado.", imagem: "O print precisa ser uma imagem JPG ou PNG.", grande: "O arquivo ficou grande demais. Tente um print menor.", dados: "Faltam dados. Confira e tente de novo.", nao_encontrado: "Isso não existe mais. Recarregue a página.", limite_ia: "O limite de conferências de hoje acabou.", config: "O site ainda não está ligado à planilha.", falha: "Não deu certo agora. Tente de novo em instantes." };
  const txt = e => MSG[e?.erro] || MSG.falha;

  async function chama(acao, extra) {
    if (!API) throw { erro: "config" }; ocupado++;
    try {
      let r; try { r = await fetch(API, { method: "POST", body: JSON.stringify({ acao, token, desde, ...extra }), redirect: "follow" }); } catch { throw { erro: "rede" }; }
      let j; try { j = await r.json(); } catch { throw { erro: "falha" }; }
      if (!j.ok) { if (j.erro === "sessao" && acao !== "entrar" && eu) { guarda(null); mostraEntrada(MSG.sessao); } throw { erro: j.erro }; }
      if (j.token) guarda(j.token); if (j.eu) recebe(j); return j;
    } finally { ocupado--; }
  }
  const mesma = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function recebe(j) {
    eu = j.eu; pessoa();
    nomes = j.nomes; ia = j.ia; desde = Math.max(0, (j.agora || 0) - 5000); // folga para o relógio de outra gravação
    let mudou = false; const vivos = new Set(j.ids); for (const k of [...orcs.keys()]) if (!vivos.has(k)) { orcs.delete(k); mudou = true; } for (const d of j.orcamentos) if (!mesma(orcs.get(d.id), d)) { orcs.set(d.id, d); mudou = true; }
    for (const p in j.docs) if (!mesma(docs[p], j.docs[p])) { docs[p] = j.docs[p]; ouv.doc.filter(x => x.p === p).forEach(x => x.f(fotoDoc(p))); }
    if (mudou) avisaOrcs(); if (!mesma(comentarios, j.comentarios)) { comentarios = j.comentarios; mostraComentarios(); } if (j.equipe && !mesma(equipe, j.equipe)) { equipe = j.equipe; mostraEquipe(); }
  }
  const fotoDoc = p => ({ exists: !!docs[p], data: () => docs[p] }), fotoOrcs = () => ({ docs: [...orcs].map(([id, d]) => ({ id, data: () => d })) }), avisaOrcs = () => ouv.col.filter(x => x.p === "orcamentos").forEach(x => x.f(fotoOrcs()));
  setInterval(() => { if (eu && !ocupado && document.visibilityState === "visible") chama("ver").catch(() => {}); }, 60000);

  /* ---------- o que o aplicativo espera encontrar ---------- */
  const db = {
    doc: p => ({
      onSnapshot(f) { ouv.doc.push({ p, f }); setTimeout(() => f(fotoDoc(p)), 0); },
      async set(v) {
        const [c, id] = p.split("/");
        if (p === "config/precos") return void await chama("regras", { doc: v }); if (p === "venda/regras") return; // o script refaz sozinho
        if (c === "orcamentos") { if (v.aprovar === false && v.aprovou && orcs.get(id)?.aprovar) return void await chama("aprovar", { id }); return void await chama("salvar", { id, doc: v }); }
        throw { erro: "dados" };
      },
      async delete() { await chama("excluir", { id: p.split("/")[1] }); }
    }),
    collection: p => ({ onSnapshot(f) { ouv.col.push({ p, f }); setTimeout(() => f(p === "orcamentos" ? fotoOrcs() : { docs: [] }), 0); } })
  };
  const paraTexto = b => new Promise((s, n) => { const l = new FileReader(); l.onload = () => s(l.result); l.onerror = n; l.readAsDataURL(b); });
  const partes = {
    user: { canEdit: async () => eu.papel === "direcao", id: async () => eu.id, profiles: async L => Object.fromEntries(L.map(i => [i, { name: nomes[i] || i }])) },
    db, downloads: { save: async ({ filename, data }) => baixa(filename, data) },
    sample: { limits: async () => ({ images: 2 }), json: async (texto, op) => (await chama("conferir", { texto, imagens: await Promise.all((op?.images || []).map(paraTexto)) })).resposta }
  };
  window.claude = { use: async n => { await pronto; return n === "sample" && !ia ? null : partes[n] || null; } };
  function baixa(nome, data) { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])), a = document.createElement("a"); a.href = u; a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); }

  /* ---------- telas ---------- */
  document.head.insertAdjacentHTML("beforeend", `<style>
.beta{font:800 13px/1 var(--corpo);letter-spacing:.04em;color:#02041a;background:var(--ciano);border-radius:999px;padding:5px 10px;vertical-align:middle;margin-left:10px;display:inline-block;-webkit-text-fill-color:#02041a}
.eu{display:flex;align-items:center;gap:8px;flex:none}.eu button{min-height:38px;padding:6px 14px;font-size:14px}.eu span{color:var(--mut);font-size:14px;white-space:nowrap}@media(max-width:1020px){.eu span{display:none}}@media(max-width:620px){body header{flex-wrap:wrap;row-gap:4px}body header nav{order:3;flex:1 0 100%}.eu{margin-left:auto}}
.porta{position:fixed;inset:0;z-index:50;display:grid;place-items:center;padding:20px;overflow:auto;background:rgba(2,4,26,.82);backdrop-filter:blur(26px);-webkit-backdrop-filter:blur(26px)}.porta[hidden]{display:none}.porta form{width:min(420px,100%);display:grid;gap:16px;background:var(--vidro);border:1px solid var(--line);border-radius:24px;padding:30px 28px;box-shadow:0 30px 90px rgba(0,0,30,.6)}.porta img{height:44px;width:auto;justify-self:start}.porta h2{margin:0;font-size:clamp(28px,8vw,38px);overflow-wrap:normal}.erro{color:#ffb4a8;min-height:1.4em;margin:0}
textarea{font:16px/1.5 var(--corpo);width:100%;min-height:120px;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--campo);color:var(--ink);margin-top:4px;display:block;resize:vertical}
.print{max-width:100%;max-height:420px;border-radius:12px;border:1px solid var(--line);display:block;margin-top:12px}.colar{border:2px dashed rgba(124,240,255,.45);border-radius:16px;padding:16px}.quebra{white-space:pre-wrap;overflow-wrap:anywhere}.selo{display:inline-block;border-radius:999px;padding:3px 10px;font-size:14px;font-weight:700;background:rgba(230,190,90,.18);color:#ffe3a3}.selo.ok{background:rgba(90,230,170,.16);color:#a9f5d0}
.codigo{font:700 22px ui-monospace,Consolas,monospace;letter-spacing:.04em;user-select:all}.chk{display:flex;gap:10px;align-items:center}.chk input{width:22px;min-height:22px}</style>`);
  const nav = document.querySelector("nav"), main = document.querySelector("main"), bt = (a, t) => `<button role="tab" data-aba="${a}">${t}</button>`;
  nav.insertAdjacentHTML("beforeend", bt("comentarios", "Comentários") + bt("equipe", "Equipe"));
  document.querySelector(".abre h1").insertAdjacentHTML("beforeend", '<span class="beta">Beta</span>');
  document.querySelector("header").insertAdjacentHTML("beforeend", '<div class="eu"><span id="meunome"></span><button id="sair" type="button">Sair</button></div>');
  document.querySelector('[data-aba="equipe"]').hidden = true;
  main.insertAdjacentHTML("beforeend", `<section id="v-comentarios" hidden><h2>Comentários</h2><p class="mut gap">Achou um erro ou teve uma ideia? Conte aqui. A gente junta tudo e discute numa rodada de melhorias.<span id="cquem"></span></p>
<div class="sec gap"><h3>Novo comentário</h3><form id="fcom" class="gap" style="display:grid;gap:16px"><label>O que está errado ou pode melhorar<textarea id="ctexto" maxlength="4000" placeholder="Ex.: o preço da base ficou zerado neste troféu. O certo seria..." required></textarea></label>
<div class="colar" id="ccolar"><label>Print da tela (cole com Ctrl+V ou escolha o arquivo)<input type="file" id="cfoto" accept="image/*"></label><img id="cprev" class="print" alt="Print que vai junto" hidden><button type="button" id="ctira" hidden style="margin-top:12px">Tirar o print</button></div>
<label class="chk"><input type="checkbox" id="corc" checked><span id="corct">Mandar junto o orçamento que está aberto</span></label>
<div class="row"><button class="p" id="cenvia">Enviar comentário</button><span id="cmsg2" role="status"></span></div></form></div>
<div class="row gap"><label style="max-width:240px">Mostrar<select id="cfiltro"><option value="aberto">Abertos</option><option value="resolvido">Resolvidos</option><option value="">Todos</option></select></label><button id="cbaixa" type="button" hidden>Baixar para a rodada de melhorias</button><span id="cbst" role="status"></span></div><div id="clista" class="gap"></div></section>
<section id="v-equipe" hidden><h2>Equipe</h2><p class="mut gap">Quem é da direção vê custo e margem e muda as regras. O comercial vê só o preço final. Usuários e senhas não mudam por aqui.</p><div id="plista" class="gap"></div>
<div class="sec gap"><h3>Atualizar preços das chapas</h3><p class="mut" style="margin-top:8px">A cada três meses, peça ao Claude os preços novos das notas do Bling e cole aqui o texto que ele mandar.</p><label class="gap" style="display:block">Texto da atualização<textarea id="atxt" style="min-height:80px"></textarea></label><div class="row gap"><button id="aplicaprecos" type="button">Aplicar preços</button><span id="amsg" role="status"></span></div></div></section>`);
  document.body.insertAdjacentHTML("beforeend", `<div class="porta" id="porta"><form id="fentra"><img src="logo.png" alt="ARKE"><h2>Orçamentos</h2><label>Usuário<input id="eusu" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label><label>Senha<input id="esen" name="password" type="password" autocomplete="current-password" required></label><p class="erro" id="eerro" role="alert"></p><button class="p" id="ebot">Entrar</button><p class="mut">Esqueceu a senha? Fale com a Amanda.</p></form></div>`);

  const fundo = v => { for (const s of [document.querySelector("header"), main, document.querySelector(".abre")]) s.inert = v; };
  function mostraEntrada(m) { fundo(true); $("porta").hidden = false; $("eerro").textContent = m || ""; $("esen").value = ""; setTimeout(() => $($("eusu").value ? "esen" : "eusu").focus(), 60); }
  function pessoa() { $("meunome").textContent = eu.nome; document.querySelector('[data-aba="equipe"]').hidden = eu.papel !== "direcao"; $("cbaixa").hidden = eu.papel !== "direcao"; $("cquem").textContent = eu.papel === "direcao" ? " O que a direção escreve aqui só a direção vê." : ""; }
  function depois() { $("porta").hidden = true; fundo(false); mostraComentarios(); mostraEquipe(); entrou(); }
  const espera = async (b, t, f) => { const a = b.textContent; b.disabled = true; b.textContent = t; try { await f(); } finally { b.disabled = false; b.textContent = a; } };
  $("fentra").onsubmit = e => { e.preventDefault(); $("eerro").textContent = ""; espera($("ebot"), "Entrando…", async () => { try { const antes = eu?.id; desde = 0; await chama("entrar", { usuario: $("eusu").value, senha: $("esen").value }); if (antes && antes !== eu.id) return location.reload(); $("esen").value = ""; depois(); } catch (x) { $("eerro").textContent = txt(x); $("esen").select(); } }); };
  $("sair").onclick = () => { guarda(null); try { localStorage.removeItem("arke-rascunho"); } catch {} onbeforeunload = null; location.reload(); };

  /* ---------- comentários ---------- */
  async function preparaFoto(f) {
    if (!f || !/^image\//.test(f.type)) return $("cmsg2").textContent = MSG.imagem;
    try { const b = await createImageBitmap(f), k = Math.min(1, 1800 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); foto = c.toDataURL("image/jpeg", .85); $("cprev").src = foto; $("cprev").hidden = $("ctira").hidden = false; $("cmsg2").textContent = ""; } catch { $("cmsg2").textContent = MSG.imagem; }
  }
  const tiraFoto = () => { foto = null; $("cprev").hidden = $("ctira").hidden = true; $("cprev").removeAttribute("src"); $("cfoto").value = ""; };
  $("cfoto").onchange = e => e.target.files[0] && preparaFoto(e.target.files[0]); $("ctira").onclick = tiraFoto;
  addEventListener("paste", e => { if ($("v-comentarios").hidden) return; const f = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith("image/"))?.getAsFile(); if (f) { e.preventDefault(); preparaFoto(f); } });
  const aberto = () => { try { const o = App.atual(); return o.pecas.some(p => p.mat || p.w) ? JSON.parse(JSON.stringify(o)) : null; } catch { return null; } };
  $("fcom").onsubmit = e => { e.preventDefault(); const orc = $("corc").checked ? aberto() : null; espera($("cenvia"), "Enviando…", async () => { try { await chama("comentar", { texto: $("ctexto").value, imagem: foto, orc, tela: (orc?.nome ? "Orçamento: " + orc.nome + ". " : "") + innerWidth + " x " + innerHeight + ", " + (/Firefox|Edg|Chrome|Safari/.exec(navigator.userAgent) || ["navegador"])[0] }); $("ctexto").value = ""; tiraFoto(); $("cfiltro").value = "aberto"; mostraComentarios(); $("cmsg2").textContent = "Enviado. Obrigado!"; } catch (x) { $("cmsg2").textContent = txt(x); } }); };
  $("cfiltro").onchange = () => mostraComentarios();
  function mostraComentarios() {
    if (!eu) return; const n = comentarios.filter(c => c.estado !== "resolvido").length, f = $("cfiltro").value, L = comentarios.filter(c => !f || c.estado === f).reverse(), dir = eu.papel === "direcao"; document.querySelector('[data-aba="comentarios"]').textContent = "Comentários" + (n ? ` (${n})` : "");
    if ($("clista").contains(document.activeElement) && document.activeElement.tagName === "TEXTAREA") return; // não apaga uma resposta sendo escrita
    $("clista").innerHTML = L.length ? L.map(c => `<div class="sec"><div class="row"><div><strong>${esc(nomes[c.quem] || c.quem)}</strong> <span class="mut">${esc(c.quando.replace(/^(\d+)-(\d+)-(\d+)/, "$3/$2/$1"))}</span></div><span class="selo${c.estado === "resolvido" ? " ok" : ""}">${c.estado === "resolvido" ? "Resolvido" : "Aberto"}</span></div><p class="quebra" style="margin-top:10px">${esc(c.texto)}</p>${c.tela ? `<p class="mut" style="margin-top:6px">${esc(c.tela)}</p>` : ""}${fotoCom[c.id] ? `<img class="print" src="${esc(fotoCom[c.id])}" alt="Print enviado com o comentário">` : ""}${c.resposta ? `<p class="quebra" style="margin-top:12px"><strong>Resposta:</strong> ${esc(c.resposta)}</p>` : ""}<div class="row" style="margin-top:14px">${c.imagem && !fotoCom[c.id] ? `<button data-cx="foto" data-id="${esc(c.id)}">Ver o print</button>` : ""}${c.orc ? `<button data-cx="orc" data-id="${esc(c.id)}">Abrir o orçamento enviado</button>` : ""}${dir ? `<button data-cx="${c.estado === "resolvido" ? "reabre" : "responde"}" data-id="${esc(c.id)}">${c.estado === "resolvido" ? "Reabrir" : "Resolver"}</button>` : ""}<span role="status" class="mut"></span></div></div>`).join("") : `<p>${f === "aberto" ? "Nenhum comentário aberto." : "Nada por aqui ainda."}</p>`;
  }
  $("clista").addEventListener("click", async e => {
    const b = e.target.closest("[data-cx]"); if (!b) return; const id = b.dataset.id, st = b.parentElement.querySelector("[role=status]");
    if (b.dataset.cx === "responde") { b.closest(".sec").insertAdjacentHTML("beforeend", `<div style="margin-top:14px"><label>Resposta (se quiser)<textarea style="min-height:80px"></textarea></label><div class="row" style="margin-top:12px"><button class="p" data-cx="resolve" data-id="${esc(id)}">Marcar como resolvido</button><span role="status" class="mut"></span></div></div>`); b.disabled = true; return b.closest(".sec").querySelector("textarea").focus(); }
    espera(b, "Um instante…", async () => { try {
      if (b.dataset.cx === "foto") { const r = await chama("comentario_ver", { id }); fotoCom[id] = r.imagem; mostraComentarios(); }
      if (b.dataset.cx === "orc") { const r = await chama("comentario_ver", { id }); if (r.orc) App.abre(r.orc); }
      if (b.dataset.cx === "resolve") { const t = b.closest(".sec").querySelector("textarea").value; document.activeElement.blur(); await chama("comentario_estado", { id, estado: "resolvido", resposta: t }); mostraComentarios(); }
      if (b.dataset.cx === "reabre") { await chama("comentario_estado", { id, estado: "aberto" }); mostraComentarios(); }
    } catch (x) { st.textContent = txt(x); } });
  });
  // um arquivo só, com textos, prints e orçamentos, para levar à conversa de melhorias
  $("cbaixa").onclick = () => espera($("cbaixa"), "Juntando…", async () => {
    const f = $("cfiltro").value, L = comentarios.filter(c => !f || c.estado === f); if (!L.length) return $("cbst").textContent = "Não há comentários neste filtro."; const P = [];
    try { for (const [i, c] of L.entries()) { $("cbst").textContent = `${i + 1} de ${L.length}`; const r = c.imagem || c.orc ? await chama("comentario_ver", { id: c.id }) : {}; P.push(`<article><h2>${i + 1}. ${esc(nomes[c.quem] || c.quem)}, ${esc(c.quando)} (${esc(c.estado)})</h2><p style="white-space:pre-wrap">${esc(c.texto)}</p><p><small>${esc(c.tela)}</small></p>${c.resposta ? `<p><b>Resposta:</b> ${esc(c.resposta)}</p>` : ""}${r.imagem ? `<img src="${esc(r.imagem)}" style="max-width:100%">` : ""}${r.orc ? `<details><summary>Orçamento enviado</summary><pre style="white-space:pre-wrap">${esc(JSON.stringify(r.orc))}</pre></details>` : ""}</article><hr>`); }
      baixa(`Comentarios ARKE Orcamentos ${new Date().toLocaleDateString("sv-SE")}.html`, new Blob([`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Comentários do ARKE Orçamentos</title><body style="font:16px/1.5 sans-serif;max-width:900px;margin:40px auto;padding:0 20px"><h1>Comentários do ARKE Orçamentos</h1>${P.join("")}</body></html>`], { type: "text/html" })); $("cbst").textContent = "Pronto. Mande esse arquivo na conversa com o Claude.";
    } catch (x) { $("cbst").textContent = txt(x); }
  });

  /* ---------- equipe ---------- */
  function mostraEquipe() { $("plista").innerHTML = equipe.map(p => `<div class="sec"><h3>${esc(p.nome)}</h3><p class="mut">${p.papel === "direcao" ? "Direção" : "Comercial"}${p.ativo ? "" : ", bloqueado"}. ${p.ultimo ? "Último acesso em " + esc(p.ultimo.replace(/^(\d+)-(\d+)-(\d+)/, "$3/$2/$1")) : "Nunca entrou"}.</p></div>`).join(""); }
  $("aplicaprecos").onclick = () => espera($("aplicaprecos"), "Aplicando…", async () => { let n; try { n = JSON.parse($("atxt").value); } catch { return $("amsg").textContent = "O texto não está completo. Copie tudo e cole de novo."; } if (!n?.nf || typeof n.nf !== "object" || !Object.values(n.nf).every(x => x && +x.mm2 > 0)) return $("amsg").textContent = "Esse texto não tem preços de chapa."; try { await chama("regras", { doc: { ...docs["config/precos"], nf: n.nf, atualizado: n.atualizado || new Date().toLocaleDateString("sv-SE") }, oque: "preços das chapas" }); $("atxt").value = ""; $("amsg").textContent = `Pronto. ${Object.keys(n.nf).length} chapas atualizadas.`; } catch (x) { $("amsg").textContent = txt(x); } });

  /* ---------- começo ---------- */
  fundo(true);
  if (!API) mostraEntrada(MSG.config);
  else if (token) { $("ebot").disabled = true; $("eerro").textContent = "Entrando…"; chama("ver").then(() => { $("ebot").disabled = false; depois(); }, x => { $("ebot").disabled = false; if (x.erro === "sessao") guarda(null); mostraEntrada(x.erro === "sessao" ? "" : txt(x)); }); }
  else mostraEntrada("");
})();
