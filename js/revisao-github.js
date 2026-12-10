/* =============================================================
   revisao-github.js — Acesso ao repositório pelo GitHub (REST API)
   Usado pela conferência publicada no GitHub Pages: lê os textos do
   repositório privado e grava as anotações nele, com o token que a
   própria pessoa cola na página (fica só no aparelho dela).
   ============================================================= */
(function (root) {
  'use strict';

  function b64encode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  function b64decode(b64) {
    const bin = atob(String(b64).replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  const encPath = p => p.split('/').map(encodeURIComponent).join('/');

  function httpErr(r, what) {
    const e = new Error(`GitHub ${r.status}${what ? ' (' + what + ')' : ''}`);
    e.status = r.status;
    return e;
  }

  function client({ owner, repo, token }) {
    const base = `https://api.github.com/repos/${owner}/${repo}`;

    function req(method, path, { accept = 'application/vnd.github+json', body } = {}) {
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: accept,
        'X-GitHub-Api-Version': '2022-11-28',
      };
      if (body) headers['Content-Type'] = 'application/json';
      return fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
    }

    // O token abre o repositório?
    async function check() {
      const r = await req('GET', '');
      if (!r.ok) throw httpErr(r, 'repositório');
      return r.json();
    }

    // Commit atual de um branch
    async function headSha(ref) {
      const r = await req('GET', `/commits/${encodeURIComponent(ref)}`, { accept: 'application/vnd.github.sha' });
      if (!r.ok) throw httpErr(r, ref);
      return (await r.text()).trim();
    }

    // Conteúdo de um arquivo (até 100 MB) num commit ou branch
    async function raw(path, ref) {
      const r = await req('GET', `/contents/${encPath(path)}?ref=${encodeURIComponent(ref)}`, { accept: 'application/vnd.github.raw+json' });
      if (!r.ok) throw httpErr(r, path);
      return r.text();
    }

    // { text, sha } ou null se o arquivo (ou o branch) não existe
    async function readFile(path, branch) {
      const r = await req('GET', `/contents/${encPath(path)}?ref=${encodeURIComponent(branch)}`);
      if (r.status === 404) return null;
      if (!r.ok) throw httpErr(r, path);
      const j = await r.json();
      const text = j.content ? b64decode(j.content) : await raw(path, branch);
      return { text, sha: j.sha };
    }

    // Cria o branch a partir de outro, se ainda não existir
    async function ensureBranch(branch, from) {
      let r = await req('GET', `/git/ref/heads/${branch}`);
      if (r.ok) return false;
      if (r.status !== 404) throw httpErr(r, branch);
      const sha = await headSha(from);
      r = await req('POST', '/git/refs', { body: { ref: `refs/heads/${branch}`, sha } });
      if (!r.ok && r.status !== 422) throw httpErr(r, 'criar ' + branch);
      return true;
    }

    // Grava (commit) e devolve o sha novo do arquivo.
    // Se outro aparelho gravou antes, lança um erro com .conflict = true.
    async function writeFile(path, branch, text, sha, message) {
      const body = { message, content: b64encode(text), branch };
      if (sha) body.sha = sha;
      const r = await req('PUT', `/contents/${encPath(path)}`, { body });
      if (r.status === 409 || r.status === 422) { const e = httpErr(r, path); e.conflict = true; throw e; }
      if (!r.ok) throw httpErr(r, path);
      const j = await r.json();
      return j.content.sha;
    }

    return { check, headSha, raw, readFile, ensureBranch, writeFile };
  }

  const api = { client, b64encode, b64decode };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RevisaoGitHub = api;
})(typeof window !== 'undefined' ? window : globalThis);
