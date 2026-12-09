export function buildSave({ offlineH = 0, lua = false } = {}) {
  const now = Date.now(), E = (nv) => ({ nv, hp: 0, danificada: false });
  return JSON.stringify({
    v: 1, criadoEm: now - 6 * 864e5,
    hero: { nome: 'Você', corpo: 'm', pele: '#b07a4a', cabelo: 'curto', cabeloCor: '#2a1c14', barba: 'porfazer', sobr: 'reta', olhos: '#4a2a18', top: 'camiseta', topCor: '#c83a3a', calca: 'calca', calcaCor: '#2e3a5e', tenis: '#e8e4d8', acc: 'nenhum', accCor: '#1e1e26' },
    heroLv: 10, heroXp: 0,
    recs: [{ id: 'r1', tipo: 'vigia', skin: 'escura', nome: 'Bira', lv: 9, xp: 0, nota: 'A' }, { id: 'r2', tipo: 'capoeirista', skin: 'media', nome: 'Toinho', lv: 9, xp: 0, nota: 'S' }],
    alojamento: [], pets: [{ id: 'p1', tipo: 'cachorro', variante: '', nome: 'Caramelo', nota: 'A' }],
    res: { madeira: 180, sucata: 120, pano: 60, agua: 40, comida: 50, remedio: 8, pecas: 12, gasolina: 4, fragmento_lunar: 2 },
    projetos: [], projetosQtd: {}, golpes: {},
    armas: [{ id: 'w-inicial', familia: 'bastao', tier: 'raro', nv: 3 }, { id: 'w2', familia: 'pistola', tier: 'raro', nv: 3 }, { id: 'w3', familia: 'bastao', tier: 'incomum', nv: 2 }],
    equip: { hero: 'w-inicial', r1: 'w2', r2: 'w3' },
    estruturas: { fogueira: E(3), barraca: E(3), barricada: E(2), horta: E(2), serralheria: E(1), coletor: E(2), pilha_toras: E(1), posto_guarda: E(1), bancada: E(1) },
    prodBuf: {}, obra: null, fomeDias: 0, sedeDias: 0, upkeepBuf: { agua: 0, comida: 0 },
    dia: 6, expedicoes: 8, vitorias: 6, vencidos: [], derrotados: {}, itens: {}, derrotadosForma: {}, melhorArea: 6,
    log: [], ultimaVisita: now - offlineH * 3600e3, ultimoAtaque: null, missoes: { ok: 4, falhou: 1 }, loop: null,
    conquistas: {}, lembrancas: {}, statsMapa: {}, stats: { luasSeguradas: 1 }, ultimoMapa: 'marco_zero', ...(lua ? {} : { luaAtacada: now }),
  });
}
export async function inject(ctx, save) {
  await ctx.addInitScript((sv) => { if (location.search.includes('inj')) localStorage.setItem('lds_save_v1', sv); }, save);
}
