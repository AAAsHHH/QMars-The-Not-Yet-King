// Binary protocol (little-endian). Mirror of shared/protocol.h. Works in the browser (global Protocol) and in node.
(function (root) {
  const C = { HELLO: 1, TILES: 3, PLACE: 4, REMOVE: 5, MOVE: 6, WORK: 7, USE: 8, TARGET: 9, SPAWN: 10, REMOVE_CREATURE: 11 };
  const S = { WELCOME: 1, SPAN: 2, SNAPSHOT: 3, OBJ_ADD: 4, OBJ_REMOVE: 5, PLAYER_INFO: 6, PLAYER_LEAVE: 7, NOTICE: 8, OBJ_STATE: 9, ITEMS: 10, FX: 11, XP: 12 };
  const OBJ = { WALL: 1, TORCH: 2, CAMPFIRE: 3 };

  function buf(n) { const b = new ArrayBuffer(n); return [b, new DataView(b), new Uint8Array(b)]; }

  const encode = {
    // types: array, index = object type - 1, each { w, h, hp, yield, stumpHp, stumpYield, becomes, item, remain, tool, regrowSec, regrowBiomes, mask, stump, imask, istump }
    // health (building hit points, 0 = none), castle (0 / 1 red / 2 blue), cost: 8 numbers (what building it takes of each of the 8 items)
    //   (masks: w*h numbers; mask / stump = blocks walking, imask / istump = can be clicked, whole object / remain)
    // chars: array of { bw, bh, speed, tools, hp, atk, range, dmg, cd, windup, pdmg, pcd, aspeed, aradius, powerEvery, xpGain[10], hunger, starve (x100), food }  (distances in pixels, times in milliseconds)
    //   food: the item this character eats (0-7, 255 = the game's food); these bytes are sent at the very END of the message, one per character
    // food: index of the food item (255 = none), startFood: what a new player starts with
    // xp: { first, growth (x100), maxLevel, perHp, perDmg, perSpeed, perHeal (x1000) }
    // creatures: array of { hp, speed, item, yield, bw, bh, max, births, radius, herd, biomes, respawn, scale0, scale1 (x100), growth (x10000), foodRate (x100), litter, herdSize, birthEvery }  (biomes: bit n = biome n+1, 0 = any land)
    hello(name, types = [], chars = [], creatures = [], xp = {}, food = 255, startFood = 0, team = 0) {
      const e = new TextEncoder().encode(name.slice(0, 16)), o = 2 + e.length, tLen = types.reduce((n, t) => n + 38 + 4 * t.w * t.h, 0);
      const [b, v, u] = buf(o + 1 + tLen + 1 + chars.length * 48 + 1 + creatures.length * 38 + 17 + chars.length);
      u[0] = C.HELLO; u[1] = e.length; u.set(e, 2); u[o] = types.length;
      let p = o + 1;
      for (const t of types) { u[p++] = t.w; u[p++] = t.h; u[p++] = t.hp; u[p++] = t.yield; u[p++] = t.stumpHp; u[p++] = t.stumpYield; u[p++] = t.becomes; u[p++] = t.item; u[p++] = t.remain ? 1 : 0; u[p++] = t.tool | 0; v.setUint16(p, t.regrowSec | 0, true); p += 2; u[p++] = t.regrowBiomes === undefined ? 255 : t.regrowBiomes; v.setUint16(p, t.health | 0, true); p += 2; u[p++] = t.castle | 0; for (let k = 0; k < 8; k++) u[p++] = (t.cost && t.cost[k]) | 0; v.setUint16(p, t.towerRange | 0, true); v.setUint16(p + 2, t.towerDmg | 0, true); v.setUint16(p + 4, t.towerCd | 0, true); v.setUint16(p + 6, t.towerSpeed | 0, true); u[p + 8] = t.towerCls | 0; u[p + 9] = t.fuelItem | 0; u[p + 10] = t.fuelCap | 0; v.setUint16(p + 11, t.fuelSec === undefined ? 30 : t.fuelSec, true); u[p + 13] = (t.wallFace ? 1 : 0) | (t.lamp ? 2 : 0); p += 14; for (const arr of [t.mask, t.stump, t.imask, t.istump]) for (const x of arr) u[p++] = x; }
      u[p++] = chars.length;
      for (const c of chars) {
        u[p++] = c.bw; u[p++] = c.bh; v.setUint16(p, c.speed, true); p += 2; u[p++] = c.tools; v.setUint16(p, c.hp, true); p += 2; u[p++] = c.atk;
        for (const k of ['range', 'dmg', 'cd', 'windup', 'pdmg', 'pcd', 'aspeed']) { v.setUint16(p, c[k], true); p += 2; }
        u[p++] = c.aradius; u[p++] = c.powerEvery | 0; for (let k = 0; k < 10; k++) { v.setUint16(p, (c.xpGain && c.xpGain[k]) | 0, true); p += 2; } v.setUint16(p, c.hunger | 0, true); p += 2; v.setUint16(p, c.starve | 0, true); p += 2;
      }
      u[p++] = creatures.length;
      for (const c of creatures) { u[p++] = c.hp; v.setUint16(p, c.speed, true); p += 2; u[p++] = c.item; u[p++] = c.yield; u[p++] = c.bw; u[p++] = c.bh; u[p++] = c.max; u[p++] = c.births; u[p++] = c.radius; u[p++] = c.herd; u[p++] = c.biomes; v.setUint16(p, c.respawn | 0, true); p += 2; u[p++] = c.scale0; u[p++] = c.scale1; v.setUint16(p, c.growth | 0, true); p += 2; v.setUint16(p, c.foodRate | 0, true); p += 2; u[p++] = c.litter | 0; u[p++] = c.herdSize; v.setUint16(p, c.birthEvery | 0, true); p += 2;
        u[p++] = c.hostile | 0; for (const k of ['sight', 'reach', 'dmg', 'cd', 'chase']) { v.setUint16(p, (c[k] | 0), true); p += 2; } u[p++] = c.leash | 0; u[p++] = (c.arrowOnly ? 1 : 0) | (c.flying ? 2 : 0); u[p++] = c.harvestTool === undefined ? 2 : c.harvestTool; }
      v.setUint16(p, xp.first | 0 || 50, true); p += 2; v.setUint16(p, xp.growth | 0 || 140, true); p += 2; u[p++] = xp.maxLevel | 0 || 30;
      for (const k of ['perHp', 'perDmg', 'perSpeed', 'perHeal']) { v.setUint16(p, xp[k] | 0, true); p += 2; }
      u[p++] = food === undefined ? 255 : food; v.setUint16(p, startFood | 0, true); p += 2; u[p++] = team | 0;
      for (const c of chars) u[p++] = c.food === undefined ? 255 : c.food;
      return b;
    },
    target(kind, id, power) { const [b, v] = buf(7); v.setUint8(0, C.TARGET); v.setUint8(1, kind); v.setUint32(2, id, true); v.setUint8(6, power ? 1 : 0); return b; },
    removeCreature(id) { const [b, v] = buf(5); v.setUint8(0, C.REMOVE_CREATURE); v.setUint32(1, id, true); return b; },
    spawn(type, tx, ty) { const [b, v] = buf(6); v.setUint8(0, C.SPAWN); v.setUint8(1, type); v.setInt16(2, tx, true); v.setInt16(4, ty, true); return b; },
    use(tx, ty) { const [b, v] = buf(5); v.setUint8(0, C.USE); v.setInt16(1, tx, true); v.setInt16(3, ty, true); return b; },
    move(tx, ty, fl) { const [b, v] = buf(6); v.setUint8(0, C.MOVE); v.setInt16(1, tx, true); v.setInt16(3, ty, true); v.setUint8(5, fl === undefined ? 255 : fl); return b; },
    work(tx, ty, face) { const [b, v] = buf(6); v.setUint8(0, C.WORK); v.setInt16(1, tx, true); v.setInt16(3, ty, true); v.setUint8(5, face | 0); return b; },
    tiles(x0, y0, x1, y1, value) { const [b, v] = buf(10); v.setUint8(0, C.TILES); v.setInt16(1, x0, true); v.setInt16(3, y0, true); v.setInt16(5, x1, true); v.setInt16(7, y1, true); v.setUint8(9, value); return b; },
    place(type, x, y) { const [b, v] = buf(6); v.setUint8(0, C.PLACE); v.setUint8(1, type); v.setInt16(2, x, true); v.setInt16(4, y, true); return b; },
    remove(x, y) { const [b, v] = buf(5); v.setUint8(0, C.REMOVE); v.setInt16(1, x, true); v.setInt16(3, y, true); return b; },
  };

  function decode(ab) {
    const v = new DataView(ab), u = new Uint8Array(ab), t = v.getUint8(0);
    switch (t) {
      case S.WELCOME: return { t: 'welcome', id: v.getUint16(1, true), w: v.getUint16(3, true), h: v.getUint16(5, true), tileSize: v.getUint16(7, true), minutes: v.getFloat64(9, true), real: v.byteLength > 17 ? v.getUint8(17) : 0, visP: v.byteLength > 18 ? v.getUint8(18) : 9, visB: v.byteLength > 19 ? v.getUint8(19) : 7 };
      case S.SPAN: { const n = v.getUint16(5, true); return { t: 'span', y: v.getUint16(1, true), x: v.getUint16(3, true), n, data: u.slice(7, 7 + n), cols: u.slice(7 + n, 7 + 2 * n) }; }
      case S.SNAPSHOT: {
        const minutes = v.getFloat64(1, true), n = v.getUint8(9), players = [], creatures = [], arrows = []; let o = 10;
        for (let i = 0; i < n; i++, o += 16) {
          const f = v.getUint8(o + 10);
          players.push({ id: v.getUint16(o, true), x: v.getFloat32(o + 2, true), y: v.getFloat32(o + 6, true), left: !!(f & 1), anim: (f >> 1) & 15, starving: !!(f & 128), team: (f >> 5) & 3, cls: v.getUint8(o + 11), hp: v.getUint16(o + 12, true), level: v.getUint8(o + 14), fl: v.getUint8(o + 15) });
        }
        const nc = v.getUint16(o, true); o += 2;
        for (let i = 0; i < nc; i++, o += 16) { const f = v.getUint8(o + 13); creatures.push({ id: v.getUint32(o, true), type: v.getUint8(o + 4), x: v.getFloat32(o + 5, true), y: v.getFloat32(o + 9, true), left: !!(f & 1), anim: f >> 1, hp: v.getUint8(o + 14), scale: v.getUint8(o + 15) / 100 }); }
        const na = v.getUint8(o); o += 1;
        for (let i = 0; i < na; i++, o += 17) arrows.push({ id: v.getUint32(o, true), cls: v.getUint8(o + 4), x: v.getFloat32(o + 5, true), y: v.getFloat32(o + 9, true), angle: v.getFloat32(o + 13, true) });
        return { t: 'snapshot', minutes, players, creatures, arrows };
      }
      case S.XP: return { t: 'xp', level: v.getUint8(1), xp: v.getFloat32(2, true), from: v.getFloat32(6, true), to: v.getFloat32(10, true) };
      case S.FX: return { t: 'fx', kind: v.getUint8(1), x: v.getFloat32(2, true), y: v.getFloat32(6, true), amount: v.getUint16(10, true), cls: v.getUint8(12) };
      case S.OBJ_ADD: return { t: 'objAdd', id: v.getUint32(1, true), type: v.getUint8(5), x: v.getInt16(6, true), y: v.getInt16(8, true), w: v.getUint8(10), h: v.getUint8(11), state: v.getUint8(12), hp: v.getUint8(13), noise: v.getFloat32(14, true), phase: v.getFloat32(18, true), mult: v.getFloat32(22, true), team: v.getUint8(26), bhp: v.getUint16(27, true), fuel: v.getUint16(29, true) / 16 };
      case S.OBJ_STATE: return { t: 'objState', id: v.getUint32(1, true), state: v.getUint8(5), hp: v.getUint8(6), bhp: v.getUint16(7, true), fuel: v.getUint16(9, true) / 16 };
      case S.ITEMS: { const items = []; for (let i = 0; i < 8; i++) items.push(v.getUint32(1 + i * 4, true)); return { t: 'items', items }; }
      case S.OBJ_REMOVE: return { t: 'objRemove', id: v.getUint32(1, true) };
      case S.PLAYER_INFO: { const l = v.getUint8(3); return { t: 'playerInfo', id: v.getUint16(1, true), name: new TextDecoder().decode(u.slice(4, 4 + l)) }; }
      case S.PLAYER_LEAVE: return { t: 'playerLeave', id: v.getUint16(1, true) };
      case S.NOTICE: return { t: 'notice', code: v.getUint8(1) };
      default: return { t: 'unknown', type: t };
    }
  }

  const api = { C, S, OBJ, encode, decode };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Protocol = api;
})(typeof self !== 'undefined' ? self : this);
