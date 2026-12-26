// Controlador e renderizador 3D do KRATEUS FIT v21.
// Reutiliza a malha/dados e o shader da v20 (anatomia aprovada), corrigindo câmera:
// zoom amplo (0,8x–5x), pan livre com limites, roda, pinça, rotação 360° e reset real.
const decoded = {};
const ZOOM_MIN = 0.8, ZOOM_MAX = 5.0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function renderer(canvas, onView) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  const shader = (kind, src) => {
    const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, shader(gl.VERTEX_SHADER, `attribute vec3 pos;attribute vec3 norm;attribute float shade;attribute float identity;attribute vec3 fiberAxis;uniform float angle,pitch,ratio,zoom,pan,panX,selected;varying vec3 N,F,O;varying float A,H;void main(){
   float c=cos(angle),s=sin(angle),cp=cos(pitch),sp=sin(pitch);
   mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c);
   mat3 P=mat3(1.,0.,0.,0.,cp,sp,0.,-sp,cp);
   vec3 v=P*R*(pos*.00025-vec3(0.,3.32,0.));float proj=1.+v.z*.022;
   gl_Position=vec4(v.x*zoom*proj/(3.62*ratio)+panX/3.62,(v.y*zoom*proj+pan)/3.62,-v.z/8.,1.);N=P*R*norm;A=shade;H=1.-step(.5,abs(identity-selected));F=fiberAxis;O=pos*.00025;
  }`));
  gl.attachShader(p, shader(gl.FRAGMENT_SHADER, `precision mediump float;uniform vec3 tint;uniform float pulse,opacity,isolate,overlay;varying vec3 N,F,O;varying float A,H;
  void main(){if(overlay>.5&&H<.5)discard;vec3 n=normalize(N);vec3 L=normalize(vec3(-.52,.65,1.));vec3 fill=normalize(vec3(.78,.32,.7));vec3 edge=normalize(vec3(.55,.35,-.9));float d=max(dot(n,L),0.),f=max(dot(n,fill),0.),e=max(dot(n,edge),0.);
  float ao=pow(clamp(A,.12,1.),1.55);
  float light=(.33+.62*d+.12*f)*(.42+.58*ao);
  float spec=pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),26.)*.16*ao;
  float rim=pow(1.-abs(n.z),2.)*(.03+.12*e)*ao;
  float strength=clamp(length(F),0.,1.);
  vec3 dir=normalize(F+vec3(.00001));vec3 ref=abs(dir.y)<.92?vec3(0.,1.,0.):vec3(1.,0.,0.);
  vec3 axis=normalize(cross(dir,ref)),axis2=cross(dir,axis);
  float stria=sin(dot(O,axis)*108.+.8*sin(dot(O,axis2)*17.)+.55*sin(dot(O,dir)*5.));
  float stria2=sin(dot(O,axis2)*153.+.7*sin(dot(O,axis)*19.));
  float fibers=1.+strength*(stria*.032+stria2*.018);
  vec3 color=tint*light*fibers+vec3(.78,.86,1.)*(rim+spec)+pulse;
  color+=H*(.13+.22*pow(1.-abs(n.z),2.))*vec3(.83,.96,1.);float alpha=max(opacity,H);
  if(isolate>.5){vec3 neutral=vec3(.60,.72,.82)*light+rim;vec3 picked=mix(color,vec3(.25,.87,.98)*light,.28);color=mix(neutral,picked,H);alpha=mix(min(.17,opacity),1.,H);}
  gl_FragColor=vec4(clamp(color,0.,1.),alpha);
  }`));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  const loc = {};
  for (const n of ['angle', 'pitch', 'ratio', 'zoom', 'pan', 'panX', 'tint', 'pulse', 'opacity', 'selected', 'isolate', 'overlay']) loc[n] = gl.getUniformLocation(p, n);
  const bp = gl.getAttribLocation(p, 'pos'), bn = gl.getAttribLocation(p, 'norm'), ba = gl.getAttribLocation(p, 'shade'), bi = gl.getAttribLocation(p, 'identity'), bf = gl.getAttribLocation(p, 'fiberAxis');
  for (const a of [bp, bn, ba, bi, bf]) gl.enableVertexAttribArray(a);
  gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);

  let mesh = [], prof = '', wanted = '', angle = 0, pitch = 0, zoom = 1, pan = 0, panX = 0, defaultAngle = 0;
  let focus = true, bodyAlpha = 0.56, isolate = false, selected = -1, primary = [], secondary = [], last = 0, active = true, dirty = true;

  function notifyView() { if (typeof onView === 'function') onView(getState()); }
  function clampPan() {
    if (zoom <= 1.02) { panX = 0; pan = 0; return; }
    // Limites crescem com o zoom para permitir alcançar qualquer região sem perder o modelo.
    const maxY = (zoom - 1) * 3.5 + 0.25;
    const maxX = (zoom - 1) * 1.85 + 0.25;
    panX = clamp(panX, -maxX, maxX);
    pan = clamp(pan, -maxY, maxY);
  }
  function setZoom(v) {
    zoom = clamp(Number(v) || 1, ZOOM_MIN, ZOOM_MAX);
    clampPan(); dirty = true; notifyView();
  }
  function zoomBy(factor) { setZoom(zoom * factor); }
  function panBy(dx, dy) { panX += dx; pan -= dy; clampPan(); dirty = true; }
  function rotateBy(dx, dy) { angle += dx * 0.012; pitch = clamp(pitch + dy * 0.007, -1.15, 1.15); dirty = true; }
  function getState() {
    return { zoom, panX, panY: pan, angle, pitch, selected, profile: prof, primary: primary.slice(), secondary: secondary.slice(), defaultAngle, bodyAlpha, focus, isolate };
  }

  async function build(v) {
    wanted = v; canvas.dataset.status = 'loading';
    try {
      const data = await decode(v); if (wanted !== v || !active) return;
      for (const m of mesh) { gl.deleteBuffer(m.buffer); gl.deleteBuffer(m.idx); } mesh = [];
      for (const q of packed[v].parts) {
        const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(q.off, q.off + q.v * 16), gl.STATIC_DRAW);
        const idx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.subarray(q.ioff, q.ioff + q.n * q.index), gl.STATIC_DRAW);
        const dv = new DataView(data.buffer, data.byteOffset + q.off, q.v * 16); let lo = Infinity, hi = -Infinity;
        const xyz = new Float32Array(q.v * 3), ids = new Uint16Array(q.v), indices = new Uint16Array(q.n), idv = new DataView(data.buffer, data.byteOffset + q.ioff, q.n * q.index);
        for (let j = 0; j < q.v; j++) { const y = dv.getInt16(j * 16 + 2, true) * 0.00025 - 3.32; lo = Math.min(lo, y); hi = Math.max(hi, y); xyz[j * 3] = dv.getInt16(j * 16, true) * 0.00025; xyz[j * 3 + 1] = y; xyz[j * 3 + 2] = dv.getInt16(j * 16 + 4, true) * 0.00025; ids[j] = dv.getUint16(j * 16 + 10, true); }
        for (let j = 0; j < q.n; j++) indices[j] = idv.getUint16(j * 2, true);
        mesh.push({ ...q, buffer, idx, lo, hi, xyz, ids, indices, idset: new Set(ids) });
      }
      prof = v; canvas.dataset.status = 'ready'; dirty = true;
    } catch (e) {
      console.warn('Erro ao carregar geometria anatômica', e); canvas.dataset.status = 'error';
      if (canvas.id === 'muscle3Dmini') { canvas.hidden = true; el('muscle3DminiError').hidden = false; if (el('muscle3Dopen')) el('muscle3Dopen').hidden = true; }
      else { canvas.hidden = true; el('muscle3Dunavailable').hidden = false; }
    }
  }

  function centerOffset() {
    const activeParts = mesh.filter(m => primary.includes(m.g));
    const center = activeParts.length ? (Math.min(...activeParts.map(m => m.lo)) + Math.max(...activeParts.map(m => m.hi))) / 2 : 0;
    return center * (zoom - 1) * 1.65;
  }

  function render(t) {
    if (!active || !canvas.isConnected) return;
    const modalOpen = el('muscle3Ddialog')?.open;
    if (!canvas.hidden && canvas.offsetWidth && canvas.offsetHeight && !(canvas.id === 'muscle3Dmini' && modalOpen) && (dirty || t - last > 78)) {
      const dpr = Math.min((window.devicePixelRatio || 1) * 1.45, 2), w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; dirty = true; }
      if (dirty) {
        dirty = false; last = t;
        gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform1f(loc.angle, angle); gl.uniform1f(loc.pitch, pitch); gl.uniform1f(loc.ratio, w / h); gl.uniform1f(loc.zoom, zoom);
        gl.uniform1f(loc.pan, pan - centerOffset()); gl.uniform1f(loc.panX, panX);
        gl.uniform1f(loc.selected, selected); gl.uniform1f(loc.isolate, isolate && selected > 0 ? 1 : 0); gl.uniform1f(loc.overlay, 0);
        function drawMesh(m) {
          const top = primary.includes(m.g), i = secondary.indexOf(m.g);
          const neutral = m.layer === 'bones' ? '#b9c4d1' : m.layer === 'connective' ? '#b6c5d1' : m.layer === 'shell' ? '#9aaab9' : '#aab9c7';
          // Boneco estático: principal em vermelho, secundário em laranja, corpo em cinza.
          const color = top ? '#ff384d' : i >= 0 ? '#ffac45' : neutral;
          gl.uniform3fv(loc.tint, c3(color)); gl.uniform1f(loc.pulse, 0);
          gl.uniform1f(loc.opacity, top || i >= 0 ? 1 : focus ? bodyAlpha : 1);
          gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer); gl.vertexAttribPointer(bp, 3, gl.SHORT, false, 16, 0); gl.vertexAttribPointer(bn, 3, gl.BYTE, true, 16, 6); gl.vertexAttribPointer(ba, 1, gl.UNSIGNED_BYTE, true, 16, 9); gl.vertexAttribPointer(bi, 1, gl.UNSIGNED_SHORT, false, 16, 10); gl.vertexAttribPointer(bf, 3, gl.BYTE, true, 16, 12);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idx); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
        }
        for (const m of mesh) drawMesh(m);
        if (isolate && selected > 0) { gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1f(loc.overlay, 1); for (const m of mesh) if (m.idset.has(selected)) drawMesh(m); gl.uniform1f(loc.overlay, 0); }
      }
    }
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);

  function pick(e) {
    const rect = canvas.getBoundingClientRect(); if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width * 2 - 1, py = 1 - (e.clientY - rect.top) / rect.height * 2, ratio = rect.width / rect.height;
    const c = Math.cos(angle), sn = Math.sin(angle), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const centerComp = centerOffset();
    let nearest = -Infinity, hit = 0, hitGroup = '';
    for (const m of mesh) {
      const projected = new Float32Array(m.xyz.length);
      for (let j = 0; j < m.xyz.length; j += 3) {
        const x = m.xyz[j], y = m.xyz[j + 1], z = m.xyz[j + 2], rx = c * x + sn * z, rz = -sn * x + c * z, vy = cp * y - sp * rz, vz = sp * y + cp * rz, proj = 1 + vz * 0.022;
        projected[j] = rx * zoom * proj / (3.62 * ratio) + panX / 3.62;
        projected[j + 1] = (vy * zoom * proj + pan - centerComp) / 3.62;
        projected[j + 2] = vz;
      }
      for (let j = 0; j < m.indices.length; j += 3) {
        const ia = m.indices[j], ib = m.indices[j + 1], ic = m.indices[j + 2], a = ia * 3, b = ib * 3, d = ic * 3;
        const ax = projected[a], ay = projected[a + 1], bx = projected[b], by = projected[b + 1], dx = projected[d], dy = projected[d + 1];
        if (px < Math.min(ax, bx, dx) || px > Math.max(ax, bx, dx) || py < Math.min(ay, by, dy) || py > Math.max(ay, by, dy)) continue;
        const denom = (by - dy) * (ax - dx) + (dx - bx) * (ay - dy); if (Math.abs(denom) < 1e-10) continue;
        const u = ((by - dy) * (px - dx) + (dx - bx) * (py - dy)) / denom, v = ((dy - ay) * (px - dx) + (ax - dx) * (py - dy)) / denom, w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        const depth = u * projected[a + 2] + v * projected[b + 2] + w * projected[d + 2];
        if (depth > nearest) { nearest = depth; hit = m.ids[ia]; hitGroup = m.g; }
      }
    }
    selected = hit || -1; dirty = true;
    if (hit && muscleNames[hit]) {
      const info = muscleNames[hit];
      if (canvas.id === 'muscle3Dlarge') {
        el('musclePickedName').textContent = info.name;
        el('musclePickedMeta').textContent = [info.side, primary.includes(hitGroup) ? 'Grupo principal do treino' : secondary.includes(hitGroup) ? 'Grupo secundário do treino' : 'Sem destaque neste exercício'].filter(Boolean).join(' · ');
        el('musclePicked').dataset.active = 'true'; el('clearMuscle').hidden = false; el('isolateMuscle').hidden = false;
      }
    } else if (canvas.id === 'muscle3Dlarge') {
      clearSelection(nearest === -Infinity ? 'Toque em um músculo do corpo.' : 'Estrutura não identificada como músculo nesta vista.');
    }
    notifyView();
  }

  function clearSelection(msg = 'Toque em um músculo para identificá-lo.') {
    selected = -1; isolate = false; dirty = true;
    if (canvas.id === 'muscle3Dlarge') {
      const name = el('musclePickedName'), meta = el('musclePickedMeta'), picked = el('musclePicked'), clearBtn = el('clearMuscle'), isoBtn = el('isolateMuscle');
      if (name) name.textContent = msg; if (meta) meta.textContent = ''; if (picked) picked.dataset.active = 'false';
      if (clearBtn) clearBtn.hidden = true; if (isoBtn) { isoBtn.hidden = true; isoBtn.setAttribute('aria-pressed', 'false'); isoBtn.textContent = 'Isolar'; }
    }
    notifyView();
  }

  // ---- Câmera: mouse, toque (rotação/pinça/pan) e roda ----
  const pointers = new Map();
  let gesture = null, tapEligible = false;
  function initSingleGesture(e, button) {
    const isPan = canvas.id === 'muscle3Dlarge' && (button === 2 || button === 1 || e.shiftKey);
    gesture = { type: isPan ? 'pan' : 'rotate', pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY };
    tapEligible = !isPan;
  }
  function initPinch() {
    const pts = [...pointers.values()];
    const p1 = pts[0], p2 = pts[1];
    gesture = {
      type: 'pinch', startDist: Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y)), startZoom: zoom,
      startMidX: (p1.x + p2.x) / 2, startMidY: (p1.y + p2.y) / 2, startPanX: panX, startPan: pan,
    };
    tapEligible = false;
  }
  canvas.addEventListener('contextmenu', e => { if (canvas.id === 'muscle3Dlarge') e.preventDefault(); });
  canvas.addEventListener('pointerdown', e => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button });
    try { canvas.setPointerCapture(e.pointerId); } catch { /* eventos sintéticos / ambientes sem captura */ }
    if (pointers.size === 1) initSingleGesture(e, e.button);
    else if (pointers.size === 2 && canvas.id === 'muscle3Dlarge') initPinch();
    else tapEligible = false;
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const cur = pointers.get(e.pointerId); cur.x = e.clientX; cur.y = e.clientY;
    if (pointers.size >= 2 && canvas.id === 'muscle3Dlarge') {
      if (!gesture || gesture.type !== 'pinch') initPinch();
      const pts = [...pointers.values()], p1 = pts[0], p2 = pts[1];
      const dist = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const midX = (p1.x + p2.x) / 2, midY = (p1.y + p2.y) / 2;
      setZoom(gesture.startZoom * dist / gesture.startDist);
      if (canvas.clientWidth && canvas.clientHeight) {
        panX = gesture.startPanX + (midX - gesture.startMidX) * 7.24 / canvas.clientWidth;
        pan = gesture.startPan - (midY - gesture.startMidY) * 7.24 / canvas.clientHeight;
        clampPan(); dirty = true;
      }
      tapEligible = false;
      return;
    }
    if (!gesture || gesture.pointerId !== e.pointerId) return;
    const dx = e.clientX - gesture.lastX, dy = e.clientY - gesture.lastY;
    if (Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) > 6) tapEligible = false;
    if (gesture.type === 'pan') {
      if (canvas.id === 'muscle3Dlarge' && canvas.clientWidth && canvas.clientHeight) {
        panX += dx * 7.24 / canvas.clientWidth; pan -= dy * 7.24 / canvas.clientHeight; clampPan(); dirty = true;
      }
    } else if (!tapEligible && Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) > 6) {
      rotateBy(dx, dy);
    } else if (!tapEligible) {
      rotateBy(dx, dy);
    }
    gesture.lastX = e.clientX; gesture.lastY = e.clientY;
  });
  function endPointer(e, cancelled) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size === 1 && canvas.id === 'muscle3Dlarge') {
      const rem = [...pointers.entries()][0];
      gesture = { type: 'rotate', pointerId: rem[0], startX: rem[1].x, startY: rem[1].y, lastX: rem[1].x, lastY: rem[1].y };
      tapEligible = false; return;
    }
    if (pointers.size === 0) {
      const canPick = tapEligible && !cancelled && canvas.id === 'muscle3Dlarge' && (e.button === 0 || e.button === undefined);
      gesture = null;
      if (canPick) pick(e);
    }
  }
  canvas.addEventListener('pointerup', e => endPointer(e, false));
  canvas.addEventListener('pointercancel', e => endPointer(e, true));
  canvas.addEventListener('lostpointercapture', e => { if (pointers.has(e.pointerId) && !gesture) pointers.delete(e.pointerId); });
  canvas.addEventListener('wheel', e => {
    if (canvas.id !== 'muscle3Dlarge') return;
    e.preventDefault();
    const step = e.deltaMode === 1 ? 0.045 : 0.00135;
    setZoom(zoom * Math.exp(-e.deltaY * step));
  }, { passive: false });
  // Duplo toque/clique restaura a vista original (sem conflitar com seleção por toque simples).
  canvas.addEventListener('dblclick', e => { if (canvas.id === 'muscle3Dlarge') { e.preventDefault(); resetView(); } });

  function resetView() {
    zoom = 1; panX = 0; pan = 0; pitch = 0; angle = defaultAngle;
    clampPan(); dirty = true; notifyView();
  }

  return {
    set(r, v, opts = {}) {
      if (prof !== v && wanted !== v) build(v);
      primary = r.primary || r.m || [];
      secondary = (r.secondary || r.s || []).filter(x => !primary.includes(x));
      if (Number.isFinite(opts.defaultAngle)) defaultAngle = opts.defaultAngle;
      dirty = true;
    },
    setViewAngle(a) { angle = a; pitch = 0; dirty = true; },
    setDefaultAngle(a) { defaultAngle = a; },
    zoomBy, zoomTo: setZoom, panBy, rotateBy,
    resetView, reset() { resetView(); },
    clearSelection, focus(v) { focus = Boolean(v); dirty = true; },
    opacity(v) { bodyAlpha = clamp(Number(v) || 0.56, 0.12, 1); dirty = true; },
    isolate(v) { isolate = Boolean(v) && selected > 0; dirty = true; },
    getState, destroy() { active = false; for (const m of mesh) { gl.deleteBuffer(m.buffer); gl.deleteBuffer(m.idx); } },
  };
}

// ---- API pública do controlador (usada pelo app v21) ----
const dlg = el('muscle3Ddialog'), main = el('muscle3Dmini'), large = el('muscle3Dlarge');
let mini = null, big = null, dialogExercise = null, miniExercise = null, currentModel = 'male';
const PA_BACK = ['Dorsais', 'Tríceps', 'Glúteos', 'Posteriores da coxa', 'Lombar', 'Meio das costas', 'Trapézio'];

function normalizeExercise(ex) {
  if (!ex) return { name: 'Anatomia 3D', primary: [], secondary: [] };
  if (Array.isArray(ex.primary)) return { name: ex.name || ex.n || 'Anatomia 3D', primary: ex.primary, secondary: ex.secondary || [] };
  return { name: ex.name || ex.n || 'Anatomia 3D', primary: ex.m || [], secondary: ex.s || [] };
}
function defaultAngleFor(r) { return r.primary.some(x => PA_BACK.includes(x)) ? Math.PI : 0; }
function normalizeModel(model) { return model === 'female' ? 'female' : 'male'; }
function makeLegend(node, r) {
  if (!node) return;
  node.replaceChildren();
  [...r.primary.map(n => [n, '#ff384d', 'Principal']), ...r.secondary.filter(n => !r.primary.includes(n)).map(n => [n, '#ffac45', 'Secundário'])].forEach(([n, c, t]) => {
    const s = document.createElement('span'), dot = document.createElement('i');
    dot.style.background = c; s.append(dot, document.createTextNode(n + ' · ' + t)); node.append(s);
  });
  if (!r.primary.length) { const s = document.createElement('span'); s.textContent = 'Corpo inteiro · use Foco muscular, opacidade e isolamento para explorar cada região.'; node.append(s); }
}
function updateZoomLabel() {
  const label = el('zoomLevel'); if (!label || !big) return;
  const st = big.getState(); label.textContent = st.zoom.toFixed(1).replace('.', ',') + '×';
  const zin = el('zoomIn'), zout = el('zoomOut');
  if (zin) zin.setAttribute('aria-disabled', String(st.zoom >= ZOOM_MAX - 0.001));
  if (zout) zout.setAttribute('aria-disabled', String(st.zoom <= ZOOM_MIN + 0.001));
}
try { mini = renderer(main); big = renderer(large, updateZoomLabel); } catch (e) { console.warn('Visualização 3D indisponível', e); }

function open(exercise, model) {
  currentModel = normalizeModel(model);
  const r = normalizeExercise(exercise);
  dialogExercise = r;
  const angle = defaultAngleFor(r);
  if (big) {
    big.setDefaultAngle(angle); big.set(r, currentModel, { defaultAngle: angle });
    big.focus(true); big.opacity(0.56); big.clearSelection();
    big.resetView();
  }
  const name = el('muscle3Dname'); if (name) name.textContent = r.name;
  makeLegend(el('muscle3Dlegend'), r);
  const focus = el('focus3D'); if (focus) { focus.setAttribute('aria-pressed', 'true'); focus.textContent = 'Foco muscular'; }
  const slider = el('bodyOpacity'), out = el('bodyOpacityValue'); if (slider) slider.value = '56'; if (out) out.textContent = '56%';
  if (!big) { if (el('muscle3Dunavailable')) el('muscle3Dunavailable').hidden = false; if (large) large.hidden = true; }
  else if (large) large.hidden = false;
  if (dlg) dlg.showModal();
  updateZoomLabel();
}
function setMini(exercise, model) {
  currentModel = normalizeModel(model);
  const r = normalizeExercise(exercise);
  miniExercise = r;
  const angle = defaultAngleFor(r);
  if (mini) {
    mini.setDefaultAngle(angle);
    mini.set(r, currentModel, { defaultAngle: angle });
    mini.resetView();
  }
}

if (el('clearMuscle')) el('clearMuscle').onclick = () => big?.clearSelection();
if (el('isolateMuscle')) el('isolateMuscle').onclick = e => {
  const b = e.currentTarget, v = b.getAttribute('aria-pressed') !== 'true';
  b.setAttribute('aria-pressed', String(v)); b.textContent = v ? 'Mostrar todos' : 'Isolar'; big?.isolate(v);
};
if (el('bodyOpacity')) el('bodyOpacity').oninput = e => {
  const v = Number(e.target.value); el('bodyOpacityValue').textContent = v + '%'; big?.opacity(v / 100);
  const f = el('focus3D'); if (f && f.getAttribute('aria-pressed') !== 'true') { f.setAttribute('aria-pressed', 'true'); f.textContent = 'Foco muscular'; big?.focus(true); }
};
if (el('zoomOut')) el('zoomOut').onclick = () => big?.zoomBy(1 / 1.3);
if (el('zoomIn')) el('zoomIn').onclick = () => big?.zoomBy(1.3);
if (el('zoomReset')) el('zoomReset').onclick = () => big?.resetView();
if (el('focus3D')) el('focus3D').onclick = e => {
  const b = e.currentTarget, enabled = b.getAttribute('aria-pressed') !== 'true';
  b.setAttribute('aria-pressed', String(enabled)); big?.focus(enabled); b.textContent = enabled ? 'Foco muscular' : 'Corpo completo';
};
if (el('muscle3Dfront')) el('muscle3Dfront').onclick = () => big?.setViewAngle(0);
if (el('muscle3Dright')) el('muscle3Dright').onclick = () => big?.setViewAngle(Math.PI / 2);
if (el('muscle3Dback')) el('muscle3Dback').onclick = () => big?.setViewAngle(Math.PI);
if (el('muscle3Dleft')) el('muscle3Dleft').onclick = () => big?.setViewAngle(-Math.PI / 2);
if (el('muscle3Dclose')) el('muscle3Dclose').onclick = () => dlg.close();
if (el('muscle3Dopen')) el('muscle3Dopen').onclick = () => open(miniExercise || dialogExercise, currentModel);
window.KrateusAnatomy = {
  open, setMini, updateZoomLabel,
  currentExercise: () => dialogExercise,
  available: () => Boolean(mini),
  bigState: () => (big ? big.getState() : null),
  miniState: () => (mini ? mini.getState() : null),
  // Ações de câmera expostas para controles de teclado e testes reais:
  zoomBy: f => big?.zoomBy(f), panBy: (x, y) => big?.panBy(x, y), rotateBy: (x, y) => big?.rotateBy(x, y), resetView: () => big?.resetView(),
  setView: a => big?.setViewAngle(a),
};
})();
