(() => {
'use strict';
const $ = id => document.getElementById(id);
const TS = 64;
const KINDS = { items: 'Resource', materials: 'Material', buildings: 'Building', cliffs: 'Cliff / slope', characters: 'Character', creatures: 'Creature', biomes: 'Biome' };
// the Cliff tab is a second view of the buildings list: the entries that are a cliff block or a slope (terrain) are shown there, all others under Building
const BASE = k => k === 'cliffs' ? 'buildings' : k, isB = k => k === 'buildings' || k === 'cliffs', arr = k => content[BASE(k)];
const inKind = (k, e) => k === 'cliffs' ? !!(e.cliff || e.slope) : k === 'buildings' ? !(e.cliff || e.slope) : true, kindIdx = k => arr(k).map((e, i) => inKind(k, e) ? i : -1).filter(i => i >= 0);
const isActor = k => k === 'characters' || k === 'creatures';                          // things that walk: a collision body instead of painted tiles
const ANIMS = {
  materials: [['IDLE', 'Normal'], ['CHOPPING', 'Being hit'], ['REMAIN', 'Remain (stump) - an EMPTY row = nothing is left']],
  characters: [['IDLE', 'Standing'], ['MOVE', 'Walking'], ['CHOP', 'Chopping a tree (axe)'], ['PICK', 'Mining a rock (pickaxe)'], ['KNIFE', 'Using the knife (animals)'],
    ['ATTACK1', 'Attack (also used for the tools above if their row is empty)'], ['ATTACK2', 'Power attack'], ['HEAL', 'Healing (the one who heals)'], ['HEALFX', 'Heal effect (a row of this sheet, drawn over the healed body)'], ['SHOOT', 'Shooting an arrow'], ['FISH', 'Fishing with the net (a boat)'], ['GATHER', 'Gathering with the hands (bushes)']],
  creatures: [['IDLE', 'Standing'], ['MOVE', 'Walking'], ['HURT', 'Hurt'], ['ATTACK', 'Biting (a hostile animal; empty = it uses the walking row)']],
};
const TOOLS = ['axe', 'pickaxe', 'knife'], TOOLS_ALL = [...TOOLS, 'net', 'hands'];
let content = { items: [], biomes: [], buildings: [], materials: [], characters: [], creatures: [] }, textures = [], kind = 'materials', sel = -1, cur = null;
let layer = 'blocks', stage = 'whole', pickAnim = null, previewAnim = 'IDLE', tick = 0, rectDrag = null, converting = false;
const imgs = {};

// ---- helpers ---------------------------------------------------------------------------------
const clone = o => JSON.parse(JSON.stringify(o));
const fpOf = e => [Math.max(1, Math.min(8, (e.expand && e.expand[0]) | 0 || 1)), Math.max(1, Math.min(8, (e.expand && e.expand[1]) | 0 || 1))];
function flat(v, w, h) {
  const out = new Array(w * h).fill(0);
  if (v === true) out.fill(1);
  else if (Array.isArray(v)) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = v[y] && v[y][x] ? 1 : 0;
  return out;
}
const rows = (f, w, h) => { const r = []; for (let y = 0; y < h; y++) r.push(f.slice(y * w, y * w + w)); return r; };
const getP = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setP(o, p, v) { const ks = p.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null) a[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {}; a = a[ks[i]]; } a[ks[ks.length - 1]] = v; }
function status(msg, cls) { const s = $('status'); s.textContent = msg; s.className = cls || ''; }

function animRows(list, frames) { const a = {}; list.forEach(([n], i) => { a[n] = { row: i, frames: frames[i] === undefined ? 0 : frames[i] }; }); return a; }
// ---- resources (wood, stone, gold, food ...): defined once in the Resource tab with a name and an icon; every other tab picks them by name ----
const itemEntries = () => content.items || (content.items = []);
const foodName = () => { const f = itemEntries().find(i => i.food); return f ? f.name : 'Meat'; };
const escRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function itemNamesAll() {
  const s = new Set(itemEntries().map(i => i.name).filter(Boolean));
  for (const m of content.materials) s.add(m.item || 'Wood');
  for (const c of content.creatures) s.add(c.item || foodName());
  for (const b of content.buildings) { if (b.item) s.add(b.item); if (b.fuel && b.fuel.item) s.add(b.fuel.item); }
  return [...s];
}
function itemUsage(name) {
  const u = [];
  for (const m of content.materials) if ((m.item || 'Wood') === name) u.push(m.name + ' (material gives it)');
  for (const c of content.creatures) if ((c.item || foodName()) === name) u.push(c.name + ' (animal drops it)');
  for (const b of content.buildings) {
    if (b.cliff && (b.item || 'Stone') === name) u.push(b.name + ' (mining gives it)');
    if (b.fuel && (b.fuel.item || 'Wood') === name) u.push(b.name + ' (burns it)');
    if (b.cost && new RegExp('(^|,)\\s*' + escRe(name) + '\\s+\\d').test(String(b.cost))) u.push(b.name + ' (costs it)');
  }
  return u;
}
function renameItem(a, b) {                                        // a resource was renamed: everything that used the old name follows
  if (!a || !b || a === b) return;
  for (const k of ['materials', 'buildings', 'creatures']) for (const e of content[k]) {
    if (e.item === a) e.item = b;
    if (e.fuel && e.fuel.item === a) e.fuel.item = b;
    if (e.cost) e.cost = String(e.cost).split(',').map(s => s.trim().replace(new RegExp('^' + escRe(a) + '(?=\\s|$)'), b)).join(', ');
  }
}
const itemSelect = (p, emptyLabel) => `<select data-p="${p}"><option value="">${emptyLabel}</option>${[...new Set([...itemNamesAll(), getP(cur, p)].filter(Boolean))].map(i => `<option value="${i}">${i}</option>`).join('')}</select>`;       // a drop-down of the resources (and the one already set)
function migrateResources() {                                      // older entries had their own icon: it moves into the Resource tab, and every item name in use gets a resource
  for (const k of ['materials', 'creatures', 'buildings']) for (const e of content[k]) {
    if (!e.itemIcon) continue;
    const nm = e.item || (k === 'materials' ? 'Wood' : k === 'creatures' ? foodName() : 'Stone');
    let it = itemEntries().find(i => i.name === nm); if (!it) { it = { name: nm }; itemEntries().push(it); }
    if (!it.icon) it.icon = e.itemIcon; delete e.itemIcon;
  }
  for (const nm of itemNamesAll()) if (!itemEntries().some(i => i.name === nm)) itemEntries().push({ name: nm });
}
function renderItems(f) {
  const used = itemUsage(cur.name), list = itemEntries();
  f.innerHTML = `<fieldset><legend>Resource</legend>
    <div class="help">A resource is something players collect and spend: wood, stone, gold, food ... Define it here once, with its name and its little icon. The Material, Creature, Building (cost, fuel, mining) and Character tabs then pick it by this name. The ORDER of this list is the order at the top of the screen (at most 8). If you rename a resource everything that used it follows.</div>
    <div class="row"><label>Name <input type="text" data-p="name" style="width:140px"></label>
    <label>Icon <select data-p="icon"><option value="">(none: the name is written)</option>${textures.map(t => `<option value="${t}">${t}</option>`).join('')}</select></label>
    <img id="itemPrev" style="height:48px;image-rendering:pixelated;vertical-align:middle;background:#2d5a2d;border-radius:6px;padding:4px">
    <label>Import PNG <input type="file" id="itemUpload" accept="image/png,image/webp,image/jpeg"></label></div>
    <div class="row"><label><input type="checkbox" data-p="food"> <b>Food</b>: characters eat this when they are hungry (how much per second is set in each Character: "Eats food per second"). Only one resource can be the food.</label></div>
    <div class="row"><button id="itemUp">Move up</button><button id="itemDown">Move down</button><button id="itemDel" class="danger">Delete</button><span class="help">Position ${sel + 1} of ${list.length}</span></div>
    <div class="help">${used.length ? 'Used by: ' + used.join('; ') : 'Not used by anything yet.'}</div></fieldset>
    <datalist id="itemNames">${itemNamesAll().map(i => `<option value="${i}">`).join('')}</datalist>`;
  const prev = () => { const p = $('itemPrev'); if (!p) return; p.style.display = cur.icon ? '' : 'none'; if (cur.icon) p.src = 'assets/textures/' + cur.icon + '?t=' + Date.now(); };
  for (const el of f.querySelectorAll('[data-p]')) {
    const p = el.dataset.p, v = cur[p];
    if (el.type === 'checkbox') el.checked = !!v;
    else { if (p === 'icon' && v && !textures.includes(v)) el.insertAdjacentHTML('beforeend', `<option value="${v}">${v}</option>`); el.value = v || ''; }
    el.onchange = () => {
      const old = cur.name, val = el.type === 'checkbox' ? el.checked : el.value;
      if (p === 'name') {
        const nv = String(val).trim();
        if (!nv || list.some((e, i) => i !== sel && e.name === nv)) { el.value = old; status(nv ? 'There is already a resource called ' + nv : 'A resource needs a name', 'bad'); return; }
        cur.name = nv; renameItem(old, nv); status('Renamed ' + old + ' to ' + nv + ' everywhere', 'ok');
      } else if (p === 'food') { if (val) { cur.food = true; list.forEach((e, i) => { if (i !== sel) delete e.food; }); } else delete cur.food; }
      else if (val) cur[p] = val; else delete cur[p];
      commit(); renderList(); prev();
    };
  }
  prev();
  const move = d => { const j = sel + d; if (j < 0 || j >= list.length) return; commit(); [list[sel], list[j]] = [list[j], list[sel]]; sel = j; cur = toModel(list[sel]); render(); };
  $('itemUp').onclick = () => move(-1); $('itemDown').onclick = () => move(1);
  $('itemDel').onclick = () => { if (!confirm('Delete the resource ' + cur.name + '? Things that still use this name keep it, but without an icon.')) return; list.splice(sel, 1); sel = Math.min(sel, list.length - 1); cur = sel >= 0 ? toModel(list[sel]) : null; render(); };
  $('itemUpload').onchange = async () => {
    const fl = $('itemUpload').files[0]; if (!fl) return; const name = fl.name.replace(/[^A-Za-z0-9._-]/g, '_'); status('Uploading ' + name + ' ...', '');
    try { const r = await fetch('/api/upload/' + name, { method: 'POST', body: await fl.arrayBuffer() }); if (!r.ok) throw new Error(await r.text()); await loadTextures(); cur.icon = name; commit(); render(); status('Imported ' + name + ' into assets/textures', 'ok'); }
    catch (e) { status('Import failed: ' + e.message, 'err'); }
  };
}
function blank(k) {
  if (k === 'items') { let n = 'New resource', i = 2; while (itemEntries().some(e => e.name === n)) n = 'New resource ' + i++; return { name: n }; }
  const types = [...content.buildings, ...content.materials].map(e => e.type | 0), next = Math.min(32, Math.max(9, ...types) + 1);
  if (k === 'materials') return { name: 'New material', type: next, color: '#808080', expand: [2, 2], item: 'Wood', hp: 6, yield: 3, after: 'remain', stumpHp: 3, stumpYield: 1,
    sprite: { files: [], frame: [128, 128], seconds: 0.15, anim: { IDLE: { row: 0, frames: 1 }, CHOPPING: { row: 1, frames: 1 }, REMAIN: { row: 2, frames: 1 } } },
    m: { blocks: flat(rows([0, 0, 1, 1], 2, 2), 2, 2), interact: new Array(4).fill(1), stumpBlocks: flat(rows([0, 0, 1, 1], 2, 2), 2, 2), stumpInteract: new Array(4).fill(1) } };
  if (k === 'cliffs') { const e = blank('buildings'); e.name = 'New cliff'; e.cliff = true; e.expand = [1, 1]; e.hp = 6; e.yield = 2; e.item = 'Stone'; e.sprite.frame = [256, 384]; e.m = { blocks: [0], interact: [0], stumpBlocks: [0], stumpInteract: [0] }; return e; }
  if (k === 'buildings') return { name: 'New building', type: next, color: '#a0703c', expand: [2, 2], light: 0, becomes: '', sprite: { files: [], frame: [128, 128], frames: 1, row: 0, seconds: 0.2 },
    m: { blocks: [0, 0, 1, 1], interact: [0, 0, 1, 1], stumpBlocks: [0, 0, 0, 0], stumpInteract: [0, 0, 0, 0] } };
  if (k === 'characters') return { name: 'New character', color: '#c040c0', expand: [1, 2], body: [24, 24], speed: 180, hp: 100, tools: [],
    sprite: { files: [], frame: [64, 128], seconds: 0.15, anim: animRows(ANIMS.characters, [1, 1, 0, 0, 0, 1]) } };
  if (k === 'creatures') return { name: 'New creature', color: '#eeeeee', expand: [1, 1], body: [24, 24], hp: 3, speed: 50, radius: 3, item: foodName(), yield: 2, respawn: 30, perDay: 0, max: 8, herd: 10, biomes: ['Grass'], scale: [0.5, 1.5], growth: 0.01, foodPerSec: 1, litter: 1, herdSize: 4, respawn: 60,
    sprite: { files: [], frame: [64, 64], seconds: 0.2, anim: animRows(ANIMS.creatures, [1, 1, 1]) } };
  return { name: 'New biome', color: '#d8c690', files: [] };
}
function toModel(e) {
  const m = clone(e), [w, h] = fpOf(m); m.expand = [w, h];
  if (kind === 'materials' || isB(kind)) {
    const ib = e.blocks, ii = e.interact === undefined ? e.blocks : e.interact, sb = e.stumpBlocks === true ? e.blocks : e.stumpBlocks;
    m.m = { blocks: flat(ib, w, h), interact: flat(ii, w, h), stumpBlocks: flat(sb, w, h), stumpInteract: flat(e.stumpInteract === undefined ? sb : (e.stumpInteract === true ? ii : e.stumpInteract), w, h) };
    m.sameClick = e.interact === undefined && e.stumpInteract === undefined;               // the clickable part is the blocking part (nothing saved separately)
    if (isB(kind) && m.fire) { if (!m.fire.offset) m.fire.offset = m.draw === 'torch' ? [0, -26] : m.draw === 'campfire' ? [0, -24] : [0, 0]; if (!m.fire.size && m.draw === 'campfire') m.fire.size = [TS, TS]; }     // what the game does when nothing is set
    if (kind === 'materials') { if (!m.after) m.after = 'remain'; if (m.stumpHp === true) m.stumpHp = m.hp | 0; if (!m.tool) m.tool = 'axe'; }
  }
  if (kind === 'characters') {
    if (!Array.isArray(m.tools)) m.tools = m.canChop === false ? [] : TOOLS.slice();         // the old "can chop" = all three tools
    delete m.canChop; if (!m.hp) m.hp = 100;
    if (m.attack && m.attack.power && m.attack.power.every === undefined) m.attack.power.every = 3;       // the game's default
  }
  return m;
}
function fromModel(m) {
  const out = clone(m), [w, h] = fpOf(m); delete out.m;
  if (kind === 'items') delete out.expand;
  if (kind === 'characters' && !out.food) delete out.food;
  if (m.m) {
    out.blocks = rows(m.m.blocks, w, h); delete out.sameClick;
    if (!m.sameClick) out.interact = rows(m.m.interact, w, h);
    if (kind === 'materials') { out.stumpBlocks = rows(m.m.stumpBlocks, w, h); if (!m.sameClick) out.stumpInteract = rows(m.m.stumpInteract, w, h); } else { delete out.stumpBlocks; delete out.stumpInteract; }
  }
  if (isB(kind) && !out.becomes) delete out.becomes;
  if (isB(kind) && !(out.cost && String(out.cost).trim())) delete out.cost;
  if (isB(kind) && !out.castle) delete out.castle;
  if (isB(kind) && !out.slope) { delete out.slope; delete out.slopeFaces; }
  if (isB(kind) && out.slopeFaces === 'right') delete out.slopeFaces;
  if (isB(kind) && !out.ground) delete out.ground;
  if (kind === 'creatures' && !out.hostile) for (const key of ['hostile', 'sight', 'reach', 'damage', 'biteEvery', 'chaseSpeed', 'leash']) delete out[key];
  if (kind === 'creatures' && out.hostile && !out.chaseSpeed) delete out.chaseSpeed;
  if (!(out.itemIcon && String(out.itemIcon).trim())) delete out.itemIcon;
  if (isB(kind) && !out.boat) delete out.boat;
  if (kind === 'characters' && !out.sail) delete out.sail;
  if (isB(kind) && !out.tower) for (const key of ['tower', 'towerRange', 'towerDamage', 'towerCooldown', 'towerSpeed', 'towerArrow']) delete out[key];
  if (isB(kind) && out.tower && !(out.towerArrow && String(out.towerArrow).trim())) delete out.towerArrow;
  if (isB(kind) && !out.wall) delete out.wall;
  if (isB(kind) && !out.cliff) for (const key of ['cliff', 'cliffTints', 'cliffWaterRow', 'cliffLevelPx']) delete out[key];
  if (isB(kind) && !out.cliff && !out.wall) for (const key of ['cliffFaceRow', 'cliffSingle', 'cliffLeft', 'cliffMiddle', 'cliffRight']) delete out[key];
  if (isB(kind) && out.cliff && out.tool === 'pickaxe') delete out.tool;
  if (isB(kind) && !(out.cliffTints && String(out.cliffTints).trim())) delete out.cliffTints;
  if (kind === 'materials' && out.tool === 'axe') delete out.tool;
  if (kind === 'materials' && !out.water) delete out.water;
  if (kind === 'creatures' && (!out.harvest || out.harvest === 'knife')) delete out.harvest;
  if (kind === 'creatures' && !out.flying) { delete out.flying; delete out.flyHeight; }
  if (kind === 'materials' && out.respawn && !(out.respawn.seconds > 0)) delete out.respawn;
  if (out.sound) { for (const key of Object.keys(out.sound)) { const v = out.sound[key]; if (v === '' || v === null || v === undefined || (typeof v === 'number' && !(v > 0))) delete out.sound[key]; } if (!Object.keys(out.sound).length) delete out.sound; }
  return out;
}
function commit() { if (sel >= 0 && cur) arr(kind)[sel] = fromModel(cur); }
function loadImg(name) {
  if (!name) return Promise.resolve(null);
  if (imgs[name]) return Promise.resolve(imgs[name]);
  return new Promise(res => { const i = new Image(); i.onload = () => { imgs[name] = i; res(i); }; i.onerror = () => res(null); i.src = '/assets/textures/' + name + '?t=' + Date.now(); });
}
const curFile = () => cur && (kind === 'biomes' ? (cur.files || [])[0] : cur.sprite && (cur.sprite.files || [])[0]);
function detectFrames(img, row, fw, fh) {          // how many frames at the start of this row are not empty?
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const cols = Math.floor(img.width / fw); let n = 0;
  if ((row + 1) * fh > img.height) return 0;
  for (let i = 0; i < cols; i++) { const d = g.getImageData(i * fw, row * fh, fw, fh).data; let any = false; for (let p = 3; p < d.length; p += 4) if (d[p] > 8) { any = true; break; } if (!any) break; n++; }
  return n;
}
// an entry that still reads its rows from a mapping file (IDLE 0 0 4 ...) gets those rows copied into the editor's row table, once
async function convertMapping() {
  const sp = cur.sprite, name = sp.mapping; converting = true;
  try {
    const r = await fetch('/assets/data/' + name, { cache: 'no-store' }); const anim = {};
    if (r.ok) for (const line of (await r.text()).split(/\r?\n/)) { const p = line.trim().split(/\s+/); if (p.length < 4) continue; anim[p[0]] = { row: +p[2] | 0, frames: +p[3] | 0 }; if ((+p[1] | 0) > 0) anim[p[0]].col = +p[1] | 0; }
    if (cur && cur.sprite === sp && !sp.anim) { sp.anim = anim; delete sp.mapping; status('The rows of ' + name + ' were copied into this table (saved when you press Save)', 'ok'); }
  } catch {}
  converting = false; render();
}

// ---- list + tabs -----------------------------------------------------------------------------
function renderTabs() {
  $('tabs').innerHTML = ''; for (const k of Object.keys(KINDS)) {
    const b = document.createElement('button'); b.textContent = KINDS[k] + ' (' + kindIdx(k).length + ')'; b.className = k === kind ? 'on' : ''; b.id = 'tab-' + k;
    b.onclick = () => { commit(); kind = k; const ids = kindIdx(k); sel = ids.length ? ids[0] : -1; cur = sel >= 0 ? toModel(arr(k)[sel]) : null; previewAnim = 'IDLE'; pickAnim = null; stage = 'whole'; render(); }; $('tabs').appendChild(b);
  }
}
function renderList() {
  const l = $('list'); l.innerHTML = '';
  arr(kind).forEach((e, i) => { if (!inKind(kind, e)) return; const b = document.createElement('button'); b.textContent = e.name + (e.type ? '  #' + e.type : ''); b.className = i === sel ? 'on' : ''; b.onclick = () => { commit(); sel = i; cur = toModel(arr(kind)[i]); pickAnim = null; previewAnim = 'IDLE'; stage = 'whole'; render(); }; l.appendChild(b); });
}
$('new').onclick = () => { commit(); const e = blank(kind); const m = e.m; delete e.m; if (m) { e.blocks = rows(m.blocks, ...fpOf(e)); if (kind === 'materials') e.stumpBlocks = rows(m.stumpBlocks, ...fpOf(e)); }
  arr(kind).push(e); sel = arr(kind).length - 1; cur = toModel(e); render(); status('New ' + KINDS[kind].toLowerCase() + ' - choose a picture below', ''); };

// One click makes a working boat: a "Boat" character that sails, and a "Boat dock" building (put it on land next to water) that turns you into it
$('newBoat').onclick = () => {
  commit();
  const used = [...content.buildings, ...content.materials].map(e => e.type | 0); let type = 0; for (let t = 1; t <= 32 && !type; t++) if (!used.includes(t)) type = t;
  const hasChar = content.characters.some(c => c.name === 'Boat'), hasDock = content.buildings.some(b => b.boat);
  if (!hasDock && !type) { status('All type numbers 1-32 are used: delete a building first', 'bad'); return; }
  const tex = n => textures.includes(n) ? [n] : [];
  if (!hasChar) content.characters.push({ name: 'Boat', color: '#8a5a2b', expand: [1, 1], body: [40, 40], speed: 150, hp: 60, tools: ['net'], sail: true, sprite: { files: tex('boat.png'), frame: [96, 96], size: 96, seconds: 0.2, anim: { IDLE: { row: 0, frames: 2 }, MOVE: { row: 1, frames: 4 }, FISH: { row: 2, frames: 3 } } } });
  if (!hasDock) content.buildings.push({ name: 'Boat dock', type, color: '#8a5a2b', expand: [1, 1], blocks: true, boat: true, becomes: 'Boat', sprite: { files: textures.includes('dock.png') ? ['dock.png'] : tex('boat_moored.png'), frame: [64, 64], frames: 1, row: 0, seconds: 0.2 } });
  kind = 'buildings'; sel = content.buildings.findIndex(b => b.boat); cur = toModel(content.buildings[sel]); previewAnim = 'IDLE'; pickAnim = null; stage = 'whole'; render();
  status((hasChar && hasDock ? 'The boat is already there' : 'Boat added') + ': character "Boat" (not the first one) + building "Boat dock". Save, then put the dock on land right next to water.', '');
};

// One click makes a fish: a material that lives in water, caught from a boat that has the net ticked
$('newFish').onclick = () => {
  commit();
  const used = [...content.buildings, ...content.materials].map(e => e.type | 0); let type = 0; for (let t = 1; t <= 32 && !type; t++) if (!used.includes(t)) type = t;
  if (!type) { status('All type numbers 1-32 are used: delete one first', 'bad'); return; }
  const n = content.materials.filter(m => m.water).length, school = textures.includes('fish_school.png');            // a cluster of fish (2x2 tiles) when its picture is there, else one fish
  const e = school ? { name: n ? 'Fish school ' + (n + 1) : 'Fish school', type, color: '#2a6a9a', expand: [2, 2], item: 'Fish', hp: 4, yield: 3, tool: 'net', water: true, after: 'remove', respawn: { seconds: 60, biomes: [] },
      sprite: { files: ['fish_school.png'], frame: [128, 128], seconds: 0.35, anim: { IDLE: { row: 0, frames: 2 }, CHOPPING: { row: 1, frames: 1 } } } }
    : { name: n ? 'Fish ' + (n + 1) : 'Fish', type, color: '#e08a3c', expand: [1, 1], item: 'Fish', hp: 2, yield: 1, tool: 'net', water: true, after: 'remove', respawn: { seconds: 60, biomes: [] },
      sprite: { files: textures.includes('fish.png') ? ['fish.png'] : [], frame: [64, 64], seconds: 0.25, anim: { IDLE: { row: 0, frames: 2 }, CHOPPING: { row: 1, frames: 1 } } } };
  if (textures.includes('icon_fish.png')) e.itemIcon = 'icon_fish.png';
  content.materials.push(e);
  kind = 'materials'; sel = content.materials.length - 1; cur = toModel(content.materials[sel]); previewAnim = 'IDLE'; pickAnim = null; stage = 'whole'; render();
  status('Fish added. Save, then use the Material tool to place it on water. A Boat character must have "net" ticked (the + Boat button does it).', '');
};

// GOD / REAL mode of the running game (the server keeps it, saved with the world)
(function () {
  const btn = $('modeBtn'); if (!btn) return;
  const show = m => { btn.textContent = m === 'real' ? 'Mode: REAL (click: God mode)' : 'Mode: GOD (click: Real mode)'; btn.dataset.mode = m; btn.style.background = m === 'real' ? '#9a3a3a' : '#3a9a4a'; };
  fetch('/api/mode').then(r => r.text()).then(show).catch(() => { btn.textContent = 'Mode: (server off)'; });
  const rv = $('resetView'); if (rv) rv.onclick = () => { if (!confirm('Reset the view? Every team forgets what it discovered, every red / blue player goes back to his castle, and only the ground around the castles is known again. Buildings made far away stay hidden until a team finds them again. The map itself is not changed.')) return; fetch('/api/resetview', { method: 'POST', body: '' }).then(r => r.text()).then(() => status('View reset: each team only sees around its castle again', '')).catch(() => status('The server is not running', 'bad')); };
  btn.onclick = () => fetch('/api/mode', { method: 'POST', body: btn.dataset.mode === 'real' ? 'god' : 'real' }).then(r => r.text()).then(m => { show(m); status(m === 'real' ? 'REAL mode: every team only sees what it discovered, players only get the Building tab' : 'GOD mode: everybody sees everything', ''); });
})();

// One click makes the jobs: Lumberjack (axe), Butcher (knife), Miner (pickaxe) as copies of the Worker, and a Woodcutting / Butchery / Mining building for each that turns the worker into it. The Worker keeps only his hands.
$('newJobs').onclick = () => {
  commit();
  const worker = content.characters[0]; if (!worker) { status('Make the Worker character first', 'bad'); return; }
  const tex = n => textures.includes(n) ? [n] : [];
  const jobs = [['Lumberjack', 'axe', 'Woodcutting', '#8a5a2b', 'woodcutting.png'], ['Butcher', 'knife', 'Butchery', '#b04a4a', 'butchery.png'], ['Miner', 'pickaxe', 'Mining', '#6a6f78', 'mining.png']];
  const used = new Set([...content.buildings, ...content.materials].map(e => e.type | 0)), free = () => { for (let t = 1; t <= 32; t++) if (!used.has(t)) { used.add(t); return t; } return 0; };
  let made = 0;
  for (const [chName, tool, bName, color, pic] of jobs) {
    if (!content.characters.some(c => c.name === chName)) { const c2 = clone(worker); c2.name = chName; c2.tools = [tool]; delete c2.sail; content.characters.push(c2); made++; }
    if (!content.buildings.some(b => b.name === bName)) {
      const type = free(); if (!type) { status('All type numbers 1-32 are used: delete one first', 'bad'); break; }
      content.buildings.push({ name: bName, type, color, expand: [2, 2], blocks: rows([0, 0, 1, 1], 2, 2), becomes: chName, sprite: { files: tex(pic), frame: [128, 128], frames: 1, row: 0, seconds: 0.2 } }); made++;
    }
  }
  worker.tools = ['hands'];
  kind = 'buildings'; sel = content.buildings.findIndex(b => b.name === 'Woodcutting'); if (sel < 0) sel = content.buildings.length - 1; cur = toModel(content.buildings[sel]); previewAnim = 'IDLE'; pickAnim = null; stage = 'whole'; render();
  status('Jobs ready: the Worker has only his hands now; Woodcutting = axe, Butchery = knife, Mining = pickaxe. Set each material "Harvested with" (a bush = hands). Save.', '');
};

// The Torch and the Campfire are made in the code (client.js), so they are not in the list: this puts them in, to change their picture, light and flame like any building
$('newBuiltin').onclick = () => {
  commit();
  const tex = n => textures.includes(n) ? [n] : [];
  const used = new Set(content.buildings.concat(content.materials).map(e => e.type | 0));
  const had = n => content.buildings.some(b => b.name === n); let added = [];
  if (!had('Torch') && !used.has(2)) { content.buildings.push({ name: 'Torch', type: 2, color: '#ffd23c', expand: [1, 1], light: 220, draw: 'torch', sprite: { files: [], frame: [64, 64], frames: 1, row: 0, seconds: 0.2 } }); added.push('Torch'); }
  if (!had('Campfire') && !used.has(3)) { content.buildings.push({ name: 'Campfire', type: 3, color: '#ff8228', expand: [1, 1], light: 380, draw: 'campfire', fuel: { item: 'Wood', capacity: 10, seconds: 30, dim: 0.6 }, sprite: { files: tex('campfire.png'), frame: [64, 64], frames: 1, row: 0, seconds: 0.2 },
    fire: { files: tex('fire1.png'), frames: 7, frame: [64, 64], seconds: 0.12, offset: [0, -24], size: [64, 64] } }); added.push('Campfire'); }
  kind = 'buildings'; sel = content.buildings.findIndex(b => b.name === 'Campfire'); if (sel < 0) sel = content.buildings.findIndex(b => b.name === 'Torch'); if (sel < 0) { status('Torch and Campfire are already in the list', ''); render(); return; }
  cur = toModel(content.buildings[sel]); previewAnim = 'IDLE'; pickAnim = null; stage = 'whole'; render();
  status((added.length ? added.join(' and ') + ' added' : 'Already in the list') + ': choose its picture under "Picture" (empty = the built-in drawing) and its flame under "Flame". Save.', '');
};

// ---- the form --------------------------------------------------------------------------------
function numIn(p, extra = '') { return `<input type="number" data-p="${p}" ${extra}>`; }
const texSelect = (id, value) => `<select id="${id}"><option value="">(choose)</option>${textures.map(t => `<option${t === value ? ' selected' : ''}>${t}</option>`).join('')}${value && !textures.includes(value) ? `<option selected>${value}</option>` : ''}</select>`;
function attackHtml() {
  const a = cur.attack, kk = a && a.kind; let h = `<fieldset><legend>Attack / ability</legend>
    <label>What a click on another player does <select data-p="attack.kind"><option value="">nothing</option><option value="melee">melee (hits close)</option><option value="arrow">arrow (shoots)</option><option value="heal">heal</option></select></label>`;
  if (!a) return h + `<div class="help">Nothing: the character cannot attack or heal other players (a worker).</div></fieldset>`;
  h += `<div class="row"><label>Range (tiles) <input type="number" step="0.1" min="0.5" data-p="attack.range"></label><label>${kk === 'heal' ? 'Heals' : 'Damage'} <input type="number" min="0" data-p="attack.damage"></label>
    <label>Cooldown (s) <input type="number" step="0.05" min="0.1" data-p="attack.cooldown"></label><label>Windup (s) <input type="number" step="0.05" min="0" data-p="attack.windup"></label></div>
    <div class="help">Windup = time from the start of the swing / draw / cast until it lands (the arrow leaves). Set it to the frame where it happens x seconds per frame.</div>`;
  if (kk === 'melee' || kk === 'arrow') {
    h += `<div class="row"><label><input type="checkbox" id="hasPower"${a.power ? ' checked' : ''}> power attack</label>`;
    if (a.power) h += `<label>Damage <input type="number" min="0" data-p="attack.power.damage"></label><label>Cooldown (s) <input type="number" step="0.05" min="0.1" data-p="attack.power.cooldown"></label><label>every <input type="number" min="1" max="20" data-p="attack.power.every"> normal attacks on the same target</label>`;
    h += `</div>`;
  }
  if (kk === 'arrow') h += `<div class="row"><label>Arrow speed (px/s) <input type="number" min="50" data-p="attack.speed"></label><label>Arrow picture (pointing right) ${texSelect('arrowTex', getP(cur, 'attack.arrow.files.0'))}</label>
    <label>size <input type="number" min="1" data-p="attack.arrow.size.0"> x <input type="number" min="1" data-p="attack.arrow.size.1"> px</label></div>`;
  if (kk === 'heal') h += `<div class="help">The heal effect is a row named HEALFX in this character's sheet (see the rows above): same frame size as the other rows, drawn over the healed body.</div>`;
  return h + `</fieldset>`;
}
// biome names, separated by commas (names as in the Environment menu); they are saved as a list
const biomesInput = path => `<label>Biomes (names, comma separated) <input type="text" style="width:200px" data-biomes="${path}" placeholder="Grass, Sand"></label>`;
const LIGHT_DEF = { lightIntensity: 1, lightGlow: 0.35, lightDiffusion: 0.1, flicker: 1, flickerSpeed: 1, lightColor: '#ffaa44' };
function lightHtml() {
  const n = (p, label, min, max, step) => `<label>${label} <input type="number" min="${min}" max="${max}" step="${step}" data-p="${p}" data-def="${LIGHT_DEF[p]}"></label>`;
  return `<fieldset><legend>Night light (the glow of a flame)</legend><div class="row"><label>Radius (px) <input type="number" min="0" max="600" data-p="light"></label>
    <label>Colour <input type="color" data-p="lightColor" data-def="${LIGHT_DEF.lightColor}"></label>${n('lightIntensity', 'Brightness', 0, 3, 0.05)}</div>
    <div class="row">${n('lightGlow', 'Bright core', 0.05, 0.95, 0.05)}${n('lightDiffusion', 'Diffusion (soft halo)', 0, 1.5, 0.05)}${n('flicker', 'Flicker', 0, 3, 0.1)}${n('flickerSpeed', 'Flicker speed', 0, 4, 0.1)}</div>
    <div class="help">Brightness: 1 = normal, 0 = off. Bright core: how big the hot middle is. Diffusion: how far the faint outer halo spreads past the radius. The preview above shows it flickering; the numbers shown are the defaults until you change them. (The radius at the top of this tab is the same number.)</div></fieldset>`;
}
function fireHtml() { return fireHtml0() + fuelHtml(); }
function fuelHtml() {                                                    // a fire that needs wood: filled by the players, burns it second by second
  const F = cur.fuel; let h = `<fieldset><legend>Fuel (a fire that burns wood)</legend><label><input type="checkbox" id="hasFuel"${F ? ' checked' : ''}> it only burns while it holds fuel (0/10 when built): a player clicks it to fill it with what he carries</label>`;
  if (!F) return h + `<span class="help">Off: it burns for ever.</span></fieldset>`;
  const items = [...new Set(content.materials.map(m => m.item || 'Wood'))];
  return h + `<div class="row"><label>Fuel item ${itemSelect('fuel.item', '(Wood)')}</label><datalist id="fuelItems">${items.map(i => `<option value="${i}">`).join('')}</datalist>
    <label>Holds at most <input type="number" min="1" max="255" data-p="fuel.capacity"></label><label>Each one burns (seconds) <input type="number" min="1" max="65000" data-p="fuel.seconds"></label>
    <label>Light when nearly empty <input type="number" step="0.05" min="0" max="1" data-p="fuel.dim"></label></div>
    <div class="help">Full = the whole light of the building; it shrinks a little as the fuel goes down (0.6 = 60% of the light when almost empty, 1 = it does not change). No fuel = no flame and no light.</div></fieldset>`;
}
function fireHtml0() {
  const F = cur.fire; let h = `<fieldset><legend>Flame (torch, campfire, lamp ...)</legend><canvas id="firePrev" width="280" height="240" style="float:right;cursor:default"></canvas><label><input type="checkbox" id="hasFire"${F ? ' checked' : ''}> a row of flame frames</label>`;
  if (!F) return h + `<span class="help">Off: the game draws its built-in flame.</span></fieldset>`;
  h += ` <label>Picture ${texSelect('fireTex', getP(cur, 'fire.files.0'))}</label><div class="row"><label>one frame <input type="number" min="1" data-p="fire.frame.0"> x <input type="number" min="1" data-p="fire.frame.1"> px</label>
    <label>frames <input type="number" min="1" data-p="fire.frames"></label><label>row <input type="number" min="0" data-p="fire.row"></label><label>seconds per frame <input type="number" step="0.01" min="0.02" data-p="fire.seconds"></label></div>
    <div class="row"><label>Move the flame x <input type="number" data-p="fire.offset.0"> y <input type="number" data-p="fire.offset.1"> px</label><label>drawn size <input type="number" min="1" data-p="fire.size.0"> x <input type="number" min="1" data-p="fire.size.1"> px</label></div>
    <div class="help">The flame's middle sits at the middle of the building + the move (+ right, + down). The preview on the right shows the flame and a circle for the night light.</div></fieldset>`;
  return h;
}
function formHtml() {
  const m = cur, k = kind; let h = '';
  h += `<fieldset><legend>${KINDS[k]}</legend>
    <label>Name <input type="text" data-p="name" data-re="1"></label>
    <label>Colour <input type="color" data-p="color"></label>`;
  if (k === 'materials' || isB(k)) h += `<label>Type number <input type="number" min="1" max="32" data-p="type"></label><span class="help">1-32, every number once (client.js uses 2, 3 and 4)</span>`;
  h += ` <button id="dup">Duplicate</button> <button id="del" class="danger">Delete</button></fieldset>`;
  h += `<fieldset><legend>Picture</legend><label>File <select id="tex"></select></label>
    <label>Import PNG <input type="file" id="upload" accept="image/png,image/jpeg,image/webp"></label><span id="imginfo" class="help"></span>`;
  if (k !== 'biomes') h += `<div class="row"><label>One frame is <input type="number" min="1" data-p="sprite.frame.0"> x <input type="number" min="1" data-p="sprite.frame.1"> pixels</label>
    <label>seconds per frame <input type="number" step="0.01" min="0.02" data-p="sprite.seconds"></label></div>`;
  h += `</fieldset>`;
  if (k === 'biomes') return h + soundHtml(k) + `<datalist id="texfiles">${textures.map(t => `<option value="${t}">`).join('')}</datalist><p class="help">A biome picture is a 4x4 block of 64x64 tiles (256x256 px), the same layout as grass_autotile.</p>`;
  if (ANIMS[k]) {
    h += `<fieldset><legend>Which row does what</legend><div class="help">Click "pick", then click a row of the sheet on the left (the frames are counted for you). Rows count from 0 at the top. ${k === 'materials' ? '' : 'A row with 0 frames is not used: the game uses the next best row instead.'}</div><table><tr><th></th><th>Row</th><th>Frames</th><th>Show</th></tr>`;
    for (const [name, label] of ANIMS[k]) h += `<tr><td>${label}</td><td>${numIn('sprite.anim.' + name + '.row', 'min="0"')}</td><td>${numIn('sprite.anim.' + name + '.frames', 'min="0"')}<span data-empty="${name}"></span></td>
      <td><button data-pick="${name}">pick</button> <label><input type="radio" name="prev" data-prev="${name}"> preview</label></td></tr>`;
    h += `</table></fieldset>`;
  } else if (k === 'buildings') {
    h += `<fieldset><legend>Which row</legend><label>Row <input type="number" min="0" data-p="sprite.row"></label><label>Frames <input type="number" min="1" data-p="sprite.frames"></label><button data-pick="BUILD">pick row</button><span class="help">1 frame = a still picture</span></fieldset>`;
  }
  h += `<fieldset><legend>Size and body</legend><label>Expand (tiles) <input type="number" min="1" max="8" data-p="expand.0" data-re="1" data-resize="1"> x <input type="number" min="1" max="8" data-p="expand.1" data-re="1" data-resize="1"></label>`;
  if (isActor(k)) h += `<label>Collision body (pixels, at the feet) <input type="number" min="4" max="60" data-p="body.0"> x <input type="number" min="4" max="60" data-p="body.1"></label><label>Speed <input type="number" min="10" max="800" data-p="speed"></label>`;
  else {
    h += `<div class="row">Paint: <label><input type="radio" name="layer" value="blocks"> <b style="color:#ff8080">Blocks</b> walking</label><label><input type="radio" name="layer" value="interact"> <b style="color:#ffe070">Clickable</b> part</label>`;
    if (k === 'materials') h += ` &nbsp; Stage: <label><input type="radio" name="stage" value="whole"> whole</label><label><input type="radio" name="stage" value="remain"> remain (after the last hit)</label>`;
    h += ` &nbsp; <label><input type="checkbox" id="same"> clickable part = the red part</label> &nbsp; <button id="mAll">all</button> <button id="mNone">none</button> <button id="mBottom">bottom row</button></div><div class="help">Click tiles (or drag) in the footprint on the right. Red = players cannot walk there, yellow outline = clicking it chops / uses it (if nothing is yellow, every tile is clickable).</div>`;
  }
  h += `</fieldset>`;
  if (k === 'characters') h += `<fieldset><legend>Health and tools</legend><label>Hit points <input type="number" min="1" max="65000" data-p="hp"></label>
    <label><input type="checkbox" data-tool="axe"> axe (trees)</label><label><input type="checkbox" data-tool="pickaxe"> pickaxe (rocks)</label><label><input type="checkbox" data-tool="knife"> knife (animals)</label><label><input type="checkbox" data-tool="net"> net (fish, from a boat)</label><label><input type="checkbox" data-tool="hands"> hands (bushes and the like)</label>
    <div class="row"><label><input type="checkbox" data-p="sail"> <b>Sails</b>: this is a boat. It moves on water only; click land right next to it to step out as the character you were. Tick it ONLY on a separate Boat character (never the first one in the list: everybody starts as that one, on land). Turn its tools off, no attack.</label></div>
    <div class="row"><label>Eats ${itemSelect('food', '(the Food resource)')}</label><label>per second <input type="number" min="0" step="0.1" data-p="hunger"></label><label>Starving: hit points lost per second <input type="number" min="0" step="0.1" data-p="starve"></label></div><div class="help">0 or empty = this character never needs food. Eats: pick which resource this character uses up (empty = the one ticked Food in the Resource tab).</div></fieldset>` + attackHtml();
  if (k === 'creatures') h += `<fieldset><legend>Harvest / birds</legend><div class="row"><label>Harvested with <select data-p="harvest" data-def="knife"><option value="knife">knife (a butcher)</option><option value="hands">hands</option><option value="axe">axe</option><option value="pickaxe">pickaxe</option><option value="net">net</option><option value="arrow">arrow only (an archer shoots it down)</option></select></label></div><div class="row"><label><input type="checkbox" data-p="flying"> <b>Flies</b>: a bird. It flies over everything (also water), is drawn on top of the players, and only an archer can click and hit it</label><label>Height above the ground (pixels) <input type="number" min="0" max="300" data-p="flyHeight" data-def="44"></label></div></fieldset>`+
    `<fieldset><legend>Hostile animal (a wolf)</legend><label><input type="checkbox" data-p="hostile"> It attacks: the nearest player or other animal (not its own kind) it sees</label>
    <div class="row"><label>Sees (tiles) <input type="number" min="1" max="40" step="0.5" data-p="sight" data-def="5"></label><label>Bites from (tiles) <input type="number" min="0.3" max="5" step="0.1" data-p="reach" data-def="0.9"></label><label>Damage <input type="number" min="0" max="1000" data-p="damage" data-def="6"></label><label>Seconds between bites <input type="number" min="0.1" max="30" step="0.1" data-p="biteEvery" data-def="1"></label></div>
    <div class="row"><label>Runs at (pixels/second, empty = 1.6 x walking) <input type="number" min="0" max="1000" data-p="chaseSpeed"></label><label>Never goes further than (tiles) from home <input type="number" min="2" max="60" data-p="leash" data-def="12"></label></div>
    <div class="help">Players of both teams are prey. Soldiers and archers can fight it; a worker can use the knife on it (set its Hits to kill below). Give it a Biting row on its picture, or it uses the walking row.</div></fieldset>`+
    `<fieldset><legend>Creature</legend><label>Hits to kill <input type="number" min="1" max="255" data-p="hp"></label><label>Wanders (tiles from home) <input type="number" min="1" max="12" data-p="radius"></label>
    <div class="row"><label>Comes back after (s) <input type="number" min="0" max="65000" data-p="respawn"></label><span class="help">where it was put, after it was killed. 0 = never</span></div><div class="row"><label>Most in a herd <input type="number" min="1" max="50" data-p="max"></label><label>young per day <input type="number" min="0" max="20" data-p="perDay"></label><label>herd = closer than (tiles) <input type="number" min="1" max="60" data-p="herd"></label></div>
    <div class="row">${biomesInput('biomes')}</div><div class="help">Young per day: a herd of 2 or more has young once a game day, up to the most (0 = no breeding). With both 0 a killed animal is gone for good. Biomes: where they can be put, born and walk (empty = any land).</div><div class="row"><label>Size when born <input type="number" step="0.05" min="0.1" max="2.5" data-p="scale.0"></label><label>grown up <input type="number" step="0.05" min="0.1" max="2.5" data-p="scale.1"></label><label>grows per second <input type="number" step="0.001" min="0" data-p="growth"></label><label>food value gained per second <input type="number" step="0.1" min="0" data-p="foodPerSec"></label></div><div class="help">The tool chosen in "Harvested with" (a knife for meat) gives (the number below + food value x age in seconds) of the item, and ONLY a character that has that tool gets it: a worker with only hands cannot take meat, and weapons kill it without a drop.</div>
    <div class="row"><b>Mother and herd:</b> <label>Babies when fully grown <input type="number" min="0" max="10" data-p="litter"></label><label>Herd of at most (mother included) <input type="number" min="1" max="100" data-p="herdSize"></label><label>least seconds between births <input type="number" min="0" data-p="birthEvery"></label></div><div class="help">The animal you put is the mother. When she is fully grown she has a baby; the next one only when that baby is fully grown too, never more than the herd size. Only she has babies. A killed baby is gone for good; a killed mother comes back after "Comes back after" seconds (above) and starts again. 0 babies = off. Needs growing (size above) to know when she is "fully grown".</div><div class="row"><label>The knife gives <input type="number" min="0" max="255" data-p="yield"></label><label>of item ${itemSelect('item', '(the Food resource)')}</label></div></fieldset>`;
  if (k === 'materials') h += `<fieldset><legend>Material</legend><div class="row"><label>Grows back after (s) <input type="number" min="0" max="65000" data-p="respawn.seconds"></label>${biomesInput('respawn.biomes')}</div><div class="help">When one is harvested away (stump chopped / rock mined) a new one grows after this many seconds on a random free spot of these biomes. 0 = never. Removing it with the Remove tool does not make it grow back.</div><label>Harvested with <select data-p="tool"><option value="axe">axe</option><option value="pickaxe">pickaxe</option><option value="knife">knife</option><option value="hands">hands (a bush)</option><option value="net">net (fish)</option></select></label><div class="row"><label><input type="checkbox" data-p="water"> <b>Lives in water</b> (a fish): it is placed on water tiles and caught from a boat whose character has the net ticked. Set Harvested with = net, and After = disappear. It grows back within 6 tiles of where it was caught.</label></div><label>Hits <input type="number" min="1" max="255" data-p="hp"></label><label>Gives <input type="number" min="0" max="255" data-p="yield"></label>
    <label>of item ${itemSelect('item', '(Wood)')}</label><span class="help">The resource comes from the Resource tab (with its icon).</span><div class="row">
    <label>When it is down <select data-p="after" data-re="1"><option value="remain">it leaves a remain (stump)</option><option value="remove">nothing is left (rock)</option></select></label>
    <span id="remainStats"><label>remain hits <input type="number" min="0" max="255" data-p="stumpHp"></label><label>remain gives <input type="number" min="0" max="255" data-p="stumpYield"></label><span class="help">0 hits = the remain stays for good</span></span></div></fieldset>`;
  if (k === 'buildings') h += `<fieldset><legend>Boat</legend><label><input type="checkbox" data-p="boat"> This building is a boat dock: it is built on land right next to the water. Clicking it (set "Clicking it turns you into" below to your sailing character) puts you in a boat on the water beside it. It stays for everybody.</label></fieldset>`;
  const TOWER = `<fieldset><legend>Tower</legend><label><input type="checkbox" data-p="tower"> This building is a tower: it shoots arrows at the nearest enemy player in range</label>
    <div class="row"><label>Range (tiles) <input type="number" min="1" max="60" step="0.5" data-p="towerRange" data-def="7"></label><label>Damage <input type="number" min="0" max="1000" data-p="towerDamage" data-def="8"></label><label>Seconds between shots <input type="number" min="0.1" max="60" step="0.1" data-p="towerCooldown" data-def="1.2"></label><label>Arrow speed <input type="number" min="100" max="3000" data-p="towerSpeed" data-def="600"></label><label>Arrow picture of <input type="text" list="chars" data-p="towerArrow" placeholder="Archer" style="width:110px"></label></div>
    <div class="help">The tower belongs to the team of the player who built it and never shoots that team. Enemies can destroy it like any building (health and recipe are below).</div></fieldset>`, CLIFF = `<fieldset><legend>Cliff block</legend><label><input type="checkbox" data-p="cliff"> This building is a cliff block (placed on the ground)</label>
    <div class="help">The picture is 256x384 px = 4x6 tiles: the 4x4 block is the TOP of a column (picked by the neighbouring columns, like a biome) and the face rows are the FACE: a column of level 7 is drawn raised with 7 faces under its top, one face per level (64 px = one tile = the picture as it is; a smaller number squeezes the face row). Row 4 = the face over ground, row 5 = the first face over the sea (rows count from 0). Only the foot of a cliff (the level 1 face, from the ground) can be dug: that makes a cave or a tunnel. The rock above it stays only while a block beside it (left or right) holds it, so a tunnel needs a block that is at least two wide. The other levels are for walking and building. Buildings can be put on the floor of a tunnel too.</div>
    <div class="row"><label>One level is drawn this high (pixels) <input type="number" min="8" max="128" data-p="cliffLevelPx" data-def="64"></label></div>
    <div class="row"><label>Wall over ground: row <input type="number" min="0" max="20" data-p="cliffFaceRow" data-def="4"></label><label>Wall over sea: row <input type="number" min="0" max="20" data-p="cliffWaterRow" data-def="5"></label></div>
    <div class="row"><b>Column of those rows used for</b> <label>left end <input type="number" min="0" max="3" data-p="cliffLeft" data-def="0"></label><label>middle <input type="number" min="0" max="3" data-p="cliffMiddle" data-def="1"></label><label>right end <input type="number" min="0" max="3" data-p="cliffRight" data-def="2"></label><label>single piece <input type="number" min="0" max="3" data-p="cliffSingle" data-def="3"></label></div>
    <div class="row"><label>Level colours (level 1 first, comma separated, multiplied over the picture) <input type="text" data-p="cliffTints" placeholder="#ffffff, #dde8ff, #c4d6ff ..." style="width:340px"></label></div><div class="help">Building a cliff on a cliff raises it one level (up to 8) when the four tiles around it are not lower. Levels use the same picture; leave the colours empty for the game's own colder and colder tints. Mining lowers a block one level and gives the stone again.</div>
    <div class="row"><label>Hits to mine it <input type="number" min="0" max="255" data-p="hp" data-def="6"></label><label>Gives <input type="number" min="0" max="255" data-p="yield" data-def="2"></label><label>of item ${itemSelect('item', '(Stone)')}</label><label>Tool <select data-p="tool" data-def="pickaxe"><option value="pickaxe">pickaxe</option><option value="axe">axe</option></select></label></div></fieldset>`, SLOPE = `<fieldset><legend>Slope</legend><label><input type="checkbox" data-p="slope"> Slope (a ramp: its tile can be walked on even on a cliff wall, and it opens the cliff block next to it)</label> <label>its picture is drawn for a cliff on its <select data-p="slopeFaces" data-def="right"><option value="right">right</option><option value="left">left</option></select></label><span class="help"> One picture is enough: the game turns it over by itself when the cliff (or its wall) is on the other side.</span><div class="help">A slope is the way up a cliff: tick this (and untick "cliff block" above) for a ramp building, size 1 x 1.</div></fieldset>`, FIGHT = `<fieldset><legend>Fight and cost</legend><div class="row"><label>Health <input type="number" min="0" max="65000" data-p="health" data-def="100"></label><label>Recipe (cost) <input type="text" data-p="cost" placeholder="Wood 5, Stone 2" style="width:220px"></label><label>Team castle <select data-p="castle"><option value="">no</option><option value="red">Red team castle</option><option value="blue">Blue team castle</option></select></label></div><label><input type="checkbox" data-p="ground"> Lies on the ground (characters are always drawn in front of it; a building with no blocking tile does this by itself)</label><div class="help">Team castle: this building IS the castle of that team (one per team; it replaces the built-in one). Players never build it, it cannot be damaged, and the team starts next to it.</div><div class="help">Health: how much damage it takes before the other team destroys it (0 = cannot be damaged). Recipe: what it takes to build it, as item name + number, separated by commas. Whoever destroys it gets half of the recipe back. Leave the recipe empty = free.</div></fieldset>`, WALL = `<fieldset><legend>Wall (cliff-style picture)</legend><label><input type="checkbox" data-p="wall"> Draw this building as a wall: pieces side by side join each other, using a picture laid out like a cliff</label>
    <div class="help">The picture is 256x384 px = 4x6 tiles, exactly like a cliff picture. A wall piece is placed on the ground like one cliff block (size 1 x 1): the tile you click shows the TOP (the 4x4 block, joined to the wall pieces around it) and the tile BELOW it shows the FACE (the face row; left end / middle / right end / single are picked by the pieces beside it). Both tiles block walking, and nothing can be built on the face. It stays a normal building (Building tab, health and recipe below, enemies can destroy it); a Cliff is terrain with levels.</div>
    <div class="row"><button id="wallSize">Size 1 x 1, blocks walking</button><label>Face row <input type="number" min="0" max="20" data-p="cliffFaceRow" data-def="4"></label><b>Columns of that row:</b> <label>left end <input type="number" min="0" max="3" data-p="cliffLeft" data-def="0"></label><label>middle <input type="number" min="0" max="3" data-p="cliffMiddle" data-def="1"></label><label>right end <input type="number" min="0" max="3" data-p="cliffRight" data-def="2"></label><label>single piece <input type="number" min="0" max="3" data-p="cliffSingle" data-def="3"></label></div></fieldset>`, BUILD = `<fieldset><legend>Building</legend><label>move the light x <input type="number" data-p="lightOffset.0"> y <input type="number" data-p="lightOffset.1"> px</label>
    <label>Clicking it turns you into <input type="text" list="chars" data-p="becomes" placeholder="character name"></label><datalist id="chars">${content.characters.map(c => `<option value="${c.name}">`).join('')}</datalist></fieldset>`;
  if (k === 'buildings') h += TOWER + WALL + FIGHT + BUILD + fireHtml() + lightHtml();
  if (k === 'cliffs') h += CLIFF + SLOPE + FIGHT;
  h += soundHtml(k);
  h += `<datalist id="itemNames">${itemNamesAll().map(i => `<option value="${i}">`).join('')}</datalist>`;
  h += `<datalist id="texfiles">${textures.map(t => `<option value="${t}">`).join('')}</datalist>`;
  h += `<p class="help">Tip: the sprite is stretched over the whole expand area. The game draws characters with their feet on the bottom tile.</p>`;
  return h;
}

// ---- sounds (assets/audio): every kind gets a  sound  block; the game plays it near the thing, louder the closer you are ----
const SND = {
  buildings: [['loop', 'Loop while it works', 'plays all the time around it; a fire that needs fuel only while it burns'], ['loopOff', 'Loop while it is out', 'a fire with no fuel left, a stopped machine ...'], ['use', 'When somebody uses it', 'a fire is filled with wood, a Woodcutting / Butchery building turns somebody into a worker'], ['built', 'When it is built', ''], ['destroyed', 'When it is destroyed', '']],
  materials: [['hit', 'Each hit it takes', 'chop, pick, knife ...'], ['down', 'When it falls or is mined away', '']],
  characters: [['move', 'Footsteps (one sound per step)', 'several short files = variety. ONE LONG file (over 1.2 s) loops all the time while walking and stops when you stop'], ['moveLoop', 'Walking loop', 'ONE file that plays all the time while walking and stops when you stop (then the footsteps above are not used)'], ['chop', 'Chopping (one sound per swing)', 'a file over 1.2 s loops while chopping'], ['chopLoop', 'Chopping loop', 'plays all the time while chopping'], ['pick', 'Mining (one sound per swing)', ''], ['pickLoop', 'Mining loop', 'plays all the time while mining'], ['knife', 'Knife on an animal', ''], ['knifeLoop', 'Knife loop', ''], ['attack', 'Attack', ''], ['power', 'Power attack', ''], ['heal', 'Healing', ''], ['shoot', 'Shooting', ''], ['fish', 'Fishing', ''], ['gather', 'Gathering', ''], ['hurt', 'Hurt', ''], ['change', 'Becoming this character', 'when no building with a sound of its own did it']],
  biomes: [['loop', 'Background loop (day)', 'plays all the time while you are on or near this ground; where two grounds meet both are heard, the larger one louder'], ['loopNight', 'Background loop at night', 'optional: replaces the day loop when it is dark']],
  creatures: [['idle', 'Calls now and then', ''], ['move', 'Footsteps (one sound per step)', ''], ['moveLoop', 'Walking loop', 'plays all the time while it walks'], ['attack', 'Biting', ''], ['hurt', 'Hurt', ''], ['die', 'Dies', '']],
};
let soundFiles = [];
async function loadSounds() {                                    // names of the sound files: /api/audio (a list) or assets/audio/sounds.json (any layout: every text ending in .ogg / .wav / .mp3 is taken)
  const names = new Set(), add = v => { if (typeof v === 'string') { if (/\.(ogg|wav|mp3|m4a|flac)$/i.test(v)) names.add(v.replace(/^\/?(assets\/)?audio\//, '')); } else if (Array.isArray(v)) v.forEach(add); else if (v && typeof v === 'object') Object.values(v).forEach(add); };
  for (const u of ['/api/audio', '/assets/audio/sounds-list.json', '/assets/audio/sounds.json']) { try { const r = await fetch(u, { cache: 'no-store' }); if (r.ok) add(await r.json()); } catch {} }
  soundFiles = [...names].sort();
}

let prevCtx = null, prevSrc = null, prevName = '', packCache;
async function soundBytes(name) {                                 // from sounds.pack (one download for all sounds) when it exists, else the single file
  if (packCache === undefined) { packCache = null; try { const r = await fetch('/assets/audio/sounds.pack', { cache: 'no-cache' }); if (r.ok) { const ab = await r.arrayBuffer(), hl = new DataView(ab).getUint32(0, true); packCache = { ab, idx: new Map(JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, hl))).map(e => [e.n, [4 + hl + e.o, e.l]])) }; } } catch (e) { packCache = null; } }
  const e = packCache && packCache.idx.get(name); if (e) return packCache.ab.slice(e[0], e[0] + e[1]);
  const r = await fetch('/assets/audio/' + name, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer();
}
async function previewSound(name, loop) {                         // played inside this page (no new tab); press again to stop; a loop plays until you press it again
  try {
    if (prevSrc) { const same = prevName === name; try { prevSrc.stop(); } catch (e) {} prevSrc = null; prevName = ''; if (same) { status('Stopped', ''); return; } }
    prevCtx = prevCtx || new (window.AudioContext || window.webkitAudioContext)(); await prevCtx.resume();
    const ab = await soundBytes(name), buf = await new Promise((res, rej) => prevCtx.decodeAudioData(ab, res, rej));
    const src = prevCtx.createBufferSource(); src.buffer = buf; src.loop = !!loop; src.connect(prevCtx.destination); src.onended = () => { if (prevSrc === src) { prevSrc = null; prevName = ''; } }; src.start(); prevSrc = src; prevName = name;
    status(loop ? 'Playing in a loop - press again to stop' : 'Playing ' + name, 'ok');
  } catch (e) { status('Cannot play assets/audio/' + name + ' (' + e.message + ')', 'err'); }
}
function soundHtml(k) {
  const rows = SND[k === 'cliffs' ? '' : k]; if (!rows) return '';
  const range = (k === 'buildings' || k === 'materials') ? 8 : 10;
  let h = `<fieldset><legend>Sound</legend><datalist id="sndfiles">${soundFiles.map(n => `<option value="${n}">`).join('')}</datalist>
    <div class="help">Files are in assets/audio. One file, or several separated by commas (one is picked each time). Empty = silent. Press the play button to hear the first file.</div>`;
  for (const [key, label, help] of rows) h += `<div class="row"><label style="min-width:230px">${label}</label><input type="text" list="sndfiles" style="width:320px" data-p="sound.${key}" placeholder="file.ogg, other.ogg"> <button data-play="sound.${key}" title="play">&#9654;</button>${help ? ` <span class="help">${help}</span>` : ''}</div>`;
  if (k === 'biomes') return h + `<div class="row"><label>Volume (0-1) <input type="number" min="0" max="1" step="0.05" data-p="sound.volume" data-def="0.5"></label><span class="help">The sea has no entry here: put  "seaSound": { "loop": "waves.ogg", "volume": 0.5 }  in assets/data/settings.json.</span></div></fieldset>`;
  h += `<div class="row"><label>Volume (0-1) <input type="number" min="0" max="1" step="0.05" data-p="sound.volume" data-def="1"></label><label>Heard up to (tiles) <input type="number" min="1" max="60" data-p="sound.radius" data-def="${range}"></label>`;
  if (k === 'characters' || k === 'creatures') h += `<label>Seconds between steps <input type="number" min="0.1" max="2" step="0.02" data-p="sound.stepEvery" data-def="0.38"></label><label>Action sound at (0-1 of the swing) <input type="number" min="0" max="1" step="0.05" data-p="sound.offset" data-def="0.5"></label>`;
  return h + `</div></fieldset>`;
}
function setAttackKind(val) {
  if (!val) { delete cur.attack; return; }
  const d = { melee: { range: 1.3, damage: 10, cooldown: 0.7, windup: 0.25 }, arrow: { range: 6, damage: 8, cooldown: 1, windup: 0.35, speed: 600 }, heal: { range: 4, damage: 30, cooldown: 3, windup: 0.4 } }[val];
  const old = cur.attack || {}; cur.attack = Object.assign({}, d, old.kind ? { range: old.range, damage: old.damage, cooldown: old.cooldown, windup: old.windup } : {}, { kind: val });
  if (old.power && val !== 'heal') cur.attack.power = old.power;
  if (val === 'arrow') cur.attack.arrow = old.arrow || { files: [], size: [32, 8] };
  if (val === 'heal' && old.effect) cur.attack.effect = old.effect;
}
function render() {
  renderTabs(); renderList();
  const f = $('form');
  if (!cur) { f.innerHTML = '<p>Nothing here yet. Press <b>+ New</b>.</p>'; return; }
  if (kind === 'items') { renderItems(f); return; }
  if (ANIMS[kind] && cur.sprite && !cur.sprite.anim) { if (cur.sprite.mapping) { if (!converting) convertMapping(); } else cur.sprite.anim = {}; }
  f.innerHTML = `<div class="canvases"><div><div class="help">Picture sheet (frame grid)</div><canvas id="sheet" width="420" height="300"></canvas></div><div><div class="help">Footprint in the game (1 tile = 64 px)</div><canvas id="fp" width="300" height="300"></canvas></div></div>` + formHtml();
  for (const el of f.querySelectorAll('[data-p]')) {
    const p = el.dataset.p, v = getP(cur, p);
    if (el.type === 'checkbox') el.checked = !!v; else el.value = v === undefined || v === null ? (el.dataset.def !== undefined ? el.dataset.def : '') : v;
    const structural = !!el.dataset.resize || p === 'after' || p === 'attack.kind';             // these change the form itself: use "change" (when the box is left), the rest react while typing
    const handler = () => {
      const val = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (el.value === '' ? 0 : +el.value) : el.value;
      if (p === 'attack.kind') setAttackKind(val);
      else if (el.dataset.resize) { const [ow, oh] = fpOf(cur); setP(cur, p, Math.max(1, Math.min(8, val | 0))); resizeMasks(ow, oh); }
      else setP(cur, p, val);
      if (p === 'fire.frame.0' && val > 0) { const im = imgs[(cur.fire.files || [])[0]]; if (im) { cur.fire.frames = Math.max(1, Math.floor(im.width / val)); const fi = document.querySelector('[data-p="fire.frames"]'); if (fi) fi.value = cur.fire.frames; } }      // a row of N frames: the count follows the frame width
      commit();
      if (structural) render(); else { if (p === 'name' || p === 'type') { const b = $('list').children[sel]; if (b) b.textContent = cur.name + (cur.type ? '  #' + cur.type : ''); } drawAll(); }
    };
    if (structural) el.onchange = handler; else el.oninput = el.onchange = handler;
  }
  const sel_ = $('tex'); sel_.innerHTML = '<option value="">(choose)</option>' + textures.map(t => `<option>${t}</option>`).join(''); sel_.value = curFile() || ''; if (curFile() && !textures.includes(curFile())) sel_.insertAdjacentHTML('beforeend', `<option selected>${curFile()}</option>`);
  sel_.onchange = async () => { const name = sel_.value; if (kind === 'biomes') cur.files = name ? [name] : []; else cur.sprite.files = name ? [name] : []; commit(); await loadImg(name); autoRows(); render(); };
  $('upload').onchange = upload;
  for (const b of f.querySelectorAll('[data-play]')) b.onclick = () => { const n = String(getP(cur, b.dataset.play) || '').split(',')[0].trim(); if (!n) { status('Type or choose a file first', 'err'); return; } previewSound(n, /Loop$/.test(b.dataset.play)); };
  for (const el of f.querySelectorAll('[data-biomes]')) {
    const p = el.dataset.biomes, v = getP(cur, p); el.value = Array.isArray(v) ? v.join(', ') : (v || '');
    el.onchange = () => { const list = el.value.split(',').map(s => s.trim()).filter(Boolean); if (list.length) setP(cur, p, list); else if (p === 'respawn.biomes') { if (cur.respawn) delete cur.respawn.biomes; } else delete cur[p]; commit(); };
  }
  for (const el of f.querySelectorAll('[data-tool]')) { el.checked = (cur.tools || []).includes(el.dataset.tool); el.onchange = () => { cur.tools = TOOLS_ALL.filter(t => (t === el.dataset.tool ? el.checked : (cur.tools || []).includes(t))); commit(); }; }
  if ($('wallSize')) $('wallSize').onclick = () => { cur.expand = [1, 1]; cur.m = { blocks: [1], interact: [1], stumpBlocks: [0], stumpInteract: [0] }; commit(); render(); status('Wall piece: 1 x 1, placed like a cliff block', ''); };
  if ($('hasFuel')) $('hasFuel').onchange = () => { if ($('hasFuel').checked) cur.fuel = { item: 'Wood', capacity: 10, seconds: 30, dim: 0.6 }; else delete cur.fuel; commit(); render(); };
  if ($('hasFire')) $('hasFire').onchange = () => { if ($('hasFire').checked) cur.fire = { files: [], frame: [64, 64], frames: 6, row: 0, seconds: 0.12, offset: cur.draw === 'torch' ? [0, -26] : cur.draw === 'campfire' ? [0, -24] : [0, 0] }; else delete cur.fire; commit(); render(); };
  if ($('fireTex')) $('fireTex').onchange = async () => { const name = $('fireTex').value; cur.fire.files = name ? [name] : []; const im = await loadImg(name); if (im) cur.fire.frames = Math.max(1, Math.floor(im.width / cur.fire.frame[0])); commit(); render(); };
  if ($('hasPower')) $('hasPower').onchange = () => { if ($('hasPower').checked) cur.attack.power = { damage: (cur.attack.damage | 0) * 3 || 30, cooldown: 2, every: 3 }; else delete cur.attack.power; commit(); render(); };
  if ($('arrowTex')) $('arrowTex').onchange = () => { cur.attack.arrow.files = $('arrowTex').value ? [$('arrowTex').value] : []; commit(); };
  for (const b of f.querySelectorAll('[data-pick]')) b.onclick = () => { pickAnim = pickAnim === b.dataset.pick ? null : b.dataset.pick; markPick(); status(pickAnim ? 'Now click a row on the picture sheet' : '', ''); };
  for (const r of f.querySelectorAll('[data-prev]')) { r.checked = r.dataset.prev === previewAnim; r.onchange = () => { previewAnim = r.dataset.prev; if (kind === 'materials') { stage = previewAnim === 'REMAIN' ? 'remain' : 'whole'; syncRadios(); } drawAll(); }; }
  for (const r of f.querySelectorAll('input[name=layer]')) { r.checked = r.value === layer; r.onchange = () => { layer = r.value; drawAll(); }; }
  for (const r of f.querySelectorAll('input[name=stage]')) { r.checked = r.value === stage; r.onchange = () => { stage = r.value; if (previewAnim === 'REMAIN' || previewAnim === 'IDLE' || previewAnim === 'CHOPPING') previewAnim = stage === 'remain' ? 'REMAIN' : (previewAnim === 'REMAIN' ? 'IDLE' : previewAnim); syncRadios(); drawAll(); }; }
  const act = (id, fn) => { const b = $(id); if (b) b.onclick = () => { const [w, h] = fpOf(cur), key = maskKey(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cur.m[key][y * w + x] = fn(x, y, h); syncSame(); commit(); drawAll(); }; };
  if ($('same')) { $('same').checked = !!cur.sameClick; $('same').onchange = () => { cur.sameClick = $('same').checked; if (cur.sameClick) { layer = 'blocks'; syncSame(); } for (const r of document.querySelectorAll('input[name=layer]')) r.checked = r.value === layer; applySameUi(); commit(); drawAll(); }; applySameUi(); }
  act('mAll', () => 1); act('mNone', () => 0); act('mBottom', (x, y, h) => (y === h - 1 ? 1 : 0));
  if ($('dup')) $('dup').onclick = () => { commit(); const e = clone(arr(kind)[sel]); e.name += ' copy'; if (e.type) e.type = Math.min(32, Math.max(...[...content.buildings, ...content.materials].map(x => x.type | 0)) + 1); arr(kind).push(e); sel = arr(kind).length - 1; cur = toModel(e); render(); };
  if ($('del')) $('del').onclick = () => { if (!confirm('Delete "' + cur.name + '"?')) return; arr(kind).splice(sel, 1); { const ids = kindIdx(kind); sel = ids.find(i => i >= sel) ?? (ids.length ? ids[ids.length - 1] : -1); } cur = sel >= 0 ? toModel(arr(kind)[sel]) : null; render(); };
  const fp = $('fp'); fp.onpointerdown = e => { fp.setPointerCapture(e.pointerId); const t = fpTile(e); if (!t || isActor(kind)) return; rectDrag = { value: toggleValue(t), seen: new Set() }; paint(t); };
  fp.onpointermove = e => { if (!rectDrag) return; const t = fpTile(e); if (t) paint(t); }; fp.onpointerup = fp.onpointercancel = () => { rectDrag = null; };
  $('sheet').onpointerdown = sheetClick;
  syncRadios(); markPick(); loadImg(curFile()).then(() => { updateInfo(); drawAll(); }); if (cur.fire) loadImg(cur.fire.files && cur.fire.files[0]).then(drawAll);
}
const syncRadios = () => { for (const r of document.querySelectorAll('input[name=stage]')) r.checked = r.value === stage; for (const r of document.querySelectorAll('[data-prev]')) r.checked = r.dataset.prev === previewAnim; const rs = $('remainStats'); if (rs) rs.style.display = cur && cur.after === 'remove' ? 'none' : ''; };
const markPick = () => { for (const b of document.querySelectorAll('[data-pick]')) b.className = b.dataset.pick === pickAnim ? 'on' : ''; };
const maskKey = () => (stage === 'remain' && kind === 'materials' ? (layer === 'blocks' ? 'stumpBlocks' : 'stumpInteract') : layer);
function syncSame() { if (cur && cur.m && cur.sameClick) { cur.m.interact = cur.m.blocks.slice(); cur.m.stumpInteract = cur.m.stumpBlocks.slice(); } }
function applySameUi() { for (const r of document.querySelectorAll('input[name=layer][value=interact]')) r.disabled = !!cur.sameClick; }
function resizeMasks(ow, oh) {
  if (!cur.m) return; const [w, h] = fpOf(cur);
  for (const k of Object.keys(cur.m)) { const o = cur.m[k], n = new Array(w * h).fill(0); for (let y = 0; y < Math.min(h, oh); y++) for (let x = 0; x < Math.min(w, ow); x++) n[y * w + x] = o[y * ow + x]; cur.m[k] = n; }
  syncSame();
}
function updateInfo() { const i = $('imginfo'); if (!i) return; const im = imgs[curFile()]; i.textContent = im ? im.width + ' x ' + im.height + ' px' + (kind !== 'biomes' && cur.sprite ? ' = ' + Math.floor(im.width / cur.sprite.frame[0]) + ' columns x ' + Math.floor(im.height / cur.sprite.frame[1]) + ' rows' : '') : (curFile() ? 'cannot load the picture' : ''); }
async function autoRows() { const im = imgs[curFile()]; if (!im || !cur.sprite || !cur.sprite.anim) return; for (const [name] of (ANIMS[kind] || [])) { const a = cur.sprite.anim[name]; if (a) a.frames = detectFrames(im, a.row | 0, cur.sprite.frame[0], cur.sprite.frame[1]); } commit(); }

// ---- footprint painting -----------------------------------------------------------------------
function fpGeom() { const [w, h] = fpOf(cur), cell = Math.max(24, Math.min(64, Math.floor(300 / Math.max(w, h)))); return { w, h, cell }; }
function fpTile(e) { const c = $('fp'), r = c.getBoundingClientRect(), { w, h, cell } = fpGeom(), x = Math.floor((e.clientX - r.left) * (c.width / r.width) / cell), y = Math.floor((e.clientY - r.top) * (c.height / r.height) / cell); return x >= 0 && y >= 0 && x < w && y < h ? [x, y] : null; }
const toggleValue = t => { const { w } = fpGeom(); return cur.m[maskKey()][t[1] * w + t[0]] ? 0 : 1; };
function paint(t) { const { w } = fpGeom(), key = maskKey(), i = t[1] * w + t[0]; if (rectDrag.seen.has(i)) return; rectDrag.seen.add(i); cur.m[key][i] = rectDrag.value; syncSame(); commit(); drawAll(); }
async function upload() {
  const f = $('upload').files[0]; if (!f) return;
  const name = f.name.replace(/[^A-Za-z0-9._-]/g, '_');
  status('Uploading ' + name + ' ...', '');
  try {
    const r = await fetch('/api/upload/' + name, { method: 'POST', body: await f.arrayBuffer() });
    if (!r.ok) throw new Error(await r.text());
    delete imgs[name]; await loadTextures(); if (kind === 'biomes') cur.files = [name]; else cur.sprite.files = [name];
    await loadImg(name); autoRows(); commit(); render(); status('Imported ' + name + ' into assets/textures', 'ok');
  } catch (e) { status('Import failed: ' + e.message, 'err'); }
}
function sheetClick(e) {
  if (!pickAnim) return;
  const im = imgs[curFile()]; if (!im || !cur.sprite) return;
  const c = $('sheet'), r = c.getBoundingClientRect(), sc = sheetScale(im), y = (e.clientY - r.top) * (c.height / r.height) / sc, fh = cur.sprite.frame[1], fw = cur.sprite.frame[0], row = Math.floor(y / fh);
  if (row < 0 || (row + 1) * fh > im.height + 1) return;
  if (pickAnim === 'BUILD') { cur.sprite.row = row; cur.sprite.frames = Math.max(1, detectFrames(im, row, fw, fh)); }
  else { const a = cur.sprite.anim[pickAnim] || (cur.sprite.anim[pickAnim] = { row: 0, frames: 0 }); a.row = row; a.frames = detectFrames(im, row, fw, fh); delete a.col; }
  pickAnim = null; commit(); render(); status('Row ' + row + ' set', 'ok');
}

// ---- drawing ---------------------------------------------------------------------------------
const sheetScale = im => Math.max(0.25, Math.min(2, 420 / im.width));
function drawFirePrev() {                                       // the building footprint in the middle, the flame and the night-light circle
  const c = $('firePrev'); if (!c || !cur) return; const g = c.getContext('2d'), [w, h] = fpOf(cur), k = Math.min(1, 150 / (TS * Math.max(w, h))), mx = c.width / 2, my = c.height / 2;
  g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#0a1020'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false;
  if (cur.light > 0) {                                           // the same formulas as the game: a bright core, a faint halo, flicker
    const lo = cur.lightOffset || [0, 0], lx = mx + (lo[0] | 0) * k, ly = my + (lo[1] | 0) * k, P = n => (cur[n] === undefined ? LIGHT_DEF[n] : +cur[n]);
    const hex = (cur.lightColor || LIGHT_DEF.lightColor), R = parseInt(hex.slice(1, 3), 16), G = parseInt(hex.slice(3, 5), 16), B = parseInt(hex.slice(5, 7), 16), glow = Math.max(0.02, Math.min(0.95, P('lightGlow')));
    const energy = (0.65 + Math.sin(tick * 0.9 * P('flickerSpeed')) * 0.35 * P('flicker')) * P('lightIntensity');
    g.globalCompositeOperation = 'lighter';
    for (let q = 0; q < 2; q++) {
      const rr = Math.max(2, Math.min(cur.light * k * (1 + P('lightDiffusion') * q), 135)), gr = g.createRadialGradient(lx, ly, 0, lx, ly, rr);
      gr.addColorStop(0, `rgba(${R},${G},${B},1)`); gr.addColorStop(glow, `rgba(${R},${G},${B},0.45)`); gr.addColorStop(1, `rgba(${R},${G},${B},0)`);
      g.globalAlpha = Math.max(0, Math.min(1, energy * (q ? 0.35 : 0.7))); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#ffd060'; g.beginPath(); g.moveTo(lx - 6, ly); g.lineTo(lx + 6, ly); g.moveTo(lx, ly - 6); g.lineTo(lx, ly + 6); g.stroke();
  }
  g.strokeStyle = '#ffffff55'; g.strokeRect(mx - w * TS * k / 2, my - h * TS * k / 2, w * TS * k, h * TS * k);
  const F = cur.fire, im = F && imgs[(F.files || [])[0]];
  if (im) { const n = F.frames || 1, fr = F.frame || [im.width / n, im.height], [ox, oy] = F.offset || [0, 0], [dw, dh] = F.size || fr; g.drawImage(im, (tick % n) * fr[0], (F.row || 0) * fr[1], fr[0], fr[1], mx + (ox - dw / 2) * k, my + (oy - dh / 2) * k, dw * k, dh * k); }
  g.fillStyle = '#fff9'; g.font = '11px system-ui'; g.fillText('flame + light (scaled)', 6, 14);
}
function drawAll() { if (!cur) return; drawSheet(); drawFp(); drawFirePrev(); updateInfo(); if (ANIMS[kind]) for (const el of document.querySelectorAll('[data-empty]')) { const a = (cur.sprite.anim || {})[el.dataset.empty]; el.textContent = !a || !(a.frames > 0) ? (kind === 'materials' ? '  empty' : '  not used') : ''; el.className = 'tag'; if (!el.textContent) el.className = ''; } }
function drawSheet() {
  const c = $('sheet'); if (!c) return; const g = c.getContext('2d'), im = imgs[curFile()]; g.clearRect(0, 0, c.width, c.height);
  if (!im) { g.fillStyle = '#fff8'; g.fillText('choose or import a picture', 12, 24); return; }
  const sc = sheetScale(im); c.width = Math.ceil(im.width * sc); c.height = Math.ceil(im.height * sc); g.imageSmoothingEnabled = false;
  g.fillStyle = '#22335a'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, im.width * sc, im.height * sc);
  if (kind === 'biomes') { g.strokeStyle = '#ffffff55'; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * 64 * sc, 0); g.lineTo(i * 64 * sc, c.height); g.stroke(); } for (let i = 1; i < Math.round(im.height / 64); i++) { g.beginPath(); g.moveTo(0, i * 64 * sc); g.lineTo(c.width, i * 64 * sc); g.stroke(); } return; }
  const fw = cur.sprite.frame[0], fh = cur.sprite.frame[1]; g.strokeStyle = '#ffffff44'; g.lineWidth = 1;
  for (let x = fw; x < im.width; x += fw) { g.beginPath(); g.moveTo(x * sc + 0.5, 0); g.lineTo(x * sc + 0.5, c.height); g.stroke(); }
  for (let y = fh; y < im.height; y += fh) { g.beginPath(); g.moveTo(0, y * sc + 0.5); g.lineTo(c.width, y * sc + 0.5); g.stroke(); }
  g.font = 'bold 12px system-ui';
  const marks = ANIMS[kind] ? ANIMS[kind].map(([n]) => [n, (cur.sprite.anim || {})[n]]) : [['row', { row: cur.sprite.row | 0, frames: cur.sprite.frames | 0 }]];
  for (const [n, a] of marks) if (a && (a.frames > 0 || kind === 'materials')) { const y = (a.row | 0) * fh * sc; g.strokeStyle = a.frames > 0 ? '#3aff6a' : '#ff6a6a'; g.lineWidth = 2; g.strokeRect(1, y + 1, Math.max(1, a.frames) * fw * sc - 2, fh * sc - 2); g.fillStyle = '#000b'; g.fillRect(3, y + 3, g.measureText(n).width + 8, 16); g.fillStyle = '#fff'; g.fillText(n, 7, y + 15); }
}
function previewFrame() {
  const im = imgs[curFile()]; if (!im || !cur.sprite) return null; const fw = cur.sprite.frame[0], fh = cur.sprite.frame[1];
  if (ANIMS[kind]) { const a = (cur.sprite.anim || {})[previewAnim]; if (!a || !(a.frames > 0)) return null; return [((tick % a.frames) * fw), (a.row | 0) * fh, fw, fh, im]; }
  const n = Math.max(1, cur.sprite.frames | 0); return [(tick % n) * fw, (cur.sprite.row | 0) * fh, fw, fh, im];
}
function drawFp() {
  const c = $('fp'); if (!c) return; const g = c.getContext('2d'), { w, h, cell } = fpGeom(); c.width = w * cell + 2; c.height = h * cell + 2; g.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { g.fillStyle = (x + y) % 2 ? '#2f7d3a' : '#37893f'; g.fillRect(x * cell, y * cell, cell, cell); }       // grass under it
  const f = previewFrame();
  if (f && kind !== 'biomes') g.drawImage(f[4], f[0], f[1], f[2], f[3], 0, 0, w * cell, h * cell);
  else if (kind !== 'biomes') { g.fillStyle = '#fff8'; g.font = '12px system-ui'; g.fillText(ANIMS[kind] && previewAnim === 'REMAIN' ? 'no remain picture' : 'no picture', 6, 16); }
  g.lineWidth = 1; g.strokeStyle = '#ffffff55'; for (let x = 0; x <= w; x++) { g.beginPath(); g.moveTo(x * cell + 0.5, 0); g.lineTo(x * cell + 0.5, h * cell); g.stroke(); } for (let y = 0; y <= h; y++) { g.beginPath(); g.moveTo(0, y * cell + 0.5); g.lineTo(w * cell, y * cell + 0.5); g.stroke(); }
  if (cur.m) {
    const remain = stage === 'remain' && kind === 'materials', bk = remain ? 'stumpBlocks' : 'blocks', ik = remain ? 'stumpInteract' : 'interact';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (cur.m[bk][i]) { g.fillStyle = 'rgba(255,40,40,0.45)'; g.fillRect(x * cell + 1, y * cell + 1, cell - 1, cell - 1); }
      if (cur.m[ik][i]) { g.strokeStyle = '#ffe070'; g.lineWidth = 3; g.strokeRect(x * cell + 4, y * cell + 4, cell - 8, cell - 8); }
    }
  }
  if (isActor(kind)) {                                                   // collision body: a box at the feet = centre of the bottom tile
    const bw = (cur.body[0] | 0) * cell / TS, bh = (cur.body[1] | 0) * cell / TS, cx = w * cell / 2, cy = h * cell - cell / 2; g.fillStyle = 'rgba(255,40,40,0.45)'; g.fillRect(cx - bw / 2, cy - bh / 2, bw, bh); g.strokeStyle = '#ff8080'; g.lineWidth = 2; g.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
  }
}
setInterval(() => { tick++; if (cur) { drawFp(); drawFirePrev(); } }, 150);

// ---- load / save -----------------------------------------------------------------------------
async function loadTextures() { try { const r = await fetch('/api/textures'); textures = r.ok ? await r.json() : []; if (!r.ok) status(await r.text(), 'err'); } catch { textures = []; } }
function problems() {
  const out = [], seen = new Map();
  for (const k of ['materials', 'buildings']) for (const e of content[k]) { if (!(e.type >= 1 && e.type <= 32)) out.push(e.name + ': type number must be 1-32'); else if (seen.has(e.type)) out.push(e.name + ' and ' + seen.get(e.type) + ' use the same type number ' + e.type); else seen.set(e.type, e.name); }
  for (const k of Object.keys(KINDS).filter(k => k !== 'cliffs' && k !== 'items')) for (const e of content[k]) { if (!e.name) out.push('a ' + KINDS[k] + ' has no name'); const f = k === 'biomes' ? (e.files || [])[0] : e.sprite && (e.sprite.files || [])[0]; if (!f && k !== 'buildings') out.push(e.name + ': no picture chosen'); }
  if (itemNamesAll().length > 8) out.push('Too many different resources (' + itemNamesAll().length + '): at most 8');
  { const seen2 = new Set(); for (const it of content.items || []) { if (!it.name) out.push('a resource has no name'); else if (seen2.has(it.name)) out.push('two resources are called ' + it.name); seen2.add(it.name); } }
  return out;
}
$('save').onclick = async () => {
  commit(); const p = problems();
  try {
    const r = await fetch('/api/content', { method: 'POST', body: JSON.stringify(content, null, 1) });
    if (!r.ok) throw new Error(await r.text());
    status(p.length ? 'Saved, but: ' + p.join('; ') : 'Saved to assets/data/content.json - open the game and press Ctrl+F5', p.length ? 'err' : 'ok');
  } catch (e) { status('Could not save: ' + e.message + ' (use Download JSON and put the file in assets/data)', 'err'); }
};
$('download').onclick = () => { commit(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(content, null, 1)], { type: 'application/json' })); a.download = 'content.json'; a.click(); };
(async () => {
  try { const r = await fetch('/assets/data/content.json', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); for (const k of Object.keys(KINDS)) if (Array.isArray(j[k])) content[k] = j[k]; } } catch {}
  migrateResources(); await loadTextures(); await loadSounds(); { const ids = kindIdx(kind); sel = ids.length ? ids[0] : -1; } cur = sel >= 0 ? toModel(arr(kind)[sel]) : null;
  window.editorState = { content: () => content, cur: () => cur };
  render();
})();
})();
