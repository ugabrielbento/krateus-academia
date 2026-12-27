/* Biblioteca dos 897 exercícios — preserva busca, filtros e paginação da v20, sem visualizador 3D. */
(() => {
  'use strict';
  const norm = x => String(x ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const $ = sel => document.querySelector(sel);
  const libEl = $('#lib'), q = $('#query'), listEl = $('#listLib');
  const node = (tag, txt = '') => { const e = document.createElement(tag); if (txt) e.textContent = txt; return e; };
  if (!libEl || !q || !listEl) return;

  const EQUIP_FIXED = { 422: 5, 698: 5, 659: 6, 460: 7, 112: 8, 606: 8, 468: 9, 426: 9, 469: 10, 470: 10, 471: 11, 432: 11, 377: 12, 628: 12, 868: 12, 90: 13, 263: 14, 624: 15 };
  function equip(r) {
    const en = r.en || '';
    if (/smith/i.test(en)) return 4;
    if (/lat pulldown|V-bar pulldown/i.test(en)) return 0;
    if (/leg press/i.test(en)) return 1;
    if (r.t[0] === 'Polia') return 2;
    if (r.t[0] === 'Halteres') return 3;
    return Object.prototype.hasOwnProperty.call(EQUIP_FIXED, r.i) ? EQUIP_FIXED[r.i] : null;
  }
  function machine(r, box) {
    const j = equip(r); if (j == null) return;
    const e = node('div'); e.className = 'eq';
    e.style.backgroundPosition = `${(j % 4 * 100 / 3).toFixed(2)}% ${(Math.floor(j / 4) * 100 / 3).toFixed(2)}%`;
    e.setAttribute('role', 'img'); e.setAttribute('aria-label', `Equipamento ilustrado: ${r.t[0]}`);
    box.append(e);
  }
  function gifFor(r) {
    const m = MEDIA_GIFS?.[r.id]; if (!m) return null;
    return m.shared || m.male || m.female || null;
  }
  const mediaCount = Object.keys(MEDIA_GIFS || {}).length;
  const meta = $('#libMeta');
  if (meta) meta.textContent = `${catalog.length} exercícios · ${mediaCount} com GIF`;

  let rows = catalog.slice(), page = 0;
  rows.forEach(r => { r.str = norm([r.n, r.en || '', ...(r.m || []), ...(r.s || []), ...(r.t || [])].join(' ')); });
  rows.sort((a, b) => Number(Boolean(gifFor(b))) - Number(Boolean(gifFor(a))) || a.n.localeCompare(b.n, 'pt-BR'));

  const filterDefs = [
    ['Músculo', r => r.m || []],
    ['Equipamento', r => [r.t[0]]],
    ['Nível', r => [r.t[1]]],
    ['Categoria', r => [r.t[2]]],
    ['Alertas', r => (r.f && r.f.length ? r.f : ['Sem alertas'])],
    ['Visual', r => [...(gifFor(r) ? ['Com GIF'] : ['Sem GIF']), ...(equip(r) != null ? ['Com equipamento ilustrado'] : [])]],
  ];
  const advancedDetails = document.createElement('details');
  advancedDetails.className = 'advanced-filters'; advancedDetails.id = 'advancedFilters';
  advancedDetails.append(node('summary', 'Mais filtros — nível, categoria, alertas e visual'));
  const advancedGrid = node('div'); advancedGrid.className = 'advanced-grid'; advancedDetails.append(advancedGrid);
  const advancedTitles = new Set(['Nível', 'Categoria', 'Alertas', 'Visual']);
  const filters = filterDefs.map(([title, get]) => {
    const s = document.createElement('select'); s.setAttribute('aria-label', title); s.add(new Option(title, ''));
    for (const v of [...new Set(rows.flatMap(get))].sort((a, b) => a.localeCompare(b, 'pt-BR'))) s.add(new Option(v, v));
    (advancedTitles.has(title) ? advancedGrid : $('#filters')).append(s); s.onchange = () => show(0); return [s, get];
  });
  $('#filters').append(advancedDetails);

  function show(k) {
    page = k;
    const terms = norm(q.value.trim()).split(/\s+/).filter(Boolean);
    const found = rows.filter(r => terms.every(w => r.str.includes(w)) && filters.every(([s, get]) => !s.value || get(r).includes(s.value)));
    $('#total').textContent = `${found.length} de ${catalog.length}`;
    listEl.replaceChildren();
    if (!found.length) listEl.textContent = 'Nenhum resultado. Tente outro termo ou limpe os filtros.';
    const slice = found.slice(k * 20, k * 20 + 20);
    for (const r of slice) {
      const d = node('details'), t = node('summary', r.n);
      t.append(node('small', [(r.m || []).join(', '), r.t[0], r.t[1]].join(' · ')));
      if (r.f && r.f.length) t.append(node('span', r.f.join(' · ')));
      d.append(t);
      d.ontoggle = () => {
        if (!d.open || d.dataset.ready) return; d.dataset.ready = '1';
        const box = node('div'); t.after(box);
        const j = equip(r);
        if (j != null) { box.append(node('em', 'EQUIPAMENTO')); machine(r, box); }
        const gif = gifFor(r);
        if (gif) { const im = new Image(); im.src = gif; im.className = 'gifpic'; im.alt = r.n; box.append(im); }
        else box.append(node('small', 'Ainda sem GIF para este exercício — em produção, sem uso de mídia genérica.'));
        box.append(node('p', r.t.slice(2).join(' · ')));
        box.append(node('p', 'Músculos secundários — ' + ((r.s || []).join(', ') || 'não informados')));
        if (r.f && r.f.length) box.append(node('p', 'Alertas do catálogo — ' + r.f.join(' · ')));
        if (r.p && r.p.length) {
          box.append(node('em', 'COMO FAZER'));
          const ol = node('ol'); for (const x of r.p) ol.append(node('li', x)); box.append(ol);
        } else box.append(node('small', 'Instruções ainda não disponíveis.'));
      };
      listEl.append(d);
    }
    $('#pageLib').textContent = `${found.length ? k + 1 : 0} / ${Math.ceil(found.length / 20)}`;
    $('#prevLib').disabled = k === 0;
    $('#nextLib').disabled = (k + 1) * 20 >= found.length;
  }
  $('#openlib').onclick = () => { show(page); libEl.showModal(); };
  $('#exitlib').onclick = () => libEl.close();
  q.oninput = () => show(0);
  $('#resetLib').onclick = () => { q.value = ''; filters.forEach(([s]) => { s.value = ''; }); show(0); };
  $('#prevLib').onclick = () => { show(page - 1); libEl.scrollTop = 0; };
  $('#nextLib').onclick = () => { show(page + 1); libEl.scrollTop = 0; };
  show(0);
  window.KrateusLibrary = { show, count: () => rows.length };
})();
