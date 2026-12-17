// Onde a conferência e a página de pontos gravam quando não há o servidor local (REVISAR.command):
// no branch das anotações do GitHub, com o token de cada pessoa. A versão publicada
// (scripts/publicar_conferencia.py) põe a sua própria configuração antes desta, com `publicado: true`.
window.REVISAO_CONFIG = window.REVISAO_CONFIG || {
  github: {
    owner: 'ymikaeru',
    repo: 'new_mioshie_zenshu',
    dataRef: 'main',
    notesBranch: 'revisao-anotacoes',
  },
};
