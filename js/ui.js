// Interface no estilo de app de mensagens. Uma conversa só, como um grupo do atendimento:
// Marilene (paciente simulada), Tutor digital e você. O conteúdo vem de casos/*.json; as regras, de motor.js.
import { criarJogo, validarCaso } from './motor.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const RAPIDO = new URLSearchParams(location.search).has('rapido'); // para testes automáticos
const espera = ms => new Promise(r => setTimeout(r, reduz || RAPIDO ? 0 : ms));
const celular = () => matchMedia('(max-width: 760px)').matches;
const STATUS = { provisorio: 'provisório', placeholder: 'a criar', validacao_obrigatoria: 'validar com especialistas', conflito_fontes: 'fontes divergem' };
const TOM = { adequada: 'Caminho adequado', parcial: 'Dá para avançar mais', rever: 'Vale rever', neutra: 'Nota' };
const ICO_TOM = {
  adequada: '<path d="M6 12.5l4 4 8-9"/>',
  parcial: '<path d="M12 6.5v7M12 17.3v.2"/>',
  rever: '<path d="M6.5 12a5.5 5.5 0 1 0 1.7-4M6.5 5v3.5H10"/>',
  neutra: '<circle cx="12" cy="12" r="2.5"/>'
};
const icoTom = t => `<svg viewBox="0 0 24 24">${ICO_TOM[t] || ICO_TOM.neutra}</svg>`;
const ICO = { fala: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4z"/></svg>', acao: '<svg viewBox="0 0 24 24"><path d="M5 12h12M13 7l5 5-5 5"/></svg>' };

// ---------- carregar caso ----------
let caso;
try {
  const indice = await (await fetch('casos/index.json')).json();
  caso = await (await fetch(`casos/${indice.casos[0].arquivo}`)).json();
} catch (e) {
  document.body.innerHTML = `<p style="padding:24px;font-family:sans-serif">Não foi possível carregar o caso. Abra o simulador por um servidor (veja o README): ${esc(e.message)}</p>`;
  throw e;
}
const PAC = caso.paciente.nome;

// ---------- avatares ----------
function avPaciente(t) {
  const a = caso.paciente.avatar;
  return `<svg class="av" width="${t}" height="${t}" viewBox="0 0 48 48" aria-hidden="true" style="stroke:none">
    <circle cx="24" cy="24" r="24" fill="#DFE5E7"/>
    <path d="M9 48c1-10 7-15 15-15s14 5 15 15z" fill="${a.roupa}"/>
    <rect x="20" y="25" width="8" height="9" rx="3" fill="${a.pele}"/>
    <path d="M12 23c0-10 5-15 12-15s12 5 12 15c0 4-1 7-2 9H14c-1-2-2-5-2-9z" fill="${a.cabelo}"/>
    <ellipse cx="24" cy="21" rx="8.5" ry="10" fill="${a.pele}"/>
    <path d="M15 18c3-5 13-7 18-1-4-1-11-2-18 1z" fill="${a.cabelo}"/></svg>`;
}
function avTutor(t) {
  return `<svg class="av" width="${t}" height="${t}" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="24" fill="#00A884" stroke="none"/>
    <path d="M10 20l14-7 14 7-14 7z" fill="#fff" stroke="none"/>
    <path d="M16 23.5v6c2.5 2.5 5 3.5 8 3.5s5.5-1 8-3.5v-6" stroke="#fff" stroke-width="2.2" fill="none"/>
    <path d="M38 20v8" stroke="#fff" stroke-width="2.2"/></svg>`;
}
const QUEM = {
  pac: { nome: PAC, av: avPaciente, cls: 'r-pac' },
  tut: { nome: 'Tutor digital', av: avTutor, cls: 'r-tut' }
};

// ---------- estado da interface ----------
const C = { nl: 0, prev: '', hora: '', minha: false, dig: null, resp: null, ultimoQuem: null };
let jogo = null, rev = false, aba = 'ficha', filtro = 'tudo', ger = 0, relogio = 8 * 60 + 12;
let aberta = true, recolhido = false, nDev = 0, ultimoEu = null;
const log = $('log');
const hora = () => `${String(Math.floor(relogio / 60) % 24).padStart(2, '0')}:${String(relogio % 60).padStart(2, '0')}`;
const passa = (m = 1) => { relogio += m; };

// ---------- lista ----------
function lista() {
  const q = $('buscar').value.trim().toLowerCase();
  const mostra = (!q || `${PAC} tutor digital atendimento`.toLowerCase().includes(q) || C.prev.toLowerCase().includes(q)) && (filtro === 'tudo' || C.nl > 0);
  const prev = C.dig ? `<span class="lc-prev dig">${esc(QUEM[C.dig].nome)} está digitando…</span>`
    : `<span class="lc-prev">${C.minha ? '<span class="tick">✓✓</span>' : ''}${esc(C.prev)}</span>`;
  $('conversas').innerHTML = mostra ? `
    <li><button class="linha-conv${aberta ? ' sel' : ''}" id="linhaMarilene">
      ${avPaciente(52)}
      <span class="lc-txt">
        <span class="lc-l1"><span class="lc-nome">${esc(PAC)}</span><span class="lc-hora${C.nl ? ' nl' : ''}">${esc(C.hora)}</span></span>
        <span class="lc-l2">${prev}${C.nl ? `<span class="lc-badge">${C.nl}</span>` : ''}</span>
      </span></button></li>` : `<li class="vz" style="padding:20px">Nenhuma conversa encontrada.</li>`;
  $('linhaMarilene')?.addEventListener('click', abrir);
  for (const id of ['naoLidas', 'bnBadge']) { $(id).textContent = C.nl; $(id).hidden = !C.nl; }
  $('fNaoLidas').textContent = C.nl || '';
}
$('buscar').oninput = lista;
document.querySelectorAll('.filtro').forEach(b => b.onclick = () => {
  filtro = b.dataset.f;
  document.querySelectorAll('.filtro').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
  lista();
});

function abrir() {
  aberta = true; C.nl = 0;
  $('app').classList.add('em-chat');
  cabecalho(); respostas(); lista();
  log.scrollTop = log.scrollHeight;
}
function fecharConversa() { aberta = false; $('app').classList.remove('em-chat'); lista(); }
$('voltar').onclick = fecharConversa;
$('railConversas').onclick = abrir;
$('bnConversas').onclick = () => {};

function cabecalho() {
  $('chAvatar').innerHTML = avPaciente(40);
  $('chNome').textContent = PAC;
  const sub = $('chSub');
  if (C.dig) { sub.textContent = `${QUEM[C.dig].nome} está digitando…`; sub.className = 'dig'; }
  else {
    sub.className = '';
    sub.textContent = jogo ? `Etapa ${jogo.estado.etapa} de ${caso.etapas.length} · ${caso.etapas[jogo.estado.etapa - 1]}` : `${PAC}, Tutor digital, você`;
  }
  $('etapas').innerHTML = caso.etapas.map((_, i) => `<i class="${jogo ? (i + 1 < jogo.estado.etapa ? 'feita' : i + 1 === jogo.estado.etapa ? 'agora' : '') : ''}"></i>`).join('');
  const n = jogo?.estado.ficha.length || 0;
  $('nFicha').textContent = n; $('nFicha').hidden = !n;
}

// ---------- mensagens ----------
function poe(html, prevTexto, quem) {
  log.insertAdjacentHTML('beforeend', html);
  const el = log.lastElementChild;
  if (prevTexto !== undefined) {
    C.prev = (quem === 'tut' ? 'Tutor digital: ' : quem === 'pac' ? `${PAC}: ` : '') + prevTexto;
    C.hora = hora(); C.minha = quem === 'eu';
    if (!aberta && quem !== 'eu' && quem !== 'sis') C.nl++;
  }
  log.scrollTop = log.scrollHeight;
  lista();
  return el;
}
const data = t => { C.ultimoQuem = null; poe(`<div class="data">${esc(t)}</div>`); };
const sistema = (t, tag) => { C.ultimoQuem = null; poe(`<div class="sis">${esc(t)}${tag ? `<span class="tag">${esc(tag)}</span>` : ''}</div>`, t, 'sis'); };
const meta = quem => `<span class="meta">${hora()}${quem === 'eu' ? '<span class="tick">✓✓</span>' : ''}</span>`;

// balão de quem entra no grupo (paciente ou tutor), com avatar e nome na primeira mensagem da sequência
function balaoEnt(quem, corpo, prev, extra = '') {
  const q = QUEM[quem], prim = C.ultimoQuem !== quem; C.ultimoQuem = quem;
  const lin = poe(`<div class="lin${prim ? ' prim' : ''}"><span class="av-col">${prim ? q.av(30) : ''}</span>
    <div class="bal ent ${extra}">${prim ? `<span class="remet ${q.cls}">${esc(q.nome)}</span>` : ''}${corpo}${meta(quem)}</div></div>`, prev, quem);
  return lin.querySelector('.bal');
}
function balaoEu(corpo, prev, extra = '') {
  const prim = C.ultimoQuem !== 'eu'; C.ultimoQuem = 'eu';
  return poe(`<div class="bal sai${prim ? ' prim' : ''} ${extra}">${corpo}${meta('eu')}</div>`, prev, 'eu');
}
async function digita(quem, ms, g) {
  C.dig = quem; cabecalho(); lista();
  const prim = C.ultimoQuem !== quem;
  const d = poe(`<div class="lin${prim ? ' prim' : ''}"><span class="av-col">${prim ? QUEM[quem].av(30) : ''}</span><div class="digitando" aria-label="${esc(QUEM[quem].nome)} está digitando"><i></i><i></i><i></i></div></div>`);
  await espera(ms);
  d.remove(); C.dig = null;
  if (g === ger) { cabecalho(); lista(); }
  return g === ger;
}
async function falaPaciente(t, ph, g) {
  if (!await digita('pac', 450 + Math.min(t.length * 14, 1100), g)) return null;
  return balaoEnt('pac', `<span class="txt">${esc(t)}</span>`, t, ph ? 'ph' : '');
}
async function falaTutor(html, prev, g, ms = 700, extra = '') {
  if (!await digita('tut', ms, g)) return null;
  return balaoEnt('tut', html, prev, extra);
}
function fontes(fs) {
  fs = (fs || []).filter(f => caso.referencias[f]);
  return fs.length ? `<div class="src">Base: ${fs.map(f => `<a href="${esc(caso.referencias[f].url)}" target="_blank" rel="noopener">${esc(caso.referencias[f].titulo)}</a>`).join(' · ')}</div>` : '';
}

// ---------- respostas rápidas ----------
function definirResp(r) { C.resp = r; recolhido = false; respostas(); }
function respostas() {
  const box = $('respostas'), r = C.resp, campo = $('campo');
  campo.classList.remove('chama');
  if (!r) { box.innerHTML = ''; campo.textContent = jogo && !jogo.estado.fim ? 'Aguarde…' : 'Mensagem'; return; }
  if (recolhido) {
    box.innerHTML = '';
    campo.textContent = `Ver ${r.opcoes.length} opções de resposta`; campo.classList.add('chama');
    return;
  }
  campo.textContent = 'Escolha uma resposta acima';
  box.innerHTML = `<div class="rq"><span class="rq-t">${r.titulo ? `<b>${esc(r.titulo)}</b>` : ''}${r.tipo ? esc(r.tipo) : ''}</span><button class="recolher" id="recolher">Ver conversa</button></div>
    <div class="ops">${r.opcoes.map((o, i) => `<button class="op" data-i="${i}">${o.fala ? ICO.fala : ICO.acao}<span>${rev && o.id ? `<span class="oid">${esc(o.id)}</span>` : ''}${esc(o.rotulo)}</span></button>`).join('')}</div>`;
  box.scrollTop = 0;
  requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; });
  $('recolher').onclick = () => { recolhido = true; respostas(); };
  box.querySelectorAll('.op').forEach(b => b.onclick = () => { const o = r.opcoes[+b.dataset.i]; C.resp = null; respostas(); o.acao(); });
}
$('campo').onclick = () => { if (C.resp && recolhido) { recolhido = false; respostas(); } };

// ---------- fluxo ----------
function limpar() { ++ger; log.innerHTML = ''; C.ultimoQuem = null; C.resp = null; C.dig = null; nDev = 0; jogo = null; respostas(); cabecalho(); dados(); }

async function boasVindas() {
  const g = ++ger;
  data('Hoje');
  sistema('Ambiente de formação. Situações fictícias, com conteúdo em rascunho para validação da equipe clínica.');
  if (!await falaTutor(`<span class="txt">Olá! Sou o Tutor digital da formação em saúde mental na APS. Vou acompanhar este atendimento com você.</span>`, 'Olá! Sou o Tutor digital…', g, 500)) return;
  if (!await falaTutor(`<span class="txt">Você vai atender ${esc(PAC)}, ${caso.paciente.idade} anos. ${esc(caso.paciente.descricao_curta)}. Leva de ${esc(caso.duracao_estimada)}.\n\nDepois de cada escolha sua, eu comento aqui mesmo: o que a decisão mostra e outros caminhos possíveis.</span>`, 'Depois de cada escolha, eu comento aqui mesmo', g)) return;
  pedirPerfil(g);
}
async function pedirPerfil(g) {
  if (!await falaTutor(`<span class="txt">Em qual categoria você vai atender?</span>`, 'Em qual categoria você vai atender?', g, 500)) return;
  definirResp({ titulo: 'Escolha sua categoria', opcoes: caso.perfis.map(p => ({ id: p.id, rotulo: `${p.rotulo}: ${p.descricao}`, fala: true, acao: () => comecar(p.id) })) });
}

async function comecar(perfilId, refazendo) {
  const g = ++ger;
  const p = caso.perfis.find(x => x.id === perfilId);
  passa();
  balaoEu(`<span class="txt">${esc(refazendo ? `Quero refazer como ${p.rotulo}` : p.rotulo)}</span>`, p.rotulo);
  jogo = criarJogo(caso, perfilId);
  cabecalho(); dados();
  if (!await falaTutor(`<span class="txt">Combinado: você atende como <b>${esc(p.rotulo)}</b>. Vamos começar.</span>`, `Combinado: você atende como ${p.rotulo}`, g, 500)) return;
  await espera(300); if (g !== ger) return;
  data('Início do atendimento');
  rodar(jogo.inicio(), g);
}

async function eventos(lista, g) {
  for (const ev of lista) {
    if (g !== ger) return false;
    if (ev.tipo === 'cenario') data(ev.texto);
    else if (ev.tipo === 'status') { if (STATUS[ev.status]) sistema('Trecho em construção', STATUS[ev.status]); }
    else if (ev.tipo === 'sistema') { await espera(300); sistema(ev.texto, ev.provisorio ? 'provisório' : ''); }
    else if (ev.tipo === 'paciente') { if (!await falaPaciente(ev.texto, ev.placeholder, g)) return false; }
    else if (ev.tipo === 'info') { C.ultimoQuem = null; poe(`<div class="info"><h4>${esc(ev.titulo)}</h4><ul>${ev.itens.map(i => `<li class="${i.alerta ? 'al' : ''}">${esc(i.texto)}</li>`).join('')}</ul></div>`); }
    else if (ev.tipo === 'eu') { passa(1 + (relogio % 3)); ultimoEu = balaoEu(ev.fala ? `<span class="txt">${esc(ev.texto)}</span>` : `<span class="txt"><span class="rot">Ação</span>${esc(ev.texto)}</span>`, ev.texto, ev.fala ? '' : 'acao'); }
    else if (ev.tipo === 'revelou') { cabecalho(); dados(); }
  }
  return true;
}

async function rodar(r, g) {
  if (rev) sistema(`nó: ${r.id}${r.no.status ? ' · ' + r.no.status : ''}`);
  cabecalho();
  if (!await eventos(r.eventos, g)) return;
  cabecalho(); dados();
  if (r.final) return fim(g);
  definirResp({
    titulo: r.pergunta.texto, tipo: r.pergunta.tipo,
    opcoes: r.pergunta.opcoes.map(o => ({ id: rev ? `${o.id} → ${o.proximo}${o.status ? ' · ' + o.status : ''}` : '', rotulo: o.rotulo.replace(/^[“"]|[”"]$/g, ''), fala: /^[“"]/.test(o.rotulo), acao: () => escolher(o) }))
  });
}

async function escolher(o) {
  const g = ger;
  const r = jogo.escolher(o);
  const dev = r.eventos.find(e => e.tipo === 'devolutiva');
  const resto = r.eventos.filter(e => e.tipo !== 'devolutiva');
  if (!await eventos(resto, g)) return;
  if (dev && !await devolutiva(dev, resto[0], g, ultimoEu)) return;
  await espera(dev ? 600 : 200);
  if (g !== ger) return;
  rodar(jogo.entrar(r.proximo), g);
}

async function devolutiva(f, decisao, g, elEu) {
  const extras = [
    f.considerar ? `<p><span class="k">Para considerar: </span>${esc(f.considerar)}</p>` : '',
    f.alternativa ? `<p><span class="k">Outra possibilidade: </span>${esc(f.alternativa)}</p>` : '',
    f.placeholder ? `<p class="pend">Pendente de validação. ${esc(f.placeholder.replace(/^\[|\]$/g, ''))}</p>` : ''
  ].join('');
  const html = `<div class="dv">
    <div class="cita"><b>Você</b><span>${esc(decisao.texto)}</span></div>
    <div class="tom">${icoTom(f.tom)}${esc(TOM[f.tom] || '')}</div>
    <h5>${esc(f.titulo)}</h5><p>${esc(f.texto)}</p>${extras}${fontes(f.fontes)}</div>`;
  const bal = await falaTutor(html, `${TOM[f.tom]}: ${f.titulo}`, g, 900, `dvb t-${esc(f.tom)}`);
  if (!bal) return false;
  const id = `dv-${++nDev}`; bal.id = id;
  // reação colorida na mensagem escolhida, como uma reação do app
  if (elEu) {
    elEu.classList.add('com-reacao');
    elEu.insertAdjacentHTML('beforeend', `<button class="reacao r-${esc(f.tom)}" aria-label="Ver comentário do Tutor: ${esc(TOM[f.tom])}" title="${esc(TOM[f.tom])}">${icoTom(f.tom)}</button>`);
    elEu.querySelector('.reacao').onclick = () => { bal.scrollIntoView({ block: 'center', behavior: reduz ? 'auto' : 'smooth' }); bal.classList.remove('destaque'); void bal.offsetWidth; bal.classList.add('destaque'); };
  }
  dados();
  return true;
}

async function fim(g) {
  const s = jogo.sintese();
  data('Desfecho');
  for (const d of s.desfecho) { await espera(400); if (g !== ger) return; sistema(d); }
  const html = `<div class="dv sint">
    <div class="tom t-neutra">${icoTom('neutra')}Síntese do caso</div>
    <h5>${esc(s.titulo)}</h5>
    <div class="cont"><span class="c-ok">${s.contagem.adequada} adequadas</span><span class="c-meio">${s.contagem.parcial} para avançar</span><span class="c-rev">${s.contagem.rever} para rever</span></div>
    <p class="k">O que levar deste caminho</p>
    <ul>${s.aprendizados.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
    <details><summary>Suas decisões (${s.decisoes.length})</summary>${s.decisoes.map(d => `<div class="dec"><i style="background:var(--${({ adequada: 'ok', parcial: 'meio', rever: 'rev' })[d.tom] || 'neu'})"></i><span>${esc(d.rotulo)}<br><small style="color:var(--tx2)">${esc(d.titulo)}</small></span></div>`).join('')}</details>
    <details><summary>Referências da formação (${s.referencias.length})</summary>${fontes(s.referencias.map(x => x.id))}</details>
  </div>`;
  if (!await falaTutor(html, `Síntese: ${s.titulo}`, g, 1000, 'dvb t-neutra')) return;
  if (!await falaTutor(`<span class="txt">Cada escolha muda o rumo do caso. Quer tentar outro caminho?</span>`, 'Quer tentar outro caminho?', g, 500)) return;
  const ops = [];
  if (s.continuar) ops.push({ rotulo: s.continuar.rotulo, acao: () => continuar(s.continuar) });
  ops.push({ rotulo: `Refazer como ${jogo.perfil().rotulo}`, acao: () => refazer() });
  ops.push({ rotulo: 'Escolher outra categoria', acao: () => outraCategoria() });
  definirResp({ titulo: 'E agora?', opcoes: ops.map(o => ({ ...o, fala: true })) });
}

async function continuar(c) {
  const g = ++ger;
  passa();
  balaoEu(`<span class="txt">${esc(c.rotulo)}</span>`, c.rotulo);
  const r = jogo.continuarComo(c);
  const p = jogo.perfil();
  if (!await falaTutor(`<span class="txt">Agora você é <b>${esc(p.rotulo)}</b> e recebe o caso com o que já foi observado.</span>`, `Agora você é ${p.rotulo}`, g, 500)) return;
  data(`Agora você atende como ${p.rotulo}`);
  rodar(r, g);
}
function refazer() {
  const p = jogo?.estado.perfil;
  limpar(); data('Hoje');
  if (p) comecar(p, true); else boasVindas();
}
async function outraCategoria() {
  limpar(); data('Hoje');
  const g = ger;
  if (!await falaTutor(`<span class="txt">Vamos de novo, agora em outra categoria.</span>`, 'Vamos de novo', g, 400)) return;
  pedirPerfil(g);
}

// ---------- menu ⋮ ----------
const menu = $('menu');
$('btnMenu').onclick = e => {
  e.stopPropagation();
  if (!menu.hidden) return fecharMenu();
  const r = $('btnMenu').getBoundingClientRect();
  menu.style.top = `${r.bottom + 4}px`; menu.style.left = `${Math.max(8, r.right - 230)}px`; menu.style.right = 'auto';
  menu.hidden = false; $('btnMenu').setAttribute('aria-expanded', 'true');
  menu.querySelector('button').focus();
};
function fecharMenu() { menu.hidden = true; $('btnMenu').setAttribute('aria-expanded', 'false'); }
document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) fecharMenu(); });
menu.querySelectorAll('button').forEach(b => b.onclick = () => {
  fecharMenu();
  ({ dados: abrirDados, reiniciar: refazer, categoria: outraCategoria, tema: trocarTema, sobre: abrirSobre })[b.dataset.m]();
});

// ---------- painel de dados ----------
function dados() {
  if ($('dados').hidden) return;
  const p = jogo?.perfil();
  $('dPerfil').innerHTML = `${avPaciente(120)}<b>${esc(PAC)}, ${caso.paciente.idade}</b><span>${esc(caso.paciente.descricao_curta)}</span>
    <div class="membros">
      <div class="membro">${avPaciente(40)}<span>${esc(PAC)}<small>Paciente simulada</small></span></div>
      <div class="membro">${avTutor(40)}<span>Tutor digital<small>Comenta cada escolha</small></span></div>
      <div class="membro"><svg class="av" width="40" height="40" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="#DFE5E7" stroke="none"/><circle cx="24" cy="19" r="7" fill="#AEBAC1" stroke="none"/><path d="M11 40c2-8 7-11 13-11s11 3 13 11z" fill="#AEBAC1" stroke="none"/></svg><span>Você<small>${p ? esc(p.rotulo) : 'Categoria ainda não escolhida'}</small></span></div>
    </div>`;
  document.querySelectorAll('.daba').forEach(b => b.setAttribute('aria-selected', b.dataset.a === aba));
  const S = jogo?.estado;
  let h = '';
  if (aba === 'ficha') h = S?.ficha.length ? S.ficha.map(k => { const f = caso.ficha[k]; return `<div class="fi"><b>${esc(f.rotulo)}</b>${esc(f.texto)}${f.status ? `<div class="pv">${esc(f.nota || STATUS[f.status])}</div>` : ''}</div>`; }).join('') : `<p class="vz">O que você descobrir na conversa aparece aqui.</p>`;
  else if (aba === 'decisoes') h = S?.hist.length ? S.hist.map(d => `<div class="fi"><b>Etapa ${d.etapa} · ${esc(TOM[d.tom])}</b>${esc(d.rotulo)}<div style="color:var(--tx2);font-size:13px">${esc(d.titulo)}</div></div>`).join('') : `<p class="vz">Suas escolhas aparecem aqui.</p>`;
  else h = Object.keys(caso.referencias).map(f => `<div class="fi"><a href="${esc(caso.referencias[f].url)}" target="_blank" rel="noopener">${esc(caso.referencias[f].titulo)}</a></div>`).join('');
  $('dConteudo').innerHTML = h;
  if (rev) {
    const v = validarCaso(caso);
    $('dValidacao').innerHTML = `<div class="valid"><b>Checagem do caso</b>: ${v.nos} nós, ${v.finais} desfechos, ${v.erros.length} erros, ${v.avisos.length} avisos.
      ${v.erros.length ? `<ul class="e">${v.erros.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
      ${v.avisos.length ? `<ul>${v.avisos.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}</div>`;
  } else $('dValidacao').innerHTML = '';
}
function abrirDados() { $('dados').hidden = false; $('app').classList.add('com-dados'); dados(); }
$('abrirDados').onclick = abrirDados;
$('btnFicha').onclick = () => { aba = 'ficha'; abrirDados(); };
$('railFicha').onclick = abrirDados;
$('bnDados').onclick = abrirDados;
$('fecharDados').onclick = () => { $('dados').hidden = true; $('app').classList.remove('com-dados'); };
document.querySelectorAll('.daba').forEach(b => b.onclick = () => { aba = b.dataset.a; dados(); });
$('modoRev').onchange = e => { rev = e.target.checked; dados(); respostas(); if (jogo) sistema(rev ? 'Modo revisão ativado' : 'Modo revisão desativado'); };

// ---------- sobre, tema, teclado ----------
function abrirSobre() { $('sobre').hidden = false; $('fecharSobre').focus(); }
$('menuLista').onclick = abrirSobre;
$('bnSobre').onclick = abrirSobre;
$('fecharSobre').onclick = () => $('sobre').hidden = true;
function trocarTema() {
  const r = document.documentElement;
  const escuro = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  r.dataset.theme = escuro ? 'light' : 'dark';
  try { localStorage.setItem('tema', r.dataset.theme); } catch {}
}
$('railTema').onclick = trocarTema;
try { const t = localStorage.getItem('tema'); if (t) document.documentElement.dataset.theme = t; } catch {}
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!menu.hidden) fecharMenu();
  else if (!$('sobre').hidden) $('sobre').hidden = true;
  else if (!$('dados').hidden) $('fecharDados').click();
  else if (celular() && aberta) fecharConversa();
});

// ---------- início: abre direto na conversa ----------
cabecalho(); lista();
boasVindas();
