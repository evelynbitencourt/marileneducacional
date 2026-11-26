// Motor do jogo: lê um caso (JSON) e controla estado, condições e navegação.
// Não toca no DOM. A interface (ui.js) consome os "eventos" que ele devolve.

export function criarJogo(caso, perfilId) {
  const S = { perfil: perfilId, flags: {}, ficha: [], hist: [], fontes: new Set(), etapa: 1, cenario: null, noAtual: null, fim: null, vistos: new Set() };

  S.flags[`perfil_${perfilId}`] = true;
  const val = k => (S.flags[k] === undefined ? false : S.flags[k]);
  const bate = q => !q || Object.entries(q).every(([k, v]) => val(k) === v);
  const perfil = () => caso.perfis.find(p => p.id === S.perfil);

  function revela(chaves, eventos) {
    (chaves || []).forEach(k => {
      if (caso.ficha[k] && !S.ficha.includes(k)) {
        S.ficha.push(k);
        eventos && eventos.push({ tipo: 'revelou', chave: k, rotulo: caso.ficha[k].rotulo });
      }
      S.flags[k] = true;
    });
  }

  function guardaFontes(fs) { (fs || []).forEach(f => caso.referencias[f] && S.fontes.add(f)); }

  const destino = p => (Array.isArray(p) ? (p.find(d => d.quando && bate(d.quando)) || p.find(d => !d.quando)).no : p);

  // Entra num nó e devolve o que a interface deve mostrar.
  function entrar(id) {
    const no = caso.nos[id];
    if (!no) throw new Error(`Nó inexistente: ${id}`);
    S.noAtual = id;
    if (no.etapa) S.etapa = no.etapa;
    // Num "hub" (nó ao qual se volta várias vezes), narração e falas aparecem só na primeira visita.
    const retorno = no.tipo === 'hub' && S.vistos.has(id);
    S.vistos.add(id);
    const eventos = [];
    if (no.cenario && no.cenario !== S.cenario) { S.cenario = no.cenario; eventos.push({ tipo: 'cenario', texto: no.cenario }); }
    if (no.status && !retorno) eventos.push({ tipo: 'status', status: no.status, no: id });
    revela(no.revela_ao_entrar, eventos);
    if (!retorno) {
      (no.narracao || []).filter(n => bate(n.quando)).forEach(n => eventos.push({ tipo: 'sistema', texto: n.texto, provisorio: !!n.provisorio }));
      (no.falas || []).filter(f => bate(f.quando)).forEach(f => eventos.push({ tipo: 'paciente', texto: f.texto, placeholder: !!f.placeholder }));
    }
    (no.info || []).forEach(p => eventos.push({ tipo: 'info', titulo: p.titulo, itens: p.itens.filter(i => bate(i.quando)), fontes: p.fontes || [] }));

    if (no.tipo === 'final') {
      guardaFontes(no.fontes);
      S.fim = id;
      return { id, no, eventos, final: true };
    }
    const opcoes = no.opcoes.filter(o => bate(o.requer));
    return { id, no, eventos, pergunta: { texto: no.pergunta, tipo: no.tipo_interacao || '', opcoes } };
  }

  // Aplica uma escolha e devolve as consequências.
  function escolher(opcao) {
    const no = caso.nos[S.noAtual];
    const eventos = [];
    const fala = /^[“"]/.test(opcao.rotulo);
    eventos.push({ tipo: 'eu', texto: fala ? opcao.rotulo.replace(/^[“"]|[”"]$/g, '') : opcao.rotulo, fala });
    Object.assign(S.flags, opcao.set || {});
    revela(opcao.revela, eventos);
    (opcao.respostas || []).forEach(r => eventos.push(r.quem === 'paciente'
      ? { tipo: 'paciente', texto: r.texto, placeholder: !!r.placeholder }
      : { tipo: 'sistema', texto: r.texto }));

    let devolutiva = null;
    if (!opcao.sem_feedback) {
      const fs = opcao.feedbacks || [];
      devolutiva = fs.find(f => f.quando && bate(f.quando)) || fs.find(f => !f.quando) || fs[0] || null;
      if (devolutiva) {
        guardaFontes(devolutiva.fontes);
        eventos.push({ tipo: 'devolutiva', ...devolutiva });
        S.hist.push({ etapa: S.etapa, no: S.noAtual, pergunta: no.pergunta, opcao: opcao.id, rotulo: eventos[0].texto, fala, tom: devolutiva.tom, titulo: devolutiva.titulo });
      }
    }
    return { eventos, proximo: destino(opcao.proximo), direto: !!opcao.sem_feedback };
  }

  // Troca de categoria mantendo o que já se sabe (ex.: ACS passa o caso à enfermeira).
  function continuarComo(cont) {
    S.hist.push({ etapa: S.etapa, no: S.noAtual, rotulo: `Caso passado para ${caso.perfis.find(p => p.id === cont.perfil)?.rotulo}`, tom: 'neutra', titulo: 'Troca de papel' });
    delete S.flags[`perfil_${S.perfil}`];
    S.perfil = cont.perfil;
    S.flags[`perfil_${cont.perfil}`] = true;
    S.fim = null;
    return entrar(cont.no);
  }

  function sintese() {
    const no = caso.nos[S.fim];
    const conta = t => S.hist.filter(h => h.tom === t).length;
    return {
      titulo: no.titulo,
      desfecho: no.desfecho,
      aprendizados: no.aprendizados,
      contagem: { adequada: conta('adequada'), parcial: conta('parcial'), rever: conta('rever') },
      decisoes: S.hist,
      referencias: [...S.fontes].map(f => ({ id: f, ...caso.referencias[f] })),
      continuar: no.continuar || null
    };
  }

  return { estado: S, perfil, entrar, escolher, continuarComo, sintese, inicio: () => entrar(perfil().inicio) };
}

// Checagem estrutural do caso (usada pelo validador e, em modo revisão, pela interface).
export function validarCaso(caso) {
  const erros = [], avisos = [];
  const nos = caso.nos || {};
  const ref = f => caso.referencias?.[f] || erros.push(`referência inexistente: ${f}`);
  (caso.perfis || []).forEach(p => nos[p.inicio] || erros.push(`perfil ${p.id}: início ${p.inicio} não existe`));
  for (const [id, no] of Object.entries(nos)) {
    (no.revela_ao_entrar || []).forEach(k => caso.ficha?.[k] || erros.push(`${id}: ficha.${k} não existe`));
    (no.fontes || []).forEach(ref);
    (no.info || []).forEach(p => (p.fontes || []).forEach(ref));
    if (no.tipo === 'final') {
      if (no.continuar && !nos[no.continuar.no]) erros.push(`${id}: continuar → ${no.continuar.no} não existe`);
      continue;
    }
    if (!no.opcoes?.length) erros.push(`${id}: nó sem opções e sem tipo final`);
    (no.opcoes || []).forEach(o => {
      const dests = Array.isArray(o.proximo) ? o.proximo.map(d => d.no) : [o.proximo];
      if (Array.isArray(o.proximo) && !o.proximo.some(d => !d.quando)) erros.push(`${id}/${o.id}: próximo em lista sem destino padrão`);
      dests.forEach(d => nos[d] || erros.push(`${id}/${o.id}: próximo ${d} não existe`));
      (o.revela || []).forEach(k => caso.ficha?.[k] || erros.push(`${id}/${o.id}: ficha.${k} não existe`));
      (o.feedbacks || []).forEach(f => (f.fontes || []).forEach(ref));
      if (!o.sem_feedback && !o.feedbacks?.length) avisos.push(`${id}/${o.id}: sem devolutiva`);
      if (o.feedbacks?.length && o.feedbacks.every(f => f.quando)) avisos.push(`${id}/${o.id}: nenhuma devolutiva padrão (sem "quando")`);
    });
    if ((no.opcoes || []).every(o => o.requer)) avisos.push(`${id}: todas as opções têm "requer"; confira se sempre sobra alguma`);
  }
  // nós alcançáveis a partir dos inícios
  const vistos = new Set(), fila = (caso.perfis || []).map(p => p.inicio);
  while (fila.length) {
    const id = fila.pop(); if (vistos.has(id) || !nos[id]) continue; vistos.add(id);
    (nos[id].opcoes || []).forEach(o => (Array.isArray(o.proximo) ? o.proximo.map(d => d.no) : [o.proximo]).forEach(d => fila.push(d)));
    if (nos[id].continuar) fila.push(nos[id].continuar.no);
  }
  Object.keys(nos).filter(id => !vistos.has(id)).forEach(id => avisos.push(`${id}: nó inalcançável`));
  return { erros, avisos, nos: Object.keys(nos).length, finais: Object.values(nos).filter(n => n.tipo === 'final').length };
}
