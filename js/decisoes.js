/* Pontos a decidir: quem responde lê cada ponto (original, livro, opções, sugestão e porquê) e clica na sua escolha.
   Pontos:    revisao/decisoes.json            escritos fora daqui, só leitura
   Respostas: revisao/decisoes-respostas.json  { respostas: { idDoPonto: { nome: { escolha, texto, comentario, quando } } } }
   Os dois ficam no branch das anotações (publicada, com o token da conferência) ou na pasta revisao/ (servidor local). */
(function () {
  'use strict';
  const CFG = window.REVISAO_CONFIG || {};
  const PONTOS = 'revisao/decisoes.json', RESP = 'revisao/decisoes-respostas.json', API = 'api/decisoes';
  const LS_TOKEN = 'revisao_gh_token', LS_QUEM = 'decisoes_quem', LS_PEND = 'decisoes_pendente';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = { dados: null, pontos: [], doc: { versao: 1, respostas: {} }, quem: localStorage.getItem(LS_QUEM) || '', i: 0, modo: '', sha: null, gh: null, timer: null, gravando: false, sujo: false };

  // Junta duas versões das respostas: em cada ponto e pessoa, fica a mais recente
  function juntar(a, b) {
    const r = JSON.parse(JSON.stringify((a && a.respostas) || {}));
    for (const [p, porNome] of Object.entries((b && b.respostas) || {})) for (const [n, v] of Object.entries(porNome)) {
      r[p] = r[p] || {};
      if (!r[p][n] || (v.quando || '') >= (r[p][n].quando || '')) r[p][n] = v;
    }
    return { versao: 1, respostas: r };
  }

  async function carregar() {
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    if (!CFG.github || local) try {
      const r = await fetch(API, { cache: 'no-store' });
      if (r.ok && (r.headers.get('content-type') || '').includes('json')) {
        S.modo = 'arquivo'; const j = await r.json(); S.dados = j.pontos; S.doc = juntar(null, j.respostas);
        return 'ok';
      }
    } catch (e) { /* sem servidor */ }
    if (!CFG.github) return 'sem-servidor';
    const token = localStorage.getItem(LS_TOKEN);
    if (!token) return 'token';
    S.modo = 'github';
    S.gh = window.RevisaoGitHub.client({ owner: CFG.github.owner, repo: CFG.github.repo, token });
    try {
      await S.gh.check();
      const [p, r] = await Promise.all([S.gh.readFile(PONTOS, CFG.github.notesBranch), S.gh.readFile(RESP, CFG.github.notesBranch)]);
      S.dados = p && JSON.parse(p.text);
      if (r) { S.doc = juntar(null, JSON.parse(r.text)); S.sha = r.sha; }
    } catch (e) {
      if ([401, 403, 404].includes(e.status)) return 'token';
      throw e;
    }
    return 'ok';
  }

  // ─── Gravação ───────────────────────────────────────────────
  function mudou() {
    S.sujo = true;
    try { localStorage.setItem(LS_PEND, JSON.stringify(S.doc)); } catch (e) { /* cheio */ }
    estado('Salvando…');
    clearTimeout(S.timer);
    S.timer = setTimeout(gravar, S.modo === 'github' ? 2500 : 500);
  }
  async function gravar() {
    clearTimeout(S.timer);
    if (!S.sujo) return true;
    if (S.gravando) { S.timer = setTimeout(gravar, 400); return false; }
    S.gravando = true; S.sujo = false;
    try {
      if (S.modo === 'arquivo') {
        const r = await fetch(API, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S.doc) });
        if (!r.ok) throw new Error('o servidor local não gravou');
      } else {
        const manda = async () => {
          S.sha = await S.gh.writeFile(RESP, CFG.github.notesBranch, JSON.stringify(S.doc, null, 1) + '\n', S.sha, `decisões: ${contar()} de ${S.pontos.length} (${S.quem})`);
        };
        try { await manda(); } catch (e) {
          if (!e.conflict) throw e;
          const f = await S.gh.readFile(RESP, CFG.github.notesBranch); // outra pessoa gravou antes
          if (f) { S.doc = juntar(JSON.parse(f.text), S.doc); S.sha = f.sha; }
          await manda();
        }
      }
      if (!S.sujo) { localStorage.removeItem(LS_PEND); estado('Respostas salvas'); }
      return true;
    } catch (e) {
      S.sujo = true;
      estado(e.status === 401 ? 'Não salvou: o token venceu'
        : e.status === 403 || e.status === 404 ? 'Não salvou: o token não permite gravar'
          : 'Não salvou. Tento de novo em 15 segundos', true);
      if (!e.status || e.status >= 500 || e.conflict) S.timer = setTimeout(gravar, 15000);
      return false;
    } finally { S.gravando = false; }
  }
  function estado(t, erro) { const el = $('#dcSalvo'); el.textContent = t; el.classList.toggle('is-erro', !!erro); }

  // ─── Respostas ──────────────────────────────────────────────
  const minha = p => (S.doc.respostas[p.id] || {})[S.quem];
  const vale = r => !!r && !!r.escolha && (r.escolha !== 'outra' || !!(r.texto || '').trim());
  const contar = () => S.pontos.filter(p => vale(minha(p))).length;
  function responder(p, campos) {
    const r = Object.assign({ escolha: '', texto: '', comentario: '' }, minha(p), campos, { quando: new Date().toISOString() });
    (S.doc.respostas[p.id] = S.doc.respostas[p.id] || {})[S.quem] = r;
    mudou(); lista();
  }
  function dizer(p, r) {
    if (!vale(r)) return '';
    if (r.escolha === 'outra') return r.texto;
    if (r.escolha === 'duvida') return 'Deixar em dúvida, para conversar';
    const o = p.opcoes.find(x => x.id === r.escolha);
    return o ? o.texto : r.escolha;
  }

  // ─── Tela ───────────────────────────────────────────────────
  function lista() {
    const n = contar(); let k = 0;
    const rol = $('#dcLista'), topo = rol.scrollTop;
    rol.innerHTML = `<div class="dc-anda">${n} de ${S.pontos.length} respondidos<progress max="${S.pontos.length}" value="${n}" aria-label="Pontos respondidos"></progress></div>` +
      S.dados.grupos.map(g => `<h2>${esc(g.titulo)}</h2>` + g.pontos.map(p => {
        const i = k++, r = minha(p), ok = vale(r);
        const m = !ok ? '' : r.escolha === 'duvida' ? '?' : r.escolha === 'outra' ? '✎' : r.escolha;
        const fala = !ok ? 'sem resposta' : r.escolha === 'duvida' ? 'em dúvida' : r.escolha === 'outra' ? 'outra redação' : 'opção ' + r.escolha;
        return `<button class="dc-item" data-i="${i}" aria-current="${i === S.i}"><span class="dc-marca${!ok ? '' : r.escolha === 'duvida' ? ' is-duvida' : ' is-ok'}" role="img" aria-label="${fala}">${m}</span><span>${esc(p.texto)}</span></button>`;
      }).join('')).join('') +
      `<button class="dc-item dc-resumo-btn" data-i="${S.pontos.length}" aria-current="${S.i === S.pontos.length}"><span class="dc-marca" aria-hidden="true">≡</span><span>Resumo das respostas</span></button>`;
    rol.scrollTop = topo;
  }

  function ir(i) {
    S.i = Math.max(0, Math.min(S.pontos.length, i));
    history.replaceState(null, '', '#' + (S.i < S.pontos.length ? S.i + 1 : 'resumo'));
    lista();
    if (S.i < S.pontos.length) ponto(); else resumo();
    scrollTo(0, 0);
    $('#dcPonto').focus({ preventScroll: true });
    const at = $('#dcLista [aria-current="true"]');
    if (at) at.scrollIntoView({ block: 'nearest' });
  }

  function ponto() {
    const p = S.pontos[S.i], r = minha(p) || {};
    const conf = (CFG.publicado ? './' : 'revisao.html') + `?obra=${encodeURIComponent(p.obra || S.dados.obra)}&cap=${encodeURIComponent(p.capitulo)}`;
    const op = (id, texto, diz, extra) => `<label class="dc-op${diz ? '' : ' is-curta'}"><input type="radio" name="op" value="${id}"${r.escolha === id ? ' checked' : ''}><div><b>${diz ? `<i>${id}</i>` : ''}${esc(texto)}${id === p.sugestao ? '<span class="dc-sug">Sugestão</span>' : ''}</b>${diz ? `<span>${esc(diz)}</span>` : ''}${extra || ''}</div></label>`;
    const outros = Object.entries(S.doc.respostas[p.id] || {}).filter(([n, v]) => n !== S.quem && vale(v));
    $('#dcPonto').innerHTML = `
      <div class="dc-onde"><span>Ponto ${S.i + 1} de ${S.pontos.length}. Texto ${p.numero}: ${esc(p.texto)}</span><a href="${conf}" target="_blank" rel="noopener">Ver o texto inteiro</a></div>
      <h1>${esc(p.pergunta)}</h1>
      <div class="dc-par">
        <section><h2>Original</h2><p class="ja" lang="ja">${esc(p.ja)}</p><p class="letra">Ao pé da letra: ${esc(p.letra)}</p></section>
        <section><h2>No livro, hoje</h2><p>${esc(p.livro)}</p></section>
      </div>
      <fieldset class="dc-ops"><legend>Qual acha correta?</legend>
        ${p.opcoes.map(o => op(o.id, o.texto, o.diz)).join('')}
        <div class="dc-extras">${op('outra', 'Outra redação', '', `<textarea id="dcTexto" rows="2" aria-label="Outra redação" placeholder="Escreva como ficaria"${r.escolha === 'outra' ? '' : ' hidden'}>${esc(r.texto)}</textarea>`)}
        ${op('duvida', 'Deixar em dúvida, para conversar', '')}</div>
      </fieldset>
      <section class="dc-porque"><h2>Por que sugiro a opção ${p.sugestao}</h2><p>${esc(p.porque)}</p>${p.alcance ? `<p class="alcance">${esc(p.alcance)}</p>` : ''}</section>
      <label class="dc-coment">Comentário (opcional)<textarea id="dcComent" rows="2">${esc(r.comentario)}</textarea></label>
      ${outros.length ? `<p class="dc-outros">${outros.map(([n, v]) => `<b>${esc(n)}</b>: ${esc(dizer(p, v))}${v.comentario ? ` (${esc(v.comentario)})` : ''}`).join('<br>')}</p>` : ''}
      <div class="dc-pe"><button class="rv-btn-ghost" data-ir="${S.i - 1}"${S.i ? '' : ' disabled'}>Anterior</button><button class="rv-btn" data-ir="${S.i + 1}">${S.i + 1 < S.pontos.length ? 'Próximo ponto' : 'Ver o resumo'}</button></div>`;
  }

  function resumo() {
    const n = contar(), t = S.pontos.length; let k = 0;
    $('#dcPonto').innerHTML = `<h1>Resumo das respostas</h1>
      <p class="dc-intro">${n === t ? 'Todos os pontos estão respondidos. As respostas já estão gravadas; não é preciso enviar nada. Ainda dá para mudar qualquer uma.' : `Faltam ${t - n} de ${t}. As respostas dadas já estão gravadas, e dá para continuar outro dia.`}</p>` +
      S.dados.grupos.map(g => `<h2>${esc(g.titulo)}</h2><table class="dc-tab"><tbody>` + g.pontos.map(p => {
        const i = k++, r = minha(p), ok = vale(r);
        return `<tr><td><button data-ir="${i}">${esc(p.pergunta)}</button><small>${esc(p.texto)}</small></td><td>${ok ? `<span class="escolha">${esc(dizer(p, r))}</span>` : '<span class="vazio">Sem resposta</span>'}${ok && r.escolha === p.sugestao ? '<small>Igual à sugestão</small>' : ''}${r && r.comentario ? `<small>Comentário: ${esc(r.comentario)}</small>` : ''}</td></tr>`;
      }).join('') + '</tbody></table>').join('');
  }

  function quadro(html) { $('#dcCorpo').hidden = true; $('#dcAviso').innerHTML = `<section class="rv-connect dc-quem">${html}</section>`; }
  function pedirNome() {
    quadro(`<h1>Quem está respondendo?</h1><p>São ${S.pontos.length} pontos da tradução em que falta escolher. Em cada um há o original, o livro, as opções e a sugestão com o porquê. Basta clicar na opção que achar correta.</p>
      <p>O nome fica gravado com as respostas. Para continuar outro dia, use o mesmo nome.</p>
      <form id="dcNome"><input id="dcNomeIn" aria-label="Nome" placeholder="Nome" maxlength="60" autocomplete="name" required value="${esc(S.quem)}"><button class="rv-btn">Começar</button></form>`);
    $('#dcNomeIn').focus();
    $('#dcNome').addEventListener('submit', e => {
      e.preventDefault();
      const n = $('#dcNomeIn').value.trim().replace(/\s+/g, ' ');
      if (!n) return;
      S.quem = n; localStorage.setItem(LS_QUEM, n); abrir();
    });
  }
  function abrir() {
    $('#dcAviso').innerHTML = ''; $('#dcCorpo').hidden = false;
    const b = $('#dcQuem'); b.hidden = false; b.textContent = S.quem; b.title = 'Trocar o nome de quem responde';
    const h = location.hash.slice(1), falta = S.pontos.findIndex(p => !vale(minha(p)));
    ir(h === 'resumo' ? S.pontos.length : +h > 0 ? +h - 1 : falta < 0 ? S.pontos.length : falta);
  }

  function ligar() {
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-i],[data-ir]');
      if (b) ir(+(b.dataset.i || b.dataset.ir));
    });
    $('#dcQuem').addEventListener('click', async () => { await gravar(); pedirNome(); });
    const tela = $('#dcPonto');
    tela.addEventListener('change', e => {
      if (e.target.name !== 'op') return;
      const outra = e.target.value === 'outra', tx = $('#dcTexto');
      tx.hidden = !outra;
      responder(S.pontos[S.i], { escolha: e.target.value });
      if (outra) tx.focus();
    });
    tela.addEventListener('input', e => {
      if (e.target.id === 'dcTexto') responder(S.pontos[S.i], { texto: e.target.value });
      if (e.target.id === 'dcComent') responder(S.pontos[S.i], { comentario: e.target.value });
    });
    addEventListener('beforeunload', e => { if (S.sujo || S.gravando) { gravar(); e.preventDefault(); e.returnValue = ''; } });
  }

  async function init() {
    if (CFG.publicado) $('#dcVolta').href = './';
    let st;
    try { st = await carregar(); } catch (e) { quadro('<h1>Não consegui carregar</h1><p>Confira a internet e recarregue a página.</p>'); return; }
    if (st === 'token') { quadro('<h1>Conectar primeiro</h1><p>Esta página usa a mesma conexão da conferência. Abra a conferência, conecte com o token do GitHub e volte aqui.</p><p><a href="./">Abrir a conferência</a></p>'); return; }
    if (st === 'sem-servidor') { quadro('<h1>Abra pelo REVISAR.command</h1><p>No computador, as respostas são gravadas pelo servidor da conferência.</p>'); return; }
    if (!S.dados || !S.dados.grupos) { quadro('<h1>Nenhum ponto a decidir</h1><p>Quando houver pontos novos, eles aparecem aqui.</p>'); return; }
    S.pontos = S.dados.grupos.flatMap(g => g.pontos);
    $('#dcObra').textContent = S.dados.titulo;
    ligar();
    try {
      const pend = JSON.parse(localStorage.getItem(LS_PEND) || 'null'); // o que não chegou a ser gravado
      if (pend) { S.doc = juntar(S.doc, pend); mudou(); }
    } catch (e) { /* ignora */ }
    if (S.quem) abrir(); else pedirNome();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
