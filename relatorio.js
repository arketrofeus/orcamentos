/* Relatório de custos em PDF, para a direção. Recebe tudo calculado: só desenha. */
(function (raiz) {
  const { NOMES, mat, precoMm2 } = raiz.Motor;
  function pdf({ o, r, cfg, titulo, descricao, v, R, N, margem, tabela }) {
    const d = new raiz.jspdf.jsPDF({ unit: "mm", format: "a4" }), S = t => String(t).replace(/\u00a0/g, " "), azul = [10, 26, 92], X = 14, L = 182; let y;
    const topo = () => { d.setFillColor(...azul); d.rect(0, 0, 210, 24, "F"); d.setTextColor(255); d.setFont("helvetica", "bold").setFontSize(16).text("ARKE", X, 12); d.setFont("helvetica", "normal").setFontSize(10).text("Relatório de custos, uso interno da direção", X, 18); d.text(new Date().toLocaleDateString("pt-BR"), 196, 15, { align: "right" }); };
    const cap = t => { if (y > 255) { d.addPage(); topo(); y = 34; } d.setTextColor(...azul).setFont("helvetica", "bold").setFontSize(12).text(t, X, y); y += 3; };
    const tab = (head, body, dir, extra = {}) => { d.autoTable({ startY: y, head: head && [head], body: body.map(l => l.map(S)), margin: { left: X, right: X, top: 30, bottom: 16 }, theme: "grid", styles: { font: "helvetica", fontSize: 9, cellPadding: 1.8, textColor: 30, lineColor: [215, 220, 235], lineWidth: .2 }, headStyles: { fillColor: [232, 237, 252], textColor: azul, fontStyle: "bold" }, columnStyles: Object.fromEntries(dir.map(i => [i, { halign: "right" }])), didParseCell: c => { if (c.section === "head" && dir.includes(c.column.index)) c.cell.styles.halign = "right"; if (extra.fim && c.section === "body" && c.row.index === body.length - 1) c.cell.styles.fontStyle = "bold"; }, didDrawPage: () => topo() }); y = d.lastAutoTable.finalY + 9; };
    topo(); y = 34; d.setTextColor(20).setFont("helvetica", "bold").setFontSize(15).text(d.splitTextToSize(o.nome || "Sem nome", L), X, y); y += 6;
    d.setFont("helvetica", "normal").setFontSize(10).text(S([o.cliente || "Sem cliente", titulo || "Sem linha", r.Q + (r.Q === 1 ? " unidade" : " unidades"), o.urgente ? "Urgente" : ""].filter(Boolean).join("  |  ")), X, y); y += 9;
    cap("Preço"); tab(["", "Por unidade", "Margem"], [["Custo", R(r.unit), ""], ["Preço deste orçamento" + (v.d ? ` (${N(v.d)}% de desconto)` : ""), R(v.fim), v.margem], ...(tabela ? [["Tabela atual", R(tabela), margem(tabela)]] : []), ...r.precos.map(p => [`Calculado em ${p.pct}%`, R(p.unit), p.pct + "%"])], [1, 2]);
    const f = raiz.Motor.fecha(v.fim, r); cap("Total do pedido"); tab(null, [[`${r.Q} x ${R(v.fim)}`, R(f.sub)], ...(f.urg ? [[`Urgência (${N(r.urg)}%)`, R(f.urg)]] : []), ...(r.parte ? [["Itens à parte", R(r.parte)]] : []), ...(r.transp ? [["Transporte", R(r.transp)]] : []), ["Total", R(f.total)]], [1], { fim: 1 });
    cap("Composição do custo, por unidade"); tab(["Item", "Custo", "Parte"], [...Object.entries(r.linhas).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).map(([k, x]) => [NOMES.linhas[k], R(x / r.Q), Math.round(x / r.total * 100) + "%"]), ["Total", R(r.unit), "100%"]], [1, 2], { fim: 1 });
    cap("Chapas e corte, por unidade"); tab(["Peça", "Material", "Medida (mm)", "Qtd.", "Chapa", "Material", "Corte"], r.itens.map(i => [i.nome + (i.parte ? ` (${NOMES.parte[i.parte].toLowerCase()})` : ""), i.mat.nome, `${N(+i.w.toFixed(1))} x ${N(+i.h.toFixed(1))}`, N(i.q), R((precoMm2(i.mat, cfg).v || 0) * i.mat.W * i.mat.H), R(i.valor), R(i.corte)]), [3, 4, 5, 6]);
    cap("Descrição do produto"); d.setTextColor(30).setFont("helvetica", "normal").setFontSize(9.5); y += 3;
    for (const l of d.splitTextToSize(S(descricao), L)) { if (y > 278) { d.addPage(); topo(); y = 34; d.setTextColor(30).setFont("helvetica", "normal").setFontSize(9.5); } d.text(l, X, y); y += 4.8; }
    const fonte = cfg.fonte === "max3" ? "maior compra dos últimos três meses" : cfg.fonte === "nf" ? "média das notas" : "planilha 2026", n = d.getNumberOfPages();
    for (let i = 1; i <= n; i++) { d.setPage(i); d.setFont("helvetica", "normal").setFontSize(8).setTextColor(110).text(S(`Chapa: ${fonte}${cfg.fonte ? `, mais ${N(cfg.perda)}% de perda` : ""}. Mão de obra: ${R(cfg.mo)} por hora. A montagem entra ${cfg.montagem === "dentro" ? "dentro da" : "depois da"} margem.`), X, 286); d.text(`Página ${i} de ${n}`, 196, 291, { align: "right" }); }
    return d.output("blob");
  }
  raiz.Relatorio = { pdf };
})(typeof window !== "undefined" ? window : globalThis);
