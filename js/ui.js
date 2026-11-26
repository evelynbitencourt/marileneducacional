// Interface no estilo de app de mensagens: duas conversas (paciente simulada e Tutor digital).
// O conteúdo vem de casos/*.json; as regras ficam em motor.js.
import { criarJogo, validarCaso } from './motor.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const RAPIDO = new URLSearchParams(location.search).has('rapido'); // para testes automáticos
const espera = ms => new Promise(r => setTimeout(r, reduz || RAPIDO ? 0 : ms));
const STATUS = { provisorio: 'provisório', placeholder: 'a criar', validacao_obrigatoria: 'validar com especialistas', conflito_fontes: 'fontes divergem' };
const TOM = { adequada: 'Caminho adequado', parcial: 'Dá para avançar mais', rever: 'Vale rever', neutra: 'Nota' };
const ICO = {
  fala: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4z"/></svg>',
  acao: '<svg viewBox="0 0 24 24"><path d="M5 12h12M13 7l5 5-5 5"/></svg>'
};

// ---------- carregar caso ----------
let caso;
try {
  const indice = await (await fetch('casos/index.json')).json();
  caso = await (await fetch(`casos/${indice.casos[0].arquivo}`)).json();
} catch (e) {
  document.body.innerHTML = `<p style="padding:24px;font-family:sans-serif">Não foi possível carregar o caso. Abra o simulador por um servidor (veja o README): ${esc(e.message)}</p>`;
  throw e;
}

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

// ---------- estado da interface ----------
const conv = {
  paciente: { id: 'paciente', nome: caso.paciente.nome, av: avPaciente, log: null, nl: 0, prev: '', hora: '', minha: false, dig: false, resp: null, ultimoQuem: null },
  tutor: { id: 'tutor', nome: 'Tutor digital', av: avTutor, log: null, nl: 0, prev: '', hora: '', minha: false, dig: false, resp: null, ultimoQuem: null }
};
let ativa = null, jogo = null, rev = false, aba = 'ficha', filtro = 'tudo', ger = 0, relogio = 8 * 60 + 12, toastT;

const hora = () => `${String(Math.floor(relogio / 60) % 24).padStart(2, '0')}:${String(relogio % 60).padStart(2, '0')}`;
const passa = (m = 1) => { relogio += m; };

for (const c of Object.values(conv)) {
  c.log = document.createElement('div');
  c.log.className = 'log'; c.log.hidden = true; c.log.setAttribute('aria-live', 'polite');
  $('logs').appendChild(c.log);
}

// ---------- lista de conversas ----------
function lista() {
  const q = $('buscar').value.trim().toLowerCase();
  const itens = [conv.tutor, conv.paciente].filter(c => (!q || c.nome.toLowerCase().includes(q) || c.prev.toLowerCase().includes(q)) && (filtro === 'tudo' || c.nl > 0));
  $('conversas').innerHTML = itens.map(c => `
    <li><button class="linha-conv${ativa === c.id ? ' sel' : ''}" data-c="${c.id}">
      ${c.av(49)}
      <span class="lc-txt">
        <span class="lc-l1"><span class="lc-nome">${esc(c.nome)}</span><span class="lc-hora${c.nl ? ' nl' : ''}">${esc(c.hora)}</span></span>
        <span class="lc-l2">${c.dig ? `<span class="lc-prev dig">digitando…</span>` : `<span class="lc-prev">${c.minha ? '<span class="tick">✓✓</span>' : ''}${esc(c.prev)}</span>`}${c.nl ? `<span class="lc-badge">${c.nl}</span>` : ''}</span>
      </span></button></li>`).join('') || `<li class="vz" style="padding:20px">Nenhuma conversa encontrada.</li>`;
  $('conversas').querySelectorAll('.linha-conv').forEach(b => b.onclick = () => abrir(b.dataset.c));
  const total = conv.tutor.nl + conv.paciente.nl;
  $('naoLidas').textContent = total; $('naoLidas').hidden = !total;
  $('fNaoLidas').textContent = total || '';
}
$('buscar').oninput = lista;
document.querySelectorAll('.filtro').forEach(b => b.onclick = () => {
  filtro = b.dataset.f;
  document.querySelectorAll('.filtro').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
  lista();
});

// ---------- abrir conversa ----------
function abrir(id) {
  ativa = id;
  const c = conv[id];
  c.nl = 0;
  $('vazia').hidden = true; $('chat').hidden = false;
  $('app').classList.add('em-chat');
  Object.values(conv).forEach(x => x.log.hidden = x.id !== id);
  $('chAvatar').innerHTML = c.av(40);
  $('chNome').textContent = c.nome;
  $('etapas').hidden = id !== 'paciente';
  $('btnFicha').hidden = id !== 'paciente';
  cabecalho(); respostas(); lista();
  c.log.scrollTop = c.log.scrollHeight;
  if (id === 'tutor') $('toast').hidden = true;
}
function cabecalho() {
  if (!ativa) return;
  const c = conv[ativa], sub = $('chSub');
  if (c.dig) { sub.textContent = 'digitando…'; sub.className = 'dig'; }
  else if (ativa === 'paciente') {
    sub.className = '';
    sub.textContent = jogo ? `${caso.paciente.idade} anos · Etapa ${jogo.estado.etapa} de ${caso.etapas.length}: ${caso.etapas[jogo.estado.etapa - 1]}` : `${caso.paciente.idade} anos · paciente simulada`;
  } else { sub.className = ''; sub.textContent = jogo ? `Acompanhando você como ${jogo.perfil().rotulo}` : 'Formação em saúde mental na APS'; }
  if (jogo) $('etapas').innerHTML = caso.etapas.map((_, i) => `<i class="${i + 1 < jogo.estado.etapa ? 'feita' : i + 1 === jogo.estado.etapa ? 'agora' : ''}"></i>`).join('');
  else $('etapas').innerHTML = caso.etapas.map(() => '<i></i>').join('');
  const n = jogo?.estado.ficha.length || 0;
  $('nFicha').textContent = n; $('nFicha').hidden = !n;
}
$('voltar').onclick = () => { $('app').classList.remove('em-chat'); ativa = null; lista(); };

// ---------- mensagens ----------
function poe(c, html, prevTexto, quem) {
  c.log.insertAdjacentHTML('beforeend', html);
  const el = c.log.lastElementChild;
  if (prevTexto !== undefined) {
    c.prev = prevTexto; c.hora = hora(); c.minha = quem === 'eu';
    if (ativa !== c.id && quem !== 'eu' && quem !== 'sis') c.nl++;
  }
  c.log.scrollTop = c.log.scrollHeight;
  lista();
  return el;
}
const data = (c, t) => { c.ultimoQuem = null; poe(c, `<div class="data">${esc(t)}</div>`); };
const sistema = (c, t, tag) => { c.ultimoQuem = null; poe(c, `<div class="sis">${esc(t)}${tag ? `<span class="tag">${esc(tag)}</span>` : ''}</div>`, t, 'sis'); };
function balao(c, quem, corpo, prev, extra = '') {
  const prim = c.ultimoQuem !== quem; c.ultimoQuem = quem;
  const lado = quem === 'eu' ? 'sai' : 'ent';
  const meta = `<span class="meta">${hora()}${quem === 'eu' ? '<span class="tick">✓✓</span>' : ''}</span>`;
  return poe(c, `<div class="bal ${lado}${prim ? ' prim' : ''} ${extra}">${corpo}${meta}</div>`, prev, quem);
}
async function digita(c, ms, g) {
  c.dig = true; cabecalho(); lista();
  const d = poe(c, `<div class="digitando" aria-label="${esc(c.nome)} está digitando"><i></i><i></i><i></i></div>`);
  await espera(ms);
  d.remove(); c.dig = false; c.ultimoQuem = c.ultimoQuem === 'ele' ? 'ele' : null;
  if (g === ger) { cabecalho(); lista(); }
  return g === ger;
}
async function falaPaciente(t, ph, g) {
  if (!await digita(conv.paciente, 450 + Math.min(t.length * 14, 1100), g)) return false;
  balao(conv.paciente, 'ele', `<span class="txt">${esc(t)}</span>`, t, ph ? 'ph' : '');
  return true;
}
async function falaTutor(html, prev, g, ms = 700) {
  if (!await digita(conv.tutor, ms, g)) return false;
  balao(conv.tutor, 'ele', html, prev);
  return true;
}

function fontes(fs) {
  fs = (fs || []).filter(f => caso.referencias[f]);
  return fs.length ? `<div class="src">Base: ${fs.map(f => `<a href="${esc(caso.referencias[f].url)}" target="_blank" rel="noopener">${esc(caso.referencias[f].titulo)}</a>`).join(' · ')}</div>` : '';
}

function toast(titulo, texto) {
  if (ativa === 'tutor') return;
  const t = $('toast');
  t.innerHTML = `${avTutor(40)}<span class="tt"><b>${esc(titulo)}</b><span>${esc(texto)}</span></span>`;
  t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, reduz ? 8000 : 6000);
}
$('toast').onclick = () => { $('toast').hidden = true; abrir('tutor'); };

// ---------- respostas rápidas ----------
function definirResp(c, r) { c.resp = r; if (ativa === c.id) respostas(); }
function respostas() {
  const box = $('respostas'), c = conv[ativa];
  const r = c?.resp;
  if (!r) {
    box.innerHTML = '';
    $('campo').textContent = ativa === 'paciente' && !jogo ? 'Escolha sua categoria na conversa com o Tutor digital' : ativa === 'tutor' && jogo && !jogo.estado.fim ? 'As devolutivas chegam aqui a cada escolha' : 'Aguarde…';
    return;
  }
  $('campo').textContent = 'Escolha uma resposta acima';
  box.innerHTML = `${r.titulo ? `<div class="rq"><b>${esc(r.titulo)}</b>${r.tipo ? `<span>${esc(r.tipo)}</span>` : ''}</div>` : ''}
    <div class="ops">${r.opcoes.map((o, i) => `<button class="op${o.cta ? ' cta' : ''}" data-i="${i}">${o.cta ? '' : (o.fala ? ICO.fala : ICO.acao)}<span>${rev && o.id ? `<span class="oid">${esc(o.id)}</span>` : ''}${esc(o.rotulo)}</span></button>`).join('')}</div>`;
  box.scrollTop = 0;
  requestAnimationFrame(() => { c.log.scrollTop = c.log.scrollHeight; });
  box.querySelectorAll('.op').forEach(b => b.onclick = () => { const o = r.opcoes[+b.dataset.i]; c.resp = null; respostas(); o.acao(); });
}

// ---------- fluxo ----------
async function boasVindas() {
  const g = ++ger;
  data(conv.tutor, 'Hoje');
  sistema(conv.tutor, 'Ambiente de formação. Situações fictícias, com conteúdo em rascunho para validação da equipe clínica.');
  if (!await falaTutor(`<span class="txt">Olá! Sou o Tutor digital da formação em saúde mental na APS.</span>`, 'Olá! Sou o Tutor digital…', g, 500)) return;
  if (!await falaTutor(`<span class="txt">Você vai atender ${esc(caso.paciente.nome)}, ${caso.paciente.idade} anos. ${esc(caso.paciente.descricao_curta)}. Leva de ${esc(caso.duracao_estimada)}.\n\nA cada escolha na conversa com ela, eu te mando aqui o que a decisão mostra e outros caminhos possíveis.</span>`, 'A cada escolha, eu te mando a devolutiva', g)) return;
  pedirPerfil(g);
  data(conv.paciente, 'Hoje');
  sistema(conv.paciente, 'Para começar, escolha sua categoria na conversa com o Tutor digital.');
}
async function pedirPerfil(g) {
  if (!await falaTutor(`<span class="txt">Em qual categoria você vai atender?</span>`, 'Em qual categoria você vai atender?', g, 500)) return;
  definirResp(conv.tutor, {
    titulo: 'Escolha sua categoria', opcoes: caso.perfis.map(p => ({ id: p.id, rotulo: `${p.rotulo}: ${p.descricao}`, fala: true, acao: () => comecar(p.id) }))
  });
}

async function comecar(perfilId, reinicio) {
  const g = ++ger;
  const p = caso.perfis.find(x => x.id === perfilId);
  passa();
  balao(conv.tutor, 'eu', `<span class="txt">${esc(reinicio ? `Quero refazer como ${p.rotulo}` : p.rotulo)}</span>`, p.rotulo);
  jogo = criarJogo(caso, perfilId);
  conv.paciente.log.innerHTML = ''; conv.paciente.ultimoQuem = null; conv.paciente.resp = null; conv.paciente.nl = 0;
  data(conv.paciente, 'Hoje');
  sistema(conv.paciente, `Você está atendendo como ${p.rotulo}. ${caso.aviso_status}`);
  if (!await falaTutor(`<span class="txt">Combinado: você atende como <b>${esc(p.rotulo)}</b>. Abra a conversa com ${esc(caso.paciente.nome)}. Bom atendimento!</span>`, `Combinado: você atende como ${p.rotulo}`, g, 500)) return;
  definirResp(conv.tutor, null);
  await espera(500);
  if (g !== ger) return;
  abrir('paciente');
  rodar(jogo.inicio(), g);
}

async function eventos(lista, g) {
  const P = conv.paciente;
  for (const ev of lista) {
    if (g !== ger) return false;
    if (ev.tipo === 'cenario') data(P, ev.texto);
    else if (ev.tipo === 'status') { if (STATUS[ev.status]) sistema(P, 'Trecho em construção', STATUS[ev.status]); }
    else if (ev.tipo === 'sistema') { await espera(300); sistema(P, ev.texto, ev.provisorio ? 'provisório' : ''); }
    else if (ev.tipo === 'paciente') { if (!await falaPaciente(ev.texto, ev.placeholder, g)) return false; }
    else if (ev.tipo === 'info') { P.ultimoQuem = null; poe(P, `<div class="info"><h4>${esc(ev.titulo)}</h4><ul>${ev.itens.map(i => `<li class="${i.alerta ? 'al' : ''}">${esc(i.texto)}</li>`).join('')}</ul></div>`); }
    else if (ev.tipo === 'eu') { passa(1 + (relogio % 3)); P.ultimoEu = balao(P, 'eu', ev.fala ? `<span class="txt">${esc(ev.texto)}</span>` : `<span class="txt"><span class="rot">Ação</span>${esc(ev.texto)}</span>`, ev.texto, ev.fala ? '' : 'acao'); }
    else if (ev.tipo === 'revelou') { cabecalho(); dados(); }
  }
  return true;
}

async function rodar(r, g) {
  if (rev) sistema(conv.paciente, `nó: ${r.id}${r.no.status ? ' · ' + r.no.status : ''}`);
  cabecalho();
  if (!await eventos(r.eventos, g)) return;
  cabecalho(); dados();
  if (r.final) return fim(g);
  definirResp(conv.paciente, {
    titulo: r.pergunta.texto, tipo: r.pergunta.tipo,
    opcoes: r.pergunta.opcoes.map(o => ({ id: rev ? `${o.id} → ${o.proximo}${o.status ? ' · ' + o.status : ''}` : '', rotulo: o.rotulo.replace(/^[“"]|[”"]$/g, ''), fala: /^[“"]/.test(o.rotulo), acao: () => escolher(o) }))
  });
}

async function escolher(o) {
  const g = ger;
  const r = jogo.escolher(o);
  const dev = r.eventos.find(e => e.tipo === 'devolutiva');
  const resto = r.eventos.filter(e => e.tipo !== 'devolutiva');
  const decisao = resto[0];
  if (!await eventos(resto, g)) return;
  if (dev && !await devolutiva(dev, decisao, g, conv.paciente.ultimoEu)) return;
  await espera(dev ? 700 : 200);
  if (g !== ger) return;
  rodar(jogo.entrar(r.proximo), g);
}

const ICO_TOM = {
  adequada: '<path d="M6 12.5l4 4 8-9"/>',
  parcial: '<path d="M12 6.5v7M12 17.3v.2"/>',
  rever: '<path d="M6.5 12a5.5 5.5 0 1 0 1.7-4M6.5 5v3.5H10"/>',
  neutra: '<circle cx="12" cy="12" r="2.5"/>'
};
const icoTom = t => `<svg viewBox="0 0 24 24">${ICO_TOM[t] || ICO_TOM.neutra}</svg>`;
let nDev = 0;

// Abre o Tutor digital já na devolutiva certa, com destaque.
function irParaDevolutiva(id) {
  abrir('tutor');
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: reduz ? 'auto' : 'smooth' });
  el.classList.remove('destaque'); void el.offsetWidth; el.classList.add('destaque');
}

async function devolutiva(f, decisao, g, elEu) {
  const id = `dv-${++nDev}`;
  const html = `<div class="dv">
    <div class="cita t-${esc(f.tom)}"><b>Você · ${esc(caso.paciente.nome)}</b><span>${esc(decisao.texto)}</span></div>
    <div class="tom t-${esc(f.tom)}"><i></i>${esc(TOM[f.tom] || '')}</div>
    <h5>${esc(f.titulo)}</h5><p>${esc(f.texto)}</p>
    ${f.considerar ? `<p><span class="k">Para considerar: </span>${esc(f.considerar)}</p>` : ''}
    ${f.alternativa ? `<p><span class="k">Outra possibilidade: </span>${esc(f.alternativa)}</p>` : ''}
    ${f.placeholder ? `<p class="pend">Pendente de validação. ${esc(f.placeholder.replace(/^\[|\]$/g, ''))}</p>` : ''}
    ${fontes(f.fontes)}</div>`;
  if (!await falaTutor(html, `${TOM[f.tom]}: ${f.titulo}`, g, 900)) return false;
  conv.tutor.log.lastElementChild.id = id;

  // 1) reação colorida na própria mensagem de quem escolheu, como uma reação no WhatsApp
  if (elEu) {
    elEu.classList.add('com-reacao');
    elEu.insertAdjacentHTML('beforeend', `<button class="reacao r-${esc(f.tom)}" aria-label="Devolutiva do Tutor: ${esc(TOM[f.tom])}" title="${esc(TOM[f.tom])}">${icoTom(f.tom)}</button>`);
    elEu.querySelector('.reacao').onclick = () => irParaDevolutiva(id);
  }
  // 2) aviso clicável na conversa com a paciente, logo depois da resposta dela
  const P = conv.paciente; P.ultimoQuem = null;
  const primeira = nDev === 1;
  const nota = poe(P, `<button class="nota-tutor n-${esc(f.tom)}">
      ${avTutor(34)}
      <span class="nt-txt"><span class="nt-de">Tutor digital comentou sua escolha</span>
        <b class="t-${esc(f.tom)}"><span class="nt-ico">${icoTom(f.tom)}</span>${esc(TOM[f.tom])}</b>
        <span class="nt-tit">${esc(f.titulo)}</span>
        ${primeira ? '<span class="nt-dica">Todas as devolutivas ficam guardadas na conversa com o Tutor digital.</span>' : ''}</span>
      <span class="nt-ver">Ler</span></button>`);
  nota.onclick = () => irParaDevolutiva(id);
  dados();
  return true;
}

async function fim(g) {
  const s = jogo.sintese(), P = conv.paciente, T = conv.tutor;
  data(P, 'Desfecho');
  for (const d of s.desfecho) { await espera(400); if (g !== ger) return; sistema(P, d); }
  sistema(P, 'Conversa encerrada. A síntese do caso está na conversa com o Tutor digital.');
  definirResp(P, { opcoes: [{ rotulo: 'Ver a síntese com o Tutor digital', cta: true, acao: () => { abrir('tutor'); definirResp(P, conv.paciente.respFim); } }] });
  P.respFim = P.resp;
  await espera(900);
  const html = `<div class="dv sint">
    <div class="tom t-neutra"><i></i>Síntese do caso</div>
    <h5>${esc(s.titulo)}</h5>
    <div class="cont"><span class="t-adequada">${s.contagem.adequada} adequadas</span><span class="t-parcial">${s.contagem.parcial} para avançar</span><span class="t-rever">${s.contagem.rever} para rever</span></div>
    <p class="k">O que levar deste caminho</p>
    <ul>${s.aprendizados.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
    <details><summary>Suas decisões (${s.decisoes.length})</summary>${s.decisoes.map(d => `<div class="dec"><i style="background:var(--${({ adequada: 'ok', parcial: 'meio', rever: 'rev' })[d.tom] || 'neu'})"></i><span>${esc(d.rotulo)}<br><small style="color:var(--tx2)">${esc(d.titulo)}</small></span></div>`).join('')}</details>
    <details><summary>Referências da formação (${s.referencias.length})</summary>${fontes(s.referencias.map(x => x.id))}</details>
  </div>`;
  if (!await falaTutor(html, `Síntese: ${s.titulo}`, g, 1000)) return;
  toast('Tutor digital', `Síntese do caso: ${s.titulo}`);
  if (!await falaTutor(`<span class="txt">Cada escolha muda o rumo do caso. Quer tentar outro caminho?</span>`, 'Quer tentar outro caminho?', g, 500)) return;
  const ops = [];
  if (s.continuar) ops.push({ rotulo: s.continuar.rotulo, acao: () => continuar(s.continuar) });
  ops.push({ rotulo: `Refazer como ${jogo.perfil().rotulo}`, acao: () => comecar(jogo.estado.perfil, true) });
  ops.push({ rotulo: 'Escolher outra categoria', acao: () => { passa(); balao(T, 'eu', '<span class="txt">Quero escolher outra categoria</span>', 'Quero escolher outra categoria'); pedirPerfil(++ger); } });
  definirResp(T, { titulo: 'E agora?', opcoes: ops.map(o => ({ ...o, fala: true })) });
}

async function continuar(c) {
  const g = ++ger;
  passa();
  balao(conv.tutor, 'eu', `<span class="txt">${esc(c.rotulo)}</span>`, c.rotulo);
  const r = jogo.continuarComo(c);
  const p = jogo.perfil();
  if (!await falaTutor(`<span class="txt">Agora você é <b>${esc(p.rotulo)}</b> e recebe o caso com o que já foi observado. Volte para a conversa com ${esc(caso.paciente.nome)}.</span>`, `Agora você é ${p.rotulo}`, g, 500)) return;
  conv.paciente.resp = null;
  data(conv.paciente, `Agora você atende como ${p.rotulo}`);
  await espera(400); if (g !== ger) return;
  abrir('paciente');
  rodar(r, g);
}

$('btnReiniciar').onclick = () => {
  if (!jogo) return;
  if (ativa !== 'tutor') abrir('tutor');
  comecar(jogo.estado.perfil, true);
};

// ---------- painel de dados ----------
function dados() {
  const aberto = !$('dados').hidden;
  if (!aberto) return;
  const p = jogo?.perfil();
  $('dPerfil').innerHTML = `${avPaciente(120)}<b>${esc(caso.paciente.nome)}, ${caso.paciente.idade}</b><span>${esc(caso.paciente.descricao_curta)}</span><span>${p ? `Você: ${esc(p.rotulo)}` : 'Categoria ainda não escolhida'}</span>`;
  document.querySelectorAll('.daba').forEach(b => b.setAttribute('aria-selected', b.dataset.a === aba));
  const S = jogo?.estado;
  let h = '';
  if (aba === 'ficha') h = S?.ficha.length ? S.ficha.map(k => { const f = caso.ficha[k]; return `<div class="fi"><b>${esc(f.rotulo)}</b>${esc(f.texto)}${f.status ? `<div class="pv">${esc(f.nota || STATUS[f.status])}</div>` : ''}</div>`; }).join('') : `<p class="vz">O que você descobrir na conversa aparece aqui.</p>`;
  else if (aba === 'decisoes') h = S?.hist.length ? S.hist.map(d => `<div class="fi"><b>Etapa ${d.etapa} · <span class="t-${esc(d.tom)}">${esc(TOM[d.tom])}</span></b>${esc(d.rotulo)}<div style="color:var(--tx2);font-size:13px">${esc(d.titulo)}</div></div>`).join('') : `<p class="vz">Suas escolhas aparecem aqui.</p>`;
  else h = `<div class="dv">${fontes(Object.keys(caso.referencias)).replace('Base: ', '').split(' · ').map(a => `<div class="fi">${a}</div>`).join('')}</div>`;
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
$('fecharDados').onclick = () => { $('dados').hidden = true; $('app').classList.remove('com-dados'); };
document.querySelectorAll('.daba').forEach(b => b.onclick = () => { aba = b.dataset.a; dados(); });
$('modoRev').onchange = e => { rev = e.target.checked; dados(); respostas(); if (jogo && ativa === 'paciente') sistema(conv.paciente, rev ? 'Modo revisão ativado' : 'Modo revisão desativado'); };

// ---------- sobre, tema, teclado ----------
$('menuLista').onclick = () => { $('sobre').hidden = false; $('fecharSobre').focus(); };
$('fecharSobre').onclick = () => $('sobre').hidden = true;
$('railTema').onclick = () => {
  const r = document.documentElement;
  const escuro = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  r.dataset.theme = escuro ? 'light' : 'dark';
  try { localStorage.setItem('tema', r.dataset.theme); } catch {}
};
try { const t = localStorage.getItem('tema'); if (t) document.documentElement.dataset.theme = t; } catch {}
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('sobre').hidden) $('sobre').hidden = true;
  else if (!$('dados').hidden) $('fecharDados').click();
});

// ---------- início ----------
lista();
if (matchMedia('(min-width: 761px)').matches) abrir('tutor');
boasVindas();
