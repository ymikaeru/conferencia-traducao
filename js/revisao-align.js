/* =============================================================
   revisao-align.js — Pareamento japonês ↔ português, parágrafo a parágrafo
   Usado por revisao.html (conferência da tradução). Funciona também
   no Node, para testar o pareamento em todos os capítulos.

   Passos, para cada capítulo do Shinchi no Hikari:
   1. Separa os tópicos (001, 002…) nos dois idiomas.
   2. Tira o título japonês do tópico (comparando com topic_ja do índice).
   3. Divide cada lado em parágrafos.
   4. Junta os parágrafos por tamanho (programação dinâmica, como
      Gale–Church): cada "linha" pode ter 1:1, 1:2, 2:1, 2:2, 1:3, 3:1,
      ou um parágrafo sem par do outro lado.
   ============================================================= */
(function (root) {
  'use strict';

  // ─── Tópicos ────────────────────────────────────────────────
  // Português: blocos "### 001 Título" no markdown.
  function splitPtTopics(md) {
    const text = (md || '').replace(/\r\n/g, '\n');
    const parts = text.split(/^(?=### \d{3}\b)/m);
    const header = parts.shift() || '';
    const topics = parts.map(b => {
      const nl = b.indexOf('\n');
      const head = (nl < 0 ? b : b.slice(0, nl)).replace(/^###\s*/, '').trim();
      const m = head.match(/^(\d{3})\s*(.*)$/);
      return {
        num: m ? parseInt(m[1], 10) : 0,
        title: m ? m[2].trim() : head,
        body: nl < 0 ? '' : b.slice(nl + 1),
      };
    });
    return { header, topics };
  }

  // Japonês: o texto é uma linha só; os tópicos começam por "001 ".
  // Procura os números na ordem dos tópicos do português, depois do
  // cabeçalho "001-012".
  function splitJaTopics(text, nums) {
    const t = text || '';
    let at = 0;
    const m0 = t.match(/\d{3}\s*[-－〜~]\s*\d{3}/);
    if (m0) at = m0.index + m0[0].length;
    const pos = [];
    for (const n of nums) {
      const re = new RegExp('(?<!\\d)' + String(n).padStart(3, '0') + '(?!\\d)', 'g');
      re.lastIndex = at;
      const m = re.exec(t);
      if (!m) continue;
      pos.push([n, m.index]);
      at = m.index + m[0].length;
    }
    const out = {};
    pos.forEach(([n, p], k) => {
      out[n] = t.slice(p, k + 1 < pos.length ? pos[k + 1][1] : t.length).trim();
    });
    return { header: pos.length ? t.slice(0, pos[0][1]).trim() : t.trim(), blocks: out };
  }

  // ─── Parágrafos ─────────────────────────────────────────────
  const JA_DATE_ONLY = /^[（(][^（）()]{0,24}[）)]$/;
  const PT_DATE_ONLY = /^\(?\s*(\d{1,2}º?\s+de\s+)?[A-Za-zçÇ]+\s+de\s+\d{4}\s*\)?\.?$/;

  // Bloco japonês de um tópico → { title, paras }
  function jaParas(block, topicJa) {
    let b = (block || '').replace(/^\d{3}\s*/, '');
    // Título: casa os caracteres de topic_ja, ignorando espaços
    const tt = (topicJa || '').replace(/\s/g, '');
    let i = 0, j = 0;
    if (tt) {
      while (i < b.length && j < tt.length) {
        if (/\s/.test(b[i])) { i++; continue; }
        if (b[i] === tt[j]) { i++; j++; } else break;
      }
      if (j < tt.length) i = 0; // título não casou: deixa tudo como texto
    }
    const title = b.slice(0, i).replace(/\s+/g, ' ').trim();
    const rest = b.slice(i).trim();
    // Parágrafos: o espaço ASCII marca a quebra de linha do original,
    // menos entre letras/números (datas "S24. 6. 9", palavras latinas).
    // Também não quebra junto de parênteses: "（S23.7. 9 ）".
    let paras = rest.split(/(?<![A-Za-z0-9.,:（(「『〔]) (?![）)」』〕])| (?![A-Za-z0-9）)」』〕])(?<![（(「『〔] )/).map(s => s.trim()).filter(Boolean);
    paras = mergeJa(paras);
    return { title, paras };
  }

  function mergeJa(paras) {
    const out = [];
    for (let k = 0; k < paras.length; k++) {
      let p = paras[k];
      // Nota "（注） 〔 fonte 〕": junta até fechar o colchete
      if (/^(（注）|〔)/.test(p) && !/〕/.test(p) && paras.slice(k + 1).some(x => /〕/.test(x))) {
        while (k + 1 < paras.length && !/〕/.test(p)) p += ' ' + paras[++k];
        out.push(p); continue;
      }
      // Data sozinha "（S24. 6. 9）" ou parêntese solto: junta com o anterior
      if (out.length && (/^[）)]$/.test(p) || (JA_DATE_ONLY.test(p) && /S\d|昭|\d/.test(p)))) {
        out[out.length - 1] += p; continue;
      }
      out.push(p);
    }
    return out;
  }

  // Corpo de um tópico em português → parágrafos (markdown cru)
  function ptParas(body) {
    const paras = (body || '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
    const out = [];
    for (const p of paras) {
      if (out.length && PT_DATE_ONLY.test(stripMd(p))) { out[out.length - 1] += ' ' + p; continue; }
      out.push(p);
    }
    return out;
  }

  function stripMd(s) {
    return (s || '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/\s+/g, ' ').trim();
  }

  // ─── Tipos de parágrafo (ajudam o pareamento) ───────────────
  function ptKind(p) {
    const s = stripMd(p);
    if (/^(Nota\b[^:]{0,4}:|\[[^\]]*\]$)/.test(s)) return 'note';
    if (/^(Pergunta|Indagação|Questão)\b[^:]{0,6}:/.test(s)) return 'q';
    if (/^(Resposta|Esclarecimento|Meishu[- ]?Sama)\b[^:]{0,24}:/.test(s)) return 'a';
    if (/\?["”»)]?$/.test(s)) return 'q';
    return '';
  }
  function jaKind(p) {
    if (/^（注）/.test(p) || /^〔[^〕]*〕$/.test(p)) return 'note';
    // Linha curta sem pontuação final: título ou cabeçalho (文明の創造 / 序文)
    if (p.replace(/\s/g, '').length < 30 && !/[。」』）)？?！!]$/.test(p)) return 'h';
    if (/(か|下さい|ください|願います|願いたい|申し上げます|伺います)[。？?]?[」』]?$/.test(p)) return 'q';
    return '';
  }

  // ─── Pareamento por tamanho ─────────────────────────────────
  const BEADS = [
    [1, 1, 0], [1, 2, 2.2], [2, 1, 2.2], [2, 2, 4.0],
    [1, 3, 4.4], [3, 1, 4.4], [1, 4, 6.5], [4, 1, 6.5],
    [1, 5, 8.5], [1, 6, 10.5],
    [1, 0, 6.0], [0, 1, 6.0],
  ];
  // Artigos (Bunmei): parágrafos japoneses longos que a tradução divide em muitos
  const BEADS_ART = BEADS.concat([[1, 7, 12.5], [1, 8, 14.5], [1, 9, 16.5], [1, 10, 18.5], [2, 3, 5.0], [3, 2, 5.0]]);

  function lenJa(p) { return p.replace(/\s/g, '').length; }
  function lenPt(p) { return stripMd(p).length; }

  /**
   * ja: [string], pt: [string] → [{ ja:[índices], pt:[índices] }]
   */
  // art: regras dos artigos (mais combinações; subtítulo português "## …"; parágrafo sem par custa mais)
  function alignParas(ja, pt, art) {
    const beads = art ? BEADS_ART : BEADS;
    const I = ja.length, J = pt.length;
    if (!I || !J) {
      const rows = [];
      ja.forEach((_, i) => rows.push({ ja: [i], pt: [] }));
      pt.forEach((_, j) => rows.push({ ja: [], pt: [j] }));
      return rows;
    }
    if (I === J && I === 1) return [{ ja: [0], pt: [0] }];
    const lj = ja.map(lenJa), lp = pt.map(lenPt);
    const kj = ja.map(jaKind), kp = pt.map(p => art && /^#{2,3}\s/.test(p) ? 'h' : ptKind(p));
    const LJ = lj.reduce((a, b) => a + b, 0) || 1;
    const LP = lp.reduce((a, b) => a + b, 0) || 1;
    const c = LP / LJ;

    const cost = (i0, n, j0, m) => {
      let a = 0, b = 0;
      for (let k = 0; k < n; k++) a += lj[i0 + k];
      for (let k = 0; k < m; k++) b += lp[j0 + k];
      if (!n || !m) return null;
      // Fonte da nota (〔…〕 / [Nota: …]): par 1:1 fixo, sem olhar tamanho
      const noteJ = kj.slice(i0, i0 + n).filter(k => k === 'note').length;
      const noteP = kp.slice(j0, j0 + m).filter(k => k === 'note').length;
      if (noteJ || noteP) return (n === 1 && m === 1 && noteJ && noteP) ? -2 : 9;
      // Cabeçalho japonês não se junta a parágrafo de texto
      const hJ = kj.slice(i0, i0 + n).filter(k => k === 'h').length;
      if (hJ && (n > 1 || lp[j0] > 60 || m > 1)) return 6 + hJ;
      // Subtítulo português: só com cabeçalho japonês (1:1); com texto, só no começo de um grupo
      const hP = kp.slice(j0, j0 + m).filter(k => k === 'h').length;
      if (hP && n === 1 && m === 1) return hJ ? -1 : 8;
      if (hP && kp.slice(j0 + 1, j0 + m).includes('h')) return 6 + hP;
      // Diferença de tamanho (Huber: a tradução às vezes resume ou amplia muito)
      const d = Math.abs(b - c * a) / Math.sqrt(c * a + b + 40);
      let x = d <= 2 ? d * d / 2.5 : 1.6 + (d - 2) * 1.2;
      // Rótulos (Pergunta:, Resposta:) começam um parágrafo também no japonês
      for (let k = 1; k < m; k++) if (kp[j0 + k] === 'q' || kp[j0 + k] === 'a') x += 3;
      // Resposta em PT não leva junto o fim da pergunta em JA
      if (kp[j0] === 'a') for (let k = 0; k < n; k++) if (kj[i0 + k] === 'q') x += 3;
      // Pergunta com pergunta (no começo da linha)
      if (kj[i0] === 'q' && kp[j0] === 'q') x -= 1;
      else if ((kj[i0] === 'q') !== (kp[j0] === 'q')) x += 1;
      return x;
    };

    const INF = 1e18;
    const D = Array.from({ length: I + 1 }, () => new Float64Array(J + 1).fill(INF));
    const B = Array.from({ length: I + 1 }, () => new Int8Array(J + 1).fill(-1));
    D[0][0] = 0;
    for (let i = 0; i <= I; i++) {
      for (let j = 0; j <= J; j++) {
        if (i === 0 && j === 0) continue;
        for (let k = 0; k < beads.length; k++) {
          const [n, m, pen] = beads[k];
          if (i < n || j < m) continue;
          const prev = D[i - n][j - m];
          if (prev >= INF) continue;
          let x = cost(i - n, n, j - m, m);
          if (x === null) x = (n === 0 && (kp[j - 1] === 'q' || kp[j - 1] === 'a')) ? 4 : (m === 0 && kj[i - 1] === 'h') ? -4 : (n === 0 && kp[j - 1] === 'h') ? -4 : art ? 3 : 0;
          const tot = prev + pen + x;
          if (tot < D[i][j]) { D[i][j] = tot; B[i][j] = k; }
        }
      }
    }
    const rows = [];
    let i = I, j = J;
    while (i > 0 || j > 0) {
      const [n, m] = beads[B[i][j]];
      const r = { ja: [], pt: [] };
      for (let k = i - n; k < i; k++) r.ja.push(k);
      for (let k = j - m; k < j; k++) r.pt.push(k);
      rows.push(r);
      i -= n; j -= m;
    }
    return rows.reverse();
  }

  // ─── Capítulo inteiro ───────────────────────────────────────
  /**
   * item: registro do capítulo (content, content_ptbr)
   * sub: entrada do shinchi_index (topics[].topic_ja)
   * → { headerPt, topics: [{ num, titleJa, titlePt, ja:[], pt:[], rows:[] }], missingJa:[] }
   */
  function buildChapter(item, sub) {
    const pt = splitPtTopics(item.content_ptbr || '');
    const nums = pt.topics.map(t => t.num).filter(Boolean);
    const ja = splitJaTopics(item.content || '', nums);
    const topicsIdx = (sub && sub.topics) || [];
    const missingJa = [];
    const topics = pt.topics.map((t, k) => {
      const block = ja.blocks[t.num];
      if (block == null) missingJa.push(t.num);
      const tj = topicsIdx[k] ? topicsIdx[k].topic_ja : '';
      const jp = block == null ? { title: '', paras: [] } : jaParas(block, tj);
      const pp = ptParas(t.body);
      return {
        num: t.num,
        titleJa: jp.title || tj,
        titlePt: t.title,
        ja: jp.paras,
        pt: pp,
        rows: alignParas(jp.paras, pp),
      };
    });
    return { headerPt: pt.header.trim(), headerJa: ja.header, topics, missingJa };
  }

  // ─── Artigo de um tópico só (Bunmei no Sozo e afins) ────────
  // Japonês: content_jp_formatted, parágrafos separados por linha em branco;
  // o 1º é o título e o 2º, a fonte (『栄光』…発行 / 未発表…執筆).
  // Português: "## Título" e os parágrafos.
  const JA_SOURCE = /(発行|執筆|未発表|^『)/;

  // Pareamento fixado à mão (["0|0", "|1", "1|2,3", "2,3|4"]: japonês|português, índices dos parágrafos).
  // Só vale se cobrir todos os parágrafos dos dois lados, em ordem; senão, fica o automático.
  // Terceiro campo, opcional: um parágrafo japonês dividido em vários portugueses, com o ponto do japonês
  // em que começa cada um ("0|0,1,2|0,2,5.1"): nº da frase e, depois do ponto, quantas vírgulas (、) pular
  // dentro dela. Dois iguais seguidos: o primeiro não tem japonês. Subtítulo "## …" não conta.
  // Sem este campo, divide por tamanho.
  // Com vários parágrafos japoneses na linha, o ponto leva o parágrafo na frente ("3,4|7,8,9|3:0,3:5,4:3"):
  // cada parágrafo português fica ao lado do seu trecho, mesmo que ele passe de um parágrafo japonês a outro.
  function fixedRows(spec, I, J) {
    if (!Array.isArray(spec) || !spec.length) return null;
    const idx = s => s ? s.split(',').map(Number) : [];
    const rows = spec.map(r => { const [a, b, c] = String(r).split('|'); return { ja: idx(a), pt: idx(b || ''), cortes: c ? c.split(',') : null }; });
    const ja = rows.flatMap(r => r.ja), pt = rows.flatMap(r => r.pt);
    const ok = (v, n) => v.length === n && v.every((x, i) => x === i);
    return ok(ja, I) && ok(pt, J) ? rows : null;
  }

  function buildArticle(item) {
    const jf = (item.content_jp_formatted || item.content || '').replace(/\r\n/g, '\n');
    let ja = jf.split(/\n\s*\n/).map(s => s.replace(/\s*\n\s*/g, '').trim()).filter(Boolean);
    const titleJa = ja.length ? ja.shift() : '';
    const fontes = [];
    while (ja.length && JA_SOURCE.test(ja[0]) && ja[0].length < 80) fontes.push(ja.shift());
    const fonte = fontes.join('　');
    // Alguns registros trazem uma tradução inglesa colada depois do japonês: fica de fora
    const latin = p => (p.match(/[A-Za-z]/g) || []).length > p.replace(/\s/g, '').length * 0.5;
    const k = ja.findIndex(latin);
    const outros = k < 0 ? 0 : ja.length - k;
    if (k >= 0) ja = ja.slice(0, k);
    ja = mergeJa(ja);
    const md = (item.content_ptbr || '').replace(/\r\n/g, '\n').trim();
    let titlePt = '', body = md;
    const m = md.match(/^#{1,3}\s+(.+)\n?/);
    if (m) { titlePt = m[1].trim(); body = md.slice(m[0].length); }
    const pt = ptParas(body);
    const rows = fixedRows(item.alinhamento, ja.length, pt.length) || alignParas(ja, pt, true);
    // Parágrafo japonês longo que a tradução dividiu em vários: parte nas frases
    // que correspondem a cada parágrafo português (o parágrafo do original não muda)
    const c = (pt.reduce((a, p) => a + lenPt(p), 0) || 1) / (ja.reduce((a, p) => a + lenJa(p), 0) || 1);
    for (const r of rows) {
      if (r.ja.length > 1 && r.cortes) {
        const txt = r.pt.filter(j => !/^#{2,3}\s/.test(pt[j]));
        const seg = cutVarios(r.ja, ja, r.cortes, txt.length);
        if (seg) { let k = 0; r.seg = r.pt.map(j => /^#{2,3}\s/.test(pt[j]) ? [] : seg[k++]); }
        continue;
      }
      if (r.ja.length === 1 && r.pt.length > 1) {
        // Subtítulo português ("## …") não leva frase japonesa: fica com a célula vazia
        const txt = r.pt.filter(j => !/^#{2,3}\s/.test(pt[j]));
        if (txt.length < 2) continue;
        const seg = cutJa(ja[r.ja[0]], r.cortes, txt.length) || segmentJa(ja[r.ja[0]], txt.map(j => lenPt(pt[j])), c);
        if (seg) { let k = 0; r.seg = r.pt.map(j => /^#{2,3}\s/.test(pt[j]) ? '' : seg[k++]); }
      }
    }
    return {
      headerPt: '', headerJa: '', fonte, outros, missingJa: [],
      topics: [{ num: 1, titleJa, titlePt: titlePt || item.title || '', ja, pt, rows }],
    };
  }

  // Texto → frases: corta depois de 。？！ e do 」 que fecha a frase
  function sentencesJa(text) {
    return text.match(/[^。？！?!]*[。？！?!]+[」』）)]*|[^。？！?!]+$/g) || [text];
  }

  // Divide nos pontos indicados à mão ("frase" ou "frase.vírgulas"). → [string] ou null se não servirem
  function cutJa(text, cortes, m) {
    if (!cortes || cortes.length !== m) return null;
    const sents = sentencesJa(text);
    const pos = cortes.map(x => {
      const [n, v] = x.split('.').map(Number);
      const partes = sents[n] ? sents[n].split(/(?<=、)/) : [];
      if (!partes.length || (v || 0) >= partes.length) return -1;
      return sents.slice(0, n).join('').length + partes.slice(0, v || 0).join('').length;
    });
    if (pos[0] !== 0 || pos.some((x, k) => x < 0 || (k && x < pos[k - 1]))) return null;
    return pos.map((x, k) => text.slice(x, k + 1 < m ? pos[k + 1] : text.length));
  }

  // Vários parágrafos japoneses (ids) e pontos "parágrafo:frase.vírgulas" → [[{ i, t }]]: os trechos de cada
  // parágrafo português, com o parágrafo do original de onde vêm. null se os pontos não servirem
  function cutVarios(ids, ja, cortes, m) {
    if (cortes.length !== m) return null;
    const pos = cortes.map(x => { const [p, f] = x.split(':'); return { p: +p, f }; });
    if (pos[0].p !== ids[0] || pos.some((x, k) => !x.f || !ids.includes(x.p) || (k && x.p < pos[k - 1].p))) return null;
    const out = pos.map(() => []);
    let dono = 0;                                   // parágrafo português que está em curso
    for (const i of ids) {
      const ks = pos.map((x, k) => k).filter(k => pos[k].p === i);
      const antes = !ks.length || pos[ks[0]].f !== '0';   // começa ainda no parágrafo português anterior
      const pontos = (antes ? ['0'] : []).concat(ks.map(k => pos[k].f));
      const seg = cutJa(ja[i], pontos, pontos.length);
      if (!seg) return null;
      (antes ? [dono] : []).concat(ks).forEach((k, n) => { if (seg[n]) out[k].push({ i, t: seg[n] }); });
      if (ks.length) dono = ks[ks.length - 1];
    }
    return out;
  }

  // Agrupa as frases, em ordem, em m pedaços com tamanhos próximos de alvo[k] / c. → [string] ou null
  function segmentJa(text, alvo, c) {
    const sents = sentencesJa(text);
    const m = alvo.length, n = sents.length;
    if (n < m) return null;
    const L = sents.map(lenJa);
    const pre = [0]; L.forEach(x => pre.push(pre[pre.length - 1] + x));
    const want = alvo.map(x => x / c);
    const INF = 1e18;
    const D = Array.from({ length: m + 1 }, () => new Float64Array(n + 1).fill(INF));
    const B = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
    D[0][0] = 0;
    for (let k = 1; k <= m; k++) {
      for (let i = k; i <= n - (m - k); i++) {
        for (let h = k - 1; h < i; h++) {
          if (D[k - 1][h] >= INF) continue;
          const d = (pre[i] - pre[h] - want[k - 1]) / Math.sqrt(want[k - 1] + 20);
          const x = D[k - 1][h] + d * d;
          if (x < D[k][i]) { D[k][i] = x; B[k][i] = h; }
        }
      }
    }
    const cuts = [n];
    for (let k = m, i = n; k > 0; k--) { i = B[k][i]; cuts.unshift(i); }
    const out = [];
    for (let k = 0; k < m; k++) out.push(sents.slice(cuts[k], cuts[k + 1]).join(''));
    return out;
  }

  const api = { sentencesJa, cutJa, cutVarios, segmentJa, splitPtTopics, splitJaTopics, jaParas, ptParas, alignParas, buildChapter, buildArticle, stripMd, ptKind, jaKind };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RevisaoAlign = api;
})(typeof window !== 'undefined' ? window : globalThis);
