/* =============================================================
   revisao.js — Conferência da tradução (Shinchi no Hikari, Bunmei no Sozo e livros da CMU)
   Japonês e português lado a lado, parágrafo a parágrafo, com
   sugestões de tradução, conceitos e comentários.

   Cada obra tem o seu arquivo de anotações (ver OBRAS abaixo):
   revisao/sugestoes.json (Shinchi) e revisao/sugestoes-<obra>.json (bunmei, divino, evangelho, sagrados1, sagrados2, sagrados3).
   As anotações ficam nesses arquivos quando a página é
   aberta pelo servidor da conferência (scripts/revisao_servidor.py,
   ou REVISAR.command). Fora dele, vão para o branch das anotações
   no GitHub, com o token de cada pessoa (js/revisao-config.js).
   ============================================================= */
(function () {
  'use strict';

  const A = window.RevisaoAlign;
  // Na versão publicada (GitHub Pages), o index.html define REVISAO_CONFIG.github
  const CFG = window.REVISAO_CONFIG || {};
  const LS_TOKEN = 'revisao_gh_token';
  const LS_HELP = 'revisao_ajuda_vista2';

  // ─── Obras ──────────────────────────────────────────────────
  // Cada obra diz de onde vêm os capítulos e onde ficam as anotações.
  // capitulo = id do ensinamento; topico = nº do tópico (1 nas obras de artigo único).
  const OBRAS = {
    shinchi: {
      ja: '神智之光', pt: 'Shinchi no Hikari', pub: 'shinchi',
      notas: 'revisao/sugestoes.json',
      artigo: false,
      leitor: true,          // o português conferido é o do site: vale o link "abrir no leitor"
      load: loadShinchi,
      build: (item, info) => A.buildChapter(item, info.sub),
    },
    bunmei: {
      ja: '文明の創造', pt: 'Bunmei no Sozo', pub: 'bunmei',
      notas: 'revisao/sugestoes-bunmei.json',
      artigo: true,
      livro: true,           // o português conferido é o de um livro publicado, não o do site
      load: loadBunmei,
      // Japonês: o original da época (data/bunmei_original_ja.json); sem ele, o modernizado do site.
      // Português: só o livro O Nascimento da Nova Civilização (data/bunmei_pt_cmu.json); a tradução do site não entra
      // (por isso também não há link para o leitor). Capítulo que o livro não traz: tradução nova
      // (data/bunmei_pt_novo.json), sempre marcada como tal, para não se confundir com o texto publicado.
      // Capítulo destinado à obra que nenhum texto do original traz (data/bunmei_fora_do_original.json):
      // entra à parte, sem número, com a ressalva no alto; o japonês é o da fonte indicada lá.
      build: (item, info) => buildLivro(item, info, '『文明の創造』原文（御論文）'),
    },
    // Divino Mistério (CMU): 22 textos de várias publicações, na ordem do livro. Japonês: o do site,
    // só o trecho traduzido nas palestras (data/divino_original_ja.json). Português: só o do livro.
    // Parágrafo que o livro pulou: tradução nova (data/divino_pt_novo.json), num quadro à parte com o rótulo
    // "não está no livro", para se saber o que foi abreviado; não aceita anotação nem entra no texto do livro.
    divino: {
      ja: '明主様 御教え', pt: 'Divino Mistério',
      notas: 'revisao/sugestoes-divino.json',
      artigo: true,
      livro: true,
      load: () => loadLivro('divino', { indice: 'divino_misterio_index' }),
      build: (item, info) => buildLivro(item, info, ''),
    },
    // O Evangelho de Deus (CMU): 天国の福音 (1947) inteiro, 98 textos na ordem do livro, em três partes.
    // Japonês: o do site (data/evangelho_original_ja.json). Português: só o do livro (data/evangelho_pt_cmu.json).
    // Fora da lista de obras por enquanto (oculta); só abre pelo link direto, ?obra=evangelho. Para voltar, tirar `oculta`.
    evangelho: {
      oculta: true,
      ja: '天国の福音', pt: 'O Evangelho de Deus',
      notas: 'revisao/sugestoes-evangelho.json',
      artigo: true,
      livro: true,
      load: () => loadLivro('evangelho'),
      build: (item, info) => buildLivro(item, info, ''),
    },
    // Sagrados Ensinamentos de Meishu-Sama, volume 1 (CMU): 116 textos de várias publicações, na ordem do livro.
    // Como no Divino Mistério: japonês do site (só o trecho traduzido, nas palestras) e português só do livro.
    // Um volume = uma obra; alguns textos juntam duas falas de datas diferentes (o aviso fica no alto do texto).
    sagrados1: {
      ja: '明主様 御教え', pt: 'Sagrados Ensinamentos, vol. 1',
      notas: 'revisao/sugestoes-sagrados1.json',
      artigo: true,
      livro: true,
      load: () => loadLivro('sagrados1', { indice: 'sagrados1_index' }),
      build: (item, info) => buildLivro(item, info, ''),
    },
    // Volume 2: 94 textos, no mesmo modelo do volume 1.
    sagrados2: {
      ja: '明主様 御教え', pt: 'Sagrados Ensinamentos, vol. 2',
      notas: 'revisao/sugestoes-sagrados2.json',
      artigo: true,
      livro: true,
      load: () => loadLivro('sagrados2', { indice: 'sagrados2_index' }),
      build: (item, info) => buildLivro(item, info, ''),
    },
    // Volume 3: 61 textos, no mesmo modelo. (Livro de que só há a lista das fontes: `soLista: '<obra>_index'`, sem load nem build.)
    sagrados3: {
      ja: '明主様 御教え', pt: 'Sagrados Ensinamentos, vol. 3',
      notas: 'revisao/sugestoes-sagrados3.json',
      artigo: true,
      livro: true,
      load: () => loadLivro('sagrados3', { indice: 'sagrados3_index' }),
      build: (item, info) => buildLivro(item, info, ''),
    },
  };
  // Artigo com o japonês de S.original e o português do livro (ou a tradução nova, se o livro não o traz)
  function buildLivro(item, info, fontePadrao) {
    const o = S.original[info.cid];
    if (!o) return A.buildArticle(item);
    const ja = [o.titulo, o.fonte_ja || fontePadrao, ...o.paras].filter(Boolean).join('\n\n');
    const p = S.ptLivro[info.cid];
    const novo = !p && S.ptNovo[info.cid];
    const src = p || novo;
    const pt = { content_ptbr: src ? ['## ' + src.titulo, ...src.paras].join('\n\n') : '', alinhamento: S.alinhamento[info.cid] };
    return Object.assign(A.buildArticle(Object.assign({}, item, { content_jp_formatted: ja, content: ja }, pt)),
      { original: true, ptNovo: novo ? novo.fonte || S.ptNovoFonte : '', ressalva: o.ressalva || '', obs: o.obs || '',
        trechosNovos: (p && S.ptTrechos[info.cid]) || null,
        ptLivro: p ? `${S.ptFonte}, p. ${p.paginas[0]}${p.paginas[1] !== p.paginas[0] ? '–' + p.paginas[1] : ''}` : '' });
  }
  const OBRA_ID = (() => {
    const q = new URLSearchParams(location.search).get('obra');
    if (OBRAS[q]) return q;
    const o = localStorage.getItem('revisao_obra');
    return OBRAS[o] && !OBRAS[o].oculta ? o : 'shinchi';
  })();
  const OBRAS_LISTA = Object.entries(OBRAS).filter(([id, o]) => !o.oculta || id === OBRA_ID);
  const OBRA = OBRAS[OBRA_ID];
  localStorage.setItem('revisao_obra', OBRA_ID);
  const LS_DOC = `revisao_${OBRA_ID}_doc_v1`;
  const LS_POS = `revisao_${OBRA_ID}_pos`;
  const API = 'api/revisao?obra=' + OBRA_ID;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  const S = {
    idxUrg: (() => { try { return !!localStorage.getItem('revisao_idx_urg'); } catch (_) { return false; } })(), // índice: mais graves primeiro
    foco: 0,               // texto: 0 tudo, 2 só graus 3 e 2, 3 só o grau 3
    idToPart: null,
    parts: {},
    vols: [],              // [{ v, ja, pt }]
    original: {},          // livros: id → capítulo do original (bunmei_original_ja.json)
    ptLivro: {},           // livros: id → capítulo em português (bunmei_pt_cmu.json, divino_pt_cmu.json)
    ptNovo: {},            // Bunmei: id → tradução nova de capítulo que o livro não traz (bunmei_pt_novo.json)
    ptTrechos: {},         // Divino Mistério: id → { parágrafo japonês: tradução nova do que o livro pulou } (divino_pt_novo.json)
    ptTrechosFeita: '',
    ptFonte: '',
    fontes: [],            // coletâneas: origem de cada texto, na ordem do livro (divino_misterio_index.json, sagrados1_index.json)
    origem: null,          // livros que são uma obra só: de onde vêm, o que falta e versões anteriores (livros_origem.json)
    alinhamento: {},       // livros: id → pareamento fixado à mão (data/…_alinhamento.json)
    chapters: [],          // [{ cid, vol, sub: { label_ja, title_pt, topics }, k, grupo }] na ordem do livro
    cur: null,             // { cid, vol, sub, ch }
    doc: emptyDoc(),
    mode: 'local',         // 'file' (servidor local) | 'github' (repositório) | 'local' (navegador)
    gh: null,              // { api, cfg, sha (commit dos dados), notesSha, branchOk }
    saveTimer: null,
    saving: false,
    form: null,            // estado do formulário aberto
    sel: null,             // seleção atual
    found: new Map(),      // id → o trecho foi achado no texto atual?
  };

  function emptyDoc() {
    return { versao: 1, obra: OBRA_ID, atualizado: null, itens: [], conferidos: {}, removidos: [] };
  }

  // ─── Utilidades ─────────────────────────────────────────────
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const pad3 = n => String(n).padStart(3, '0');
  const nowIso = () => new Date().toISOString();
  const uid = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  async function getJSON(path) {
    if (S.mode === 'github' && CFG.publicado) return ghData(path); // no Zenshu, os textos são os do próprio site
    // "?revisao" faz o service worker do site deixar passar (dado sempre novo)
    const r = await fetch(path + (path.includes('?') ? '&' : '?') + 'revisao=1', { cache: 'no-cache' });
    if (!r.ok) throw new Error(path + ': ' + r.status);
    return r.json();
  }

  // Dados lidos do repositório pelo GitHub. Guardados no aparelho por commit:
  // o mesmo arquivo só é baixado de novo quando o main muda.
  const GH_CACHE = 'revisao-dados';
  async function ghData(path) {
    const key = `https://revisao-cache.invalid/${S.gh.sha}/${path}`;
    let cache = null;
    try {
      cache = await caches.open(GH_CACHE);
      const hit = await cache.match(key);
      if (hit) return hit.json();
    } catch (e) { cache = null; }
    const text = await S.gh.api.raw(path, S.gh.sha);
    if (cache) cache.put(key, new Response(text, { headers: { 'Content-Type': 'application/json' } })).catch(() => {});
    return JSON.parse(text);
  }

  async function ghCleanCache() {
    try {
      const cache = await caches.open(GH_CACHE);
      for (const req of await cache.keys()) if (!req.url.includes('/' + S.gh.sha + '/')) cache.delete(req);
    } catch (e) { /* sem Cache Storage */ }
  }

  function toast(msg, ms = 2200) {
    const t = $('#rvToast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { t.hidden = true; }, ms);
  }

  // Markdown de uma linha → HTML (negrito, itálico, rótulo de pergunta/resposta, subtítulo)
  function inlineMd(md) {
    let s = esc(md);
    s = s.replace(/^#{2,6}\s+(.*)$/m, '<strong class="rv-subhead">$1</strong>');
    s = s.replace(/^\*{1,2}((?:Pergunta|Indagação|Questão|Resposta|Esclarecimento|Meishu[- ]?Sama|Nota)[^*:]{0,24}:)\*{1,2}\s*/, (m, lab) => {
      const isA = /^(Resposta|Esclarecimento|Meishu)/.test(lab);
      return `<span class="rv-label${isA ? ' is-a' : ''}">${lab.replace(/:$/, '')}</span>`;
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return s.replace(/\n/g, '<br>');
  }

  // ─── Dados do livro ─────────────────────────────────────────
  async function loadBook() {
    const [idToPart] = await Promise.all([getJSON('data/teachings/id_to_part.json'), OBRA.load()]);
    S.idToPart = idToPart;
  }

  async function loadShinchi() {
    const [idx, labels, srcToId] = await Promise.all([
      getJSON('data/shinchi_index.json'),
      getJSON('data/shinchi_labels.json').catch(() => ({})),
      getJSON('data/teachings/source_file_to_id.json'),
    ]);
    const vols = Object.keys(idx).map(Number).sort((a, b) => a - b);
    for (const v of vols) {
      S.vols.push({ v, ja: idx[v].cat_title_ja || '', pt: (labels[v] && labels[v].cat_title_pt) || '' });
      idx[v].sub_categories.forEach((sub, k) => {
        const cid = srcToId[sub.href.split('/').pop()];
        if (cid) S.chapters.push({ cid, vol: v, sub, k });
      });
    }
  }

  // Bunmei no Sozo: cada artigo é um ensinamento de um tópico só. Ordem e partes do original
  // (総篇, 科学篇, 宗教篇, 天国篇). Só entram os capítulos que estão no livro em português.
  async function loadBunmei() {
    const [idx, orig, livro, alin, novo, fora, origem] = await Promise.all([
      getJSON('data/bunmei_sozo_index.json'),
      getJSON('data/bunmei_original_ja.json').catch(() => ({ capitulos: [] })),
      getJSON('data/bunmei_pt_cmu.json').catch(() => ({ capitulos: {} })),
      getJSON('data/bunmei_alinhamento.json').catch(() => ({})),
      getJSON('data/bunmei_pt_novo.json').catch(() => ({ capitulos: {} })),
      getJSON('data/bunmei_fora_do_original.json').catch(() => ({ capitulos: [] })),
      getJSON('data/livros_origem.json').catch(() => ({})),
    ]);
    S.origem = origem.bunmei || null;
    S.alinhamento = alin.capitulos || {};
    S.ptLivro = livro.capitulos || {};
    S.ptFonte = livro.fonte || '';
    S.ptNovo = novo.capitulos || {};
    S.ptNovoFonte = novo.fonte || 'feita a partir do original japonês';
    const arts = new Map();
    Object.values(idx.volumes).forEach(vol => vol.articles.forEach(a => arts.set(a.id, a)));
    S.vols.push({ v: 1, ja: idx.title_ja, pt: idx.title_pt });
    const push = (a, grupo, labelJa) => S.chapters.push({
      cid: a.id, vol: 1, k: S.chapters.length, grupo,
      nova: !S.ptLivro[a.id] && !!S.ptNovo[a.id],
      sub: { label_ja: labelJa || a.title_ja || '', title_pt: (S.ptLivro[a.id] && S.ptLivro[a.id].titulo) || (S.ptNovo[a.id] && S.ptNovo[a.id].titulo) || (S.original[a.id] ? (a.title_ja || a.id) + ' — a traduzir' : a.title_pt || a.id), topics: [] },
    });
    for (const c of orig.capitulos) {
      const a = c.id && arts.get(c.id);
      // capítulo do original que o livro não traz (ミロクの世の実相): entra com a tradução nova, se houver; senão, "a traduzir"
      if (!a || S.original[c.id]) continue;
      S.original[c.id] = c;
      push(a, c.parte || '', c.titulo);
    }
    // Capítulos fora do original: logo depois do capítulo indicado, sem entrar na numeração dos 56
    for (const x of fora.capitulos || []) {
      const i = S.chapters.findIndex(c => c.cid === x.depois);
      if (!x.id || i < 0 || S.original[x.id]) continue;
      S.original[x.id] = x;
      const t = S.ptNovo[x.id];
      S.chapters.splice(i + 1, 0, {
        cid: x.id, vol: 1, k: -1, grupo: S.chapters[i].grupo, nova: !!t, fora: true,
        sub: { label_ja: x.titulo, title_pt: t ? t.titulo : x.titulo + ' — a traduzir', topics: [] },
      });
    }
    S.numerados = S.chapters.filter(c => !c.fora).length;
  }

  // Livros da CMU (Divino Mistério, O Evangelho de Deus, Sagrados Ensinamentos): cada texto do livro é um artigo, na ordem do livro.
  // Arquivos: data/<obra>_original_ja.json, _pt_cmu.json, _alinhamento.json e, se houver, _pt_novo.json.
  // indice: só nas coletâneas de várias publicações; dá a lista "De onde vem cada texto" (S.fontes).
  // Sem ele, o livro é uma obra só e o quadro "De onde vem" sai de data/livros_origem.json (S.origem).
  async function loadLivro(obra, { indice } = {}) {
    const [orig, livro, alin, novo, ind, origem] = await Promise.all([
      getJSON(`data/${obra}_original_ja.json`),
      getJSON(`data/${obra}_pt_cmu.json`),
      getJSON(`data/${obra}_alinhamento.json`).catch(() => ({})),
      obra === 'divino' ? getJSON(`data/${obra}_pt_novo.json`).catch(() => ({})) : {},
      indice ? getJSON(`data/${indice}.json`).catch(() => ({})) : {},
      indice ? {} : getJSON('data/livros_origem.json').catch(() => ({})),
    ]);
    S.origem = origem[obra] || null;
    S.ptTrechos = novo.trechos || {};
    S.ptTrechosFeita = novo.feita || '';
    S.alinhamento = alin.capitulos || {};
    S.ptLivro = livro.capitulos || {};
    S.ptFonte = livro.fonte || '';
    S.fontes = ind.capitulos || [];
    S.vols.push({ v: 1, ja: '', pt: orig.titulo_pt });
    orig.capitulos.forEach((c, k) => {
      S.original[c.id] = c;
      const p = S.ptLivro[c.id];
      S.chapters.push({ cid: c.id, vol: 1, k, grupo: c.grupo, pulados: Object.keys(S.ptTrechos[c.id] || {}).length, sub: { label_ja: c.titulo, title_pt: p ? p.titulo : c.titulo, topics: [] } });
    });
  }

  async function loadItem(cid) {
    const part = S.idToPart[cid];
    if (!part) throw new Error('capítulo sem arquivo: ' + cid);
    if (!S.parts[part]) S.parts[part] = getJSON('data/teachings/' + part);
    const arr = await S.parts[part];
    return arr.find(x => x.id === cid);
  }

  const volOf = v => S.vols.find(x => x.v === v) || { ja: '', pt: '' };
  const volTitlePt = v => volOf(v).pt;
  const volTitleJa = v => volOf(v).ja;
  // "Vol. 3 · " nas obras de vários volumes; nada nas de um volume só
  const volPrefix = v => S.vols.length > 1 ? `Vol. ${v} · ` : '';
  function chapInfo(cid) { return S.chapters.find(c => c.cid === cid); }

  // ─── Anotações: guardar e carregar ──────────────────────────
  // Onde a página está aberta?
  //  · servidor da conferência (REVISAR.command) → grava em revisao/sugestoes.json
  //  · em outro lugar, com token → grava as anotações no branch do GitHub
  //    (na versão publicada, lê também os textos de lá; no Zenshu, os textos são os do site)
  //  · sem configuração do GitHub → anotações só no navegador
  async function detectMode() {
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    if (!CFG.github || local) try {
      const r = await fetch(API, { cache: 'no-store' });
      if (r.ok && (r.headers.get('content-type') || '').includes('json')) { S.mode = 'file'; return 'ok'; }
    } catch (e) { /* sem servidor */ }
    if (CFG.github) {
      const token = localStorage.getItem(LS_TOKEN);
      if (!token) return 'token';
      const api = window.RevisaoGitHub.client({ owner: CFG.github.owner, repo: CFG.github.repo, token });
      S.gh = { api, cfg: CFG.github, sha: null, notesSha: null, branchOk: false };
      S.mode = 'github';
      try {
        S.gh.sha = await api.headSha(CFG.github.dataRef);
      } catch (e) {
        if (e.status === 401 || e.status === 403 || e.status === 404) return 'token-bad';
        throw e;
      }
      ghCleanCache();
      return 'ok';
    }
    S.mode = 'local';
    return 'ok';
  }

  function readLocal() {
    try { return JSON.parse(localStorage.getItem(LS_DOC) || 'null'); } catch (e) { return null; }
  }

  async function loadDoc() {
    const local = readLocal();
    if (S.mode === 'file' || S.mode === 'github') {
      if (S.mode === 'file') {
        S.doc = normalizeDoc(await (await fetch(API, { cache: 'no-store' })).json());
      } else {
        const g = S.gh.cfg;
        const f = await S.gh.api.readFile(OBRA.notas, g.notesBranch);
        S.doc = f ? normalizeDoc(JSON.parse(f.text)) : emptyDoc();
        S.gh.notesSha = f ? f.sha : null;
      }
      if (local && local.dirty && local.doc && local.mode === S.mode) {
        S.doc = mergeDocs(S.doc, normalizeDoc(local.doc));
        scheduleSave(0);
        toast('Anotações que não tinham sido gravadas foram juntadas.');
      }
      setSaveState('saved');
      return;
    }
    if (local && local.doc) S.doc = normalizeDoc(local.doc);
    else {
      try { S.doc = normalizeDoc(await getJSON(OBRA.notas)); } catch (e) { S.doc = emptyDoc(); }
    }
    setSaveState('local');
  }

  function normalizeDoc(d) {
    const doc = Object.assign(emptyDoc(), d || {});
    doc.itens = Array.isArray(doc.itens) ? doc.itens : [];
    doc.conferidos = doc.conferidos && typeof doc.conferidos === 'object' ? doc.conferidos : {};
    doc.removidos = Array.isArray(doc.removidos) ? doc.removidos : [];
    return doc;
  }

  function mergeDocs(a, b) {
    const removed = new Set([...a.removidos, ...b.removidos]);
    const byId = new Map();
    for (const it of [...a.itens, ...b.itens]) {
      if (removed.has(it.id)) continue;
      const old = byId.get(it.id);
      if (!old || (it.atualizado || '') > (old.atualizado || '')) byId.set(it.id, it);
    }
    const conf = Object.assign({}, a.conferidos);
    for (const [cid, list] of Object.entries(b.conferidos)) {
      conf[cid] = Array.from(new Set([...(conf[cid] || []), ...list])).sort((x, y) => x - y);
    }
    return Object.assign(emptyDoc(), a, { itens: [...byId.values()], conferidos: conf, removidos: [...removed] });
  }

  function writeLocal(dirty) {
    try { localStorage.setItem(LS_DOC, JSON.stringify({ doc: S.doc, dirty, mode: S.mode })); } catch (e) { /* cheio */ }
  }

  function persist() {
    S.doc.atualizado = nowIso();
    writeLocal(true);
    if (S.mode === 'file') scheduleSave(500);
    if (S.mode === 'github') scheduleSave(2500); // cada gravação é um commit: junta as edições
    updateCounts();
  }

  function scheduleSave(ms) {
    clearTimeout(S.saveTimer);
    setSaveState('saving');
    S.saveTimer = setTimeout(saveNow, ms);
  }

  function flushSave() {
    if (!S.saveTimer || S.saving) return;
    clearTimeout(S.saveTimer);
    saveNow();
  }

  async function saveNow() {
    S.saveTimer = null;
    if (S.saving) { scheduleSave(400); return; }
    S.saving = true;
    try {
      if (S.mode === 'file') {
        const r = await fetch(API, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(S.doc),
        });
        if (!r.ok) throw new Error(r.status);
      } else if (S.mode === 'github') {
        await ghSave();
      }
      writeLocal(false);
      S.lastErr = '';
      setSaveState('saved');
    } catch (e) {
      S.lastErr = S.mode === 'github' ? ghErrText(e) : 'o servidor da conferência não respondeu';
      setSaveState('error');
      toast(S.mode === 'github'
        ? `Não gravou no GitHub: ${S.lastErr}. A anotação ficou guardada neste aparelho e vai na próxima gravação.`
        : 'Não consegui gravar no arquivo. A anotação ficou guardada neste navegador.', 9000);
    } finally { S.saving = false; }
  }

  // Explica em palavras simples por que o GitHub recusou a gravação
  function ghErrText(e) {
    if (e.status === 401) return 'o token venceu ou foi revogado. Desconecte e cole um token novo';
    if (e.status === 403 || e.status === 404) return 'o token abre os textos, mas não tem permissão para gravar. No GitHub, edite o token e ponha Contents em "Read and write"';
    if (!e.status) return 'sem conexão com o GitHub';
    return e.message;
  }

  async function ghSave() {
    const g = S.gh.cfg;
    if (!S.gh.branchOk) { await S.gh.api.ensureBranch(g.notesBranch, g.dataRef); S.gh.branchOk = true; }
    const msg = () => `conferência (${OBRA.pt}): ${S.doc.itens.length} anotações`;
    try {
      S.gh.notesSha = await S.gh.api.writeFile(OBRA.notas, g.notesBranch, JSON.stringify(S.doc, null, 1) + '\n', S.gh.notesSha, msg());
    } catch (e) {
      if (!e.conflict) throw e;
      // Outro aparelho gravou antes: junta as duas versões e grava de novo
      const f = await S.gh.api.readFile(OBRA.notas, g.notesBranch);
      if (f) { S.doc = mergeDocs(normalizeDoc(JSON.parse(f.text)), S.doc); S.gh.notesSha = f.sha; }
      S.gh.notesSha = await S.gh.api.writeFile(OBRA.notas, g.notesBranch, JSON.stringify(S.doc, null, 1) + '\n', S.gh.notesSha, msg());
      if (S.cur && S.cur.ch) { decorateAll(); renderSide(); renderPanel(); updateCounts(); }
    }
  }

  function setSaveState(state) {
    const el = $('#rvSave');
    const where = S.mode === 'github' ? 'no GitHub' : 'no arquivo';
    const T = {
      saved: ['file', 'Salvo ' + where],
      saving: ['file', 'Salvando…'],
      error: ['error', 'Não gravou'],
      local: ['local', 'Só neste navegador'],
    }[state];
    el.className = 'rv-save is-' + T[0];
    $('#rvSaveDot').className = 'rv-save-dot is-' + T[0];
    $('#rvMenuToggle').title = T[1];
    el.textContent = T[1];
    el.title = state === 'local'
      ? 'Aberta sem o servidor da conferência: as anotações ficam só neste navegador. Use Exportar para levá-las a outro lugar.'
      : state === 'error' ? `Não gravou${S.lastErr ? ': ' + S.lastErr : ''}. As anotações estão guardadas neste aparelho e serão enviadas na próxima gravação.`
        : S.mode === 'github' ? `Anotações gravadas no repositório ${S.gh.cfg.owner}/${S.gh.cfg.repo}, branch ${S.gh.cfg.notesBranch}`
          : 'Anotações gravadas em ' + OBRA.notas;
  }

  // ─── Conectar ao GitHub (versão publicada) ──────────────────
  function showConnect(bad) {
    const g = CFG.github;
    document.body.classList.add('is-connect');
    $('#rvContent').innerHTML = `
      <section class="rv-connect">
        <h1>Conectar ao GitHub</h1>
        <p>Os textos do ${esc(OBRA.pt)} ficam no repositório privado <b>${esc(g.owner)}/${esc(g.repo)}</b>.
          Para abri-los aqui e gravar suas anotações lá, cole um token do GitHub. Ele fica guardado só neste aparelho.</p>
        ${bad ? '<p class="rv-connect-err">O token guardado não abre o repositório (venceu ou foi revogado). Gere outro e cole abaixo.</p>' : ''}
        <ol>
          <li>Abra <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a> (já conectado à sua conta).</li>
          <li>Em <i>Token name</i>, escreva “Conferência”. Em <i>Expiration</i>, escolha a validade que preferir.</li>
          <li>Em <i>Repository access</i>, marque <i>Only select repositories</i> e escolha <b>${esc(g.repo)}</b>.</li>
          <li>Em <i>Permissions → Repository permissions</i>, ponha <i>Contents</i> em <b>Read and write</b>.</li>
          <li>Clique em <i>Generate token</i>, copie o token e cole aqui:</li>
        </ol>
        <form id="rvConnectForm" class="rv-connect-form" autocomplete="off">
          <input type="password" id="rvToken" placeholder="github_pat_…" aria-label="Token do GitHub" required>
          <button type="submit" class="rv-btn">Conectar</button>
        </form>
        <p class="rv-connect-msg" id="rvConnectMsg"></p>
      </section>`;
    $('#rvConnectForm').addEventListener('submit', async e => {
      e.preventDefault();
      const token = $('#rvToken').value.trim();
      const msg = $('#rvConnectMsg');
      if (!token) return;
      msg.textContent = 'Verificando…';
      try {
        await window.RevisaoGitHub.client({ owner: g.owner, repo: g.repo, token }).check();
        localStorage.setItem(LS_TOKEN, token);
        location.reload();
      } catch (err) {
        msg.textContent = err.status === 401 ? 'Token inválido.'
          : err.status === 404 || err.status === 403 ? `Esse token não tem acesso ao repositório ${g.repo}. Confira o passo 3.`
            : 'Não consegui falar com o GitHub (' + err.message + '). Confira a internet.';
      }
    });
    setTimeout(() => $('#rvToken') && $('#rvToken').focus(), 50);
  }

  async function disconnect() {
    // Antes de sair, tenta mandar o que ainda não foi gravado
    const pending = () => { const l = readLocal(); return !!(l && l.dirty); };
    if (S.saveTimer || pending()) { clearTimeout(S.saveTimer); await saveNow(); }
    const keep = pending();
    const msg = keep
      ? 'Há anotações que ainda não foram gravadas no GitHub. Elas continuam guardadas neste aparelho e serão enviadas quando você conectar de novo (use Exportar se quiser uma cópia).\n\nDesconectar mesmo assim?'
      : 'Desconectar este aparelho? O token e os textos guardados aqui serão apagados (as anotações já gravadas continuam no repositório).';
    if (!confirm(msg)) return;
    localStorage.removeItem(LS_TOKEN);
    if (!keep) localStorage.removeItem(LS_DOC);
    try { await caches.delete(GH_CACHE); } catch (e) { /* sem Cache Storage */ }
    location.reload();
  }

  // ─── Navegação ──────────────────────────────────────────────
  function buildVolSelect() {
    const sel = $('#rvVol');
    sel.innerHTML = S.vols.map(({ v }) =>
      `<option value="${v}">${v} · ${esc(volTitleJa(v))} — ${esc(volTitlePt(v))}</option>`).join('');
    // Obra de um volume só: o seletor de volume não ajuda
    $('#rvVolHead').hidden = S.vols.length < 2;
    $('#rvFScope option[value="vol"]').hidden = S.vols.length < 2;
    sel.addEventListener('change', () => {
      const first = S.chapters.find(c => c.vol === Number(sel.value));
      if (first) openChapter(first.cid);
    });
  }

  function renderSide() {
    if (!S.cur) return;
    renderGraus();
    const v = S.cur.vol;
    $('#rvVol').value = String(v);
    const temGraus = S.doc.itens.some(destNome);
    const mz = {};
    let chs = S.chapters.filter(c => c.vol === v);
    if (temGraus) chs.forEach(c => { mz[c.cid] = matrizDo(c.cid); });
    if (S.idxMotivo) chs = chs.filter(c => S.idxMotivo === 'dec' ? mz[c.cid].dec : mz[c.cid].cats[S.idxMotivo].n);
    // Mais graves primeiro: pior grau, depois quantos pontos de cada grau; no empate, a ordem do livro
    const porUrg = temGraus && S.idxUrg;
    if (porUrg) chs = chs.map((c, i) => [c, i]).sort((a, b) => {
      const x = mz[a[0].cid], y = mz[b[0].cid];
      return y.urg - x.urg || y.porGrau[0] - x.porGrau[0] || y.porGrau[1] - x.porGrau[1] || (y.fatos || 0) - (x.fatos || 0) || y.porGrau[2] - x.porGrau[2] || (y.st > 0) - (x.st > 0) || a[1] - b[1];
    }).map(x => x[0]);
    let grupo = null;
    const html = chs.map(c => {
      // Obra de artigos: separa pela publicação de origem
      let sep = '';
      if (!porUrg && c.grupo != null && c.grupo !== grupo) { grupo = c.grupo; sep = `<div class="rv-side-sep">${esc(grupo)}</div>`; }
      const n = c.sub.topics.length;
      const notes = S.doc.itens.filter(it => it.capitulo === c.cid).reduce((k, it) => k + openQuestions(it).n, 0);
      const on = c.cid === S.cur.cid;
      let chips = '';
      if (on && S.cur.ch && !OBRA.artigo) {
        const withNotes = new Set(S.doc.itens.filter(it => it.capitulo === c.cid).map(it => it.topico));
        chips = `<div class="rv-topics">${S.cur.ch.topics.map(t =>
          `<button class="rv-topic-chip${withNotes.has(t.num) ? ' has-notes' : ''}" data-go="t-${pad3(t.num)}" title="${esc(t.titlePt)}">${pad3(t.num)}</button>`).join('')}</div>`;
      }
      const m = mz[c.cid];
      const pol = m ? S.doc.itens.filter(it => it.capitulo === c.cid && it.tipo === 'sugestao' && it.status === 'pendente' && it.peso === 'polimento' && !destNome(it)).length : 0;
      const meta = [OBRA.artigo ? '' : `${n} tópicos`, m && m.st ? `${m.st} a classificar` : '', pol ? `${pol} de polimento` : '', notes ? `? ${notes} pergunta${notes > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
      return `${sep}<button class="rv-chap${on ? ' is-on' : ''}" data-cid="${c.cid}">
          ${m ? urgHtml(m) : ''}<span class="rv-chap-ja">${esc(c.sub.label_ja || '')}</span>
          <span class="rv-chap-pt">${OBRA.artigo && !c.fora ? `<span class="rv-chap-n">${c.k + 1}.</span> ` : ''}${esc(c.sub.title_pt || c.cid)}${c.fora ? ' <span class="rv-fora-tag">fora do original</span>' : ''}${c.nova ? ' <span class="rv-nova-tag">tradução nova</span>' : ''}${c.pulados ? ` <span class="rv-nova-tag" title="Parágrafos do original que o livro não traz">${c.pulados} fora do livro</span>` : ''}</span>
          ${meta ? `<span class="rv-chap-meta">${meta}</span>` : ''}${m ? grausIndice(m) : ''}
        </button>${chips}`;
    }).join('');
    $('#rvChapters').innerHTML = legendaIndice() + (html || '<p class="rv-empty">Nenhum texto com esse tipo.</p>');
  }

  async function openChapter(cid, hash) {
    const info = chapInfo(cid);
    if (!info) { $('#rvContent').innerHTML = `<p class="rv-empty">Capítulo não encontrado: ${esc(cid)}</p>`; return; }
    closeForm(); hideSelBar();
    parkPop();
    $('#rvContent').innerHTML = '<p class="rv-loading">Carregando…</p>';
    S.cur = { cid, vol: info.vol, sub: info.sub, ch: null };
    renderWhere();
    let item;
    // Nos livros, os dois lados já vieram: não é preciso baixar o texto do site
    try { item = S.original[cid] ? { id: cid } : await loadItem(cid); } catch (e) {
      $('#rvContent').innerHTML = `<p class="rv-empty">Não consegui carregar o capítulo (${esc(e.message)}).</p>`; return;
    }
    if (S.cur.cid !== cid) return; // trocou de capítulo enquanto carregava
    if (!item) { $('#rvContent').innerHTML = `<p class="rv-empty">Capítulo sem texto: ${esc(cid)}</p>`; return; }
    S.cur.ch = OBRA.build(item, info);
    // Título japonês que o índice não tem: o do próprio texto
    if (OBRA.artigo && !info.sub.label_ja) info.sub.label_ja = S.cur.ch.topics[0].titleJa;
    renderChapter();
    renderSide();
    renderPanel();
    const url = new URL(location.href);
    url.searchParams.set('obra', OBRA_ID);
    url.searchParams.set('cap', cid);
    url.hash = hash || '';
    history.replaceState(null, '', url);
    localStorage.setItem(LS_POS, cid);
    if (hash) goTo(hash.replace(/^#/, ''));
    else window.scrollTo(0, 0);
  }

  function renderWhere() {
    const c = S.cur;
    const i = S.chapters.findIndex(x => x.cid === c.cid);
    // O nome da obra fica só à esquerda (rvBrand); no centro, a posição em cima e o título embaixo, que abre o índice
    const meta = OBRA.artigo ? numCap(S.chapters[i]) : `Vol. ${c.vol} · ${esc(volTitlePt(c.vol))}`;
    $('#rvWhereMeta').innerHTML = meta;
    $('#rvWhereTitle').textContent = c.sub.title_pt || '';
    $('#rvPrev').disabled = i <= 0;
    $('#rvNext').disabled = i >= S.chapters.length - 1;
    document.title = `${c.sub.title_pt || c.cid} — Conferência`;
  }

  // "12 de 56" nos capítulos do original; "fora da numeração" nos que entram à parte
  function numCap(c) { return !c || c.fora ? 'fora da numeração' : `${c.k + 1} de ${S.numerados || S.chapters.length}`; }

  function stepChapter(d) {
    if (!S.cur) return;
    const i = S.chapters.findIndex(x => x.cid === S.cur.cid);
    const n = S.chapters[i + d];
    if (n) openChapter(n.cid);
  }

  function goTo(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ block: 'start' });
    if (el.classList.contains('rv-row')) {
      el.classList.remove('is-target'); void el.offsetWidth; el.classList.add('is-target');
    }
  }

  // ─── Capítulo ───────────────────────────────────────────────
  // "De onde vem cada texto": só nos livros que reúnem textos de várias publicações (S.fontes).
  // Fica fechada no alto do texto; clicar numa linha abre aquele texto.
  function fontesHtml(cid) {
    if (!S.fontes.length) return '';
    let cap = null;
    const linhas = S.fontes.map(f => {
      const p = S.ptLivro[f.id];
      const [a, b] = (p && p.paginas) || f.paginas;
      const n = f.capitulo === cap ? '' : f.capitulo;
      cap = f.capitulo;
      return `<tr${f.id === cid ? ' class="is-on" aria-current="true"' : ''}>
          <td class="n">${n}</td>
          <td><button type="button" data-fonte="${f.id}">${esc(p ? p.titulo : f.titulo_livro)}</button>
            <span class="pag">p. ${a}${a !== b ? '–' + b : ''}${f.trecho || f.trechos ? (f.trechos && f.trechos.length > 1 ? ' · trechos de duas falas' : ' · só um trecho do original') : ''}</span></td>
          <td lang="ja" class="ja">${esc(f.titulo_ja)}</td>
          <td title="${esc(f.fonte_ja)}">${esc(f.publicacao)}</td>
          <td class="data">${esc(f.data)}</td>
        </tr>`;
    }).join('');
    return `<details class="rv-fontes">
        <summary>De onde vem cada texto deste livro</summary>
        <p>O livro reúne textos de várias publicações. Clique num título para abrir o texto.</p>
        <div class="rv-fontes-rolo"><table>
          <thead><tr><th>Nº</th><th>No livro</th><th>Título original</th><th>Publicação</th><th>Data</th></tr></thead>
          <tbody>${linhas}</tbody>
        </table></div>
      </details>`;
  }

  // Livro de que só há a lista das fontes (OBRA.soLista): a página é a lista, aberta, com as observações em cada linha
  async function renderLista() {
    const ind = await getJSON(`data/${OBRA.soLista}.json`);
    const caps = ind.capitulos, sem = caps.filter(f => !f.registros.length).length;
    document.title = `${OBRA.pt} — De onde vem cada texto`;
    $('#rvContent').innerHTML = `<header class="rv-chapter-head">
        <h1>${esc(ind.titulo_pt)}</h1>
        <div class="meta">${esc(ind.fonte)} · ${caps.length} textos</div>
      </header>
      <section class="rv-fontes rv-fontes-so">
        <h2>De onde vem cada texto deste livro</h2>
        <p>Deste volume há só a lista das fontes; os textos ainda não estão na conferência.${sem ? ` De ${sem} textos, o original não foi achado.` : ''}</p>
        <div class="rv-fontes-rolo"><table>
          <thead><tr><th>Nº</th><th>No livro</th><th>Título original</th><th>Publicação</th><th>Data</th></tr></thead>
          <tbody>${caps.map(f => {
            const [a, b] = f.paginas;
            const parte = f.parcial > 1 ? ' · trechos de duas falas' : f.parcial ? ' · só um trecho do original' : '';
            return `<tr${f.registros.length ? '' : ' class="sem-fonte"'}>
              <td class="n">${f.capitulo}</td>
              <td><b>${esc(f.titulo_livro)}</b>
                <span class="pag">p. ${a}${a !== b ? '–' + b : ''}${parte}</span>${f.obs ? `<span class="obs">${esc(f.obs)}</span>` : ''}</td>
              <td lang="ja" class="ja">${esc(f.titulo_ja || '—')}</td>
              <td title="${esc(f.fonte_ja)}">${esc(f.publicacao)}</td>
              <td class="data">${esc(f.data || '—')}</td>
            </tr>`;
          }).join('')}</tbody>
        </table></div>
      </section>`;
  }

  // "De onde vem", nos livros que são uma obra só (S.origem): obra, data e o que falta em relação ao original;
  // embaixo, sempre à vista, a versão anterior deste texto, quando há. O capítulo à parte tem a própria ressalva.
  function origemHtml(cid, fora) {
    const o = S.origem;
    if (!o || fora) return '';
    const ant = (o.anteriores || {})[cid] || [];
    const linha = a => `「<span lang="ja">${esc(a.titulo_ja)}</span>」, em ${inlineMd(a.onde)}${a.parte ? ` <span class="parte">(${esc(a.parte)})</span>` : ''}`;
    return `<details class="rv-fontes rv-origem">
        <summary>De onde vem: ${inlineMd(o.resumo)} <span class="falta">${esc(o.falta)}</span></summary>
        ${o.textos.map(t => `<p>${inlineMd(t)}</p>`).join('')}
      </details>${ant.length ? `<div class="rv-anterior"><b>${ant[0].igual ? 'Este texto já tinha saído antes, quase igual' : ant.length > 1 ? 'Este texto reescreve textos anteriores' : 'Este texto reescreve um anterior'}:</b> ${ant.length > 1 ? `<ul>${ant.map(a => `<li>${linha(a)}</li>`).join('')}</ul>` : linha(ant[0]) + '.'}</div>` : ''}`;
  }

  function renderChapter() {
    const { ch, sub, vol, cid } = S.cur;
    const info = chapInfo(cid);
    const meta = OBRA.artigo
      ? [info.fora ? `${OBRA.pt} · capítulo à parte, fora da numeração do original` : `${OBRA.pt} · artigo ${info.k + 1} de ${S.numerados || S.chapters.length}`, ch.fonte ? `<span lang="ja">${esc(ch.fonte)}</span>` : '',
        OBRA.livro && !ch.original ? 'japonês modernizado do site (sem o original)' : '',
        OBRA.livro ? (ch.ptLivro ? 'português: ' + esc(ch.ptLivro) : ch.ptNovo ? 'português: não está no livro — tradução nova (IA)' : 'português: não está no livro — a traduzir') : '']
      : [`Volume ${vol} · ${esc(volTitlePt(vol))} · ${ch.topics.length} tópicos`];
    if (!CFG.publicado && OBRA.leitor) meta.push(`<a href="reader.html?pub=${OBRA.pub}&id=${encodeURIComponent(cid)}" target="_blank" rel="noopener">abrir no leitor</a>`);
    let html = `<header class="rv-chapter-head">
        <div class="ja">${esc([volTitleJa(vol), sub.label_ja].filter(Boolean).join('　'))}</div>
        <h1>${esc(sub.title_pt || '')}</h1>
        <div class="meta">${meta.filter(Boolean).join(' · ')}</div>
      </header>`;
    html += '<div class="rv-graus" id="rvGraus" hidden></div>' + fontesHtml(cid) + origemHtml(cid, info.fora);
    if (ch.ressalva) {
      html += `<p class="rv-fora-aviso"><b>Capítulo fora do original.</b> ${esc(ch.ressalva)}</p>`;
    }
    if (ch.obs) {
      html += `<p class="rv-fora-aviso"><b>O livro e o original.</b> ${esc(ch.obs)}</p>`;
    }
    if (ch.ptNovo) {
      html += `<p class="rv-nova-aviso"><b>Tradução nova</b>, ${esc(ch.ptNovo)}. Este capítulo não está no livro; o português ao lado não é texto publicado.</p>`;
    }
    if (ch.trechosNovos) {
      const n = Object.keys(ch.trechosNovos).length;
      html += `<p class="rv-nova-aviso"><b>O que o livro abreviou.</b> ${n > 1 ? `${n} parágrafos do original não estão` : 'Um parágrafo do original não está'} no livro. ${n > 1 ? 'Aparecem' : 'Aparece'} abaixo em azul, com o rótulo “não está no livro”. Essa tradução não existia: foi feita${S.ptTrechosFeita ? ' em ' + esc(S.ptTrechosFeita) : ' agora'}, por IA, a partir do japonês, só para se saber o que ficou de fora. Não é texto publicado. Os cortes no meio de um parágrafo estão nas sugestões marcadas como “Perda”.</p>`;
    }
    if (ch.outros) {
      html += `<p class="rv-empty">O registro japonês traz também ${ch.outros} parágrafo${ch.outros > 1 ? 's' : ''} em inglês depois do texto; ficaram de fora da comparação.</p>`;
    }
    if (ch.missingJa.length) {
      html += `<p class="rv-empty">Tópicos sem o japonês correspondente: ${ch.missingJa.map(pad3).join(', ')}</p>`;
    }
    ch.topics.forEach((t, k) => {
      const tid = 't-' + pad3(t.num);
      const date = (sub.topics[k] && sub.topics[k].date) || '';
      html += `<section class="rv-topic" id="${tid}" data-t="${t.num}">
        <div class="rv-topic-head" data-t="${t.num}">
          <div class="rv-topic-num">${OBRA.artigo ? '' : pad3(t.num)}</div>
          <div class="rv-cell rv-cell-ja"><p class="rv-text" lang="ja" data-side="ja" data-p="-1" data-t="${t.num}">${esc(t.titleJa)}</p></div>
          <div class="rv-cell rv-cell-pt"><p class="rv-text" data-side="pt" data-p="-1" data-t="${t.num}">${inlineMd(t.titlePt)}</p></div>
          <div class="rv-cell-notes"></div>
          <div class="rv-row-notes" hidden></div>
        </div>
        <div class="rv-topic-tools">
          <span class="rv-topic-date">${date ? esc(date) : ''}</span>
          <span class="rv-topic-notes" data-notes="${t.num}"></span>
        </div>`;
      t.rows.forEach((r, ri) => { html += rowHtml(t, r, ri); });
      html += '</section>';
    });
    const box = $('#rvContent');
    box.innerHTML = html;
    box.classList.toggle('is-nova', !!ch.ptNovo);
    $$('.rv-text', box).forEach(el => { el._html = el.innerHTML; });
    decorateAll();
    showHelp();
  }

  function rowHtml(t, r, ri) {
    if (r.seg) return r.seg.map((g, k) => segRowHtml(t, r, ri, k)).join('');
    const nj = r.ja.length, np = r.pt.length;
    // Linha só com subtítulo do livro ("## …"): é natural não ter japonês, sem aviso
    const sub = !nj && np && r.pt.every(j => /^#{2,3}\s/.test(t.pt[j]));
    // Verde = pergunta de um fiel (Shinchi). Nos livros não há perguntas e respostas: frase que termina em "?" não conta
    const isQ = !OBRA.artigo && (r.pt.some(j => A.ptKind(t.pt[j]) === 'q') || (ri === 0 && r.ja.some(i => i === 0 && A.jaKind(t.ja[0]) === 'q')));
    const isNote = r.ja.some(i => A.jaKind(t.ja[i]) === 'note') || r.pt.some(j => A.ptKind(t.pt[j]) === 'note');
    const ja = nj ? r.ja.map(i => `<p class="rv-text" lang="ja" data-side="ja" data-p="${i}" data-t="${t.num}">${esc(t.ja[i])}</p>`).join('')
      : sub ? '' : `<span>${OBRA.livro && r.pt.every(j => /^Nota (\d+ )?do livro:/.test(t.pt[j])) ? 'Nota do livro em português' : 'Sem parágrafo correspondente no japonês'}</span>`;
    const novos = np ? [] : r.ja.map(i => (S.cur.ch.trechosNovos || {})[i]).filter(Boolean);
    const pt = novos.length ? `<div class="rv-pulado"><span class="rv-pulado-rot">Não está no livro · tradução nova${S.ptTrechosFeita ? `, de ${esc(S.ptTrechosFeita)}` : ''}</span>${novos.map(x => `<p>${inlineMd(x)}</p>`).join('')}</div>`
      : np ? r.pt.map(j => `<p class="rv-text" data-side="pt" data-p="${j}" data-t="${t.num}">${inlineMd(t.pt[j])}</p>`).join('')
      : `<span>${OBRA.livro && !t.pt.length ? 'A traduzir' : 'Sem tradução correspondente'}</span>`;
    return `<div class="rv-row${isQ ? ' is-q' : ''}${isNote ? ' is-note' : ''}" id="t-${pad3(t.num)}-r${ri}" data-t="${t.num}" data-r="${ri}">
        <div class="rv-gutter"><button class="rv-add" data-add="${ri}" title="Perguntar sobre este parágrafo" aria-label="Perguntar sobre este parágrafo">?</button></div>
        <div class="rv-cell rv-cell-ja${nj || sub ? '' : ' is-empty'}">${ja}</div>
        <div class="rv-cell rv-cell-pt${np ? '' : novos.length ? ' is-pulado' : ' is-empty'}">${pt}</div>
        <div class="rv-cell-notes"></div>
        <div class="rv-row-notes" hidden></div>
      </div>`;
  }

  // Um parágrafo japonês longo, partido nas frases de cada parágrafo português:
  // cada pedaço é uma linha, todos com o mesmo data-p (o parágrafo do original).
  // Com vários parágrafos japoneses na linha, r.seg[k] é a lista dos trechos: [{ i: parágrafo, t: texto }]
  function segRowHtml(t, r, ri, k) {
    const j = r.pt[k];
    const partes = Array.isArray(r.seg[k]) ? r.seg[k] : r.seg[k] ? [{ i: r.ja[0], t: r.seg[k] }] : [];
    const id = `t-${pad3(t.num)}-r${ri}${k ? '-' + k : ''}`;
    const vazio = !partes.length && !/^#{2,3}\s/.test(t.pt[j]);     // frase do português que não vem do japonês
    return `<div class="rv-row rv-row-seg${k ? ' is-cont' : ''}" id="${id}" data-t="${t.num}" data-r="${ri}">
        <div class="rv-gutter"><button class="rv-add" data-add="${ri}" title="Perguntar sobre este parágrafo" aria-label="Perguntar sobre este parágrafo">?</button></div>
        <div class="rv-cell rv-cell-ja${vazio ? ' is-empty' : ''}">${vazio ? '<span>Sem trecho correspondente no japonês</span>' : partes.map(x => `<p class="rv-text" lang="ja" data-side="ja" data-p="${x.i}" data-seg="${k}" data-t="${t.num}">${esc(x.t)}</p>`).join('')}</div>
        <div class="rv-cell rv-cell-pt"><p class="rv-text" data-side="pt" data-p="${j}" data-t="${t.num}">${inlineMd(t.pt[j])}</p></div>
        <div class="rv-cell-notes"></div>
        <div class="rv-row-notes" hidden></div>
      </div>`;
  }

  // ─── Marcas no texto ────────────────────────────────────────
  function textOf(el) { return el.textContent; }

  function commonSuffix(a, b) { let n = 0; while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++; return n; }
  function commonPrefix(a, b) { let n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n++; return n; }

  function locate(text, it) {
    if (!it.trecho) return null;
    const L = it.trecho.length;
    let best = -1, bs = -1, i = text.indexOf(it.trecho);
    while (i >= 0) {
      const sc = commonSuffix(text.slice(0, i), it.antes || '') + commonPrefix(text.slice(i + L), it.depois || '');
      if (sc > bs) { bs = sc; best = i; }
      i = text.indexOf(it.trecho, i + 1);
    }
    return best < 0 ? null : [best, best + L];
  }

  // Envolve o intervalo [start, end) do texto de el em elementos criados por make()
  function wrapRange(el, start, end, make) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const segs = [];
    let pos = 0, node;
    while ((node = walker.nextNode())) {
      const len = node.nodeValue.length;
      const a = Math.max(start, pos), b = Math.min(end, pos + len);
      if (a < b) segs.push([node, a - pos, b - pos]);
      pos += len;
      if (pos >= end) break;
    }
    for (const [n, a, b] of segs) {
      const r = document.createRange();
      r.setStart(n, a); r.setEnd(n, b);
      const w = make();
      r.surroundContents(w);
    }
  }

  function itemsAt(cid, t, side, p) {
    return S.doc.itens.filter(it => it.capitulo === cid && it.topico === t && it.lado === side && it.paragrafo === p);
  }

  function parsAt(cid, t, side, p) {
    return S.doc.itens.filter(it => it.par && it.par.trecho && it.capitulo === cid &&
      (it.par.topico != null ? it.par.topico : it.topico) === t && it.par.lado === side && it.par.paragrafo === p);
  }

  function decorate(el) {
    if (el._html == null) return;
    el.innerHTML = el._html;
    const t = Number(el.dataset.t), side = el.dataset.side, p = Number(el.dataset.p);
    const text = textOf(el);
    const its = itemsAt(S.cur.cid, t, side, p);
    // Comentários do parágrafo inteiro (sem trecho): ficam como etiquetas na linha
    for (const it of its) {
      if (!it.trecho) continue;
      const at = locate(text, it);
      if (!at) { if (!S.found.get(it.id)) S.found.set(it.id, false); continue; }
      S.found.set(it.id, true);
      wrapRange(el, at[0], at[1], () => {
        const m = document.createElement('mark');
        m.className = `rv-mk rv-mk-${kind(it)}${destCls(it)}${it.status !== 'pendente' ? ' is-closed' : ''}`;
        m.dataset.id = it.id;
        m.title = itemTooltip(it);
        return m;
      });
    }
    // A mesma anotação marcada também no outro lado (campo par: lado, paragrafo, trecho, antes, depois)
    for (const it of parsAt(S.cur.cid, t, side, p)) {
      const at = locate(text, it.par);
      if (!at) { if (!S.found.get(it.id + '#par')) S.found.set(it.id + '#par', false); continue; }
      S.found.set(it.id + '#par', true);
      wrapRange(el, at[0], at[1], () => {
        const m = document.createElement('mark');
        m.className = `rv-mk rv-mk-${kind(it)}${destCls(it)} is-par${it.status !== 'pendente' ? ' is-closed' : ''}`;
        m.dataset.id = it.id;
        m.title = itemTooltip(it);
        return m;
      });
    }
  }

  function itemTooltip(it) {
    if (it.pergunta) return 'Sua pergunta: ' + (it.nota || '');
    if (it.duvida) return 'Dúvida: ' + (it.titulo || '');
    if (it.tipo === 'sugestao') return 'Sugestão de tradução: ' + (it.proposta || '');
    if (it.tipo === 'relacionado') return 'Ensinamento relacionado: ' + (it.titulo || '');
    const head = it.titulo || [it.termo, it.leitura].filter(Boolean).join(' · ');
    return 'Nota do tradutor' + (head ? ': ' + head : '');
  }

  function decorateAll() {
    if (!S.cur || !S.cur.ch) return;
    S.found.clear();
    $$('#rvContent .rv-text').forEach(el => decorate(el));
    renderMovidos();
    renderRowNotes();
    renderMargin();
    updateTopicCounts();
  }

  // O livro mudou um trecho de lugar: o japonês fica ao lado de um espaço em branco e parece não ter tradução.
  // Onde duas ou mais anotações marcam o japonês de uma linha e o português de outra, a linha ganha um aviso com atalho.
  function renderMovidos() {
    $$('#rvContent .rv-movido').forEach(x => x.parentNode.removeChild(x));
    if (!OBRA.livro) return;
    const rows = $$('#rvContent .rv-row');
    const byId = new Map(S.doc.itens.map(it => [it.id, it]));
    rows.forEach((row, ri) => {
      const alvo = new Map();
      new Set($$('.rv-cell-ja mark.rv-mk', row).map(m => m.dataset.id)).forEach(id => {
        const it = byId.get(id);
        if (!it || it.status === 'recusada') return;
        const pp = it.lado === 'pt' ? it.paragrafo : it.par && it.par.lado === 'pt' ? it.par.paragrafo : null;
        if (pp == null || pp < 0) return;
        const el = $(`#rvContent .rv-text[data-side="pt"][data-t="${it.topico}"][data-p="${pp}"]`);
        const r2 = el && el.closest('.rv-row');
        if (r2 && r2 !== row) alvo.set(r2, (alvo.get(r2) || 0) + 1);
      });
      const cell = $('.rv-cell-pt', row);
      [...alvo].filter(([, n]) => n >= 2).forEach(([r2, n]) => {
        const acima = rows.indexOf(r2) < ri;
        const d = document.createElement('div');
        d.className = 'rv-movido';
        d.innerHTML = `<span>O livro traduziu parte deste trecho em outro parágrafo, mais ${acima ? 'acima' : 'abaixo'} (${n} anotações ligam os dois).</span> <button type="button" data-ir="${r2.id}">Ver o parágrafo ${acima ? '↑' : '↓'}</button>`;
        cell.appendChild(d);
      });
    });
  }

  function renderRowNotes() {
    // Comentários sem trecho: na linha do parágrafo ou, os do título, no cabeçalho do tópico
    $$('#rvContent .rv-row, #rvContent .rv-topic-head').forEach(row => {
      const box = $('.rv-row-notes', row);
      const t = Number(row.dataset.t);
      const ps = $$('.rv-text', row).map(el => [el.dataset.side, Number(el.dataset.p)]);
      const its = S.doc.itens.filter(it => it.capitulo === S.cur.cid && it.topico === t && !it.trecho &&
        ps.some(([s, p]) => s === it.lado && p === it.paragrafo));
      box.hidden = !its.length;
      const label = its.some(it => it.fio) ? '<span class="rv-row-notes-label">Sobre o capítulo:</span>' : '';
      box.innerHTML = label + its.map(it => `<button class="rv-row-note t-${kind(it)}" data-id="${it.id}" title="${esc(itemTooltip(it))}">${it.pergunta || it.duvida ? '?' : '◇'} ${esc(chipText(it))}</button>`).join('');
    });
  }

  // ─── Notas na margem ────────────────────────────────────────
  // Cada anotação vira um cartão na coluna da direita, na linha do seu trecho
  // (a marca principal; se ela não aparece, a do outro lado).
  function renderMargin() {
    const boxes = $$('#rvContent .rv-cell-notes');
    boxes.forEach(b => { b.innerHTML = ''; });
    if (!boxes.length) return;
    const first = new Map();
    for (const m of $$('#rvContent mark.rv-mk')) {
      const id = m.dataset.id, par = m.classList.contains('is-par');
      const cur = first.get(id);
      if (!cur || (cur.par && !par)) first.set(id, { m, par });
    }
    const byRow = new Map();
    for (const it of S.doc.itens) {
      if (it.capitulo !== S.cur.cid || !first.has(it.id)) continue;
      const m = first.get(it.id).m, row = m.closest('.rv-row, .rv-topic-head');
      if (!row) continue;
      if (!byRow.has(row)) byRow.set(row, []);
      byRow.get(row).push({ it, m });
    }
    for (const [row, list] of byRow) {
      list.sort((a, b) => (a.m.compareDocumentPosition(b.m) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1);
      const box = $('.rv-cell-notes', row);
      if (box) box.innerHTML = list.map(({ it }) => marginCard(it)).join('');
    }
    if (S.curCard && !cardEl(S.curCard)) S.curCard = null;
    if (S.curCard) setCurCard(S.curCard, false);
  }

  function cardEl(id) { return $(`#rvContent .rv-mcard[data-id="${CSS.escape(id)}"]`); }

  function marginCard(it) {
    const oq = openQuestions(it);
    let body = '';
    if (it.pergunta) body = `<p class="rv-mcard-text">${esc(it.nota || '')}</p>`;
    else if (it.tipo === 'sugestao') {
      body = `<p class="rv-mcard-prop">${esc(it.proposta || '')}</p>` +
        (it.nota ? `<p class="rv-mcard-text">${esc(it.nota)}</p>` : '');
    } else if (it.tipo === 'relacionado') {
      body = `<p class="rv-mcard-term">${esc(it.titulo || '')}</p><p class="rv-mcard-text">${esc(refsResumo(it))}</p>`;
    } else {
      const head = it.tipo === 'conceito'
        ? `<span class="ja" lang="ja">${esc(it.termo || '')}</span>${it.leitura ? ` <span class="rd">${esc(it.leitura)}</span>` : ''}`
        : esc(it.titulo || '');
      let txt = it.tipo === 'conceito' ? (it.explicacao || it.nota || '') : (it.nota || '');
      if (it.titulo && txt.startsWith(it.titulo)) txt = txt.slice(it.titulo.length).trim();
      body = (head ? `<p class="rv-mcard-term">${head}</p>` : '') + `<p class="rv-mcard-text">${esc(txt)}</p>`;
    }
    const st = oq.total ? `<span class="rv-mcard-q${oq.n ? '' : ' is-ok'}">${oq.n ? '? aguardando resposta' : '✓ respondida'}</span>`
      : it.status !== 'pendente' ? `<span class="rv-mcard-st">${esc(it.status)}</span>` : '';
    return `<div class="rv-mcard t-${kind(it)}${destCls(it)}${it.status !== 'pendente' ? ' is-closed' : ''}" data-id="${esc(it.id)}" tabindex="0">
        <div class="rv-mcard-type">${tipoNome(it)}${pesoTag(it)}${st}</div>${body}</div>`;
  }

  function hotItem(id, on) {
    $$(`#rvContent [data-id="${CSS.escape(id)}"]`).forEach(el => el.classList.toggle('is-hot', on));
  }

  // Cartão atual (teclado j/k ou clique): realçado, com as marcas acesas nos dois lados
  function setCurCard(id, scroll) {
    $$('#rvContent .is-cur').forEach(el => el.classList.remove('is-cur'));
    S.curCard = id;
    if (!id) return;
    $$(`#rvContent [data-id="${CSS.escape(id)}"]`).forEach(el => el.classList.add('is-cur'));
    if (scroll) {
      const m = $(`#rvContent mark[data-id="${CSS.escape(id)}"]`) || cardEl(id);
      if (m) m.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  function stepCard(d) {
    const cards = $$('#rvContent .rv-mcard').filter(c => c.offsetParent);
    if (!cards.length) return false;
    let i = cards.findIndex(c => c.dataset.id === S.curCard);
    if (i < 0) {
      // sem cartão atual: parte do primeiro que aparece na tela
      i = cards.findIndex(c => c.getBoundingClientRect().bottom > innerHeight * .15);
      if (i < 0) i = cards.length;
      if (d > 0) i -= 1;
    }
    i = Math.max(0, Math.min(cards.length - 1, i + d));
    setCurCard(cards[i].dataset.id, true);
    return true;
  }

  function marginOn() {
    const b = $('#rvContent .rv-cell-notes');
    return !!b && getComputedStyle(b).display !== 'none';
  }

  // Conceito e comentário são, para quem lê, a mesma coisa: a nota do tradutor (uma cor, um nome)
  function kind(it) {
    return it.pergunta ? 'comentario' : it.duvida ? 'duvida' : it.tipo === 'sugestao' ? 'sugestao' : it.tipo === 'relacionado' ? 'relacionado' : 'conceito';
  }

  function tipoNome(it) {
    return it.pergunta ? 'Sua pergunta' : it.duvida ? 'Dúvida' : it.tipo === 'sugestao' ? 'Sugestão de tradução'
      : it.tipo === 'relacionado' ? 'Ensinamento relacionado' : 'Nota do tradutor';
  }

  // Ensinamento relacionado: outros textos de Meishu-Sama que tratam do mesmo ponto (campo refs:
  // obra, local, data, ja, pt). É camada à parte: não é nota do tradutor nem sugestão.
  function refFonte(r) { return [r.obra, r.local, r.data].filter(Boolean).join(' · '); }
  function refsResumo(it) {
    const rs = it.refs || [];
    if (!rs.length) return it.semFonte ? 'Nenhum outro texto encontrado' : '';
    return rs.map(r => { const y = /(\d{4})(?!.*\d{4})/.exec(String(r.data || '')); return r.obra + (y ? ` (${y[1]})` : ''); }).join(' · ');
  }
  function refsHtml(it) {
    return (it.refs || []).map(r => `<div class="rv-ref">
        <div class="rv-ref-src">${esc(refFonte(r))}</div>
        <p class="rv-ref-ja" lang="ja">${esc(r.ja || '')}</p>
        ${r.pt ? `<p class="rv-ref-pt"><span class="rv-ref-tag">tradução nova (IA)</span>${esc(r.pt)}</p>` : ''}
        ${r.obs ? `<p class="rv-ref-obs">${esc(r.obs)}</p>` : ''}
      </div>`).join('');
  }

  // Peso da sugestão: o português diz outra coisa / falta ou sobra algo / só redação
  // É a primeira triagem, larga; a categoria (CATS) vem depois, ponto a ponto. Os nomes não repetem os das categorias.
  const PESOS = { sentido: 'Muda o sentido', perda: 'Falta ou sobra algo', polimento: 'Polimento' };
  // Sugestão de sentido ou de perda que ainda não recebeu categoria nem grau, numa obra que já tem destaques
  function aClassificar(it) { return it.tipo === 'sugestao' && !!PESOS[it.peso] && it.peso !== 'polimento' && !destNome(it) && S.doc.itens.some(destNome); }
  function pesoNome(it) { return (it.tipo === 'sugestao' && PESOS[it.peso]) || ''; }
  // Destaque: os pontos que merecem mais atenção, escolhidos um a um (campo `destaque` = o motivo, como está nos dados).
  // Só eles ganham a cor forte; o peso sozinho não destaca, porque há centenas de cada um.
  const DESTAQUES = { sentido: 'Troca de sentido', traducao: 'Erro de tradução', abreviado: 'Texto abreviado', adicionado: 'Texto adicionado', suavizacao: 'Suavização', perda: 'Humor ou imagem', termo: 'Termo', decidir: 'Para decidir' };
  function destNome(it) { return DESTAQUES[it.destaque] || ''; }
  // Na tela, os oito motivos dos dados juntam-se em cinco categorias (a cor). "Para decidir" não é categoria:
  // é uma marca à parte, e o ponto entra na categoria do seu peso.
  const CATS = [
    { k: 'sentido', nome: 'Distorção do sentido', varios: 'distorções do sentido', col: 'Sentido', diz: 'A frase inteira afirma outra coisa: outro sujeito, outra causa, o contrário, ou uma regra que mudou de alcance.' },
    { k: 'erro', nome: 'Erro de tradução', varios: 'erros de tradução', col: 'Erro', diz: 'Uma palavra, um termo ou um fato foi traduzido errado: nome próprio, número, parte do corpo, expressão lida ao pé da letra.' },
    { k: 'prof', nome: 'Perda de profundidade', varios: 'perdas de profundidade', col: 'Profund.', diz: 'O ensino chega, mas sem a força do original: suavização, humor, imagem, ditado.' },
    { k: 'falta', nome: 'Texto faltando', varios: 'textos faltando', col: 'Falta', diz: 'O livro cortou ou resumiu o que está no original.' },
    { k: 'acresc', nome: 'Não está no original', varios: 'fora do original', col: 'Acrésc.', diz: 'O livro pôs o que o original não diz.' },
  ];
  const CAT = Object.fromEntries(CATS.map(c => [c.k, c]));
  const CAT_DE = { sentido: 'sentido', traducao: 'erro', termo: 'erro', perda: 'prof', suavizacao: 'prof', abreviado: 'falta', adicionado: 'acresc' };
  function catDe(it) { return !destNome(it) ? '' : CAT_DE[it.destaque] || (it.peso === 'sentido' ? 'sentido' : it.peso === 'perda' ? 'prof' : 'erro'); }
  function catCurto(k) { return CAT[k].nome.toLowerCase(); }
  function aDecidir(it) { return !!destNome(it) && (it.destaque === 'decidir' || it.decidir === true); }
  // O grau (campo `grau`) é a distância do original: com quanto de diferente o leitor fica. Não mede se há erro (isso é a categoria),
  // e sim quanto do sentido se perdeu. Na tela, é a força da cor e a bolinha.
  const GRAUS = [
    { g: 3, dist: 'grande', curto: 'alterado', nome: 'Ensinamento alterado', diz: 'O livro ensina outra coisa, ou o centro do texto não chega ao leitor. Corrigir primeiro.' },
    { g: 2, dist: 'média', curto: 'incompleto', nome: 'Ensinamento incompleto', diz: 'A ideia geral chega, mas falta ou sobra uma parte que pesa.' },
    { g: 1, dist: 'pequena', curto: 'preservado', nome: 'Ensinamento preservado', diz: 'O ensino chega inteiro; perdeu-se a força, o humor, a imagem ou um detalhe.' },
  ];
  function grauDe(it) { return destNome(it) ? Math.min(3, Math.max(1, Number(it.grau) || 1)) : 0; }
  // Moral invertida (campo `moral: true`, só num ponto de distância grande): o leitor do português sai com a lição contrária
  // à do original. É o mais grave, e o texto que a tem leva a bolinha vermelha cheia. Marca-se pouco: é o texto, não a frase.
  const MORAL = { nome: 'Moral invertida', diz: 'O leitor do português sai com a lição contrária à do original. O mais grave de tudo.' };
  function moralDe(it) { return grauDe(it) === 3 && it.moral === true; }
  // A lição do texto inteiro (campo `licao` em `resumos`): o que sobra no fim da leitura. Nas obras que já a têm, é ela a bolinha
  // do índice e do alto do texto, e os fatos errados (campo `fato`: data, escritura, religião, pessoa, corpo, doença) contam à parte.
  const LICOES = [
    { k: 'invertida', r: 4, curto: 'invertida', nome: 'Lição invertida', diz: 'O leitor do português sai com a lição contrária à do original.' },
    { k: 'trocada', r: 3, curto: 'trocada', nome: 'Lição trocada ou cortada', diz: 'A tese, a causa ou a conclusão do texto é outra, ou não chega ao leitor.' },
    { k: 'incompleta', r: 2, curto: 'incompleta', nome: 'Lição incompleta', diz: 'A lição chega, mas falta ou sobra uma parte que pesa.' },
    { k: 'chega', r: 1, curto: 'chega', nome: 'A lição chega', diz: 'O leitor sai com a mesma lição; o que se perdeu é força, tom ou detalhe.' },
  ];
  const LIC = Object.fromEntries(LICOES.map(x => [x.k, x]));
  const FATOS_DIZ = 'Fatos errados: data, escritura, religião, divindade, pessoa, parte do corpo ou doença. Graves, mas não mudam a lição.';
  function fatoDe(it) { return !!grauDe(it) && it.fato === true; }
  function modoLicao() { return !!S.doc.resumos && Object.values(S.doc.resumos).some(r => r && r.licao); }
  function licaoDo(cid) {
    if (!modoLicao()) return null;
    const r = S.doc.resumos[cid];
    if (r && LIC[r.licao]) return LIC[r.licao];
    const its = destPend(cid);
    if (!its.length) return null;
    return its.some(it => !fatoDe(it) && grauDe(it) >= 2) ? LIC.incompleta : LIC.chega;
  }
  function contaFatos(n) { return n > 1 ? `${n} fatos errados` : 'um fato errado'; }
  function grauNome(it) { const x = GRAUS.find(y => y.g === grauDe(it)); return x ? x.nome : ''; }
  function destCls(it) { const g = grauDe(it); return g ? ` is-dest m-${catDe(it)} g${g}${aDecidir(it) ? ' is-decidir' : ''}${it.fato === true ? ' is-fato' : ''}` : it.tipo === 'sugestao' && it.peso ? ` s-${it.peso}` : ''; }
  function destPend(cid) { return S.doc.itens.filter(it => it.capitulo === cid && it.status === 'pendente' && grauDe(it)); }
  // Contagem por grau de um texto, do mais grave ao menos; só o que ainda está pendente
  function grausDo(cid) {
    const its = destPend(cid);
    return GRAUS.map(x => {
      const desse = its.filter(it => grauDe(it) === x.g);
      const motivos = CATS.map(c => [c.k, desse.filter(it => catDe(it) === c.k).length]).filter(m => m[1]);
      return [x, desse.length, motivos];
    }).filter(x => x[1]);
  }
  // O mesmo para o índice: por categoria, quantos pontos e o pior grau; `urg` é o pior grau do texto
  function matrizDo(cid) {
    const its = destPend(cid);
    const cats = {};
    CATS.forEach(c => { const d = its.filter(it => catDe(it) === c.k); cats[c.k] = { n: d.length, g: Math.max(0, ...d.map(grauDe)) }; });
    const lic = licaoDo(cid);
    const porGrau = [3, 2, 1].map(g => its.filter(it => grauDe(it) === g && !(lic && fatoDe(it))).length);
    const moral = its.filter(moralDe).length;
    const urg = lic ? lic.r : moral ? 4 : Math.max(0, ...its.map(grauDe));
    return { cats, dec: its.filter(aDecidir).length, urg, lic, fatos: its.filter(fatoDe).length, moral, porGrau, total: its.length, st: semTipo(cid) };
  }
  function motivoConta(k, n) { return n > 1 ? `${n} ${CAT[k].varios}` : catCurto(k); }
  // As de sentido e de perda que ainda não têm tipo nem grau
  function semTipo(cid) {
    if (!S.doc.itens.some(destNome)) return 0;
    return S.doc.itens.filter(it => (!cid || it.capitulo === cid) && it.tipo === 'sugestao' && it.status === 'pendente' && !destNome(it) && it.peso !== 'polimento').length;
  }
  // Resumo no alto do texto, por grau. Cada etiqueta leva ao ponto seguinte daquele tipo
  function renderGraus() {
    const box = $('#rvGraus');
    if (!box || !S.cur) return;
    document.body.classList.toggle('tem-graus', S.doc.itens.some(destNome));
    const gs = grausDo(S.cur.cid);
    const st = semTipo(S.cur.cid);
    const dec = destPend(S.cur.cid).filter(aDecidir).length;
    box.hidden = !gs.length && !st;
    // Ver só os mais graves: vale enquanto o texto tiver pontos desses graus
    const max = gs.length ? gs[0][0].g : 0;
    if (S.foco > max || (S.foco === 2 && max < 2)) S.foco = 0;
    document.body.dataset.foco = String(S.foco);
    const foco = max >= 2 ? `<span class="rv-foco"><span>Mostrar</span>${[[0, 'tudo'], [2, 'alterado e incompleto'], [3, 'só alterado']].filter(x => x[0] <= max).map(([f, t]) =>
      `<button type="button" data-foco="${f}" class="${S.foco === f ? 'is-on' : ''}" aria-pressed="${S.foco === f}">${t}</button>`).join('')}</span>` : '';
    // A distância do original é do texto inteiro e aparece uma vez só, aqui: a do ponto mais distante. Nas notas fica só a categoria.
    const d = gs.length ? gs[0][0] : null;
    const moral = destPend(S.cur.cid).filter(moralDe).length;
    const lic = licaoDo(S.cur.cid);
    const mzc = lic ? matrizDo(S.cur.cid) : null;
    const dist = lic ? `<span class="rv-graus-d" title="${esc(lic.diz)}"><i class="rv-urg u${lic.r}"></i>A lição: <b>${lic.k === 'invertida' ? `<button type="button" class="rv-moral-b" data-moral title="Toque para ir ao ponto">${lic.nome.toLowerCase()}</button>` : lic.nome.replace('A lição ', '').replace('Lição ', '')}</b>${mzc.porGrau[0] || mzc.porGrau[1] ? ` <span class="rv-lic-n">· ${[mzc.porGrau[0] ? `${mzc.porGrau[0]} ponto${mzc.porGrau[0] > 1 ? 's' : ''} de distância grande` : '', mzc.porGrau[1] ? `${mzc.porGrau[1]} de média` : ''].filter(Boolean).join(', ')}</span>` : ''}${mzc.fatos ? ` · <button type="button" class="rv-fato-b" data-fato title="${esc(FATOS_DIZ)} Toque para ir ao próximo.">${contaFatos(mzc.fatos)}</button>` : ''}</span>`
      : moral ? `<span class="rv-graus-d" title="${esc(MORAL.diz)}"><i class="rv-urg u4"></i>Distância do original: <b>grande</b> · <button type="button" class="rv-moral-b" data-moral title="Toque para ir ao ponto">moral invertida</button></span>`
      : d ? `<span class="rv-graus-d" title="${esc(d.diz)}"><i class="rv-urg u${d.g}"></i>Distância do original: <b>${d.dist}</b> · ${d.nome.toLowerCase()}</span>`
      : `<span class="rv-graus-d" title="As correções deste texto ainda não receberam categoria"><i class="rv-urg ust"></i>Distância do original: ainda a classificar</span>`;
    // Resumo do porquê da distância grande (campo `resumos` do arquivo de anotações, escrito na conferência): por que, o que o original diz, o que ficou no livro
    const r = d && S.doc.resumos && S.doc.resumos[S.cur.cid];
    const resumo = r ? `<div class="rv-resumo${moral || (lic && lic.k === 'invertida') ? ' is-moral' : ''}"><p><b>${lic ? 'Por quê.' : 'Por que a distância é grande.'}</b> ${esc(r.por)}</p><p><b>O que o original diz.</b> ${esc(r.ja)}</p><p><b>O que ficou no livro.</b> ${esc(r.pt)}</p></div>` : '';
    box.innerHTML = dist + resumo + `<span class="rv-graus-g">${gs.map(([x, , motivos]) => motivos.map(([k, n]) =>
      `<button type="button" class="rv-grau-b is-dest m-${k} g${x.g}" data-grau="${x.g}" data-motivo="${k}" title="${esc(CAT[k].diz)} Toque para ir ao próximo.">${motivoConta(k, n)}</button>`).join('')).join('')}`
      + (dec ? `<button type="button" class="rv-grau-b is-dec" data-dec title="Pontos que esperam uma decisão sua. Toque para ir ao próximo.">${dec} a decidir</button>` : '')
      + (st ? `<button type="button" class="rv-grau-b is-semtipo" data-semtipo title="Correções que ainda não têm categoria. Toque para ir à próxima.">${st} a classificar</button>` : '') + '</span>' + foco;
  }
  function irPonto(sel) {
    const ids = [...new Set($$('#rvContent mark' + sel).map(m => m.dataset.id))];
    if (!ids.length) return;
    setCurCard(ids[(ids.indexOf(S.curCard) + 1) % ids.length], true);
  }
  // No índice: a bolinha é a urgência do texto (o pior grau); depois, cinco colunas fixas, uma por categoria,
  // com o número de pontos e a força da cor do pior grau daquela categoria; a última coluna é o que espera decisão.
  // Sem destaque mas com correções de sentido ou de perda ainda sem tipo: bolinha tracejada. Sem bolinha = nada de peso.
  function urgHtml(m) {
    const x = GRAUS.find(y => y.g === m.urg);
    if (m.lic) return `<i class="rv-urg u${m.lic.r}" title="${esc(m.lic.nome)}"></i>`;
    if (m.moral) return `<i class="rv-urg u4" title="${MORAL.nome}"></i>`;
    return x ? `<i class="rv-urg u${m.urg}" title="${x.nome}"></i>` : m.st ? '<i class="rv-urg ust" title="Ainda a classificar"></i>' : '<i class="rv-urg u0"></i>';
  }
  function grausIndice(m) {
    const x = GRAUS.find(y => y.g === m.urg);
    // A distância do original também por escrito, numa coluna própria
    const dist = m.lic ? `<span class="rv-chap-dist d${m.lic.r}" title="${esc(m.lic.diz)}">${m.lic.curto}${m.porGrau[0] || m.porGrau[1] ? `<small title="Pontos de distância grande e média">${m.porGrau[0] ? `<i class="rv-urg u3"></i>${m.porGrau[0]} ` : ''}${m.porGrau[1] ? `<i class="rv-urg u2"></i>${m.porGrau[1]}` : ''}</small>` : ''}${m.fatos ? `<small class="rv-fatos" title="${esc(FATOS_DIZ)}">${m.fatos} fato${m.fatos > 1 ? 's' : ''}</small>` : ''}</span>`
      : m.moral ? `<span class="rv-chap-dist d4" title="${esc(MORAL.diz)}">moral invertida</span>`
      : `<span class="rv-chap-dist d${m.urg}${!x && m.st ? ' is-st' : ''}">${x ? x.dist : m.st ? 'a classificar' : ''}</span>`;
    return `${dist}<span class="rv-cols">${CATS.map(c => { const x = m.cats[c.k]; return x.n ? `<b class="rv-col is-dest m-${c.k} g${x.g}">${x.n}</b>` : '<span class="rv-col">·</span>'; }).join('')}${m.dec ? `<b class="rv-col is-dec">${m.dec}</b>` : '<span class="rv-col">·</span>'}</span>`;
  }
  // Cabeçalho das colunas, com o total da obra; tocar numa coluna mostra só os textos que a têm
  function legendaIndice() {
    const its = S.doc.itens.filter(it => it.status === 'pendente' && destNome(it));
    if (!its.length) return '';
    const st = semTipo();
    const head = (k, nome, col, n, diz, cls) => `<button type="button" class="rv-leg-b ${cls}${S.idxMotivo === k ? ' is-on' : ''}" data-leg="${k}" aria-pressed="${S.idxMotivo === k}" title="${esc(diz)} Toque para ver só os textos com esse tipo.">
        <i></i><span class="rv-leg-n">${nome}</span><span class="rv-leg-c">${col}</span><b>${n}</b></button>`;
    return `<div class="rv-graus-leg">
      <div class="rv-leg-top">
        ${modoLicao() ? `<span class="rv-leg-f"><span>A lição do texto:</span>${LICOES.map(x => `<span title="${esc(x.diz)}"><i class="rv-urg u${x.r}"></i>${x.curto}</span>`).join('')}<span title="${esc(FATOS_DIZ)}"><b class="rv-fatos-leg">fatos</b> à parte</span><span title="Pontos de distância grande e média, sem contar os fatos"><i class="rv-urg u3"></i><i class="rv-urg u2"></i> nº de pontos</span></span>` : `<span class="rv-leg-f"><span>Distância do original:</span>${its.some(moralDe) ? `<span title="${esc(MORAL.diz)}"><i class="rv-urg u4"></i>moral invertida</span>` : ''}${GRAUS.map(x => `<span title="${esc(x.nome + '. ' + x.diz)}"><i class="rv-urg u${x.g}"></i>${x.dist} (${x.curto})</span>`).join('')}<span title="O texto tem correções de sentido ou de perda que ainda não receberam tipo nem grau"><i class="rv-urg ust"></i>ainda a classificar</span><span title="Só polimento ou notas">sem bolinha: nada de peso</span></span>`}
        <button type="button" class="rv-leg-ord${S.idxUrg ? ' is-on' : ''}" data-ord aria-pressed="${!!S.idxUrg}" title="Põe no alto os textos em que o Ensinamento mais mudou">${S.idxUrg ? '✓ ' : ''}Mais distantes primeiro</button>
      </div>
      <div class="rv-leg-cols"><span class="rv-leg-esq">${st ? `${st} correções ainda a classificar (mudam o sentido, ou falta ou sobra algo)` : ''}</span><span class="rv-leg-dist">Distância do original</span><span class="rv-cols">${CATS.map(c =>
        head(c.k, c.nome, c.col, its.filter(it => catDe(it) === c.k).length, c.diz, `is-dest m-${c.k} g3`)).join('')}${
        head('dec', 'A decidir', 'Decidir', its.filter(aDecidir).length, 'Pontos que esperam uma decisão sua.', 'is-dec')}</span></div></div>`;
  }
  function pesoTag(it) {
    if (destNome(it)) return `<span class="rv-peso${destCls(it)}" title="${esc(DESTAQUES[it.destaque])}">${catCurto(catDe(it))}</span>${aDecidir(it) ? '<span class="rv-peso is-dec">a decidir</span>' : ''}`;
    const n = pesoNome(it);
    return n ? `${aClassificar(it) ? '<span class="rv-peso is-semtipo" title="Ainda não tem categoria nem distância do original">a classificar</span>' : ''}<span class="rv-peso p-${it.peso}">${n.toLowerCase()}</span>` : '';
  }

  // Primeira linha como texto curto; o resto vai para "Ler mais"
  function splitLead(txt) {
    const t = (txt || '').trim();
    const i = t.indexOf('\n');
    return i < 0 ? [t, ''] : [t.slice(0, i).trim(), t.slice(i + 1).trim()];
  }

  function chipText(it) {
    if (it.titulo) return it.titulo;
    return (it.nota || it.proposta || '').split('\n')[0];
  }

  function updateTopicCounts() {
    $$('#rvContent [data-notes]').forEach(el => {
      const t = Number(el.dataset.notes);
      const n = S.doc.itens.filter(it => it.capitulo === S.cur.cid && it.topico === t).reduce((k, it) => k + openQuestions(it).n, 0);
      el.className = 'rv-topic-notes' + (n ? ' rv-topic-q' : '');
      el.textContent = n ? `? ${n} pergunta${n > 1 ? 's' : ''} aguardando resposta` : '';
    });
  }

  function updateCounts() {
    $('#rvCount').textContent = S.doc.itens.length;
  }

  // ─── Seleção de texto ───────────────────────────────────────
  function readSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const range = sel.getRangeAt(0);
    const el = (range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement)
      ?.closest('.rv-text');
    if (!el || !$('#rvContent').contains(el)) return null;
    const pre = document.createRange();
    pre.setStart(el, 0); pre.setEnd(range.startContainer, range.startOffset);
    let start = pre.toString().length;
    let end = start + range.toString().length;
    const text = textOf(el);
    while (start < end && /\s/.test(text[start])) start++;
    while (end > start && /\s/.test(text[end - 1])) end--;
    if (end <= start) return null;
    return {
      el, rect: range.getBoundingClientRect(),
      t: Number(el.dataset.t), side: el.dataset.side, p: Number(el.dataset.p),
      trecho: text.slice(start, end),
      antes: text.slice(Math.max(0, start - 40), start),
      depois: text.slice(end, end + 40),
    };
  }

  function showSelBar() {
    const s = readSelection();
    if (!s) { hideSelBar(); return; }
    S.sel = s;
    const bar = $('#rvSelBar');
    bar.hidden = false;
    const w = bar.offsetWidth, h = bar.offsetHeight;
    const touch = matchMedia('(pointer: coarse)').matches;
    let top = touch || s.rect.top < 110 ? s.rect.bottom + 10 : s.rect.top - h - 8;
    let left = s.rect.left + s.rect.width / 2 - w / 2;
    left = Math.max(8, Math.min(left, innerWidth - w - 8));
    bar.style.top = (top + scrollY) + 'px';
    bar.style.left = (left + scrollX) + 'px';
  }

  function hideSelBar() { $('#rvSelBar').hidden = true; }

  // ─── Formulário ─────────────────────────────────────────────
  function openForm(opts) {
    hideSelBar();
    const pop = $('#rvPop'), f = $('#rvForm');
    f.reset();
    const it = opts.item || null;
    const a = it || opts.anchor;
    S.form = { item: it, anchor: a, rect: opts.rect, dirty: false, parenTouched: false };
    const tipo = it ? it.tipo : opts.tipo;
    f.tipo.value = tipo;

    const where = whereOf(a);
    S.form.where = where;
    // Anotação que já existe: abre primeiro só para leitura; o botão Editar mostra o formulário
    const view = !!(it && opts.view);
    pop.classList.toggle('is-view', view);
    pop.classList.remove('is-ask');
    $('#rvAsk').value = '';
    $('#rvPopTitle').textContent = (it && !view ? 'Editar anotação · ' : '') + where;
    const q = $('#rvPopQuote');
    q.textContent = a.trecho || '(parágrafo inteiro)';
    q.lang = a.lado === 'ja' ? 'ja' : 'pt';
    q.hidden = view && !a.trecho;

    f.proposta.value = it ? (it.proposta || '') : (a.lado === 'pt' ? a.trecho : '');
    f.termo.value = it ? (it.termo || '') : (a.lado === 'ja' ? a.trecho : '');
    f.leitura.value = it ? (it.leitura || '') : '';
    f.explicacao.value = it ? (it.explicacao || '') : '';
    f.nota.value = it ? (it.nota || '') : '';
    f.addParen.checked = !!(it && it.tipo === 'conceito' && it.proposta);
    S.form.parenTouched = !!(it && it.proposta);
    $('#rvPopStatus').hidden = !it;
    if (it) f.status.value = it.status;
    $('#rvDelete').hidden = !it;
    syncFormType();

    if (view) renderView(it);

    pop.hidden = false;
    placePop(opts.rect);
    if (view) $('#rvEdit').focus({ preventScroll: true });
    else focusForm();
  }

  function whereOf(a) {
    const info = chapInfo(a.capitulo);
    const head = `${volPrefix(a.volume)}${info ? info.sub.label_ja || info.sub.title_pt : a.capitulo}`;
    if (a.fio) return `${head} · sobre o ${OBRA.artigo ? 'artigo' : 'capítulo'} inteiro`;
    return `${head}${OBRA.artigo ? '' : ` · tópico ${pad3(a.topico)}`} · ${a.paragrafo < 0 ? 'título' : '§' + (a.paragrafo + 1)} · ${a.lado === 'ja' ? 'japonês' : 'português'}`;
  }

  // ─── Perguntas ──────────────────────────────────────────────
  // Quem confere lê as notas e deixa perguntas; as respostas são escritas depois, no próprio arquivo
  // (campo resposta, no item ou em cada pergunta).
  const CHIPS_NOTA = [
    ['Aprofundar', 'Pode aprofundar esta nota?'],
    ['Perdemos profundidade?', 'Será que a tradução ainda perde profundidade aqui?'],
    ['Mais exemplos', 'Há outros ensinamentos em que Meishu-Sama fala disso? Pode dar mais exemplos?'],
    ['Não ficou claro', 'Não ficou claro para mim: '],
  ];
  const CHIPS_TRECHO = [
    ['Perdemos profundidade aqui?', 'Será que estamos perdendo profundidade neste trecho?'],
    ['O que significa?', 'O que significa este trecho no japonês?'],
    ['A tradução está fiel?', 'A tradução deste trecho está fiel ao japonês?'],
  ];

  function setChips(list) {
    $('#rvAskChips').innerHTML = list.map(([label, text]) => `<button type="button" data-chip="${esc(text)}">${esc(label)}</button>`).join('');
  }

  function openQuestions(it) {
    let n = 0, total = 0;
    if (it.pergunta) { total++; if (!it.resposta) n++; }
    for (const q of it.perguntas || []) { total++; if (!q.resposta) n++; }
    return { n, total };
  }

  function qaHtml(it) {
    const qs = [];
    if (it.pergunta) qs.push({ texto: it.nota, criado: it.criado, resposta: it.resposta });
    qs.push(...(it.perguntas || []));
    if (!qs.length) return '';
    const date = iso => iso ? new Date(iso).toLocaleDateString('pt-BR') : '';
    return `<div class="rv-qa"><div class="rv-view-label">${it.pergunta ? 'Sua pergunta' : 'Perguntas'}</div>` + qs.map(q => `
      <div class="rv-q">
        <p class="rv-q-text">${esc(q.texto)}</p>
        <div class="rv-q-meta">${date(q.criado)}</div>
        ${q.resposta ? `<div class="rv-q-ans">${esc(q.resposta)}</div>` : '<div class="rv-q-wait">Aguardando resposta</div>'}
      </div>`).join('') + '</div>';
  }

  function openAsk(a, rect) {
    hideSelBar();
    const pop = $('#rvPop');
    $('#rvForm').reset();
    S.form = { item: null, anchor: a, rect, dirty: false, ask: true, where: whereOf(a) };
    pop.classList.remove('is-view');
    pop.classList.add('is-ask');
    const tag = $('#rvViewType');
    tag.className = 'rv-view-type t-comentario';
    tag.textContent = 'Pergunta sobre este trecho';
    $('#rvPopTitle').textContent = S.form.where;
    const q = $('#rvPopQuote');
    q.textContent = a.trecho || '(parágrafo inteiro)';
    q.lang = a.lado === 'ja' ? 'ja' : 'pt';
    q.hidden = false;
    setChips(CHIPS_TRECHO);
    $('#rvAsk').value = '';
    pop.hidden = false;
    placePop(rect);
    $('#rvAsk').focus();
  }

  function sendAsk() {
    const ta = $('#rvAsk');
    const txt = ta.value.trim();
    if (!S.form) return;
    if (!txt) { toast('Escreva a pergunta.'); ta.focus(); return; }
    if (S.form.ask) {
      const a = S.form.anchor;
      S.doc.itens.push({
        id: uid(), status: 'pendente', tipo: 'comentario', pergunta: true,
        capitulo: a.capitulo, volume: a.volume, topico: a.topico, lado: a.lado, paragrafo: a.paragrafo,
        trecho: a.trecho, antes: a.antes, depois: a.depois, nota: txt, criado: nowIso(), atualizado: nowIso(),
      });
      closeForm(true);
      window.getSelection()?.removeAllRanges();
      persist();
      decorateAll(); renderSide(); renderPanel();
    } else {
      const it = S.form.item;
      it.perguntas = [...(it.perguntas || []), { id: uid(), texto: txt, criado: nowIso() }];
      it.atualizado = nowIso();
      ta.value = '';
      persist();
      renderView(it);
      $('#rvView').scrollTop = $('#rvView').scrollHeight;
      renderPanel();
    }
    toast('Pergunta guardada. Eu respondo aqui, na própria nota.', 4000);
  }

  function askPending() {
    return !$('#rvPop').hidden && !!$('#rvAsk').value.trim();
  }

  // ─── Como usar ──────────────────────────────────────────────
  function helpHtml() {
    return `<section class="rv-help" id="rvHelpBox">
      <button type="button" class="rv-icon-btn rv-help-close" data-help-close aria-label="Fechar" title="Fechar">✕</button>
      <h2>Como usar</h2>
      <ol>
        <li>Toque numa marca colorida para ler a nota:
          <span class="sw sw-con">nota do tradutor</span>
          <span class="sw sw-sug">sugestão de tradução</span>
          <span class="sw sw-rel">ensinamento relacionado</span>
          <span class="sw sw-duv">dúvida em aberto</span></li>
        <li>As correções que merecem mais atenção têm uma cor por tipo: ${CATS.map(c => `<span class="sw sw-sug is-dest m-${c.k} g2">${catCurto(c.k)}</span>`).join(' ')}. Quanto mais forte a cor, mais o Ensinamento mudou: ${GRAUS.map(x => `<span class="sw sw-sug is-dest m-sentido g${x.g}">${x.nome.toLowerCase()}</span> ${x.diz}`).join(' ')} Parágrafo com um ponto do grau mais grave leva um traço escuro na margem; o que espera uma decisão sua leva um <b>?</b>. A força da cor não diz se há erro, e sim a distância do original: um erro de tradução pode deixar o Ensinamento inteiro. No índice, cada texto mostra a bolinha da sua maior distância e quantos pontos tem de cada tipo. As outras sugestões ficam só sublinhadas. Para ver em lista: <b>Notas</b> › <b>★ Merecem atenção</b>.</li>
        <li>Embaixo da nota, escreva sua pergunta. Para perguntar sobre outro trecho, selecione-o e toque em <b>Perguntar</b>; a sua pergunta fica marcada em <span class="sw sw-com">cinza</span>.</li>
        <li>Eu respondo dentro da própria nota.</li>
      </ol>
    </section>`;
  }

  function showHelp(force) {
    if (!force && localStorage.getItem(LS_HELP)) return;
    if ($('#rvHelpBox')) { $('#rvHelpBox').scrollIntoView({ block: 'center' }); return; }
    const head = $('#rvContent .rv-chapter-head');
    if (!head) return;
    head.insertAdjacentHTML('afterend', helpHtml());
    if (force) $('#rvHelpBox').scrollIntoView({ block: 'center' });
  }

  function focusForm() {
    const f = $('#rvForm');
    const tipo = f.tipo.value;
    const focusEl = tipo === 'sugestao' ? f.proposta : tipo === 'conceito' ? (f.termo.value ? f.explicacao : f.termo) : f.nota;
    focusEl.focus();
    if (focusEl === f.proposta) { const L = f.proposta.value.length; f.proposta.setSelectionRange(L, L); }
  }

  // Leitura: o que a anotação diz, sem campos de edição
  function renderView(it) {
    const tag = $('#rvViewType');
    tag.className = 'rv-view-type t-' + kind(it) + destCls(it);
    const oq = openQuestions(it);
    const extra = oq.total ? (oq.n ? 'aguardando resposta' : 'respondida') : it.status !== 'pendente' ? it.status : '';
    // Destaque: só a categoria, na cor dela; a distância do original fica no alto do texto
    const gx = GRAUS.find(y => y.g === grauDe(it));
    const peso = gx ? '' : (aClassificar(it) ? 'a classificar · ' : '') + pesoNome(it).toLowerCase();
    const dest = gx ? ` <span class="rv-peso${destCls(it)}" title="${esc(CAT[catDe(it)].diz)}">${catCurto(catDe(it))}</span>${aDecidir(it) ? ' <span class="rv-peso is-dec">a decidir</span>' : ''}` : '';
    tag.innerHTML = `${tipoNome(it)}${dest}${peso ? ` <span class="st">· ${peso}</span>` : ''}${extra ? ` <span class="st">· ${esc(extra)}</span>` : ''}`;
    setChips(CHIPS_NOTA);
    let h = '';
    if (grauDe(it) === 3 && it.muda) h += `<p class="rv-view-muda${destCls(it)}"><b>${moralDe(it) ? 'Moral invertida. ' : it.fato === true ? 'Fato errado. ' : ''}O que muda para o leitor:</b> ${esc(it.muda)}</p>`;
    if (it.par && it.par.trecho) {
      h += `<p class="rv-view-par">No ${it.par.lado === 'ja' ? 'japonês' : 'português'}: <q${it.par.lado === 'ja' ? ' lang="ja"' : ''}>${esc(it.par.trecho)}</q></p>`;
    }
    if (it.tipo === 'sugestao') {
      h += `<div class="rv-view-label">Nova redação</div><p class="rv-view-prop">${esc(it.proposta || '')}</p>`;
      if (it.nota) h += `<div class="rv-view-label">Por quê</div><p class="rv-view-text">${esc(it.nota)}</p>`;
    } else if (it.tipo === 'relacionado') {
      if (it.titulo) h += `<p class="rv-view-title">${esc(it.titulo)}</p>`;
      if (it.nota) h += `<p class="rv-view-text">${esc(it.nota)}</p>`;
      h += refsHtml(it);
      h += '<p class="rv-ref-foot">Os trechos são citados como estão no original; fontes e datas conforme a base Goshinsho. A busca pode não ter achado tudo o que existe.</p>';
    } else if (!it.pergunta) {
      let lead, rest;
      if (it.tipo === 'conceito') {
        if (it.termo || it.leitura) h += `<p class="rv-view-term"><span class="ja" lang="ja">${esc(it.termo || '')}</span>${it.leitura ? `<span class="rd">${esc(it.leitura)}</span>` : ''}</p>`;
        [lead, rest] = it.explicacao ? [it.explicacao.trim(), (it.nota || '').trim()] : splitLead(it.nota);
      } else {
        const lines = (it.nota || '').split('\n');
        if (it.titulo) {
          h += `<p class="rv-view-title">${esc(it.titulo)}</p>`;
          if (lines[0].trim() === it.titulo.trim()) lines.shift();
        }
        [lead, rest] = splitLead(lines.join('\n'));
      }
      if (lead) h += `<p class="rv-view-lead">${esc(lead)}</p>`;
      if (it.proposta) h += `<div class="rv-view-label">Sugerido também no texto</div><p class="rv-view-prop">${esc(it.proposta)}</p>`;
      if (rest) h += `<details class="rv-view-more"><summary>Ler mais</summary><p class="rv-view-text">${esc(rest)}</p></details>`;
    }
    h += qaHtml(it);
    // Os ensinamentos relacionados e as dúvidas são escritos fora da tela: aqui só se lê e se pergunta
    $('#rvEdit').hidden = it.tipo === 'relacionado' || !!it.duvida;
    $('#rvPop').classList.toggle('is-rel', it.tipo === 'relacionado');
    $('#rvView').innerHTML = h;
    $('#rvView').scrollTop = 0;
  }

  function enterEdit() {
    if (!S.form || !S.form.item) return;
    $('#rvPop').classList.remove('is-view');
    $('#rvPopTitle').textContent = 'Editar anotação · ' + S.form.where;
    placePop(S.form.rect);
    focusForm();
  }

  function placePop(rect) {
    const pop = $('#rvPop');
    // Tablet / celular: formulário fixo no alto da tela (o teclado não o cobre)
    const sheet = matchMedia('(pointer: coarse)').matches;
    pop.classList.toggle('is-sheet', sheet);
    // Desktop: a nota ocupa a faixa de notas, à direita (css .rv-pop.is-dock); o texto fica à vista.
    // Com a faixa recolhida, abre em janela ao lado do trecho (.is-float): fica sempre à vista, mesmo em parágrafo longo.
    const wide = !sheet && matchMedia('(min-width: 1000px)').matches;
    const float = wide && document.body.classList.contains('notes-off');
    const dock = wide && !float;
    pop.classList.toggle('is-inline', false);
    pop.classList.toggle('is-float', float);
    pop.classList.toggle('is-dock', dock);
    parkPop();
    if (dock) placeNotes();
    if (dock || float) syncPopNav();
    if (sheet || dock) { pop.style.left = ''; pop.style.top = ''; return; }
    if (float) {
      // A janela abre na coluna do outro idioma, na altura do trecho clicado: nunca cobre onde se clicou nem rola a página
      const foc = $$('#rvContent mark.rv-mk.is-focus').filter(m => m.getClientRects().length);
      const mk = S.clickMark && foc.includes(S.clickMark) ? S.clickMark : foc[0];
      const tx = mk && mk.closest('.rv-text');
      if (tx) {
        const rs = foc.filter(m => m.closest('.rv-text') === tx).flatMap(m => [...m.getClientRects()]);
        const c = tx.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
        const esq = c.left + c.width / 2 > innerWidth / 2;   // o trecho está na coluna da direita: a janela vai para a esquerda
        const left = Math.max(12, Math.min(esq ? c.left - w - 28 : c.right + 28, innerWidth - w - 12));
        const top = Math.max(104, Math.min(Math.min(...rs.map(r => r.top)) - 8, innerHeight - h - 10));
        pop.style.left = (left + scrollX) + 'px';
        pop.style.top = (top + scrollY) + 'px';
        return;
      }
    }
    const w = pop.offsetWidth, h = pop.offsetHeight;
    let left = Math.max(12, Math.min(rect.left, innerWidth - w - 12));
    let top = rect.bottom + 10;
    if (top + h > innerHeight - 10 && rect.top - h - 10 > 10) top = rect.top - h - 10;
    if (top + h > innerHeight - 10) top = Math.max(10, innerHeight - h - 10);
    pop.style.left = (left + scrollX) + 'px';
    pop.style.top = (top + scrollY) + 'px';
  }

  // Linha (parágrafo ou título do tópico) a que a anotação aberta se refere
  function formRow() {
    const a = S.form && S.form.anchor;
    if (!a || a.capitulo !== S.cur.cid) return null;
    const el = $('#rvContent mark.rv-mk.is-focus') ||
      $(`#rvContent .rv-text[data-t="${a.topico}"][data-side="${a.lado}"][data-p="${a.paragrafo}"]`);
    return el ? el.closest('.rv-row, .rv-topic-head') : null;
  }
  // A nota aberta abaixo do parágrafo mora dentro do texto: antes de redesenhá-lo, volta para o fim da página
  function parkPop() {
    const pop = $('#rvPop');
    if (pop.parentNode !== document.body) document.body.appendChild(pop);
    if (pop.hidden) pop.classList.remove('is-inline');
  }

  // Onde começa a faixa de notas: a nota aberta e a lista de notas ficam exatamente sobre ela
  function placeNotes() {
    const c = $('.rv-colhead-notes');
    const r = c && !document.body.classList.contains('notes-off') ? c.getBoundingClientRect() : null;
    if (r && r.width) document.documentElement.style.setProperty('--notes-left', Math.round(r.left) + 'px');
  }

  // Nota anterior / próxima sem fechar a faixa (botões ‹ › e teclas k / j)
  function noteCards() { return $$('#rvContent .rv-mcard'); }
  function docked() {
    const pop = $('#rvPop');
    return !pop.hidden && pop.classList.contains('is-view') && (pop.classList.contains('is-dock') || pop.classList.contains('is-float'));
  }
  function stepNote(d) {
    if (!docked() || !S.form || !S.form.item) return false;
    if (askPending() && !confirm('Descartar a pergunta que você escreveu?')) return true;
    const cs = noteCards(), i = cs.findIndex(c => c.dataset.id === S.form.item.id);
    const nx = i < 0 ? null : cs[i + d];
    if (!nx) return i >= 0;
    // Em janela: leva o trecho ao meio da tela antes de abrir, para a janela nascer ao lado dele
    const fl = $('#rvPop').classList.contains('is-float');
    const mk = fl && $(`#rvContent mark[data-id="${CSS.escape(nx.dataset.id)}"]`);
    if (mk) mk.scrollIntoView({ block: 'center' });
    editItem(nx.dataset.id, nx);
    setCurCard(nx.dataset.id, !mk);
    return true;
  }
  function syncPopNav() {
    const id = S.form && S.form.item ? S.form.item.id : null;
    const cs = noteCards(), i = cs.findIndex(c => c.dataset.id === id);
    const [prev, next] = $$('#rvPopNav button');
    prev.disabled = i <= 0;
    next.disabled = i < 0 || i >= cs.length - 1;
  }

  // Muda a largura do texto sem perder o lugar: o ponto que estava a 220px do alto da tela volta para lá
  function keepPlace(change) {
    const REF = 220;
    const row = $$('#rvContent .rv-row, #rvContent .rv-topic-head').find(r => {
      const b = r.getBoundingClientRect();
      return b.top <= REF && b.bottom > REF;
    });
    const b0 = row && row.getBoundingClientRect();
    const frac = b0 && b0.height ? (REF - b0.top) / b0.height : 0;
    change();
    if (!row) return;
    const b1 = row.getBoundingClientRect();
    const d = b1.top + frac * b1.height - REF;
    if (Math.abs(d) > 1) window.scrollBy(0, d);
  }

  // Índice (lista suspensa sob o título) e faixa de notas da margem
  function placeSide() {
    const side = $('#rvSide'), r = $('#rvMenuBtn').getBoundingClientRect(), w = side.offsetWidth;
    side.style.left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 12)) + 'px';
  }
  addEventListener('resize', () => { if (document.body.classList.contains('side-open')) placeSide(); });
  function setSide(open) {
    document.body.classList.toggle('side-open', open);
    $('#rvMenuBtn').setAttribute('aria-expanded', String(open));
    if (!open) return;
    const side = $('#rvSide');
    placeSide();
    const on = $('#rvChapters .rv-chap.is-on');
    if (on) side.scrollTop = on.offsetTop - side.clientHeight / 2 + on.offsetHeight / 2;
  }
  function setNotes(on, keep) {
    const apply = () => document.body.classList.toggle('notes-off', !on);
    if (keep) keepPlace(apply); else apply();
    const b = $('#rvNotesToggle');
    b.textContent = on ? 'Recolher ›' : '‹ Notas';
    b.title = on ? 'Recolher as notas da margem: o texto ocupa a largura toda' : 'Mostrar as notas na margem';
    b.setAttribute('aria-pressed', String(on));
    localStorage.setItem('revisao_margem', on ? '1' : '0');
    placeNotes();
    if (!$('#rvPop').hidden && S.form) placePop(S.form.rect);
  }
  function setMenu(open) {
    $('#rvMenuBox').hidden = !open;
    $('#rvMenuToggle').setAttribute('aria-expanded', String(open));
  }

  function syncFormType() {
    const f = $('#rvForm');
    const tipo = f.tipo.value;
    const a = S.form.anchor;
    $$('#rvForm [data-for]').forEach(el => { el.hidden = el.dataset.for !== tipo; });
    // No conceito, a nova redação só aparece se a opção estiver marcada
    const showParen = tipo === 'conceito' && a.lado === 'pt' && !!a.trecho;
    $('#rvAddParenWrap').hidden = !showParen;
    const propWrap = $('#rvProposta').closest('.rv-f');
    if (tipo === 'conceito') propWrap.hidden = !(showParen && f.addParen.checked);
    if (tipo === 'sugestao' && !f.proposta.value && a.lado === 'pt') f.proposta.value = a.trecho;
    $('#rvNotaLabel').textContent = tipo === 'comentario' ? 'Comentário' : 'Observação (opcional)';
    updateParen();
  }

  function parenText() {
    const f = $('#rvForm');
    const inner = [f.leitura.value.trim(), f.termo.value.trim()].filter(Boolean).join(' ');
    return inner ? `${S.form.anchor.trecho} (${inner})` : S.form.anchor.trecho;
  }

  function updateParen() {
    const f = $('#rvForm');
    $('#rvParenPreview').textContent = parenText();
    if (f.tipo.value === 'conceito' && f.addParen.checked && !S.form.parenTouched) f.proposta.value = parenText();
  }

  function closeForm(force) {
    const pop = $('#rvPop');
    if (pop.hidden) return true;
    if (!force && S.form && S.form.dirty && !confirm('Descartar esta anotação?')) return false;
    if (!force && askPending() && !confirm('Descartar a pergunta que você escreveu?')) return false;
    pop.hidden = true;
    parkPop();
    S.form = null;
    $$('mark.rv-mk.is-focus').forEach(m => m.classList.remove('is-focus'));
    return true;
  }

  function submitForm(e) {
    if (e) e.preventDefault();
    if (!S.form || S.form.ask || $('#rvPop').classList.contains('is-view')) return;
    const f = $('#rvForm');
    const tipo = f.tipo.value;
    const a = S.form.anchor;
    const val = {
      tipo,
      proposta: f.proposta.value.trim(),
      termo: f.termo.value.trim(),
      leitura: f.leitura.value.trim(),
      explicacao: f.explicacao.value.trim(),
      nota: f.nota.value.trim(),
    };
    if (tipo !== 'sugestao' && !(tipo === 'conceito' && f.addParen.checked)) val.proposta = '';
    if (tipo !== 'conceito') { val.termo = ''; val.leitura = ''; val.explicacao = ''; }
    if (tipo === 'sugestao' && (!val.proposta || val.proposta === a.trecho)) {
      toast(a.trecho ? 'Escreva a nova redação (diferente do trecho atual).' : 'Escreva a nova redação.'); f.proposta.focus(); return;
    }
    if (tipo === 'conceito' && !val.termo && !val.explicacao) { toast('Indique o termo ou a explicação.'); f.termo.focus(); return; }
    if (tipo === 'comentario' && !val.nota) { toast('Escreva o comentário.'); f.nota.focus(); return; }
    for (const k of Object.keys(val)) if (val[k] === '' && k !== 'tipo') delete val[k];

    let it = S.form.item;
    if (it) {
      for (const k of ['proposta', 'termo', 'leitura', 'explicacao', 'nota']) delete it[k];
      Object.assign(it, val, { status: f.status.value, atualizado: nowIso() });
    } else {
      it = Object.assign({
        id: uid(), status: 'pendente',
        capitulo: a.capitulo, volume: a.volume, topico: a.topico, lado: a.lado, paragrafo: a.paragrafo,
        trecho: a.trecho, antes: a.antes, depois: a.depois,
      }, val, { criado: nowIso(), atualizado: nowIso() });
      S.doc.itens.push(it);
    }
    S.form.dirty = false;
    closeForm(true);
    window.getSelection()?.removeAllRanges();
    persist();
    decorateAll(); renderSide(); renderPanel();
    toast(S.mode === 'local' ? 'Anotação salva neste navegador' : 'Anotação salva');
  }

  function deleteItem() {
    const it = S.form && S.form.item;
    if (!it || !confirm('Excluir esta anotação?')) return;
    S.doc.itens = S.doc.itens.filter(x => x.id !== it.id);
    S.doc.removidos.push(it.id);
    closeForm(true);
    persist();
    decorateAll(); renderSide(); renderPanel();
    toast('Anotação excluída');
  }

  function editItem(id, anchorEl) {
    const it = S.doc.itens.find(x => x.id === id);
    if (!it) return;
    const rect = (anchorEl || document.body).getBoundingClientRect();
    S.clickMark = anchorEl && anchorEl.matches && anchorEl.matches('mark.rv-mk') ? anchorEl : null;
    $$('mark.rv-mk.is-focus').forEach(m => m.classList.remove('is-focus'));
    $$(`mark.rv-mk[data-id="${id}"]`).forEach(m => m.classList.add('is-focus'));
    openForm({ item: it, rect, view: true });
  }

  function anchorFromSel(s) {
    return {
      capitulo: S.cur.cid, volume: S.cur.vol, topico: s.t, lado: s.side, paragrafo: s.p,
      trecho: s.trecho, antes: s.antes, depois: s.depois,
    };
  }

  // ─── Painel de anotações ────────────────────────────────────
  function chapOrder(cid) { return S.chapters.findIndex(c => c.cid === cid); }

  function renderPanel() {
    const panel = $('#rvPanel');
    if (panel.hidden || !S.cur) return;
    const tab = $('.rv-tabs .is-on').dataset.tab;
    $('#rvFilters').hidden = tab !== 'notas';
    const list = $('#rvPanelList');
    if (tab === 'conceitos') { list.innerHTML = conceptsHtml(); return; }

    const scope = $('#rvFScope').value;
    const inScope = S.doc.itens.filter(it =>
      scope === 'all' || (scope === 'vol' ? it.volume === S.cur.vol : it.capitulo === S.cur.cid));
    syncPesoOptions(inScope);
    const show = $('#rvFShow').value;
    let its = inScope.filter(it => !show ||
      (show === 'perg' ? openQuestions(it).total > 0 : show === 'dest' ? grauDe(it) >= 2 : /^g[123]$/.test(show) ? grauDe(it) === Number(show[1]) : show === 'dec' ? aDecidir(it) : show.startsWith('m-') ? catDe(it) === show.slice(2) : show === 'rel' ? it.tipo === 'relacionado' : show === 'duv' ? !!it.duvida
        : it.tipo === 'sugestao' && it.peso === show.slice(2)));
    its.sort((a, b) => chapOrder(a.capitulo) - chapOrder(b.capitulo) || a.topico - b.topico ||
      (a.lado === b.lado ? 0 : a.lado === 'ja' ? -1 : 1) || a.paragrafo - b.paragrafo);
    if (!its.length) {
      list.innerHTML = `<p class="rv-empty">${show === 'perg' ? 'Nenhuma pergunta' : show === 'rel' ? 'Nenhum ensinamento relacionado' : show === 'duv' ? 'Nenhuma dúvida' : show === 'dest' || /^g[123]$/.test(show) || show.startsWith('m-') ? 'Nenhum ponto desse tipo' : show ? 'Nenhuma sugestão desse peso' : 'Nenhuma nota'} ${scope === 'cap' ? (OBRA.artigo ? 'neste artigo' : 'neste capítulo') : scope === 'vol' ? 'neste volume' : 'no livro'}.<br><br>
        Para perguntar sobre um trecho, selecione-o no texto e toque em <b>Perguntar</b>.</p>`;
      return;
    }
    list.innerHTML = its.map(it => {
      const info = chapInfo(it.capitulo);
      const where = `${scope !== 'cap' ? `${volPrefix(it.volume)}${esc(info ? info.sub.label_ja || info.sub.title_pt : it.capitulo)} · ` : ''}${OBRA.artigo ? '' : pad3(it.topico) + ' · '}${it.paragrafo < 0 ? 'título' : '§' + (it.paragrafo + 1)}${it.lado === 'ja' ? ' · JA' : ''}`;
      const st = { aplicada: 'aplicada', recusada: 'recusada' }[it.status] || '';
      let body = '';
      const tclass = it.lado === 'ja' ? ' ja' : '';
      if (it.proposta) body = `<span class="from${tclass}">${esc(it.trecho)}</span> → <span class="to">${esc(it.proposta)}</span>`;
      else if (it.tipo === 'conceito') body = `<span class="ja">${esc(it.termo || '')}</span> ${it.leitura ? `<i>${esc(it.leitura)}</i>` : ''}${it.trecho ? ` — «<span class="${tclass}">${esc(it.trecho)}</span>»` : ''}`;
      else if (it.titulo) body = `<b>${esc(it.titulo)}</b>`;
      else body = it.trecho ? `«<span class="${tclass}">${esc(it.trecho)}</span>»` : '<i>parágrafo inteiro</i>';
      const note = it.tipo === 'relacionado' ? refsResumo(it) : it.tipo === 'conceito' && it.explicacao ? it.explicacao
        : it.titulo ? (it.nota || '').split('\n').slice(1).join('\n').trim() : it.nota;
      const here = S.cur && it.capitulo === S.cur.cid && it.status === 'pendente';
      const lost = here && it.trecho && S.found.get(it.id) === false
        ? '<div class="rv-item-warn">Trecho não encontrado: o texto mudou?</div>'
        : here && it.par && S.found.get(it.id + '#par') === false
          ? `<div class="rv-item-warn">Trecho não encontrado no ${it.par.lado === 'ja' ? 'japonês' : 'português'}: o texto mudou?</div>` : '';
      return `<button class="rv-item" data-open="${it.id}">
          <div class="rv-item-top"><span class="rv-dot t-${kind(it)}${destCls(it)}"></span>${where}${pesoTag(it)}${qBadge(it)}<span class="rv-item-status s-${it.status}">${st}</span></div>
          <div class="rv-item-body">${body}</div>
          ${note ? `<div class="rv-item-note">${esc(note)}</div>` : ''}${lost}
        </button>`;
    }).join('');
  }

  // Opções "Sugestões: <peso> (n)" no filtro, só nas obras cujas sugestões têm peso
  function syncPesoOptions(inScope) {
    const sel = $('#rvFShow');
    const nRel = inScope.filter(it => it.tipo === 'relacionado').length;
    let oRel = sel.querySelector('option[value="rel"]');
    if (!S.doc.itens.some(it => it.tipo === 'relacionado')) { if (oRel) { if (sel.value === 'rel') sel.value = ''; oRel.remove(); } }
    else {
      if (!oRel) { oRel = document.createElement('option'); oRel.value = 'rel'; sel.insertBefore(oRel, sel.children[2] || null); }
      oRel.textContent = `Ensinamentos relacionados (${nRel})`;
    }
    const ponto = sel.querySelector('option[value="perg"]');
    const opcoes = [{ v: 'dest', t: '★ Merecem atenção (distância média e grande)', f: it => grauDe(it) >= 2 }]
      .concat(GRAUS.map(x => ({ v: 'g' + x.g, t: '\u3000' + x.nome, f: it => grauDe(it) === x.g })))
      .concat(CATS.map(c => ({ v: 'm-' + c.k, t: '\u3000Tipo: ' + catCurto(c.k), f: it => catDe(it) === c.k })))
      .concat([{ v: 'dec', t: '\u3000A decidir', f: aDecidir }, { v: 'duv', t: 'Dúvidas', f: it => !!it.duvida }]);
    opcoes.forEach(x => {
      let op = sel.querySelector(`option[value="${x.v}"]`);
      const ha = S.doc.itens.some(x.f);
      if (!op) {
        if (!ha) return;
        op = document.createElement('option'); op.value = x.v; sel.insertBefore(op, ponto);
      }
      op.hidden = !ha;
      if (!ha && sel.value === x.v) sel.value = '';
      op.textContent = `${x.t} (${inScope.filter(x.f).length})`;
    });
    const tem = S.doc.itens.some(it => pesoNome(it));
    Object.keys(PESOS).forEach(k => {
      let o = sel.querySelector(`option[value="p-${k}"]`);
      if (!tem) { if (o) { if (sel.value === o.value) sel.value = ''; o.remove(); } return; }
      if (!o) { o = document.createElement('option'); o.value = 'p-' + k; sel.appendChild(o); }
      o.textContent = `Sugestões: ${PESOS[k].toLowerCase()} (${inScope.filter(it => it.tipo === 'sugestao' && it.peso === k).length})`;
    });
  }

  function qBadge(it) {
    const q = openQuestions(it);
    if (!q.total) return '';
    return q.n ? `<span class="rv-item-q">? ${q.n} pergunta${q.n > 1 ? 's' : ''}</span>` : '<span class="rv-item-q is-done">✓ respondida</span>';
  }

  function conceptsHtml() {
    const cs = S.doc.itens.filter(it => it.tipo === 'conceito');
    if (!cs.length) {
      return `<p class="rv-empty">Nenhum termo registrado ainda.</p>`;
    }
    cs.sort((a, b) => (a.leitura || a.termo || '').localeCompare(b.leitura || b.termo || '', 'pt'));
    return cs.map(c => `<div class="rv-concept" data-open="${c.id}">
        <h3><span class="ja">${esc(c.termo || '—')}</span>${c.leitura ? `<span class="rd">${esc(c.leitura)}</span>` : ''}</h3>
        ${c.explicacao ? `<p>${esc(c.explicacao)}</p>` : ''}
        <div class="where">${OBRA.artigo ? esc((chapInfo(c.capitulo) || { sub: {} }).sub.title_pt || c.capitulo) : `Vol. ${c.volume} · ${pad3(c.topico)}`}${c.trecho && c.lado === 'pt' ? ` · na tradução: «${esc(c.trecho)}»` : c.par && c.par.lado === 'pt' ? ` · na tradução: «${esc(c.par.trecho)}»` : ''}${c.proposta ? ` → ${esc(c.proposta)}` : ''}</div>
      </div>`).join('');
  }

  async function openFromPanel(id) {
    const it = S.doc.itens.find(x => x.id === id);
    if (!it) return;
    if (it.capitulo !== S.cur.cid) await openChapter(it.capitulo);
    const el = $(`#rvContent .rv-text[data-t="${it.topico}"][data-side="${it.lado}"][data-p="${it.paragrafo}"]`);
    if (!el) { toast('Parágrafo não encontrado: o texto mudou?'); return; }
    if (document.body.classList.contains('notes-off') && matchMedia('(min-width: 1000px)').matches) togglePanel(false);
    const m = $(`mark.rv-mk[data-id="${id}"]`) || el;
    m.scrollIntoView({ block: 'center' });
    const row = el.closest('.rv-row');
    if (row) { row.classList.remove('is-target'); void row.offsetWidth; row.classList.add('is-target'); }
    setTimeout(() => editItem(id, m), 60);
  }

  function togglePanel(force) {
    const panel = $('#rvPanel');
    const show = force == null ? panel.hidden : force;
    panel.hidden = !show;
    $('#rvPanelBtn').setAttribute('aria-expanded', String(show));
    localStorage.setItem('revisao_painel', show ? '1' : '0');
    if (show) renderPanel();
  }

  // ─── Exportar / importar ────────────────────────────────────
  function exportDoc() {
    const blob = new Blob([JSON.stringify(S.doc, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `revisao-${OBRA_ID}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function importDoc(file) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const other = normalizeDoc(JSON.parse(r.result));
        const before = S.doc.itens.length;
        S.doc = mergeDocs(S.doc, other);
        persist(); decorateAll(); renderSide(); renderPanel();
        toast(`Importado: ${S.doc.itens.length - before} anotações novas.`);
      } catch (e) { toast('Arquivo inválido.'); }
    };
    r.readAsText(file);
  }

  // ─── Eventos ────────────────────────────────────────────────
  function bind() {
    $('#rvPrev').addEventListener('click', () => stepChapter(-1));
    $('#rvNext').addEventListener('click', () => stepChapter(1));
    $('#rvMenuBtn').addEventListener('click', () => setSide(!document.body.classList.contains('side-open')));
    $('#rvNotesToggle').addEventListener('click', () => setNotes(document.body.classList.contains('notes-off'), true));
    $('#rvMenuToggle').addEventListener('click', () => setMenu($('#rvMenuBox').hidden));
    $('#rvPopNav').addEventListener('click', e => {
      const b = e.target.closest('[data-step]');
      if (b) stepNote(Number(b.dataset.step));
    });
    window.addEventListener('resize', placeNotes);
    if (window.ResizeObserver) new ResizeObserver(placeNotes).observe($('#rvMain'));
    $('#rvChapters').addEventListener('click', e => {
      const leg = e.target.closest('[data-leg]');
      if (leg) { S.idxMotivo = S.idxMotivo === leg.dataset.leg ? '' : leg.dataset.leg; renderSide(); $('#rvSide').scrollTop = 0; return; }
      if (e.target.closest('[data-ord]')) { S.idxUrg = !S.idxUrg; try { localStorage.setItem('revisao_idx_urg', S.idxUrg ? '1' : ''); } catch (_) {} renderSide(); $('#rvSide').scrollTop = 0; return; }
      const go = e.target.closest('[data-go]');
      if (go) { goTo(go.dataset.go); setSide(false); return; }
      const b = e.target.closest('[data-cid]');
      if (b && b.dataset.cid !== S.cur.cid) { openChapter(b.dataset.cid); setSide(false); }
    });

    const setFont = d => {
      const cur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rv-font')) || 17;
      const nx = Math.max(13, Math.min(26, cur + d));
      document.documentElement.style.setProperty('--rv-font', nx + 'px');
      localStorage.setItem('revisao_fonte', String(nx));
    };
    $('#rvFontDown').addEventListener('click', () => setFont(-1));
    $('#rvFontUp').addEventListener('click', () => setFont(1));
    $('#rvSwap').addEventListener('click', () => {
      document.body.classList.toggle('swapped');
      localStorage.setItem('revisao_swap', document.body.classList.contains('swapped') ? '1' : '0');
    });
    $('#rvTheme').addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') || 'light';
      const nx = { light: 'dark', dark: 'paper', paper: 'light' }[cur] || 'light';
      document.documentElement.setAttribute('data-theme', nx);
      localStorage.setItem('site_theme', nx);
    });

    $('#rvPanelBtn').addEventListener('click', () => togglePanel());
    $('#rvPanelClose').addEventListener('click', () => togglePanel(false));
    $$('.rv-tabs button').forEach(b => b.addEventListener('click', () => {
      $$('.rv-tabs button').forEach(x => x.classList.toggle('is-on', x === b));
      renderPanel();
    }));
    ['#rvFScope', '#rvFShow'].forEach(s => $(s).addEventListener('change', renderPanel));
    $('#rvPanelList').addEventListener('click', e => {
      const b = e.target.closest('[data-open]');
      if (b) openFromPanel(b.dataset.open);
    });
    $('#rvExport').addEventListener('click', exportDoc);
    $('#rvImport').addEventListener('change', e => { if (e.target.files[0]) importDoc(e.target.files[0]); e.target.value = ''; });

    // Conteúdo: pergunta sobre o parágrafo, clique numa marca
    $('#rvContent').addEventListener('click', e => {
      const add = e.target.closest('[data-add]');
      if (add) {
        const row = add.closest('.rv-row');
        const t = Number(row.dataset.t);
        const el = $('.rv-cell-pt .rv-text', row) || $('.rv-cell-ja .rv-text', row);
        if (!el) return;
        openAsk({ capitulo: S.cur.cid, volume: S.cur.vol, topico: t, lado: el.dataset.side, paragrafo: Number(el.dataset.p), trecho: '', antes: '', depois: '' },
          add.getBoundingClientRect());
        return;
      }
      const card = e.target.closest('.rv-mcard');
      if (card) { setCurCard(card.dataset.id, false); editItem(card.dataset.id, card); return; }
      const ir = e.target.closest('[data-ir]');
      if (ir) {
        const r2 = document.getElementById(ir.dataset.ir);
        if (r2) { r2.scrollIntoView({ block: 'center', behavior: 'smooth' }); r2.classList.add('is-flash'); setTimeout(() => r2.classList.toggle('is-flash', false), 1800); }
        return;
      }
      const chip = e.target.closest('.rv-row-note');
      if (chip) { editItem(chip.dataset.id, chip); return; }
      const mk = e.target.closest('mark.rv-mk');
      if (mk && window.getSelection().isCollapsed) editItem(mk.dataset.id, mk);
    });

    // Passar o mouse numa nota acende o trecho nos dois lados (e na marca, acende o cartão)
    $('#rvContent').addEventListener('mouseover', e => {
      const el = e.target.closest('.rv-mcard, mark.rv-mk');
      if (el && !el.contains(e.relatedTarget)) hotItem(el.dataset.id, true);
    });
    $('#rvContent').addEventListener('mouseout', e => {
      const el = e.target.closest('.rv-mcard, mark.rv-mk');
      if (el && !el.contains(e.relatedTarget)) hotItem(el.dataset.id, false);
    });

    // Seleção
    document.addEventListener('mouseup', e => {
      if (e.target.closest && e.target.closest('#rvPop, #rvSelBar, #rvPanel')) return;
      setTimeout(showSelBar, 0);
    });
    document.addEventListener('keyup', e => { if (e.shiftKey) showSelBar(); });
    let selT;
    document.addEventListener('selectionchange', () => {
      clearTimeout(selT);
      selT = setTimeout(() => {
        const s = window.getSelection();
        if (!s || s.isCollapsed) hideSelBar();
        else if (matchMedia('(pointer: coarse)').matches) showSelBar();
      }, 250);
    });
    $('#rvSelBar').addEventListener('mousedown', e => e.preventDefault()); // não perde a seleção
    $('#rvContent').addEventListener('click', e => {
      const f = e.target.closest('[data-foco]');
      if (f) { S.foco = Number(f.dataset.foco); renderGraus(); return; }
      if (e.target.closest('[data-fato]')) { irPonto('.is-fato'); return; }
      const mb = e.target.closest('[data-moral]');
      if (mb) { const it = destPend(S.cur.cid).find(moralDe); if (it) setCurCard(it.id, true); return; }
      const b = e.target.closest('[data-grau], [data-semtipo], [data-dec]');
      if (b) irPonto(b.dataset.semtipo != null ? ':is(.s-sentido, .s-perda)' : b.dataset.dec != null ? '.is-decidir' : `.is-dest.g${b.dataset.grau}.m-${b.dataset.motivo}`);
    });
    $('#rvSelBar').addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b || !S.sel) return;
      if (b.dataset.act === 'pergunta') openAsk(anchorFromSel(S.sel), S.sel.rect);
      else openForm({ tipo: b.dataset.act, anchor: anchorFromSel(S.sel), rect: S.sel.rect });
    });

    // Formulário
    const f = $('#rvForm');
    f.addEventListener('submit', submitForm);
    f.addEventListener('input', e => {
      if (!S.form || e.target.closest('#rvAskBox')) return;
      S.form.dirty = true;
      if (e.target.name === 'proposta' && f.tipo.value === 'conceito') S.form.parenTouched = true;
      if (e.target.name === 'termo' || e.target.name === 'leitura') updateParen();
    });
    f.addEventListener('change', e => {
      if (e.target.name === 'tipo' || e.target.name === 'addParen') { syncFormType(); placePop(S.form.rect); }
    });
    f.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        if (e.target.id === 'rvAsk') { e.preventDefault(); sendAsk(); } else submitForm(e);
      }
    });
    $('[data-close]', f).addEventListener('click', () => closeForm());
    $('#rvDelete').addEventListener('click', deleteItem);
    $('#rvEdit').addEventListener('click', enterEdit);
    $('#rvAskSend').addEventListener('click', sendAsk);
    $('#rvAskChips').addEventListener('click', e => {
      const c = e.target.closest('[data-chip]');
      if (!c) return;
      const ta = $('#rvAsk');
      ta.value = ta.value.trim() ? ta.value.trim() + '\n' + c.dataset.chip : c.dataset.chip;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
    $('#rvHelp').addEventListener('click', () => { setMenu(false); localStorage.removeItem(LS_HELP); showHelp(true); });
    $('#rvContent').addEventListener('click', e => {
      if (!e.target.closest('[data-help-close]')) return;
      localStorage.setItem(LS_HELP, '1');
      $('#rvHelpBox')?.remove();
    });
    document.addEventListener('mousedown', e => {
      if (document.body.classList.contains('side-open') && !e.target.closest('#rvSide, #rvMenuBtn')) setSide(false);
      if (!$('#rvMenuBox').hidden && !e.target.closest('#rvMenu')) setMenu(false);
      if ($('#rvPop').hidden || e.target.closest('#rvPop, #rvSelBar, mark.rv-mk, .rv-row-note, .rv-mcard, [data-add], #rvPanel')) return;
      if (!S.form.dirty && !askPending()) closeForm(true);
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (document.body.classList.contains('side-open')) setSide(false);
        else if (!$('#rvMenuBox').hidden) setMenu(false);
        else if (!$('#rvPop').hidden) closeForm();
        else hideSelBar();
        return;
      }
      if (e.target.closest('input, textarea, select')) return;
      // Com a nota aberta na faixa, j / k passam para a próxima e a anterior
      if (!e.altKey && !e.metaKey && !e.ctrlKey && (e.key === 'j' || e.key === 'k') && docked()) {
        if (stepNote(e.key === 'j' ? 1 : -1)) e.preventDefault();
        return;
      }
      // j / k: próxima e anterior nota da margem; Enter abre a nota
      if (!e.altKey && !e.metaKey && !e.ctrlKey && marginOn()) {
        if (e.key === 'j' || e.key === 'k') { if (stepCard(e.key === 'j' ? 1 : -1)) e.preventDefault(); return; }
        if (e.key === 'Enter' && S.curCard && $('#rvPop').hidden && cardEl(S.curCard)) {
          e.preventDefault(); editItem(S.curCard, cardEl(S.curCard)); return;
        }
      }
      if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); stepChapter(-1); }
      if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); stepChapter(1); }
    });
    window.addEventListener('resize', hideSelBar);
    $('#rvDisconnect').addEventListener('click', disconnect);
    $('#rvContent').addEventListener('click', e => {
      const b = e.target.closest('[data-fonte]');
      if (b) openChapter(b.dataset.fonte);
    });
    // No tablet, trocar de app ou bloquear a tela: grava o que estiver pendente
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });
    window.addEventListener('pagehide', flushSave);
    window.addEventListener('beforeunload', e => {
      if (S.form && S.form.dirty) { e.preventDefault(); e.returnValue = ''; }
    });
  }

  // ─── Início ─────────────────────────────────────────────────
  async function init() {
    if (localStorage.getItem('revisao_swap') === '1') document.body.classList.add('swapped');
    setNotes(localStorage.getItem('revisao_margem') !== '0', false);
    $('.rv-brand-ja').textContent = OBRA.ja;
    $('.rv-brand-pt').textContent = OBRA.pt;
    $('#rvColHead').classList.toggle('is-artigo', OBRA.artigo);
    if (OBRA.artigo) $('#rvFScope option[value="cap"]').textContent = 'Este artigo';
    // Trocar de obra: grava o que estiver pendente e recarrega com ?obra=
    const goObra = async id => {
      if (id === OBRA_ID) return;
      if (S.saveTimer) { clearTimeout(S.saveTimer); await saveNow(); }
      const url = new URL(location.href);
      url.search = '?obra=' + id;
      url.hash = '';
      location.href = url.toString();
    };
    const obraSel = $('#rvObra');
    obraSel.innerHTML = OBRAS_LISTA.map(([id, o]) => `<option value="${id}">${esc(o.pt)} · ${esc(o.ja)}</option>`).join('');
    obraSel.value = OBRA_ID;
    obraSel.addEventListener('change', () => goObra(obraSel.value));
    // Menu no topo (o nome da obra): as obras e, no Zenshu, a volta ao site
    const menu = $('#rvBrandMenu'), brand = $('#rvBrand');
    menu.innerHTML = '<div class="rv-brand-menu-label">Obra</div>' +
      OBRAS_LISTA.map(([id, o]) => `<button role="menuitemradio" aria-checked="${id === OBRA_ID}" data-obra="${id}"${id === OBRA_ID ? ' class="is-on"' : ''}>
        <span class="ja" lang="ja">${esc(o.ja)}</span><span class="pt">${esc(o.pt)}</span></button>`).join('') +
      '<hr><a role="menuitem" href="decisoes.html">Pontos a decidir</a>' +
      (CFG.publicado ? '' : '<a role="menuitem" href="index.html">← Voltar ao Zenshu</a>');
    const setMenu = open => { menu.hidden = !open; brand.setAttribute('aria-expanded', String(open)); };
    brand.addEventListener('click', e => { e.stopPropagation(); setMenu(menu.hidden); });
    menu.addEventListener('click', e => { const b = e.target.closest('[data-obra]'); if (b) { setMenu(false); goObra(b.dataset.obra); } });
    document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('.rv-brand-wrap')) setMenu(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });
    document.body.classList.toggle('so-lista', !!OBRA.soLista);
    bind();
    try {
      const st = await detectMode();
      if (st !== 'ok') { showConnect(st === 'token-bad'); return; }
      $('#rvDisconnect').hidden = S.mode !== 'github';
      if (OBRA.soLista) { await renderLista(); return; }
      await Promise.all([loadBook(), loadDoc()]);
    } catch (e) {
      $('#rvContent').innerHTML = `<p class="rv-empty">Não consegui carregar os dados (${esc(e.message)}).</p>`;
      return;
    }
    buildVolSelect();
    updateCounts();
    if (localStorage.getItem('revisao_painel') === '1' && innerWidth >= 1200) togglePanel(true);
    const p = new URLSearchParams(location.search);
    const cid = p.get('cap') || localStorage.getItem(LS_POS) || S.chapters[0].cid;
    await openChapter(chapInfo(cid) ? cid : S.chapters[0].cid, location.hash);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
