(async () => {
'use strict';
const P = Protocol, $ = id => document.getElementById(id);

// ======================= SETTINGS - edit the numbers / file names here =======================
// Pictures are read from assets/textures. A list of file names means "use the first file that exists".
const CFG = {
  tile: 64,                                                       // pixels per map tile (must match shared/config.h)
  sea: '#1f5fa8',                                                 // colour around your land
  maxPixelRatio: 1.5,                                             // speed on phones: how sharp the picture is drawn (1 = fastest, 2 = sharpest). The art is pixel art: 1.5 looks fine
  materialOutline: false,                                         // true: a yellow outline shows the clickable tiles of a tree / rock under the cursor (buildings you click always show it)
  itemIcons: {},                                                  // little pictures for the items at the top of the screen, by item name: { Wood: 'icon_wood.png', Stone: 'icon_stone.png', Gold: 'icon_gold.png', Meat: 'icon_food.png' } (files in assets/textures). A material / animal can also say itemIcon: 'file.png'
  cliffLevelPx: 64,                                                 // how many pixels high ONE level of a cliff is drawn: 64 = one tile, the face picture as it is (a cliff of level 7 shows 7 faces)
  nightDarkness: 0.98,                                            // how dark the night gets (0 = not at all, 1 = pitch black). Outside the light of a flame, torch or campfire nothing can be seen
  nightSelfLight: 0,                                              // radius (pixels) of a small lantern every player carries at night: 0 = none (you only see near flames), try 90 for a little
  // The neighbour bitmask used by every biome: bit values and, for each mask 0..15, the cell of the 4x4 sheet (column = v % 4, row = floor(v / 4)).
  autotile: {
    bits: { W: 1, S: 2, E: 4, N: 8 },                             // bit added when the neighbour on that side is land
    maskToTile: [15, 14, 3, 2, 12, 13, 0, 1, 11, 10, 7, 6, 8, 9, 4, 5],
    joinNeighbours: true,                                         // true: any land counts as neighbour (biomes meet without a coast). false: only the same biome.
  },

  // ============================ CONTENT: add biomes and buildings here ============================
  // Everything in these two lists shows up in the bottom menus automatically (Environment / Building).

  // BIOMES (menu "Environment"). Each is one 4x4 sheet of 64x64 tiles. The first is tile value 1 (the start island), the second 2, ...
  // up to MAX_BIOMES in shared/config.h. color = map overview colour + fallback when the file is missing + menu highlight.
  // Optional: maskToTile: [...] if that sheet is arranged differently.
  biomes: [
    { name: 'Grass', files: ['grass_autotile.png', 'grass_autotile.jpg', 'grass_autotile.jpeg', 'grass_autotile.webp', 'grass_autotile'], color: '#3f8f3f' },
    // { name: 'Sand', files: ['sand_autotile.png'], color: '#d8c690' },
  ],

  // BUILDINGS (menu "Building"). type = unique number 1..32 (the server stores it). blocks: true = players cannot walk through it
  // (the page tells the server when it joins, no rebuild). light = how far (pixels) you can see around it at night (0 = none).
  // blocks can also say WHICH tiles of a big building block: h rows of w numbers, top row first, 1 = blocks, 0 = walk through. For expand [3, 2]:
  //   blocks: [[0, 1, 0],
  //            [1, 1, 1]]
  // becomes: 'Soldier' = clicking the building (on a tile marked in blocks, or any tile if none is marked) makes the player walk up to it and turn
  //   into that character (a name from the characters list below): barracks -> soldier, church -> saint ...
  // How it is drawn - use ONE of:
  //   draw: 'torch' | 'campfire'                        built-in animated drawings (campfire can use pictures: base / fire)
  //   fire: { files: ['flame.png'], frames: 6, frame: [w, h], row: 0, seconds: 0.12, offset: [x, y], size: [w, h] }
  //           a row of flame frames, for a torch, a campfire or ANY building (a lamp on top of its sprite). offset = move the flame [x, y] pixels from the
  //           middle of the building (+ right, + down); size = draw size in pixels (default = frame size). Without fire the built-in flame is drawn.
  //   lightOffset: [x, y]                               move the night glow (light) [x, y] pixels from the middle of the building
  //   THE LIGHT AT NIGHT: outside every light it is dark (CFG.nightDarkness); a light cuts a bright, soft hole in the darkness. All optional: light = radius in pixels.  lightColor: '#ffaa44'  lightIntensity: 1 (brightness, 0 = off, 2 = twice)
  //     lightGlow: 0.35 (size of the bright core, 0.05 - 0.95)  lightDiffusion: 0.1 (how far the soft outer halo spreads: 0 = none, 1 = twice the radius)
  //     flicker: 1 (how much it flickers, 0 = steady)  flickerSpeed: 1
  //   sprite: { files, frames, seconds, frame, size, offsetY }   one picture or a row of animation frames. frame [w, h] = pixels of one frame
  //           (left out = the whole picture divided by frames). The picture is stretched over the whole building footprint (see expand).
  //           Only if you give size (height in pixels) it is drawn at that size, centred, instead.
  //   (nothing)                                         a plain coloured square (color)
  // expand: [w, h] = how many tiles the building covers (default [1, 1]). [2, 1] = 2 wide, 1 high; [2, 2]; [3, 2] ... (max 8). Buildings never overlap,
  // the placing preview takes the same shape, and removing/erasing any of its tiles removes the whole building.
  buildings: [
    { name: 'Torch', type: 2, color: '#ffd23c', light: 220, draw: 'torch' },
    { name: 'Campfire', type: 3, color: '#ff8228', light: 380, draw: 'campfire',
      base: ['campfire.png'], fire: { files: ['fire1.png'], frames: 7, frame: [64, 64], seconds: 0.12 },
      fuel: { item: 'Wood', capacity: 10, seconds: 30, dim: 0.6 } },       // fuel: it burns only while it holds wood: click it to fill it (capacity = how many, seconds = how long each lasts, dim = the light it gives when almost empty, 0.6 = 60%)
    // The two team castles (never damaged, never built by players, each team starts next to its own). Pictures: castle_red.png / castle_blue.png (192x192 = 3x3 tiles).
    { name: 'Red Castle', type: 30, color: '#c03030', castle: 'red', expand: [3, 3], blocks: [[0, 0, 0], [1, 1, 1], [1, 1, 1]], sprite: { files: ['castle_red.png'] } },
    { name: 'Blue Castle', type: 31, color: '#3060c0', castle: 'blue', expand: [3, 3], blocks: [[0, 0, 0], [1, 1, 1], [1, 1, 1]], sprite: { files: ['castle_blue.png'] } },
    // Every building can also have:  health: 100 (hit points - the other team can destroy it, 0 = cannot be damaged)   cost: 'Wood 5, Stone 2'  (what it takes to build it; whoever destroys it gets half of it)
    // { name: 'Chest', type: 5, color: '#a0703c', blocks: true, expand: [2, 1], sprite: { files: ['chest.png'] } },        // 128x64 picture over 2x1 tiles. Type numbers in use: 2, 3 (these), 4 (Tree) - every number may be used ONCE
    // { name: 'Barracks', type: 6, color: '#aa4444', expand: [3, 3], blocks: [[0,0,0],[1,1,1],[1,1,1]], becomes: 'Soldier', sprite: { files: ['barracks.png'] } },
    // { name: 'Church',   type: 7, color: '#ccccee', expand: [2, 3], blocks: [[0,0],[1,1],[1,1]],       becomes: 'Saint',   sprite: { files: ['church.png'] } },
    // { name: 'Archery',  type: 8, color: '#33aa44', expand: [3, 3], blocks: [[0,0,0],[1,1,1],[1,1,1]], becomes: 'Archer',  sprite: { files: ['archery.png'] } },
    // { name: 'House',    type: 9, color: '#aa8844', expand: [2, 2], blocks: [[0,0],[1,1]],             becomes: 'Worker',  sprite: { files: ['house.png'] } },     // back to a worker
  ],
  // MATERIALS (menu "Material"): things the player can harvest by clicking them. Same as a building plus:
  //   hp = how many axe hits it takes, yield = wood the player gets when it is down, stumpHp / stumpYield = hits and wood for the stump (see Tree), blocks / stumpBlocks / expand / light as for buildings.
  //   sprite.mapping = a frame file like spirit_tree_mapping.txt with the lines IDLE, CHOPPING (while being hit) and REMAIN (the stump);
  //   sprite.frame = pixels of one frame, size = height on screen, offsetY = move the picture up (-) or down (+).
  //   tool: 'axe' (default) or 'pickaxe' = which tool harvests it (a worker has both; a character needs it in its tools list).
  //   respawn: { seconds: 180, biomes: ['Grass'] } = when one is harvested away (the stump chopped, or a rock mined) a new one grows after that many seconds
  //     on a random free spot of these biomes (anywhere on the map, where the whole footprint fits). Leave out = it never grows back. The "Remove object"
  //     tool does not start it. A bush on grass and a cactus on sand: give each its own biomes.
  //   Without art a simple tree is drawn. type must be unique across buildings AND materials (1..32).
  materials: [
    // A 192x192 tree = expand [3, 3]. Only the trunk blocks: the middle tile and the one below it (you can walk behind / under the leaves).
    // stumpBlocks = what still blocks after it was chopped: true = same as blocks, false = nothing, or its own rows (here only the bottom-middle tile).
    { name: 'Tree', type: 4, color: '#2e7d32', hp: 10, yield: 5, expand: [3, 3],
      blocks:      [[0, 0, 0],
                    [0, 1, 0],
                    [0, 1, 0]],
      stumpBlocks: [[0, 0, 0],
                    [0, 0, 0],
                    [0, 1, 0]],
      stumpHp: true, stumpYield: 2,      // the stump can be chopped too: true = the same number of hits as the tree (or a number), then it disappears and gives stumpYield wood. Leave out = stump stays for good.
      sprite: { files: ['tree1.png', 'tree_1.png'], mapping: 'spirit_tree_mapping.txt', frame: [192, 192], size: 192, seconds: 0.15, offsetY: 0 } },
    // A bush: one tile, nobody is blocked by it, one hit and it is gone.
    // { name: 'Bush', type: 6, color: '#4caf50', hp: 3, yield: 1, blocks: false, sprite: { files: ['bush.png'], frame: [64, 64], size: 64 } },
  ],
  // ================================================================================================

  // CHARACTERS: what the players look like and what they can do. Everybody starts as the FIRST one; buildings with becomes: 'Name' change you into another.
  //   expand [w, h] = size in tiles ([1, 1] worker, [1, 2] soldier ...). The picture is stretched over it with the feet on the bottom tile.
  //   (Or give sprite.size = height in pixels: then it is drawn that big, centred on the player, like before.)
  //   body [w, h] = the part that blocks, in pixels, at the bottom (the feet): it bumps into trees and the sea, the head never does.
  //   speed = pixels per second.  hp = hit points (dying = back to the start as the first character).
  //   tools = what it may use on things: 'axe' (trees), 'pickaxe' (rocks), 'knife' (animals).  Leave out = all three.  []  = none.
  //   rows: { chop: 'CHOPPING', pick: 'PICKAXE', ... } = optional: the row names YOUR sheet / mapping file uses, if they differ from the defaults below.
  //
  //   WHAT A CHARACTER CAN DO - every action is switched on by one line, and shown by one row of its sheet (the default row name is in the table):
  //     idle .................. always ............................................................ row IDLE
  //     move .................. always ............................................................ row MOVE
  //     chop trees ............ tools has 'axe' ................................................... row CHOP
  //     mine rocks ............ tools has 'pickaxe' ............................................... row PICK
  //     knife (animals) ....... tools has 'knife' ................................................. row KNIFE
  //     attack ................ attack: { kind: 'melee', range, damage, cooldown, windup } ......... row ATTACK1
  //     power attack .......... attack.power: { damage, cooldown, every: 3 }  = every 3rd hit on the same target ... row ATTACK2   (leave power out = none)
  //     shoot an arrow ........ attack: { kind: 'arrow', range, damage, cooldown, windup, speed, arrow: {...} } ...... row SHOOT
  //     heal ................... attack: { kind: 'heal', range, damage (= amount), cooldown, windup, effect: {...} } .... row HEAL
  //   A missing row falls back to the next best one (PICK -> CHOP -> ATTACK1 -> IDLE; KNIFE -> CHOP ...; ATTACK2 -> ATTACK1; HEAL, SHOOT -> ATTACK1).
  //   range is in tiles, damage / hp are numbers, cooldown / windup in seconds (windup = time from the start of the swing until it lands / the arrow leaves).
  //   arrow: { files: ['arrow.png'], size: [32, 8] }       (picture pointing RIGHT, the game turns it)
  //   HEAL EFFECT: put a row named HEALFX in the saint's own sheet (same frame size as the other rows, drawn over the healed body, plays once).
  //   (Older way: effect: { files: ['heal_fx.png'], frame: [64, 64], frames: 6, seconds: 0.08 } - a separate picture.)
  //   Hurt characters flash red for a moment, nothing to set up.
  //   Example of a new kind: a timbersaw = tools ['axe', 'knife'] + attack { kind: 'melee', ... } without power -> can fight, chop and use a knife, no pickaxe.
  characters: [
    { name: 'Worker', expand: [1, 1], body: [24, 24], speed: 200, hp: 100, tools: ['axe', 'pickaxe', 'knife'], hunger: 1, starve: 2,
      sprite: { files: ['player.png'], mapping: 'player_mapping.txt', frame: [80, 80], size: 80, seconds: 0.15, offsetY: 0 } },
    // { name: 'Soldier', expand: [1, 2], body: [24, 24], speed: 170, hp: 150, tools: [],
    //   attack: { kind: 'melee', range: 1.3, damage: 12, cooldown: 0.7, windup: 0.25, power: { damage: 30, cooldown: 2.5, every: 3 } },
    //   sprite: { files: ['soldier.png'], mapping: 'soldier_mapping.txt', frame: [64, 128], seconds: 0.15 } },
    // { name: 'Saint', expand: [1, 2], body: [24, 24], speed: 150, hp: 80, tools: [],
    //   attack: { kind: 'heal', range: 4, damage: 30, cooldown: 3, windup: 0.4, effect: { files: ['heal_fx.png'], frame: [64, 64], frames: 6, seconds: 0.08 } },
    //   sprite: { files: ['saint.png'], mapping: 'saint_mapping.txt', frame: [64, 128], seconds: 0.15 } },
    // { name: 'Timbersaw', expand: [1, 1], body: [24, 24], speed: 190, hp: 130, tools: ['axe', 'knife'],
    //   attack: { kind: 'melee', range: 1.3, damage: 15, cooldown: 0.8, windup: 0.3 },
    //   sprite: { files: ['timbersaw.png'], mapping: 'timbersaw_mapping.txt', frame: [80, 80], size: 80, seconds: 0.15 } },
    // { name: 'Archer', expand: [1, 2], body: [24, 24], speed: 180, hp: 90, tools: [],
    //   attack: { kind: 'arrow', range: 6, damage: 8, cooldown: 1, windup: 0.35, speed: 600, arrow: { files: ['arrow.png'], size: [32, 8] } },
    //   sprite: { files: ['archer.png'], mapping: 'archer_mapping.txt', frame: [64, 128], seconds: 0.15 } },
  ],

  // SURVIVAL: a character with hunger > 0 eats that many units of food per second. Food = the item named here (one of the collected items, e.g. what
  //   the knife gives). With none left it starves: it loses starve hit points per second (and dies = back to the start). hunger / starve are set per
  //   character (hunger: 1, starve: 2 inside its entry; hunger left out = it never needs food). startFood = what a new player starts with.
  survival: { food: 'Meat', startFood: 30 },

  // EXPERIENCE: every action gives experience points to the PLAYER (not to the character): they are kept when he changes character and when he comes
  //   back with the same name. Every level makes EVERY character stronger: perLevel = how much of the base value each level adds
  //   (0.08 = +8% hit points per level; level 5 = +32%).  Level 2 needs `first` xp, every next level `growth` times more, up to maxLevel.
  //   gain = experience for each action. A character can have its own numbers:  xp: { chop: 2, kill: 50 }  inside its entry (the others stay as here).
  //     chop / pick  = every hit on a tree / rock       chopDone / pickDone = the tree is down / the rock is mined
  //     knife        = every knife hit on an animal      knifeKill = the animal is dead (and dropped its food)
  //     hit          = every hit that hurts a player or an animal (sword or arrow)     kill = a player killed     killAnimal = an animal killed with a weapon
  //     heal         = for every hit point healed (0.3 = 3 xp for healing 10)
  xp: {
    first: 50, growth: 1.4, maxLevel: 30,
    perLevel: { hp: 0.08, damage: 0.08, speed: 0.01, heal: 0.08 },
    gain: { chop: 1, chopDone: 4, pick: 2, pickDone: 8, knife: 1, knifeKill: 6, hit: 1, kill: 30, killAnimal: 3, heal: 0.3 },
  },

  // CREATURES (menu "Creature"): animals that walk around near the tile where they were put / born. A worker with a knife clicks one to kill it and
  //   gets what it drops; soldiers / archers can kill it too (nothing dropped).
  //   STAYING ALIVE as a population - use one or both:
  //     respawn: 30  = a killed animal comes back after 30 seconds at the place it was put / born (0 = never; left out and no perDay = 30).
  //     perDay: 1    = BREEDING: animals of one kind that are close to each other (herd = tiles) are one herd; once per game day a herd of 2 or more
  //                    gets perDay young next to one of them, until it has max animals. Kill the whole herd and it is gone for good.
  //   biomes: ['Grass'] = they are only put / born / walk on these biomes (leave out = any land).
  //   MOTHER AND HERD: the animal you put on the map is a MOTHER. litter: 1 = when she is fully grown she has that many babies next to her; the next baby
  //   only when that one is fully grown too, and never more than herdSize: 4 animals (herself included) of her family alive. Only the mother has babies.
  //   A killed baby is gone for good. A killed mother comes back after respawn: 60 seconds at the same place (newborn) and starts again - so one mother
  //   keeps a herd of 4 for ever. (To get rid of a herd use "Remove animal": it takes the mother away without a comeback.)  birthEvery = least seconds between births.
  //   GROWING: scale: [0.5, 1.5] = size when born / grown up, growth: 0.01 = size gained per second, foodPerSec: 1 = food value gained per second of growing:
  //   the knife gives  yield + foodPerSec x age (seconds)  of the item (so a grown sheep feeds a worker much longer than a lamb).
  //   hp = hits, speed = pixels/second, radius = how far (tiles) they wander, item / yield = what the knife gives. expand / body / sprite like a character
  //   (rows: IDLE, MOVE, HURT).
  creatures: [
    // { name: 'Sheep', color: '#eeeeee', expand: [1, 1], body: [24, 24], hp: 3, speed: 50, radius: 3, item: 'Meat', yield: 0, scale: [0.5, 1.5], growth: 0.01, foodPerSec: 1, litter: 1, herdSize: 4, respawn: 60, biomes: ['Grass'],
    //   sprite: { files: ['sheep.png'], frame: [64, 64], seconds: 0.2, anim: { IDLE: { row: 0, frames: 2 }, MOVE: { row: 1, frames: 4 }, HURT: { row: 2, frames: 1 } } } },
  ],
  keyWhiteAbove: 250,                                             // .jpg files: pixels this white become transparent (255 = off)
};
// =============================================================================================

// ---- things made with the visual editor (editor.html) are stored in assets/data/content.json and added to the lists above ----
// (an entry with the same name as one written in code above replaces it)
try {
  const r = await fetch('assets/data/content.json', { cache: 'no-store' });
  if (r.ok) { const j = await r.json(); if (Array.isArray(j.items)) CFG.items = j.items; for (const k of ['biomes', 'buildings', 'materials', 'characters', 'creatures']) for (const e of (Array.isArray(j[k]) ? j[k] : [])) { if (k === 'buildings' && e.castle) CFG.buildings = CFG.buildings.filter(x => x.castle !== e.castle || x.name === e.name);       // your own castle of that team replaces the built-in one
      const i = CFG[k].findIndex(x => x.name === e.name); if (i >= 0) CFG[k][i] = e; else CFG[k].push(e); } }
} catch (e) { console.warn('content.json not read:', e); }
// ---- your own settings: assets/data/settings.json (optional) is laid over the settings above, so they survive when client.js is replaced by a new version.
// Example:  { "nightDarkness": 0.98, "maxPixelRatio": 1, "survival": { "startFood": 20 }, "xp": { "perLevel": { "hp": 0.1 } } }   (lists like characters stay in content.json)
try {
  const r = await fetch('assets/data/settings.json', { cache: 'no-store' });
  if (r.ok) { const mix = (dst, src) => { for (const k of Object.keys(src)) { if (dst[k] && src[k] && typeof dst[k] === 'object' && typeof src[k] === 'object' && !Array.isArray(dst[k]) && !Array.isArray(src[k])) mix(dst[k], src[k]); else dst[k] = src[k]; } }; mix(CFG, await r.json()); }
} catch (e) { console.warn('settings.json not read:', e); }
{ const fi = (CFG.items || []).find(i => i && i.food && i.name); if (fi) CFG.survival = Object.assign({}, CFG.survival, { food: fi.name }); }       // the Resource tab of the editor: the one ticked Food is what characters eat

for (const b of CFG.buildings) if (b.cliff) { if (b.hp === undefined) b.hp = 6; if (b.yield === undefined) b.yield = 2; if (!b.item) b.item = 'Stone'; if (!b.tool) b.tool = 'pickaxe'; }       // a cliff block is mined: these are what it does when nothing is set
const TS = CFG.tile, MAX_RECT = 64;
const canvas = $('game'), ctx = canvas.getContext('2d');
// ---- touch screens: no blue flash on a tap, no text / picture selection or menu on a long press, no pinch / double-tap page zoom ----
{
  const st = document.createElement('style');
  st.textContent = 'html,body,canvas,#hud,#palette,#menu,#notice,button{-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;}' +
    'canvas{touch-action:none;outline:none;}input{-webkit-user-select:text;user-select:text;}';
  document.head.appendChild(st);
  const notInput = e => !(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'));
  document.addEventListener('selectstart', e => { if (notInput(e)) e.preventDefault(); });
  document.addEventListener('contextmenu', e => { if (notInput(e)) e.preventDefault(); });
  document.addEventListener('dragstart', e => e.preventDefault());
  document.addEventListener('gesturestart', e => e.preventDefault());                     // iOS pinch zoom of the page
  document.addEventListener('dblclick', e => { if (notInput(e)) e.preventDefault(); });
  canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });     // the game uses pointer events: the touch must not also start a selection / click
  canvas.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
}

const NOTICES = { 1: 'Not possible there', 2: 'Needs land (a grass tile)', 3: 'That tile already has something', 4: 'A player is standing there', 5: 'Nothing to remove', 6: "Can't get there", 7: "Your character can't do that", 8: 'You died - back at the start as a ' + 'worker', 9: 'Nobody to heal - already at full health', 10: 'You are starving! Find food (kill an animal with a knife)', 11: 'Not enough materials for that building', 17: 'That block holds up the rock above it (or beside it): it would fall in. Dig where a block at the side holds the roof', 15: 'You have nothing to put in it (see what it burns in the label above it)', 16: 'It is full', 12: 'This goes on water (a boat dock: on land right next to water)', 14: 'No free water next to this dock for a boat', 13: 'Sail right next to the shore to step out', 90: 'Saved: the map, the animals and everything on it' };

const S = { joined: false, myId: 0, w: 0, h: 0, minutes: 0, items: new Array(8).fill(0), marker: null, tiles: new Uint8Array(0), objGrid: new Uint32Array(0), objs: new Map(), players: new Map(), creatures: new Map(), arrows: [], fx: [], effects: [], xp: null };
window.tileBuilder = { S, screenToWorld };
let ws = null, myName = '', myTeam = 0, now = 0, zoomUser = 1, showMap = false, noticeTimer = 0, drag = null, hover = null, hoverW = null;
let rectMode = false, shiftDown = false;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- tools and menus (built from CFG.biomes / CFG.buildings) -------------------------------
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const fpOf = bd => [clamp((bd && bd.expand && bd.expand[0]) | 0 || 1, 1, 8), clamp((bd && bd.expand && bd.expand[1]) | 0 || 1, 1, 8)];
const TEAM_NAME = ['', 'Red', 'Blue'], TEAM_COLOR = ['#aaaaaa', '#d83a3a', '#3a74e0'], TEAM_LABEL = ['#ffffff', '#ff9a9a', '#9ab8ff'];
const healthOf = b => !b || b.castle || b.cliff || b.slope || b.isMaterial ? 0 : (b.health === undefined ? 100 : clamp(b.health | 0, 0, 65000));      // hit points of a building (castles and materials: none)
function parseCost(v) {                                    // 'Wood 5, Stone 2' or { Wood: 5, Stone: 2 }  ->  [['Wood', 5], ['Stone', 2]]
  const out = [], add = (n, k) => { n = String(n).trim(); k = k | 0; if (n && k > 0) out.push([n, Math.min(k, 255)]); };
  if (typeof v === 'string') { for (const part of v.split(',')) { const m = part.trim().match(/^(.*?)[\s:=]+(\d+)$/); if (m) add(m[1], +m[2]); } }
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) add(k, v[k]);
  return out;
}
const costText = list => list.map(([n, k]) => n + ' ' + k).join(', ');
const WALK = { id: 'walk', name: 'Walk' };
const MENUS = [
  { name: 'Environment', tools: [
    ...CFG.biomes.map((b, i) => ({ id: 'biome' + (i + 1), name: b.name, kind: 'tile', val: i + 1, color: rgb(b.color).join(',') })),
    { id: 'erase', name: 'Erase tile', kind: 'tile', val: 0, color: '230,70,70' } ] },
  { name: 'Building', tools: [
    ...CFG.buildings.filter(b => !b.castle && !b.cliff && !b.slope).map(b => ({ id: 'build' + b.type, name: b.name, kind: 'obj', type: b.type, fp: fpOf(b), color: rgb(b.color).join(','), cost: parseCost(b.cost) })),
    { id: 'remove', name: 'Remove object', kind: 'remove', color: '230,70,70' } ] },
  ...(CFG.buildings.some(b => b.cliff || b.slope) || true ? [{ name: 'Cliff', tools: [                                // the height of the ground, painted like a biome (the server keeps it in the tile); slopes join two levels
    { id: 'lvlup', name: 'Raise +1', kind: 'level', val: 32, color: '170,190,230' }, { id: 'lvldn', name: 'Lower -1', kind: 'level', val: 33, color: '120,140,190' },
    ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ id: 'lvl' + n, name: 'Level ' + n, kind: 'level', val: 16 + n, color: [200 - n * 18, 210 - n * 12, 255].join(',') })),
    { id: 'lvl0', name: 'Flat (level 0)', kind: 'level', val: 16, color: '230,200,120' },
    ...CFG.buildings.filter(b => b.slope).map(b => ({ id: 'build' + b.type, name: b.name, kind: 'obj', type: b.type, fp: fpOf(b), color: rgb(b.color).join(','), cost: parseCost(b.cost) })),
    { id: 'removecliff', name: 'Remove object', kind: 'remove', color: '230,70,70' } ] }] : []),
  { name: 'Material', tools: CFG.materials.map(b => ({ id: 'mat' + b.type, name: b.name, kind: 'obj', type: b.type, fp: fpOf(b), color: rgb(b.color).join(',') })) },
  ...(CFG.creatures.length ? [{ name: 'Creature', tools: [...CFG.creatures.map((b, i) => ({ id: 'cre' + i, name: b.name, kind: 'spawn', cidx: i, color: rgb(b.color || '#ffffff').join(',') })), { id: 'delcre', name: 'Remove animal', kind: 'delcreature', color: '230,70,70' }] }] : []),
];
const TOOLS = [WALK, ...MENUS.flatMap(m => m.tools)];
TOOLS.forEach((t, i) => { t.key = i < 10 ? String(i) : ''; t.menu = MENUS.find(m => m.tools.includes(t)) || null; });
const TYPE_PROBLEMS = [];
{ const seen = new Map(); for (const b of [...CFG.buildings, ...CFG.materials]) {
  if (!(b.type >= 1 && b.type <= 32)) TYPE_PROBLEMS.push('"' + b.name + '" needs a type number between 1 and 32');
  else if (seen.has(b.type)) TYPE_PROBLEMS.push('"' + b.name + '" and "' + seen.get(b.type) + '" both use type ' + b.type + ' - give one of them another number');
  else seen.set(b.type, b.name);
} TYPE_PROBLEMS.forEach(p => console.error(p)); }
CFG.materials.forEach(m => { m.isMaterial = true; });
const BUILDING = {}; for (const b of [...CFG.buildings, ...CFG.materials]) BUILDING[b.type] = b;
let tool = WALK, openMenu = -1; const menuButtons = []; let rectButton = null;

// ---- assets --------------------------------------------------------------------------------
const art = { biomes: [] };
// Pictures are downloaded at most 6 at a time (a simple server on a PC, a weak phone connection and 40 requests at once make some of them fail),
// and a picture that fails because of the network is asked for again (up to 4 times). A file that really does not exist (404) is not asked again.
const NET = { free: 6, queue: [], failed: [], last: '' };
const netTake = () => new Promise(res => { if (NET.free > 0) { NET.free--; res(); } else NET.queue.push(res); });
const netGive = () => { const n = NET.queue.shift(); if (n) n(); else NET.free++; };
async function loadImage(path) {
  await netTake();
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const r = await fetch(path, { cache: attempt ? 'reload' : 'default' });
        if (r.status === 404) { if (attempt >= 1) return null; continue; }                      // not there: one more look, straight from the server (not from the browser's memory), then give up
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const url = URL.createObjectURL(await r.blob());
        const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('the picture is damaged / cut off')); i.src = url; });
        URL.revokeObjectURL(url); return im;
      } catch (e) { NET.last = path + ' - ' + e.message; console.warn('picture failed (try ' + (attempt + 1) + '):', NET.last); await new Promise(r => setTimeout(r, 300 * (attempt + 1))); }
    }
    if (!NET.failed.includes(path)) NET.failed.push(path);
    return null;
  } finally { netGive(); }
}
function keyWhite(im) {
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d');
  g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) if (Math.min(a[i], a[i + 1], a[i + 2]) >= CFG.keyWhiteAbove) a[i + 3] = 0;
  g.putImageData(d, 0, 0); return c;
}
const LOAD = { done: 0, total: 1, paint: () => {} };                  // how many pictures are loaded (the loading bar on the first screen)
async function loadFirst(names) {
  try {
    for (const n of names) { const im = await loadImage('assets/textures/' + n); if (im) return /\.jpe?g$/i.test(n) ? keyWhite(im) : im; }
    return null;
  } finally { LOAD.done++; LOAD.paint(); }
}
function countAssets() {                                              // one per loadFirst call in loadAssets
  let n = CFG.biomes.length + CFG.characters.length + CFG.creatures.filter(x => x.sprite).length + CFG.materials.filter(x => x.sprite).length;
  for (const ch of CFG.characters) { if (ch.attack && ch.attack.arrow) n++; if (ch.attack && ch.attack.effect) n++; }
  for (const b of CFG.buildings) { if (b.sprite || b.draw === 'campfire') n++; if (b.fire) n++; }
  return Math.max(1, n);
}
const loadText = async path => { try { const r = await fetch(path); return r.ok ? await r.text() : ''; } catch { return ''; } };
function parseMapping(text, fw, fh) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const p = line.trim().split(/\s+/); if (p.length < 4) continue;
    const sc = +p[1], sr = +p[2], fc = +p[3], frames = [];
    for (let i = 0; i < fc; i++) frames.push([(sc + i) * fw, sr * fh, fw, fh]);
    out[p[0]] = frames;
  }
  return out;
}
// animation rows: sprite.anim = { IDLE: { row: 0, frames: 4 }, MOVE: { row: 1, frames: 6, col: 0 }, ... } (from the editor), or a mapping file "NAME col row count"
function animFrames(sp) {
  const out = {}, fw = sp.frame[0], fh = sp.frame[1];
  for (const [name, a] of Object.entries(sp.anim || {})) { const fr = []; for (let i = 0; i < (a.frames | 0); i++) fr.push([((a.col | 0) + i) * fw, (a.row | 0) * fh, fw, fh]); out[name] = fr; }
  return out;
}
async function spriteFrames(sp) { return sp.anim ? animFrames(sp) : sp.mapping ? parseMapping(await loadText('assets/data/' + sp.mapping), sp.frame[0], sp.frame[1]) : null; }
const ART_PROBLEMS = [];
async function loadAssets() {
  art.biomes = await Promise.all(CFG.biomes.map(b => loadFirst(b.files)));
  await Promise.all(CFG.characters.map(async ch => {
    ch._img = await loadFirst(ch.sprite.files);
    ch._anim = (await spriteFrames(ch.sprite)) || {};
  }));
  await Promise.all(CFG.characters.map(async ch => { const ar = ch.attack && ch.attack.arrow, ef = ch.attack && ch.attack.effect; if (ar) ch._arrowImg = await loadFirst(ar.files || []); if (ef) ch._effectImg = await loadFirst(ef.files || []); }));
  await Promise.all(CFG.creatures.map(async cr => { if (cr.sprite) { cr._img = await loadFirst(cr.sprite.files); cr._anim = (await spriteFrames(cr.sprite)) || {}; } }));
  await Promise.all(CFG.materials.map(async m => {
    if (m.sprite) { m._img = await loadFirst(m.sprite.files); m._frames = await spriteFrames(m.sprite); }
  }));
  await Promise.all(CFG.buildings.map(async b => {
    if (b.sprite) b._img = await loadFirst(b.sprite.files);
    else if (b.draw === 'campfire') b._img = await loadFirst(b.base || []);
    if (b.fire) b._fire = await loadFirst(b.fire.files || []);                        // a row of flame frames: torch, campfire or any building
  }));
  ART_PROBLEMS.length = 0;                                                               // pictures that are missing or do not fit their frame: shown on screen when you join
  for (const b of [...CFG.buildings, ...CFG.materials]) {
    const sp = b.sprite; if (!sp) continue;
    if (!b._img) { if ((sp.files || []).length) ART_PROBLEMS.push('"' + b.name + '": picture ' + sp.files.join(' / ') + ' not found in assets/textures'); continue; }       // no file chosen yet = nothing to report
    const fr = sp.frame, n = sp.frames || 1;
    if (fr && !sp.mapping && !sp.anim && (fr[0] * n > b._img.width + 1 || fr[1] > b._img.height + 1 || (n === 1 && (fr[0] < b._img.width - 1 || fr[1] < b._img.height - 1)))) ART_PROBLEMS.push('"' + b.name + '": the picture is ' + b._img.width + 'x' + b._img.height + ' but its frame is ' + fr[0] + 'x' + fr[1] + ' - set the frame to the picture size');
  }
  ART_PROBLEMS.forEach(p => console.warn(p));
  art.biomes.forEach((im, i) => { if (im && (im.width < 4 * TS || im.height < 4 * TS)) console.warn(CFG.biomes[i].name + ' sheet should be 4x4 tiles of ' + TS + 'px = ' + 4 * TS + 'x' + 4 * TS + ' px, got ' + im.width + 'x' + im.height); });
}
// soft additive light sprite: one per colour / glow setting, made once
const lightCache = new Map();
function lightSpriteFor(bd) {
  const color = bd.lightColor || '', glow = bd.lightGlow === undefined ? 0.35 : clamp(+bd.lightGlow, 0.02, 0.95), key = color + '|' + glow;
  let cv = lightCache.get(key); if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  if (color) { const [R, G, B] = rgb(color); r.addColorStop(0, `rgba(${R},${G},${B},1)`); r.addColorStop(glow, `rgba(${R},${G},${B},0.45)`); r.addColorStop(1, `rgba(${R},${G},${B},0)`); }
  else { r.addColorStop(0, 'rgba(255,170,68,1)'); r.addColorStop(glow, 'rgba(255,140,50,0.45)'); r.addColorStop(1, 'rgba(255,100,34,0)'); }
  g.fillStyle = r; g.fillRect(0, 0, 256, 256); lightCache.set(key, cv); return cv;
}

// ---- helpers -------------------------------------------------------------------------------
function daylight() {
  if (window.tileBuilder && window.tileBuilder.forceNight) return 0;                    // (a test switch)
  const m = S.minutes, h0 = Math.floor(m / 60) % 24, mi = Math.floor(m) % 60;
  let h = h0 + mi / 60; if (h < 3) h += 24;
  if (h >= 21 && h <= 27) return 0;
  return Math.sin((h - 3) / 18 * Math.PI);
}
const inMap = (tx, ty) => tx >= 0 && ty >= 0 && tx < S.w && ty < S.h;
const tileVal = (tx, ty) => inMap(tx, ty) ? (S.tiles[ty * S.w + tx] & 15) : 0;     // 0 sea, 1.. biome (the high 4 bits of the byte are the height level)
const isLand = (tx, ty) => tileVal(tx, ty) > 0;
const objAtTile = (tx, ty) => inMap(tx, ty) && S.objGrid[ty * S.w + tx] ? S.objs.get(S.objGrid[ty * S.w + tx]) : null;
const me = () => S.players.get(S.myId);
function line(x0, y0, x1, y1) {
  const out = []; let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy, x = x0, y = y0;
  for (;;) { out.push([x, y]); if ((x === x1 && y === y1) || out.length > 300) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x += sx; } if (e2 <= dx) { err += dx; y += sy; } }
  return out;
}
function notice(text, ms = 2000) { const n = $('notice'); n.textContent = text; n.style.display = 'block'; clearTimeout(noticeTimer); if (ms) noticeTimer = setTimeout(() => n.style.display = 'none', ms); }

// ---- the web demo (index.html?demo): the server runs in this page as WebAssembly (demo_server.js), LocalSocket stands in for the WebSocket ----
const DEMO = true;           // this is the DEMO client: the server runs inside the page
let demoServer = null;
function loadDemoServer() {
  if (!demoServer) demoServer = new Promise((res, rej) => {
    const opts = { locateFile: f => f, print: t => { console.log(t); if (t.indexOf('[demo] WARNING') === 0) setTimeout(() => notice(t.replace('[demo] WARNING: ', ''), 30000), 4000); }, printErr: t => console.warn(t), onAbort: w => rej(new Error('the server stopped: ' + w)) };
    window.Module = Object.assign(opts, { postRun: [() => res(window.Module)] });             // a plain build (no MODULARIZE) starts by itself and uses this global Module
    const s = document.createElement('script'); s.src = 'demo_server.js';
    s.onload = () => { if (typeof createDemoServer === 'function') createDemoServer(opts).then(res, rej); };      // a MODULARIZE build is started here; a plain one is already running
    s.onerror = () => rej(new Error('demo_server.js not found')); document.head.appendChild(s);
  });
  return demoServer;
}

async function installSave(M) {                                                         // the world every visitor starts from: assets/save/ (read live, no rebuild needed)
  const names = ['world.sav', 'world.sav.creatures', 'world.sav.regrow', 'world.sav.fog'];
  const head = await fetch('assets/save/world.sav', { method: 'HEAD', cache: 'no-store' }).catch(() => null);
  const have = !!(head && head.ok); let files = null;
  if (have) { files = []; for (const n of names) { const r = await fetch('assets/save/' + n, { cache: 'no-store' }).catch(() => null); files.push([n, r && r.ok ? new Uint8Array(await r.arrayBuffer()) : null]); } console.log('[demo] the world is read from assets/save'); }
  if (!files || !files[0][1]) { setTimeout(() => notice('No saved world was found in assets/save - an empty map is used', 30000), 4000); return false; }
  files.forEach(([n, data], i) => { if (!data) return; for (let k = 0; k < data.length; k++) M._demo_push(data[k]); M._demo_file(i); });
  M._demo_reload(); return true;
}
function demoDownload(ab) {                                                             // the exported world: 3 files
  const u = new Uint8Array(ab), v = new DataView(ab), files = [], flag = u[1]; let p = 2;
  for (let i = 0; i < 4 && p < u.length; i++) { const nl = u[p++], name = new TextDecoder().decode(u.subarray(p, p + nl)); p += nl; const n = v.getUint32(p, true); p += 4; files.push([name, u.slice(p, p + n)]); p += n; }
  files.forEach(([name, data], i) => setTimeout(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, i * 700));
  notice('World exported: put the 4 files in assets/save (no rebuild needed)', 8000);
}
class LocalSocket {
  constructor() {
    this.readyState = 0; this.binaryType = 'arraybuffer'; $('status').textContent = 'Starting the game server...'; console.log('[demo] loading demo_server.js'); this.queue = []; this.timer = 0; this.onopen = this.onmessage = this.onclose = this.onerror = null;
    loadDemoServer().then(async M => {
      if (this.readyState === 3) return;
      this.M = M; M.onServerSend = (id, ab) => { this.queue.push(ab); if (!this.timer) this.timer = setTimeout(() => this.flush(), 0); };      // answers arrive after the call that caused them, like on a network
      await installSave(M).catch(e => console.warn('[demo] saved world could not be installed', e));
      console.log('[demo] server module ready'); this.readyState = 1; if (M._demo_open) M._demo_open(1); else if (M.ccall) M.ccall('demo_open', null, ['number'], [1]); else throw new Error('demo_open is not exported by demo_server.js'); if (this.onopen) this.onopen();
    }).catch(e => { this.readyState = 3; console.error(e); $('status').style.display = ''; $('status').textContent = 'The demo could not start: ' + (e && e.message ? e.message : e); });
    setTimeout(() => { if (this.readyState === 0) { $('status').textContent = 'The demo server is not starting. Press F12 and read the Console (red text).'; } }, 20000);
  }
  flush() { this.timer = 0; const q = this.queue; this.queue = []; for (const ab of q) { if (new Uint8Array(ab, 0, 1)[0] === 250) { demoDownload(ab); continue; } if (this.onmessage) this.onmessage({ data: ab }); } }
  send(ab) {
    if (this.readyState !== 1) return; const M = this.M;
    const u = ab instanceof ArrayBuffer ? new Uint8Array(ab) : new Uint8Array(ab.buffer, ab.byteOffset, ab.byteLength);
    if (M._demo_push && M._demo_send) { for (let i = 0; i < u.length; i++) M._demo_push(u[i]); M._demo_send(1); }          // works with any build: the bytes go in one by one
    else if (M._malloc && M.HEAPU8) { const p = M._malloc(u.length); M.HEAPU8.set(u, p); M._demo_message(1, p, u.length); M._free(p); }
    else if (M.ccall) M.ccall('demo_message', null, ['number', 'array', 'number'], [1, u, u.length]);          // a build that only exports ccall
    else throw new Error('the server build exports neither _malloc/HEAPU8 nor ccall');
  }

  close() { if (this.readyState === 1 && this.M && this.M._demo_close) this.M._demo_close(1); this.readyState = 3; }
}

// ---- network -------------------------------------------------------------------------------
// ---- victory: a building with "Victory" ticked in the editor ends the game for the player who walks up to it: VICTORY, then back to the first screen (New game) ----
function showVictory(bd) {
  if ($('victory')) return;
  const d = document.createElement('div'); d.id = 'victory';
  d.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:200;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;background:rgba(0,0,0,.8);color:#ffd23c;text-align:center;padding:20px;font-family:system-ui,sans-serif';
  const h = document.createElement('div'); h.textContent = 'VICTORY'; h.style.cssText = 'font-weight:800;font-size:clamp(44px,12vw,120px);letter-spacing:4px;text-shadow:0 5px 0 #000';
  const t = document.createElement('div'); t.textContent = (bd && bd.victoryText) || ('You took ' + (bd ? bd.name : 'the capital') + '!'); t.style.cssText = 'color:#fff;font-weight:600;font-size:clamp(16px,3.5vw,30px)';
  const b = document.createElement('button'); b.textContent = DEMO ? 'New game' : 'Play again'; b.style.cssText = 'font:700 22px system-ui;padding:12px 34px;border-radius:12px;border:2px solid #fff;background:#2b7a3a;color:#fff;cursor:pointer';
  b.addEventListener('click', leaveToMenu); d.append(h, t, b); document.body.appendChild(d);
  AUD.stopAll();
}
function leaveToMenu() {                                                                 // back to the first screen: the player leaves this game, a new one starts when he presses the button
  const v = $('victory'); if (v) v.remove();
  if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} ws = null; }
  S.joined = false; S.victoryObj = 0; S.players.clear(); S.objs.clear(); S.creatures.clear(); S.arrows = []; AUD.stopAll();
  for (const id of ['mapbtn', 'zoomin', 'zoomout', 'palette', 'menu', 'notice', 'minimap', 'hud']) { const el = $(id); if (el) el.style.display = 'none'; }
  showMap = false; $('join').style.display = '';
  $('joinbtn').disabled = false; $('joinbtn').textContent = DEMO ? 'New game' : 'Join'; $('status').textContent = 'Ready';
}
function connect() {
  ws = DEMO ? new LocalSocket() : new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/');
  ws.binaryType = 'arraybuffer';
  ws.onopen = () => ws.send(P.encode.hello(myName, typeTable(), charTable(), creatureTable(), xpTable(), CFG.survival && CFG.survival.food ? ITEM_NAMES.indexOf(CFG.survival.food) : 255, CFG.survival ? CFG.survival.startFood | 0 : 0, DEMO ? 1 : myTeam));
  ws.onmessage = e => handle(P.decode(e.data));
  ws.onclose = () => { S.joined = false; $('status').textContent = 'Connection lost. Retrying...'; if (!$('join').style.display || $('join').style.display === 'none') notice('Reconnecting...', 0); setTimeout(connect, 1500); };
  ws.onerror = () => {};
}
const MASK_PROBLEMS = [];
function maskOf(spec, w, h, label) {              // true = every tile, false = none, or h rows of w numbers (top row first)
  const out = new Array(w * h).fill(0);
  if (spec === true) out.fill(1);
  else if (Array.isArray(spec)) {
    if (spec.length !== h || spec.some(r => !Array.isArray(r) || r.length !== w)) MASK_PROBLEMS.push(label + ' must be true, false or ' + h + ' rows of ' + w + ' numbers (expand is [' + w + ', ' + h + '])');
    else for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = spec[y][x] ? 1 : 0;
  }
  return out;
}
const FOODNAME = (CFG.survival && CFG.survival.food) || 'Meat';             // what an animal drops when it has no item of its own
const ITEM_NAMES = [];                          // collected materials: the names used by `item` of the materials (default 'Wood'), at most 8
for (const it of CFG.items || []) if (it && it.name && !ITEM_NAMES.includes(it.name) && ITEM_NAMES.length < 8) ITEM_NAMES.push(it.name);       // the Resource tab of the editor decides the order at the top of the screen
for (const m of CFG.materials) { const n = m.item || 'Wood'; if (!ITEM_NAMES.includes(n)) ITEM_NAMES.push(n); }
for (const cr of CFG.creatures) { const n = cr.item || FOODNAME; if (!ITEM_NAMES.includes(n)) ITEM_NAMES.push(n); }
if (CFG.survival && CFG.survival.food && !ITEM_NAMES.includes(CFG.survival.food)) ITEM_NAMES.push(CFG.survival.food);
const ITEM_ICON = {};                                                       // item name -> picture file (settings: itemIcons, or itemIcon on a material / animal / cliff)
for (const m of CFG.materials) if (m.itemIcon) ITEM_ICON[m.item || 'Wood'] = m.itemIcon;
for (const cr of CFG.creatures) if (cr.itemIcon) ITEM_ICON[cr.item || FOODNAME] = cr.itemIcon;
for (const b of CFG.buildings) if (b.itemIcon && b.item) ITEM_ICON[b.item] = b.itemIcon;
for (const it of CFG.items || []) if (it && it.icon) ITEM_ICON[it.name] = it.icon;
Object.assign(ITEM_ICON, CFG.itemIcons || {});
const iconTag = (n, px) => ITEM_ICON[n] ? '<img src="assets/textures/' + encodeURI(ITEM_ICON[n]) + '" alt="' + n + '" title="' + n + '" style="height:' + px + 'px;vertical-align:middle;image-rendering:pixelated" onerror="this.replaceWith(document.createTextNode(this.alt + \' \'))">' : '';
const itemHtml = (n, k) => ITEM_ICON[n] ? iconTag(n, 22) + '<b>' + k + '</b>' : n + ': <b>' + k + '</b>';      // 'Wood: 5' or [wood icon] 5
const costHtml = list => list.map(([n, k]) => ITEM_ICON[n] ? iconTag(n, 16) + k : n + ' ' + k).join(' ');
for (const ch of CFG.characters) if (ch.food && !ITEM_NAMES.includes(ch.food) && ITEM_NAMES.length < 8) ITEM_NAMES.push(ch.food);
for (const b of CFG.buildings) if (b.item && !ITEM_NAMES.includes(b.item)) ITEM_NAMES.push(b.item);       // a building that can be mined (a cliff) gives this item
for (const b of CFG.buildings) for (const [n] of parseCost(b.cost)) if (!ITEM_NAMES.includes(n)) ITEM_NAMES.push(n);       // what buildings cost (after the others: the numbers of the older items stay)
if (!ITEM_NAMES.length) ITEM_NAMES.push('Wood');
const typeTable = () => {                     // what the server must know about every object type
  MASK_PROBLEMS.length = 0; const t = [];
  if (ITEM_NAMES.length > 8) MASK_PROBLEMS.push('more than 8 different material items (' + ITEM_NAMES.join(', ') + ')');
  for (let n = 1; n <= 32; n++) {
    const b = BUILDING[n], [w, h] = fpOf(b), name = b ? '"' + b.name + '"' : '', zero = () => new Array(w * h).fill(0);
    const hp = b && b.hp ? clamp(b.hp | 0, 0, 255) : 0;
    let becomes = 0;
    if (b && b.becomes) { becomes = CFG.characters.findIndex(ch => ch.name === b.becomes) + 1; if (!becomes) MASK_PROBLEMS.push(name + ' becomes "' + b.becomes + '" but there is no character with that name'); }
    if (b && b.victory && !becomes && CFG.characters.length) becomes = 1;          // a victory building: the server walks the player up to it (this "turns him into" the first character, harmless: he leaves the game at once)
    const bch = becomes ? CFG.characters[becomes - 1] : null;
    if (b && bch && bch.sail && !b.boat) MASK_PROBLEMS.push(name + ' turns you into the sailing character "' + bch.name + '" but is not a boat dock: tick "This building is a boat dock"');
    if (b && b.boat && !(bch && bch.sail)) MASK_PROBLEMS.push(name + ' is a boat dock: "Clicking it turns you into" must be a character that has Sails ticked');
    if (CFG.characters[0] && CFG.characters[0].sail && !MASK_PROBLEMS.some(s => s.includes('first character'))) MASK_PROBLEMS.push('"' + CFG.characters[0].name + '" is the first character (everybody starts as it, on land), so it cannot have Sails ticked: make a separate Boat character');
    const sb = b && (b.stumpBlocks === true ? b.blocks : b.stumpBlocks);                      // what blocks after it became a remain
    const si = b && (b.stumpInteract === undefined ? sb : (b.stumpInteract === true ? b.interact === undefined ? b.blocks : b.interact : b.stumpInteract));
    const noRemainArt = b && b.sprite && b.sprite.anim && !(b.sprite.anim.REMAIN && b.sprite.anim.REMAIN.frames > 0);   // an empty REMAIN row = nothing is left
    const remain = b && b.isMaterial ? (b.after !== 'remove' && !noRemainArt) : false;
    const fuelOf = b => { const F = b && b.fuel; if (!F) return { item: 0, cap: 0, sec: 30 }; const ix = ITEM_NAMES.indexOf(F.item || 'Wood'); if (ix < 0 || ix > 7) { MASK_PROBLEMS.push(name + ' burns "' + (F.item || 'Wood') + '" but no material gives that item'); return { item: 0, cap: 0, sec: 30 }; } return { item: ix, cap: clamp(F.capacity | 0 || 10, 1, 255), sec: clamp(Math.round(F.seconds || 30), 1, 65000) }; };
    const costArr = new Array(8).fill(0); if (b) for (const [n, k] of parseCost(b.cost)) { const ix = ITEM_NAMES.indexOf(n); if (ix >= 0 && ix < 8) costArr[ix] = k; }
    const e = { health: healthOf(b), castle: (b && b.castle ? (b.castle === 'blue' ? 2 : 1) : 0) | (b && b.slope ? 4 : 0) | (b && b.cliff ? 8 : 0) | (b && b.tower ? 16 : 0) | (b && b.boat ? 32 : 0) | (b && b.water ? 64 : 0) | (b && !b.isMaterial && !b.cliff && !b.slope ? 128 : 0),
      towerRange: b && b.tower ? clamp(Math.round((b.towerRange || 7) * TS), 1, 65000) : 0, towerDmg: b && b.tower ? clamp((b.towerDamage === undefined ? 8 : b.towerDamage) | 0, 0, 65000) : 0, towerCd: b && b.tower ? clamp(Math.round((b.towerCooldown || 1.2) * 1000), 100, 65000) : 0, towerSpeed: b && b.tower ? clamp((b.towerSpeed || 600) | 0, 100, 3000) : 0, towerCls: b && b.tower ? towerArrowClass(b) : 0, cost: costArr, w, h, hp, yield: b && b.yield ? clamp(b.yield | 0, 0, 255) : 0, item: Math.max(0, ITEM_NAMES.indexOf((b && b.item) || 'Wood')) & 7, remain,
      stumpHp: b ? clamp(b.stumpHp === true ? hp : (b.stumpHp | 0), 0, 255) : 0, stumpYield: b && b.stumpYield ? clamp(b.stumpYield | 0, 0, 255) : 0, becomes, tool: b && b.tool && TOOL_NUM[b.tool] !== undefined ? TOOL_NUM[b.tool] : 0,
      wallFace: b && b.wall ? 1 : 0, lamp: b && b.light > 0 ? 1 : 0, fuelItem: fuelOf(b).item, fuelCap: fuelOf(b).cap, fuelSec: fuelOf(b).sec,
      regrowSec: b && b.respawn ? clamp(b.respawn.seconds | 0, 0, 65000) : 0, regrowBiomes: b && b.respawn ? biomeMask(b.respawn.biomes) : 255,
      mask: b ? maskOf(b.blocks, w, h, name + ' blocks') : zero(), stump: b ? maskOf(sb, w, h, name + ' stumpBlocks') : zero(),
      imask: b ? maskOf(b.interact === undefined ? b.blocks : b.interact, w, h, name + ' interact') : zero(), istump: b ? maskOf(si, w, h, name + ' stumpInteract') : zero() };
    t.push(e);
    if (b) { b._fuelOk = e.fuelCap > 0; b._mask = e.mask; b._stump = e.stump; b._imask = e.imask; b._istump = e.istump; b._remain = remain; }
  }
  while (t.length) { const l = t[t.length - 1]; if (l.w === 1 && l.h === 1 && !l.hp && !l.yield && !l.stumpHp && !l.stumpYield && !l.becomes && !l.item && !l.health && !l.castle && !l.towerRange && !l.fuelCap && !l.wallFace && !l.lamp && !l.cost.some(v => v) && l.remain === false && !l.mask[0] && !l.stump[0] && !l.imask[0] && !l.istump[0]) t.pop(); else break; }
  return t;
};
function towerArrowClass(b) {                                           // which character's arrow picture a tower's arrows use: the one named in towerArrow, else the first archer
  let i = b.towerArrow ? CFG.characters.findIndex(ch => ch.name === b.towerArrow) : -1;
  if (i < 0) i = CFG.characters.findIndex(ch => ch.attack && ch.attack.kind === 'arrow'); return Math.max(0, i);
}
const TOOL_BITS = { axe: 1, pickaxe: 2, knife: 4, net: 16, hands: 32 };
const TOOL_NUM = { axe: 0, pickaxe: 1, knife: 2, net: 3, hands: 4 };                 // the tool numbers the server knows (what a material / an animal is harvested with)
const ATK_KINDS = { melee: 1, arrow: 2, heal: 3 };
const XP_KEYS = ['chop', 'chopDone', 'pick', 'pickDone', 'knife', 'knifeKill', 'hit', 'kill', 'killAnimal', 'heal'];      // the order the server knows
const xpTable = () => { const x = CFG.xp, l = x.perLevel || {}, k1000 = v => clamp(Math.round((v || 0) * 1000), 0, 65000); return { first: clamp(x.first | 0 || 50, 1, 65000), growth: clamp(Math.round((x.growth || 1.4) * 100), 100, 65000), maxLevel: clamp(x.maxLevel | 0 || 30, 1, 255), perHp: k1000(l.hp), perDmg: k1000(l.damage), perSpeed: k1000(l.speed), perHeal: k1000(l.heal) }; };
const lvMul = (key, level) => 1 + ((CFG.xp.perLevel || {})[key] || 0) * ((level || 1) - 1);
const charTable = () => CFG.characters.map((ch, ci) => {
  const a = ch.attack || null, ms = v => clamp(Math.round((v || 0) * 1000), 0, 65000), tiles = v => clamp(Math.round((v || 0) * TS), 0, 65000);
  const tools = Array.isArray(ch.tools) ? ch.tools : (ch.canChop === false ? [] : ['axe', 'pickaxe', 'knife']);
  return { bw: clamp((ch.body && ch.body[0]) | 0 || 24, 4, 60), bh: clamp((ch.body && ch.body[1]) | 0 || 24, 4, 60), speed: clamp(ch.speed | 0 || 200, 20, 800),
    tools: tools.reduce((m, t) => m | (TOOL_BITS[t] || 0), 0) | (ch.sail && ci > 0 ? 8 : 0), hp: clamp(ch.hp | 0 || 100, 1, 65000),
    atk: a ? (ATK_KINDS[a.kind] || 0) : 0, range: a ? tiles(a.range) : 0, dmg: a ? clamp(a.damage | 0, 0, 65000) : 0, cd: a ? ms(a.cooldown || 0.8) : 800, windup: a ? ms(a.windup === undefined ? 0.25 : a.windup) : 250,
    pdmg: a && a.power ? clamp(a.power.damage | 0, 0, 65000) : 0, powerEvery: a && a.power ? clamp(a.power.every === undefined ? 3 : a.power.every | 0, 0, 255) : 0, pcd: a && a.power ? ms(a.power.cooldown || 2) : 2000, aspeed: a ? clamp(a.speed | 0 || 600, 50, 3000) : 600, aradius: 14,
    hunger: clamp(Math.round((ch.hunger || 0) * 100), 0, 65000), starve: clamp(Math.round((ch.starve === undefined ? 1 : ch.starve) * 100), 0, 65000),
    food: ch.food && ITEM_NAMES.indexOf(ch.food) >= 0 ? ITEM_NAMES.indexOf(ch.food) : 255,           // what this character eats (255 = the game's food)
    xpGain: XP_KEYS.map(k => clamp(Math.round((((ch.xp && ch.xp[k] !== undefined) ? ch.xp[k] : (CFG.xp.gain || {})[k]) || 0) * 10), 0, 65000)) };
});
// 'Grass' or ['Grass', 'Sand'] -> the bits the server uses (bit n = biome number n+1 of the BIOMES list). Nothing given = any biome.
const biomeMask = names => { const list = typeof names === 'string' ? [names] : (Array.isArray(names) ? names : []); if (!list.length) return 255; let m = 0; for (const n of list) { const i = CFG.biomes.findIndex(b => b.name === n); if (i >= 0 && i < 8) m |= 1 << i; else MASK_PROBLEMS.push('biome ' + n + ' does not exist'); } return m || 255; };
const creatureTable = () => CFG.creatures.map(cr => ({ hp: clamp(cr.hp | 0 || 3, 1, 255), speed: clamp(cr.speed | 0 || 50, 10, 400), item: Math.max(0, ITEM_NAMES.indexOf(cr.item || FOODNAME)) & 7, yield: clamp(cr.yield | 0, 0, 255),
  bw: clamp((cr.body && cr.body[0]) | 0 || 24, 4, 60), bh: clamp((cr.body && cr.body[1]) | 0 || 24, 4, 60), max: clamp(cr.max | 0 || 8, 1, 50), births: clamp(cr.perDay | 0, 0, 20), respawn: clamp(cr.respawn === undefined ? (cr.perDay ? 0 : 30) : cr.respawn | 0, 0, 65000),
  radius: clamp(cr.radius | 0 || 3, 1, 12), herd: clamp(cr.herd | 0 || 10, 1, 60), biomes: cr.biomes && cr.biomes.length ? biomeMask(cr.biomes) : 0,
  scale0: clamp(Math.round(((cr.scale && cr.scale[0]) || 1) * 100), 10, 255), scale1: clamp(Math.round(((cr.scale && cr.scale[1]) || (cr.scale && cr.scale[0]) || 1) * 100), 10, 255), growth: clamp(Math.round((cr.growth || 0) * 10000), 0, 65000), foodRate: clamp(Math.round((cr.foodPerSec || 0) * 100), 0, 65000),
  litter: clamp(cr.litter | 0, 0, 10), herdSize: clamp(cr.herdSize | 0 || 4, 1, 100), birthEvery: clamp(cr.birthEvery | 0, 0, 65000),
  arrowOnly: cr.harvest === 'arrow' ? 1 : 0, harvestTool: cr.harvest && TOOL_NUM[cr.harvest] !== undefined ? TOOL_NUM[cr.harvest] : 2, flying: cr.flying ? 1 : 0, hostile: cr.hostile ? 1 : 0, sight: clamp(Math.round((cr.sight || 5) * TS), 32, 65000), reach: clamp(Math.round((cr.reach || 0.9) * TS), 16, 65000), dmg: clamp((cr.damage === undefined ? 6 : cr.damage) | 0, 0, 65000),
  cd: clamp(Math.round((cr.biteEvery || 1) * 1000), 100, 65000), chase: clamp(cr.chaseSpeed ? cr.chaseSpeed | 0 : Math.round(clamp(cr.speed | 0 || 50, 10, 400) * 1.6), 0, 1000), leash: clamp(cr.leash | 0 || 12, 2, 60) }));
const myClass = () => { const m = me(); return CFG.characters[Math.min((m && m.cls) || 0, CFG.characters.length - 1)]; };
const send = ab => { if (ws && ws.readyState === 1) ws.send(ab); };

function handle(m) {
  switch (m.t) {
    case 'welcome':
      S.tilesGot = 0; S.mapReady = false; S.myTeam = myTeam;
      S.myId = m.id; S.w = m.w; S.h = m.h; S.minutes = m.minutes; S.joined = true;
      S.names = new Map(); S.anyLevel = false; S.real = !!m.real; S.visP = m.visP || 9; S.visB = m.visB || 7; S.known = new Uint8Array(m.w * m.h); if (!S.real) S.known.fill(1);
      S.items.fill(0); S.xp = null; S.creatures.clear(); S.arrows = []; S.fx.length = 0; S.effects.length = 0; S.tiles = new Uint8Array(m.w * m.h); S.cols = new Uint8Array(m.w * m.h); S.fadeSet = new Set(); S.objGrid = new Uint32Array(m.w * m.h); S.objs.clear(); S.players.clear();
      $('notice').style.display = 'none'; $('status').textContent = 'Loading the map...';                 // the first screen stays until the whole map is here
      if (TYPE_PROBLEMS.length || MASK_PROBLEMS.length || ART_PROBLEMS.length) notice('SETTINGS PROBLEM: ' + [...TYPE_PROBLEMS, ...MASK_PROBLEMS, ...ART_PROBLEMS].join('; '), 0);
      for (const id of ['mapbtn', 'zoomin', 'zoomout']) $(id).style.display = 'flex';
      $('palette').style.display = 'flex'; menuButtons.length = 0; buildPalette();                       // REAL mode: only the Building tab
      break;
    case 'span': if (m.y < S.h && m.y * S.w + m.x + m.n <= S.w * S.h) { S.tiles.set(m.data, m.y * S.w + m.x); S.cols.set(m.cols, m.y * S.w + m.x); if (S.real) S.known.fill(1, m.y * S.w + m.x, m.y * S.w + m.x + m.n); }
      if (S.real && m.n === 0 && !S.mapReady) { S.mapReady = true; setTimeout(() => { $('join').style.display = 'none'; }, 350); break; }       // REAL mode: an empty span ends the map
      if (!S.anyLevel) for (let i = 0; i < m.data.length; i++) if (m.data[i] > 15) { S.anyLevel = true; break; }
      S.tilesGot += m.n; LOAD.paintMap && LOAD.paintMap(S.tilesGot / (S.w * S.h));
      if (S.tilesGot >= S.w * S.h && !S.mapReady) { S.mapReady = true; setTimeout(() => { $('join').style.display = 'none'; }, 350); }       // the objects follow the map in the same burst
      break;      // may be many rows at once
    case 'snapshot': {
      S.minutes = m.minutes;
      const seen = new Set();
      for (const p of m.players) {
        seen.add(p.id);
        let o = S.players.get(p.id);
        if (!o) { o = { id: p.id, name: S.names.get(p.id) || '?', rx: p.x, ry: p.y, animT: 0, anim: p.anim, cls: p.cls }; S.players.set(p.id, o); }
        o.team = p.team; if (p.id === S.myId) S.myTeam = p.team;
        if (o.cls !== p.cls) { const was = o.cls; o.cls = p.cls; if (was !== undefined) AUD.cls(p); if (p.id === S.myId && was !== undefined) { notice('You are now a ' + (CFG.characters[p.cls] ? CFG.characters[p.cls].name : 'character'), 2500); } }
        if (o.anim !== p.anim) { o.animT = 0; o.anim = p.anim; }
        if (o.hp !== undefined && p.hp < o.hp) { o.hurtAt = now; AUD.hurt(o, false); }
        o.x = p.x; o.y = p.y; o.left = p.left; o.hp = p.hp; o.level = p.level; o.fl = p.fl; o.starving = p.starving;
      }
      for (const id of [...S.players.keys()]) if (!seen.has(id)) S.players.delete(id);
      const seenC = new Set();
      for (const cr of m.creatures) {
        seenC.add(cr.id); let o = S.creatures.get(cr.id);
        if (!o) { o = { id: cr.id, type: cr.type, rx: cr.x, ry: cr.y, animT: 0, anim: cr.anim }; S.creatures.set(cr.id, o); }
        if (o.anim !== cr.anim) { o.animT = 0; o.anim = cr.anim; }
        if (o.hp !== undefined && cr.hp < o.hp) { o.hurtAt = now; AUD.hurt(o, true); }
        o.x = cr.x; o.y = cr.y; o.left = cr.left; o.hp = cr.hp; o.type = cr.type; o.scale = cr.scale;
      }
      for (const id of [...S.creatures.keys()]) if (!seenC.has(id)) { AUD.gone(S.creatures.get(id)); S.creatures.delete(id); }
      S.arrows = m.arrows;
      break;
    }
    case 'fx': if (m.kind === 1) S.effects.push({ x: m.x, y: m.y, cls: m.cls, t: now });
      S.fx.push({ x: m.x, y: m.y, text: m.kind === 2 ? 'LEVEL ' + m.amount + '!' : (m.kind === 1 ? '+' : '-') + m.amount, color: m.kind === 2 ? '#ffd23c' : m.kind === 1 ? '#7dff8a' : '#ff6a6a', t: now }); break;
    case 'xp': if (S.xp && m.level > S.xp.level) notice('Level ' + m.level + '!  Every character is stronger now', 3000); S.xp = m; break;
    case 'objState': { const o = S.objs.get(m.id); if (o) { AUD.objState(o, m); if (m.state === 1 || m.hp < o.hp) o.hitAt = now; o.state = m.state; o.hp = m.hp; o.bhp = m.bhp; o.fuel = m.fuel; o.fuelT = now; } break; }
    case 'items': S.items = m.items; if (openMenu >= 0) { const om = openMenu; openMenu = -1; showMenu(om); } break;       // the menu shows what you can afford

    case 'objAdd': if (inMap(m.x, m.y) && inMap(m.x + m.w - 1, m.y + m.h - 1)) { m.fuelT = now; S.objs.set(m.id, m); AUD.objAdd(m); for (let y = m.y; y < m.y + m.h; y++) for (let x = m.x; x < m.x + m.w; x++) S.objGrid[y * S.w + x] = m.id; } break;
    case 'objRemove': { const o = S.objs.get(m.id); if (o) { AUD.objRemove(o); for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) if (S.objGrid[y * S.w + x] === m.id) S.objGrid[y * S.w + x] = 0; S.objs.delete(m.id); } break; }
    case 'playerInfo': { S.names.set(m.id, m.name); const o = S.players.get(m.id); if (o) o.name = m.name; else S.players.set(m.id, { id: m.id, name: m.name, rx: 0, ry: 0, x: 0, y: 0, animT: 0, anim: 0, pendingName: m.name }); break; }
    case 'playerLeave': S.players.delete(m.id); break;
    case 'notice': if (m.code === 90) clearTimeout(saveTimer); if (NOTICES[m.code]) notice(NOTICES[m.code], m.code === 90 ? 2500 : undefined); break;
  }
}

// ---- building ------------------------------------------------------------------------------
const affordable = t => !t.cost || t.cost.every(([n, k]) => (S.items[ITEM_NAMES.indexOf(n)] || 0) >= k);       // enough materials for this building?
function footprint(t, tx, ty) {              // the tiles a building tool would cover with the cursor on (tx, ty): the cursor is in the middle
  const [fw, fh] = t.fp || [1, 1]; return { ax: tx - Math.floor((fw - 1) / 2), ay: ty - Math.floor((fh - 1) / 2), fw, fh };
}
function canApply(t, tx, ty) {
  if (t.kind === 'tile') return inMap(tx, ty) && tileVal(tx, ty) !== t.val;
  if (t.kind === 'level') return isLand(tx, ty);
  if (t.kind === 'remove') return !!objAtTile(tx, ty);
  if (t.kind === 'spawn') return isLand(tx, ty);
  if (t.kind === 'delcreature') return true;
  if (t.kind !== 'obj') return false;
  if (!affordable(t)) return false;
  const { ax, ay, fw, fh } = footprint(t, tx, ty);
  if (S.real) for (let y = ay; y < ay + fh; y++) for (let x = ax; x < ax + fw; x++) if (!inMap(x, y) || !S.known[y * S.w + x]) return false;      // REAL mode: only on ground your team has seen
  const tb = BUILDING[t.type];
  if (tb && tb.water) {                                                       // a fish: only on free water tiles
    for (let y = ay; y < ay + fh; y++) for (let x = ax; x < ax + fw; x++) if (!inMap(x, y) || isLand(x, y) || objAtTile(x, y)) return false;
    return true;
  }
  if (tb && tb.boat) {                                                        // a boat dock: on land, with water right next to it
    let water = false;
    for (let y = ay - 1; y <= ay + fh; y++) for (let x = ax - 1; x <= ax + fw; x++) if (inMap(x, y) && !isLand(x, y)) water = true;
    if (!water) return false;
  }
  if (tb && tb.cliff) return false;                                          // the cliff entry is only settings: the ground is raised with the Cliff tools
  for (let y = ay; y < ay + fh; y++) for (let x = ax; x < ax + fw; x++) {
    if (!isLand(x, y) || objAtTile(x, y) || hasHoleC(x, y) !== hasHoleC(ax, ay)) return false;      // all of it in a tunnel, or none of it
    if (S.tunnelF >= 0 && (hasHoleC(x, y) ? 0 : lvl(x, y)) !== S.tunnelF) return false;               // in a tunnel: only on your own ground
    if (hasHoleC(x, y)) { if (!floorOkC(x, y, 0) || (tb && tb.slope)) return false; }          // anything can be built on the floor of a tunnel (not a slope)
    else if (!(tb && tb.slope) && lvl(x, y) !== lvl(ax, ay)) return false;          // a building stands on ONE level
  }
  if (tb && tb.slope) { let joins = false; for (let y = ay; y < ay + fh; y++) for (let x = ax; x < ax + fw; x++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (isLand(x + dx, y + dy) && Math.abs(lvl(x + dx, y + dy) - lvl(x, y)) === 1) joins = true; if (!joins) return false; }      // a slope: where the ground changes one level
  return true;
}
function apply(t, tx, ty) {
  if (!canApply(t, tx, ty)) { if (t.kind === 'obj' && !affordable(t)) notice('Needs ' + costText(t.cost), 1200); return; }
  if (t.kind === 'tile' || t.kind === 'level') send(P.encode.tiles(tx, ty, tx, ty, t.val));
  else if (t.kind === 'spawn') send(P.encode.spawn(t.cidx, tx, ty));
  else if (t.kind === 'obj') {
    const f = footprint(t, tx, ty);
    if (drag && drag.sent && drag.sent.some(r => f.ax < r.ax + r.fw && r.ax < f.ax + f.fw && f.ay < r.ay + r.fh && r.ay < f.ay + f.fh)) return;   // already placed by this drag (server answer not here yet)
    if (drag && drag.sent) drag.sent.push(f);
    send(P.encode.place(t.type, f.ax, f.ay));
  } else send(P.encode.remove(tx, ty));
}
function quickErase(tx, ty) {
  if (tool.kind === 'level' || (tool.menu && tool.menu.name === 'Cliff')) { if (objAtTile(tx, ty)) send(P.encode.remove(tx, ty)); else send(P.encode.tiles(tx, ty, tx, ty, 33)); return; }       // right button with a Cliff tool: one level lower
  if (S.real && !objAtTile(tx, ty)) return;          // right mouse button: remove the object, or else the grass
  if (objAtTile(tx, ty)) send(P.encode.remove(tx, ty)); else if (isLand(tx, ty)) send(P.encode.tiles(tx, ty, tx, ty, 0));
}
function rectOf(d) {
  const x0 = Math.min(d.start[0], d.end[0]), y0 = Math.min(d.start[1], d.end[1]), lim = tool.kind === 'delcreature' ? 100 : MAX_RECT;
  return [x0, y0, Math.min(Math.max(d.start[0], d.end[0]), x0 + lim - 1), Math.min(Math.max(d.start[1], d.end[1]), y0 + lim - 1)];
}
function removeCreaturesIn(x0, y0, x1, y1) {                                 // every animal standing in the rectangle (the ones the server shows you), a few at a time so the server's flood guard is not hit
  const ids = []; for (const c of S.creatures.values()) { const tx = Math.floor(c.rx / TS), ty = Math.floor(c.ry / TS); if (tx >= x0 && tx <= x1 && ty >= y0 && ty <= y1) ids.push(c.id); }
  if (!ids.length) { notice('No animal in that rectangle', 1500); return; }
  let i = 0; const step = () => { for (let n = 0; n < 40 && i < ids.length; n++) send(P.encode.removeCreature(ids[i++])); if (i < ids.length) setTimeout(step, 200); }; step();
  notice('Removing ' + ids.length + ' animals', 2000);
}
function selectTool(id) {
  tool = TOOLS.find(t => t.id === id) || WALK; if (S.real && tool.menu && tool.menu.name !== 'Building') tool = WALK; drag = null; showMenu(-1);
  refreshBar();
}
// A small picture of a building (the first picture of its sheet, stretched over its footprint like in the game / the editor)
function previewOf(bd) {
  if (!bd) return '';
  if (bd._prev) return bd._prev;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const [fw, fh] = fpOf(bd), mx = Math.max(fw, fh), dw = 60 * fw / mx, dh = 60 * fh / mx, P_ = bd.sprite;
  if (P_ && bd._img) { const n = P_.frames || 1, fr = P_.frame || [bd._img.width / n, bd._img.height]; g.drawImage(bd._img, 0, (P_.row || 0) * fr[1], fr[0], fr[1], (64 - dw) / 2, (64 - dh) / 2, dw, dh); }
  else { g.fillStyle = bd.color || '#888'; g.fillRect((64 - dw) / 2 + 4, (64 - dh) / 2 + 4, dw - 8, dh - 8); g.strokeStyle = '#fff6'; g.strokeRect((64 - dw) / 2 + 4, (64 - dh) / 2 + 4, dw - 8, dh - 8); }
  const url = cv.toDataURL(); if (!P_ || bd._img) bd._prev = url; return url;
}
function showMenu(i) {
  openMenu = i === openMenu ? -1 : i;
  const m = $('menu'); m.innerHTML = '';
  if (openMenu < 0) { m.style.display = 'none'; refreshBar(); return; }
  const cards = MENUS[openMenu].name === 'Building'; m.classList.toggle('cards', cards);
  for (const t of MENUS[openMenu].tools) {
    const b = document.createElement('button');
    if (cards && t.kind === 'obj') {                                                  // Building tab: a card with a picture, the name and the recipe
      const bd = BUILDING[t.type], hpv = bd ? healthOf(bd) : 0;
      const recipe = t.cost && t.cost.length ? t.cost.map(([n, k]) => { const have = S.items[ITEM_NAMES.indexOf(n)] || 0; return '<span class="rc' + (have < k ? ' no' : '') + '">' + (ITEM_ICON[n] ? iconTag(n, 18) : n + ' ') + k + '</span>'; }).join('') : '<span class="rc free">Free</span>';
      b.className = 'card'; b.innerHTML = '<img class="pv" src="' + previewOf(bd) + '"><span class="nm">' + t.name + '</span><span class="rcs">' + recipe + '</span>' + (hpv > 0 ? '<span class="hp">\u2665 ' + hpv + '</span>' : '');
      b.title = t.name + (t.cost && t.cost.length ? ' - needs ' + costText(t.cost) : ' - free') + (hpv > 0 ? ' - health ' + hpv : '');
    } else {
      const sub = [t.cost && t.cost.length ? costHtml(t.cost) : '', t.key].filter(Boolean).join(' \u00B7 ');
      b.innerHTML = t.name + (sub ? '<small>' + sub + '</small>' : ''); if (cards) b.className = 'card rem';
    }
    if (t === tool) b.classList.add('on'); if (!affordable(t)) b.style.opacity = '0.5';
    if (t.color) b.style.borderColor = 'rgb(' + t.color + ')';
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); selectTool(t.id); });
    m.appendChild(b);
  }
  m.style.bottom = ($('palette').offsetHeight + 16) + 'px'; m.style.display = 'flex'; refreshBar();      // sits right above the bar, however many rows the bar has
}
function refreshBar() {
  menuButtons.forEach(([m, b, i]) => { b.classList.toggle('on', tool.menu === m || openMenu === i); b.innerHTML = m.name + ' \u25B4<small>' + (tool.menu === m ? tool.name : '') + '</small>'; });
  if (walkButton) walkButton.classList.toggle('on', tool === WALK);
  if (rectButton) { rectButton.style.display = tool.kind === 'tile' || tool.kind === 'level' || tool.kind === 'delcreature' ? 'block' : 'none'; rectButton.classList.toggle('on', rectMode); }
}
let walkButton = null;
let saveTimer = 0;
function buildPalette() {
  const p = $('palette'); p.innerHTML = '';
  walkButton = document.createElement('button'); walkButton.innerHTML = 'Walk<small>0</small>';
  walkButton.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); selectTool('walk'); });
  p.appendChild(walkButton);
  MENUS.forEach((m, i) => {
    if (S.real && m.name !== 'Building') return;                                      // REAL mode: only the Building tab
    const b = document.createElement('button');
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); showMenu(i); });
    p.appendChild(b); menuButtons.push([m, b, i]);
  });
  if (!S.real && !DEMO) {                                                               // God mode: write everything to the disk now (the server also saves by itself every 15 s)
    const sb = document.createElement('button'); sb.innerHTML = 'Save map<small>now</small>'; sb.title = 'Writes the map, the animals and the grass regrowth to the disk now';
    sb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); send(new Uint8Array([200])); notice('Saving...', 3000); clearTimeout(saveTimer); saveTimer = setTimeout(() => notice('The server did not answer: it needs the new main.cpp for this button', 5000), 3500); });
    p.appendChild(sb);
  }
  rectButton = document.createElement('button'); rectButton.innerHTML = 'Rectangle<small>Shift</small>'; rectButton.style.display = 'none';
  rectButton.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); rectMode = !rectMode; refreshBar(); });
  p.appendChild(rectButton);
  selectTool('walk');
}

// ---- input ---------------------------------------------------------------------------------
window.addEventListener('keydown', e => {
  if (!S.joined || e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'shift') shiftDown = true;
  else if (k === 'escape') selectTool('walk');
  else if (k === 'm') toggleMap();
  else if (k === '+' || k === '=') zoomUser = clamp(zoomUser * 1.2, 0.4, 2.5);
  else if (k === '-') zoomUser = clamp(zoomUser / 1.2, 0.4, 2.5);
  else if (TOOLS.some(t => t.key === k)) selectTool(TOOLS.find(t => t.key === k).id);
});
window.addEventListener('keyup', e => { if (e.key.toLowerCase() === 'shift') shiftDown = false; });

const W = () => innerWidth, H = () => innerHeight;
const scale = () => clamp(H() / 620, 0.55, 1.5) * zoomUser;
const camPos = () => { const m = me(); return m ? [m.rx, m.ry - zpxOf(m)] : [S.w * TS / 2, S.h * TS / 2]; };
function screenToWorld(sx, sy) { const [cx, cy] = camPos(), s = scale(); return [(sx - W() / 2) / s + cx, (sy - H() / 2) / s + cy]; }
const tileAt = (sx, sy) => pickAt(sx, sy);
function pickAt(sx, sy) {                // what is under the cursor: a face of a block (r.face = its level), or the floor of a tile (r.fl = the floor: the ground, a tunnel floor, the top of a block). Front to back, like it is drawn.
  const [wx, wy] = screenToWorld(sx, sy), tx = Math.floor(wx / TS), lh = LH(), base = Math.floor(wy / TS), fade = S.fadeSet;
  if (S.doors) for (const d of S.doors) {                                                         // the doorway of a tunnel that comes out at the side: a click on it walks into the tunnel
    const x0 = d.dx < 0 ? d.tx * TS - TS * 0.5 : (d.tx + 1) * TS;
    if (wx >= x0 && wx < x0 + TS * 0.5 && wy >= d.ty * TS && wy < d.ty * TS + TS * 0.95) { const r = [d.tx, d.ty]; r.fl = 0; return r; }
  }
  if (S.anyLevel && S.netSet && S.netSet.size) {                                                  // the side walls of the tunnel you are in
    const ty = base;
    if (inMap(tx, ty) && S.netSet.has(ty * S.w + tx)) {
      const lx = wx - tx * TS, ly = wy - ty * TS;
      if (ly < WALL_BAND && solidC(tx, ty - 1, 1) && canDigC(tx, ty - 1)) { const r = [tx, ty - 1]; r.face = 1; r.dir = 0; r.band = 3; r.fl = 0; return r; }        // straight ahead
      if (solidC(tx, ty + 1, 1) || S.netSet.has((ty + 1) * S.w + tx)) {                                                                                         // left / right: not at the mouth (the first cell); from the second cell on
        if (lx < WALL_BAND && solidC(tx - 1, ty, 1) && canDigC(tx - 1, ty)) { const r = [tx - 1, ty]; r.face = 1; r.dir = 1; r.fl = 0; return r; }
        if (lx > TS - WALL_BAND && solidC(tx + 1, ty, 1) && canDigC(tx + 1, ty)) { const r = [tx + 1, ty]; r.face = 1; r.dir = 2; r.fl = 0; return r; }
      }
    }
  }
  if (S.anyLevel && inMap(tx, base)) for (let ty = Math.min(S.h - 1, base + Math.ceil(8 * lh / TS) + 1); ty >= base; ty--) {
    if (!inMap(tx, ty)) continue; const m = colAt(tx, ty), faded = fade && fade.has(ty * S.w + tx);
    const above = S.tunnelF >= 0 && lvl(tx, ty) > S.tunnelF && !(S.netSet && S.netSet.has(ty * S.w + tx));          // in a tunnel: a column higher than your floor cannot be clicked at all
    if (m && !faded && !above) for (let j = 8; j >= 1; j--) if (((m >> (j - 1)) & 1) && !solidC(tx, ty + 1, j)) { const y1 = (ty + 1) * TS - (j - 1) * lh, y0 = y1 - lh; if (wy >= y0 && wy < y1) { const r = [tx, ty]; r.face = j; r.fl = j - 1; return r; } }
    for (let f = 8; f >= 0; f--) {
      if (Math.floor((wy + f * lh) / TS) !== ty || !floorOkC(tx, ty, f)) continue;
      if ((faded && f > 0) || (S.tunnelF >= 0 && f > S.tunnelF)) continue;                       // a faded roof cannot be clicked: the click goes through to the floor inside
      const r = [tx, ty]; r.fl = f; return r;
    }
  }
  const r = [tx, base]; r.fl = S.tunnelF >= 0 ? Math.min(lvl(tx, base), S.tunnelF) : lvl(tx, base); return r;
}

// Playing: left click on the ground = walk there, left click on a tree = walk to it and chop it. Building tools: click / drag to build.
// What you can click: the TRUNK tiles of a material (to chop it) or of a building that turns you into another character (becomes).
// Trunk = the tiles marked in blocks (in stumpBlocks once a tree is a stump); the rest of the footprint (leaves, roof overhang) is just ground and walking.
// Without marks every tile of the object can be clicked.
function interactAt(tx, ty) {
  const o = objAtTile(tx, ty), bd = o && BUILDING[o.type]; if (!bd) return null;
  if (S.tunnelF >= 0 && objZ(o) > S.tunnelF) return null;                                            // in a tunnel: what stands on a higher level cannot be clicked
  let kind = null;
  if (bd.isMaterial) { if (bd.hp > 0 && !(o.state === 2 && !(o.hp > 0))) kind = 'chop'; }        // a stump only while it has hit points
  else if (bd.victory) { const cT = bd.castle === 'red' ? 1 : bd.castle === 'blue' ? 2 : 0; kind = ((o.team && o.team === S.myTeam) || cT === S.myTeam) ? null : 'use'; }          // the victory building of the other team (or of nobody): your own does not count
  else if (bd.becomes || bd._fuelOk) kind = (bd.becomes && o.team && o.team !== S.myTeam) ? null : 'use';          // the other team's barracks does not serve you (a fire can be fed by anybody)
  if (!kind) return null;
  const m = o.state === 2 ? bd._istump : bd._imask, [fw, fh] = fpOf(bd), dx = tx - o.x, dy = ty - o.y;
  if (!m || !m.some(v => v)) return { o, kind };
  return dx < fw && dy < fh && m[dy * fw + dx] ? { o, kind } : null;
}
// A click on a character or an animal (not on a tree / building) becomes an order: attack, shoot, heal or use the knife - the server walks you into range.
function entityAt(wx, wy, onlyAnimals) {
  const mine = myClass(), canSelf = !!(mine && mine.attack && mine.attack.kind === 'heal'); let best = null, bd = 1e9;
  const inside = (cfg, x, y, sc = 1) => {                                  // the picture is scaled about the feet (animals grow), so the click box is too
    const sp = cfg.sprite || {}, [ew, eh] = fpOf(cfg); let l, r, t, b;
    if (sp.size) { const hs = sp.size * 0.35 * sc; l = x - hs; r = x + hs; t = y + (-sp.size * 0.5 + (sp.offsetY || 0)) * sc; b = y + 24 * sc; }
    else { l = x - ew * TS * 0.4 * sc; r = x + ew * TS * 0.4 * sc; t = y + (TS / 2 - eh * TS) * sc; b = y + TS / 2 * sc; }
    l = Math.min(l, x - 22); r = Math.max(r, x + 22); t = Math.min(t, y - 40); b = Math.max(b, y + 12);          // never smaller than a fingertip: a baby animal is still easy to click
    return wx >= l && wx <= r && wy >= t && wy <= b;
  };

  for (const p of S.players.values()) {
    if (onlyAnimals || (p.id === S.myId && !canSelf) || p.pendingName) continue;
    const ch = CFG.characters[Math.min(p.cls || 0, CFG.characters.length - 1)];
    const zp = zpxOf(p); if (!(S.tunnelF >= 0 && zp / LH() > S.tunnelF + 0.01) && inside(ch, p.rx, p.ry - zp)) { const d = Math.abs(wy - (p.ry - zp)); if (d < bd) { bd = d; best = { kind: 0, id: p.id, x: p.rx, y: p.ry - zp }; } }
  }
  for (const c of S.creatures.values()) {
    const cfg = CFG.creatures[c.type]; if (!cfg) continue;
    const bird = cfg.flying || cfg.harvest === 'arrow', lift = cfg.flying ? (cfg.flyHeight === undefined ? 44 : cfg.flyHeight | 0) : 0;
    if (bird && !(mine && mine.attack && mine.attack.kind === 'arrow')) continue;                  // a bird can only be touched by an archer: for everybody else the click goes through
    const zc = zpxOf(c); if (!(S.tunnelF >= 0 && zc / LH() > S.tunnelF + 0.01) && inside(cfg, c.rx, c.ry - lift - zc, c.scale || 1)) { const d = Math.abs(wy - (c.ry - zc)); if (d < bd) { bd = d; best = { kind: 1, id: c.id, x: c.rx, y: c.ry - zc }; } }
  }
  return best;
}
function enemyBuildingAt(tx, ty) {          // a building of the other team (or nobody's) that my character can attack: a click on its marked tiles
  const o = objAtTile(tx, ty), bd = o && BUILDING[o.type], at = myClass() && myClass().attack;
  if (o && S.tunnelF >= 0 && objZ(o) > S.tunnelF) return null;
  if (!bd || bd.isMaterial || bd.castle || !healthOf(bd) || !at || (at.kind !== 'melee' && at.kind !== 'arrow') || o.team === S.myTeam) return null;
  const m = bd._imask, [fw, fh] = fpOf(bd); if (m && m.some(v => v) && !m[(ty - o.y) * fw + (tx - o.x)]) return null;
  return o;
}
function sendTarget(ent) {
  S.victoryObj = 0;
  send(P.encode.target(ent.kind, ent.id, false)); S.marker = { x: ent.x, y: ent.y, t: now, atk: true };
}
function walkClick(t, first) {
  if (S.tunnelF >= 0 && !t.face && lvl(t[0], t[1]) > S.tunnelF && !(S.netSet && S.netSet.has(t[1] * S.w + t[0]))) return false;          // in a tunnel: what is higher cannot be clicked
  if (t.face) {                                                                                  // the face of a block: mined from the ground in front of it
    if (first && t.face === 1 && ((t.dir || t.band) ? canDigC(t[0], t[1]) : canDigFace(t[0], t[1]))) { send(P.encode.work(t[0], t[1], t.face | ((t.dir || 0) << 4))); S.marker = { x: (t[0] + 0.5) * TS, y: (t[1] + (t.dir || t.band ? 0.5 : 1.2)) * TS, t: now, chop: true }; }
    return false;
  }
  const hit = interactAt(t[0], t[1]);
  if (hit) { if (first) { const o = hit.o; send(hit.kind === 'chop' ? P.encode.work(hit.tx === undefined ? t[0] : hit.tx, hit.ty === undefined ? t[1] : hit.ty) : P.encode.use(t[0], t[1])); S.marker = { x: (o.x + o.w / 2) * TS, y: (o.y + o.h / 2) * TS, t: now, chop: true, z: objZ(o) * LH() }; S.victoryObj = BUILDING[o.type] && BUILDING[o.type].victory ? o.id : 0; } return false; }
  const sail = myClass() && myClass().sail;                                  // a boat goes on water; a click on land next to it steps ashore
  if (sail ? !inMap(t[0], t[1]) : !isLand(t[0], t[1])) return true;
  send(P.encode.move(t[0], t[1], t.fl)); S.victoryObj = 0; S.marker = { x: (t[0] + 0.5) * TS, y: (t[1] + 0.5) * TS, t: now, chop: false, z: (t.fl || 0) * LH() }; return true;
}
canvas.addEventListener('pointerdown', e => {
  if (!S.joined) return;
  if (openMenu >= 0) showMenu(openMenu);
  canvas.setPointerCapture(e.pointerId);
  const t = tileAt(e.clientX, e.clientY); hover = t;
  if (drag) return;
  if (tool === WALK) {
    if (e.button !== 0) return;
    const ent = entityAt(...screenToWorld(e.clientX, e.clientY));
    if (ent) { sendTarget(ent); return; }
    const eb = enemyBuildingAt(t[0], t[1]);
    if (eb) { send(P.encode.target(2, eb.id, false)); S.marker = { x: (eb.x + eb.w / 2) * TS, y: (eb.y + eb.h / 2) * TS, t: now, atk: true, z: objZ(eb) * LH() }; return; }
    const moving = walkClick(t, true);
    if (moving) drag = { pid: e.pointerId, mode: 'walk', last: t, sentAt: now };                  // keep the button down and drag: the player follows
    return;
  }
  if (e.button === 2) { drag = { pid: e.pointerId, mode: 'quick', last: t }; quickErase(t[0], t[1]); return; }
  if (tool.kind === 'spawn') { apply(tool, t[0], t[1]); return; }                          // one animal per click
  if (tool.kind === 'delcreature' && (rectMode || e.shiftKey)) { drag = { pid: e.pointerId, mode: 'rect', last: t, start: t, end: t, sent: [] }; return; }       // drag a rectangle: every animal inside is removed
  if (tool.kind === 'delcreature') { const [wx, wy] = screenToWorld(e.clientX, e.clientY), an = entityAt(wx, wy, true); if (an) send(P.encode.removeCreature(an.id)); else notice('Click an animal to remove it', 1500); return; }      // an animal is taken away for good
  const rect = (tool.kind === 'tile' || tool.kind === 'level') && (rectMode || e.shiftKey);
  drag = { pid: e.pointerId, mode: rect ? 'rect' : 'paint', last: t, start: t, end: t, sent: [] };
  if (!rect) apply(tool, t[0], t[1]);
});
canvas.addEventListener('pointermove', e => {
  if (!S.joined) return;
  const t = tileAt(e.clientX, e.clientY); hover = t; hoverW = screenToWorld(e.clientX, e.clientY);
  if (drag && e.pointerId === drag.pid) {
    if (drag.mode === 'walk') { if (t[0] !== drag.last[0] || t[1] !== drag.last[1]) { drag.pending = t; flushWalkDrag(); } }
    else if (drag.mode === 'rect') drag.end = t;
    else if (t[0] !== drag.last[0] || t[1] !== drag.last[1]) {
      for (const [x, y] of line(drag.last[0], drag.last[1], t[0], t[1]).slice(1)) { if (drag.mode === 'quick') quickErase(x, y); else apply(tool, x, y); }
      drag.last = t;
    }
  }
});
function flushWalkDrag() {                    // while the button is held, the player follows the cursor (at most ~7 orders per second)
  if (!drag || drag.mode !== 'walk' || !drag.pending || now - drag.sentAt < 0.15) return;
  const t = drag.pending; drag.pending = null;
  const sail = myClass() && myClass().sail;
  if (t.face || (S.tunnelF >= 0 && lvl(t[0], t[1]) > S.tunnelF && !(S.netSet && S.netSet.has(t[1] * S.w + t[0]))) || interactAt(t[0], t[1]) || (sail ? (!inMap(t[0], t[1]) || isLand(t[0], t[1])) : !isLand(t[0], t[1]))) return;      // dragging a boat never steps ashore by accident
  send(P.encode.move(t[0], t[1], t.fl)); S.marker = { x: (t[0] + 0.5) * TS, y: (t[1] + 0.5) * TS, t: now, chop: false, z: (t.fl || 0) * LH() }; drag.last = t; drag.sentAt = now;
}
function endPointer(e) {
  if (drag && e.pointerId === drag.pid) {
    if (drag.mode === 'walk' && drag.pending) { drag.sentAt = -1; flushWalkDrag(); }                // the last tile under the cursor
    if (drag.mode === 'rect' && e.type === 'pointerup') { const [x0, y0, x1, y1] = rectOf(drag); if (tool.kind === 'delcreature') removeCreaturesIn(x0, y0, x1, y1); else send(P.encode.tiles(x0, y0, x1, y1, tool.val)); }
    drag = null;
  }
}
canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomUser = clamp(zoomUser * (e.deltaY < 0 ? 1.1 : 1 / 1.1), 0.4, 2.5); }, { passive: false });

const bind = (id, fn) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fn(); }); };
function toggleMap() { showMap = !showMap; $('minimap').style.display = showMap ? 'block' : 'none'; }
bind('mapbtn', toggleMap);
bind('zoomin', () => zoomUser = clamp(zoomUser * 1.2, 0.4, 2.5)); bind('zoomout', () => zoomUser = clamp(zoomUser / 1.2, 0.4, 2.5));

// ---- map overview --------------------------------------------------------------------------
let miniColors = null;
function drawMinimap() {
  if (!miniColors) {                                                                    // the colours worked out once (not parsed again for every tile: a 1024 x 1024 map is a million tiles)
    const pack = hex => { const c = rgb(hex); return (0xFF000000 | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0; };
    miniColors = { sea: pack(CFG.sea), odd: pack('#c040c0'), biome: CFG.biomes.map(bi => pack(bi.color)), type: Array.from({ length: 33 }, (_, k) => pack((BUILDING[k] || { color: '#ffffff' }).color)) };
  }
  const c = $('minimap'); if (c.width !== S.w || c.height !== S.h) { c.width = S.w; c.height = S.h; }
  const g = c.getContext('2d'), id = g.createImageData(S.w, S.h), px = new Uint32Array(id.data.buffer), mc = miniColors;
  for (let i = 0; i < S.tiles.length; i++) {
    if (S.real && !S.known[i]) { px[i] = 0xFF000000; continue; }
    const oid = S.objGrid[i];
    if (oid) { const o = S.objs.get(oid); px[i] = o ? mc.type[o.type] : mc.odd; }
    else { const v = S.tiles[i] & 15; px[i] = v ? (mc.biome[v - 1] || mc.odd) : mc.sea; }
  }
  g.putImageData(id, 0, 0);
  for (const p of S.players.values()) { g.fillStyle = p.id === S.myId ? '#ff3030' : '#ffff40'; g.beginPath(); g.arc(p.rx / TS, p.ry / TS, 3, 0, 7); g.fill(); }
}

// ---- rendering -----------------------------------------------------------------------------
function resize() {
  const d = Math.min(devicePixelRatio || 1, CFG.maxPixelRatio || 1.5);                  // phones have 3x screens: a smaller picture is much faster
  canvas.width = Math.floor(W() * d); canvas.height = Math.floor(H() * d);
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.imageSmoothingEnabled = false;
}
addEventListener('resize', resize); resize();

// which row to show for the animation code the server sends (0 idle, 1 walk, 2 chop, 3 pick, 4 knife, 5 attack, 6 power attack, 7 heal, 8 shoot); a missing row falls back to the next one
const ANIM_CHAIN = [['IDLE'], ['MOVE', 'IDLE'], ['CHOP', 'ATTACK1', 'IDLE'], ['PICK', 'CHOP', 'ATTACK1', 'IDLE'], ['KNIFE', 'CHOP', 'ATTACK1', 'IDLE'], ['ATTACK1', 'IDLE'], ['ATTACK2', 'ATTACK1', 'IDLE'], ['HEAL', 'ATTACK1', 'IDLE'], ['SHOOT', 'ATTACK1', 'IDLE'], ['FISH', 'PICK', 'CHOP', 'ATTACK1', 'IDLE'], ['GATHER', 'PICK', 'CHOP', 'ATTACK1', 'IDLE']];
const CREATURE_CHAIN = [['IDLE'], ['MOVE', 'IDLE'], ['HURT', 'IDLE'], ['ATTACK', 'MOVE', 'IDLE']];
const ROW_KEYS = ['idle', 'move', 'chop', 'pick', 'knife', 'attack', 'power', 'heal', 'shoot', 'fish', 'gather'];      // names usable in a character's  rows: { chop: 'CHOPPING', ... }
const animList = (anim, code, chains = ANIM_CHAIN, rows) => {
  const own = rows && rows[ROW_KEYS[code]]; if (own && anim[own] && anim[own].length) return anim[own];
  for (const n of (chains[code] || chains[0])) if (anim[n] && anim[n].length) return anim[n];
  return anim.IDLE;
};
const frameOf = (list, t, speed) => list && list.length ? list[Math.floor(t / speed) % list.length] : null;

// draws one character or animal: the picture (stretched over its expand tiles, feet on the bottom tile, or sprite.size centred), its name and a health bar once it is hurt
const redCanvas = document.createElement('canvas');
function reddened(img, f) {                         // the frame, tinted red (used for a moment after a hit)
  redCanvas.width = f[2]; redCanvas.height = f[3]; const g = redCanvas.getContext('2d');
  g.globalCompositeOperation = 'source-over'; g.drawImage(img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,0,0,0.55)'; g.fillRect(0, 0, f[2], f[3]); return redCanvas;
}
function drawActor(cfg, o, frames, label, hp, hpMax, isMe, s, sx, sy) {
  const sp = cfg.sprite || {}; let f = frameOf(frames, o.animT, sp.seconds || 0.15); const cxp = sx(o.rx), cyp = sy(o.ry), off = (sp.offsetY || 0) * s, [ew, eh] = fpOf(cfg);
  const sc = o.scale || 1;                                                  // animals grow
  let top = cyp - 40 * s;                                                  // where the name goes
  const hurt = o.hurtAt !== undefined && now - o.hurtAt < 0.25;
  if (o.team) { ctx.strokeStyle = TEAM_COLOR[o.team]; ctx.lineWidth = (isMe ? 4 : 3) * s; ctx.beginPath(); ctx.ellipse(cxp, cyp + 12 * s, 17 * s, 7 * s, 0, 0, 6.283); ctx.stroke(); }          // a ring in the team colour under the feet
  if (cfg._img && f) {
    let img = cfg._img; if (hurt) { img = reddened(img, f); f = [0, 0, f[2], f[3]]; }
    ctx.save(); ctx.translate(cxp, cyp); ctx.scale(o.left ? -sc : sc, sc);
    if (sp.size) { const size = sp.size * s, ww = size * f[2] / f[3]; ctx.drawImage(img, f[0], f[1], f[2], f[3], -ww / 2, -size / 2 + off, ww, size); }
    else { const dw = ew * TS * s, dh = eh * TS * s; ctx.drawImage(img, f[0], f[1], f[2], f[3], -dw / 2, TS * s / 2 - dh + off, dw, dh); top = cyp + TS * s / 2 - dh + off - 4 * s; }   // feet on the bottom tile
    ctx.restore();
  } else {
    const dh = eh * TS * s * 0.9; ctx.fillStyle = hurt ? '#e03030' : isMe ? '#40d060' : (cfg.color || '#d0a040'); ctx.fillRect(cxp - 14 * s, cyp + 12 * s - dh, 28 * s, dh); top = cyp + 12 * s - dh - 4 * s;
  }
  top = cyp + (top - cyp) * sc;
  if (label) {
    ctx.font = 'bold ' + Math.round(13 * Math.max(s, 0.8)) + 'px system-ui'; ctx.textAlign = 'center';
    ctx.fillStyle = '#000a'; ctx.fillText(label, cxp + 1, top + 1); ctx.fillStyle = o.team ? TEAM_LABEL[o.team] : isMe ? '#9dffb0' : '#fff'; ctx.fillText(label, cxp, top);
  }
  if (hp !== undefined && hp < hpMax) {                                    // health bar
    const bw = 40 * s, bx = cxp - bw / 2, by = top - (label ? 16 : 4) * s, k = clamp(hp / hpMax, 0, 1);
    ctx.fillStyle = '#000a'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6 * s + 2); ctx.fillStyle = k > 0.5 ? '#4ccf5a' : k > 0.25 ? '#e0b030' : '#e04040'; ctx.fillRect(bx, by, bw * k, 6 * s);
  }
}

// ---- cliffs: buildings with cliff: true, placed on the ground. Their picture is 4x4 tiles (the top of the plateau, chosen by the neighbours like a biome) + 2 rows of the wall:
// the wall is drawn on the tile BELOW a cliff block, over the ground (row 5) or over the sea (row 6). Cliffs are drawn with the ground (under players and other buildings).
const HAS_CLIFF = CFG.buildings.some(b => b.cliff), CLIFF_BD = CFG.buildings.find(b => b.cliff);
// Levels: a cliff block has a level 1..8 (the server keeps it in bhp; building a cliff on a cliff raises it). A slope that stands where a block was keeps that level in hp. Each level is the same picture in a colder colour.
const slopeObjAt = (x, y) => { const o = objAtTile(x, y), bd = o && BUILDING[o.type]; return !!(bd && bd.slope); };
const lvl = (x, y) => inMap(x, y) ? (S.tiles[y * S.w + x] >> 4) : 0;                // the height of the ground here (0..8): part of the tile, painted with the Cliff tools
const colAt = (x, y) => { if (!inMap(x, y)) return 0; const i = y * S.w + x, T = S.tiles[i] >> 4; if (T < 1) return 0; return ((S.cols[i] & ((1 << T) - 1)) | (1 << (T - 1))); };      // the blocks of a column: bit k-1 = level k is solid (a hole under the top = a tunnel)
const tunnelAt = (x, y) => hasHoleC(x, y) && floorOkC(x, y, 0);                                    // a dug cell
const canDigFace = (x, y) => canDigC(x, y) && !tunnelAt(x - 1, y) && !tunnelAt(x + 1, y);           // the front faces right beside a tunnel are left alone (the tunnel is widened from inside, deeper in)
const canDigC = (x, y) => !!(CLIFF_BD && CLIFF_BD.hp > 0) && lvl(x, y) >= 2;          // the area of cliffs of level 2 to 8 can be dug (the foot of it); a cliff of level 1 is only for walking and building
const solidC = (x, y, k) => k >= 1 && k <= 8 && ((colAt(x, y) >> (k - 1)) & 1) === 1;
const objZ = o => hasHoleC(o.x, o.y) ? 0 : lvl(o.x, o.y);                         // the floor a building stands on (a light in a tunnel: the ground)
const hasHoleC = (x, y) => { const T = lvl(x, y); return T > 0 && colAt(x, y) !== (1 << T) - 1; };
const floorOkC = (x, y, f) => isLand(x, y) && f >= 0 && f <= 8 && (f === 0 || solidC(x, y, f)) && (f === 8 || !solidC(x, y, f + 1));      // a floor: the ground, or the top of a block with room above
const LH = () => CLIFF_BD && CLIFF_BD.cliffLevelPx ? +CLIFF_BD.cliffLevelPx : (+CFG.cliffLevelPx || 64);
const tileLightLevel = (x, y) => lvl(x, y);
function zLevels(px, py, fl) {                                      // how many levels high something at this world position is (a slope is a ramp between two floors)
  const tx = Math.floor(px / TS), ty = Math.floor(py / TS), T = lvl(tx, ty);
  if (slopeObjAt(tx, ty)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const Tn = lvl(tx + dx, ty + dy); if (Math.abs(Tn - T) !== 1) continue;
    const u = dx ? (px - (tx + 0.5) * TS) * dx / TS + 0.5 : (py - (ty + 0.5) * TS) * dy / TS + 0.5;          // 0 at the far edge, 1 at the edge next to the neighbour
    return T + (Tn - T) * clamp(u, 0, 1);
  }
  return fl === undefined ? T : fl;
}
const zpxOf = e => zLevels(e.rx, e.ry, e.fl) * LH();                 // the lift in world pixels of a player / animal
const cliffCfg = b => ({ faceRow: b.cliffFaceRow === undefined ? 4 : b.cliffFaceRow | 0, waterRow: b.cliffWaterRow === undefined ? 5 : b.cliffWaterRow | 0,
  col: { left: b.cliffLeft | 0, middle: b.cliffMiddle === undefined ? 1 : b.cliffMiddle | 0, right: b.cliffRight === undefined ? 2 : b.cliffRight | 0, single: b.cliffSingle === undefined ? 3 : b.cliffSingle | 0 } });
const tintCache = new Map();
function levelColors(bd) {                                                           // the multiply colour of each level: higher = colder. cliffTints: ['#ffffff', '#dde8ff', ...] (or 'a, b, c') replaces them
  let list = bd.cliffTints; if (typeof list === 'string') list = list.split(',').map(s => s.trim()).filter(Boolean);
  return Array.from({ length: 8 }, (_, i) => { if (Array.isArray(list) && /^#[0-9a-f]{6}$/i.test(list[i] || '')) return rgb(list[i]); const t = i / 7; return [Math.round(255 * (1 - 0.5 * t)), Math.round(255 * (1 - 0.25 * t)), 255]; });
}
function cliffImage(bd, L) {                                                         // the picture of a level: level 1 as drawn, higher levels multiplied by their colour (made once)
  const im = bd._img; if (!im || L <= 1) return im;
  const key = bd.name + '|' + L; let cv = tintCache.get(key); if (cv) return cv;
  const col = levelColors(bd)[L - 1]; if (col[0] === 255 && col[1] === 255 && col[2] === 255) return im;
  cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d');
  g.drawImage(im, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(' + col.join(',') + ')'; g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0); tintCache.set(key, cv); return cv;
}
function faceImage(bd, j) { return bd && bd._img ? (bd.cliffTints && String(bd.cliffTints).trim() ? cliffImage(bd, j) : bd._img) : null; }
function drawTop(tx, ty, T, x, y, dw, dh) {                                       // the top of a column: the 4x4 block of the picture, joined to every neighbour that is as high or higher (like a biome)
  const bd = CLIFF_BD, base = bd && bd._img;
  if (!base || base.width < 4 * TS || base.height < 4 * TS) { ctx.fillStyle = 'rgb(' + Math.min(255, 150 + T * 12) + ',' + Math.min(255, 135 + T * 12) + ',' + Math.min(255, 105 + T * 12) + ')'; ctx.fillRect(x, y, dw, dh); return; }
  const A = CFG.autotile, B = A.bits, im = faceImage(bd, T) || base;
  const m = (lvl(tx, ty - 1) >= T ? B.N : 0) | (lvl(tx + 1, ty) >= T ? B.E : 0) | (lvl(tx, ty + 1) >= T ? B.S : 0) | (lvl(tx - 1, ty) >= T ? B.W : 0), idx = A.maskToTile[m];
  ctx.drawImage(im, (idx % 4) * TS, Math.floor(idx / 4) * TS, TS, TS, x, y, dw, dh);
}
function drawFace(tx, ty, j, x, y, dw, dh) {                                       // the face of level j of a column: left end / middle / right end / single piece, squeezed to one level's height
  const bd = CLIFF_BD, base = bd && bd._img;
  if (!base || base.height < 5 * TS) { ctx.fillStyle = (j % 2 ? '#6b5a48' : '#5e4e3e'); ctx.fillRect(x, y, dw, dh); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + dh - 2, dw, 2); return; }
  const k = cliffCfg(bd), vis = (xx) => solidC(xx, ty, j) && !solidC(xx, ty + 1, j), w = vis(tx - 1), e = vis(tx + 1), col = w && e ? k.col.middle : e ? k.col.left : w ? k.col.right : k.col.single;
  const row = j === 1 && !isLand(tx, ty + 1) && base.height >= 6 * TS ? k.waterRow : k.faceRow;
  ctx.drawImage(faceImage(bd, j) || base, col * TS, row * TS, TS, TS, x, y, dw, dh);
}
const GHOST_A = 0.3;                                                                 // what is higher than you, seen from a tunnel: 70% see-through
const WALL_BAND = 20;                                                                // the side walls of a tunnel are edge-on in this view: they are shown (and clicked) as a thin band at the side of the floor
function drawSideWalls(tx, ty, X, Y, s) {                                        // the rock around the tunnel cell you are in: click it to dig on. Straight ahead (north) always; left and right only deeper in, not at the mouth of the tunnel
  const bd = CLIFF_BD, base = bd && bd._img, k = bd ? cliffCfg(bd) : null, h = Y(ty + 1) - Y(ty), w = X(tx + 1) - X(tx), bw = WALL_BAND * s, inside = solidC(tx, ty + 1, 1) || !!(S.netSet && S.netSet.has((ty + 1) * S.w + tx));          // not the mouth: behind this cell there is rock, or another cell of the tunnel
  const piece = (x, y, pw, ph, col, on) => {
    if (base && base.height >= 5 * TS) ctx.drawImage(faceImage(bd, 1) || base, col * TS, k.faceRow * TS, TS, TS, x, y, pw, ph); else { ctx.fillStyle = '#5e4e3e'; ctx.fillRect(x, y, pw, ph); }
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x, y, pw, ph);
    if (on) { ctx.strokeStyle = 'rgba(255,210,80,0.95)'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, pw - 2, ph - 2); }
  };
  if (solidC(tx, ty - 1, 1) && canDigC(tx, ty - 1)) piece(X(tx), Y(ty), w, bw, k ? k.col.middle : 1, hover && hover.band === 3 && hover[0] === tx && hover[1] === ty - 1);       // ahead
  if (!inside) return;                                                            // the mouth of the tunnel: its sides stay (dig one cell further in first)
  for (const dir of [1, 2]) {                                                    // dir 1: the block is to the west of this cell, dir 2: to the east
    const bx = tx + (dir === 1 ? -1 : 1); if (!solidC(bx, ty, 1) || !canDigC(bx, ty)) continue;
    piece(dir === 1 ? X(tx) : X(tx + 1) - bw, Y(ty), bw, h, k ? (dir === 1 ? k.col.right : k.col.left) : 1, hover && hover.dir === dir && hover[0] === bx && hover[1] === ty);
  }
}

function drawColumn(tx, ty, part, X, Y, s, alpha) {                                 // a column of blocks drawn RAISED: a face under the top for every level (part 1 = what is above a tunnel: drawn over the players inside it)
  const m = colAt(tx, ty); if (!m) return; const T = lvl(tx, ty), lh = LH() * s; let gap = 0;
  for (let j = 1; j < T; j++) if (!((m >> (j - 1)) & 1)) { gap = j; break; }
  if (part === 1 && !gap) return;
  const from = part === 1 ? gap + 1 : 1, to = part === 1 ? T : (gap ? gap - 1 : T), x = X(tx), dw = X(tx + 1) - x, yb = Y(ty + 1);
  if (alpha < 1) ctx.globalAlpha = alpha;
  for (let j = from; j <= to; j++) if (((m >> (j - 1)) & 1) && !solidC(tx, ty + 1, j)) drawFace(tx, ty, j, x, yb - j * lh, dw, Math.ceil(lh));
  if (part === 0 && gap) for (let j = gap; j < T; j++) if (!((m >> (j - 1)) & 1) && !solidC(tx, ty + 1, j)) { ctx.fillStyle = 'rgba(8,6,4,0.55)'; ctx.fillRect(x, yb - j * lh, dw, Math.ceil(lh)); }          // the dark opening of a tunnel
  if (to === T && !(part === 0 && gap)) drawTop(tx, ty, T, x, Y(ty) - T * lh, dw, Y(ty + 1) - Y(ty));
  ctx.globalAlpha = 1;
}
// Draw order: everything is sorted by its lower edge (what is further down the screen is in front). A building's edge is the lowest row that BLOCKS walking (so the porch of a house, or a
// slope, never flickers behind it while a character walks over it). A passable flat building (no blocking tile; slopes always; or ground: true) lies on the ground: characters are drawn over it.
function groundLevel(bd) { if (!bd || bd.isMaterial) return false; if (bd.ground !== undefined) return !!bd.ground; if (bd.slope) return true; return !bd.draw && !!bd._mask && !bd._mask.some(v => v); }
function sortKey(o, bd) {
  if (bd && bd.isMaterial) return (o.y + o.h) * TS;
  if (groundLevel(bd)) return o.y * TS - 1e7;
  let row = o.h - 1;
  if (bd && bd._mask && bd._mask.some(v => v)) for (let r = o.h - 1; r >= 0; r--) { let any = false; for (let x = 0; x < o.w; x++) if (bd._mask[r * o.w + x]) any = true; if (any) { row = r; break; } }
  return (o.y + row + 0.5) * TS;
}
const darkCanvas = document.createElement('canvas'), dctx = darkCanvas.getContext('2d'), DARK_SCALE = 0.5;            // the night layer is soft anyway: half the size = 4x less work on a phone
function render(dt) {
  const s = scale(), w = W(), h = H(), [cx, cy] = camPos();
  const X = tx => Math.round((tx * TS - cx) * s + w / 2), Y = ty => Math.round((ty * TS - cy) * s + h / 2);
  const sx = x => (x - cx) * s + w / 2, sy = y => (y - cy) * s + h / 2;
  ctx.fillStyle = CFG.sea; ctx.fillRect(0, 0, w, h);
  const x0 = Math.floor((cx - w / 2 / s) / TS) - 1, x1 = Math.ceil((cx + w / 2 / s) / TS) + 1;
  const y0 = Math.floor((cy - h / 2 / s) / TS) - 1, y1 = Math.ceil((cy + h / 2 / s) / TS) + 1;
  const cell = (tx, ty, f) => f(X(tx), Y(ty), X(tx + 1) - X(tx), Y(ty + 1) - Y(ty));

  // land: every tile uses the sheet of its biome and the cell that fits its neighbours
  const A = CFG.autotile, B = A.bits;
  for (let ty = Math.max(0, y0); ty <= Math.min(S.h - 1, y1); ty++) for (let tx = Math.max(0, x0); tx <= Math.min(S.w - 1, x1); tx++) {
    const raw = S.tiles[ty * S.w + tx], v = raw & 15; if (!v) continue;
    const bi = CFG.biomes[v - 1], im = art.biomes[v - 1];
    if (!bi) { ctx.fillStyle = '#c040c0'; cell(tx, ty, (x, y, dw, dh) => ctx.fillRect(x, y, dw, dh)); continue; }      // tile value without a biome entry
    if (!im || im.width < 4 * TS || im.height < 4 * TS) { ctx.fillStyle = bi.color; cell(tx, ty, (x, y, dw, dh) => ctx.fillRect(x, y, dw, dh)); continue; }
    const same = (x, y) => A.joinNeighbours ? isLand(x, y) : tileVal(x, y) === v;
    const m = (same(tx, ty - 1) ? B.N : 0) | (same(tx + 1, ty) ? B.E : 0) | (same(tx, ty + 1) ? B.S : 0) | (same(tx - 1, ty) ? B.W : 0), idx = (bi.maskToTile || A.maskToTile)[m];
    cell(tx, ty, (x, y, dw, dh) => ctx.drawImage(im, (idx % 4) * TS, Math.floor(idx / 4) * TS, TS, TS, x, y, dw, dh));
  }

  // objects and players, sorted by their lower edge
  const df = daylight(), list = [], sky = [], lhs = LH() * s, selfP = me();
  // the columns of blocks: raised, a face for every level; a tunnel's roof is drawn after what is inside it, and fades when it would hide the player
  const doors = [], fade = new Set(), net = new Set(), selfZ = selfP ? zpxOf(selfP) : 0, selfBox = selfP ? [selfP.rx - 30, selfP.ry - selfZ - 110, selfP.rx + 30, selfP.ry - selfZ + 14] : null;
  if (selfP && S.anyLevel) {                                                                       // in a tunnel: every opening on the same floor that is joined to it (also the ones further on) is seen through
    const f = selfP.fl || 0, stx = Math.floor(selfP.rx / TS), sty = Math.floor(selfP.ry / TS);
    if (inMap(stx, sty) && lvl(stx, sty) > f && floorOkC(stx, sty, f)) {
      const q = [[stx, sty]]; net.add(sty * S.w + stx);
      for (let qi = 0; qi < q.length && q.length < 900; qi++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = q[qi][0] + dx, ny = q[qi][1] + dy, k = ny * S.w + nx; if (!inMap(nx, ny) || net.has(k) || !floorOkC(nx, ny, f) || lvl(nx, ny) <= f) continue; net.add(k); q.push([nx, ny]);
      }
    }
  }
  const tF = net.size && selfP ? (selfP.fl || 0) : -1, ghost = z => tF >= 0 && z > tF + 0.01;
  if (S.anyLevel) for (let ty = Math.max(0, y0); ty <= Math.min(S.h - 1, y1 + Math.ceil(8 * LH() / TS) + 1); ty++) for (let tx = Math.max(0, x0); tx <= Math.min(S.w - 1, x1); tx++) {
    const m = colAt(tx, ty); if (!m) continue; const T = lvl(tx, ty), hole = hasHoleC(tx, ty);
    let alpha = 1; if (net.has(ty * S.w + tx) || ghost(T)) { alpha = GHOST_A; fade.add(ty * S.w + tx); }          // the tunnel itself, and every column higher than your floor
    if (selfBox) {                                                                                 // the column covers the player (he is behind it or inside it): see through it
      const key = hole ? (ty + 1) * TS - 0.5 : ty * TS, selfKey = selfP.ry;
      if (key > selfKey && selfBox[2] > tx * TS && selfBox[0] < (tx + 1) * TS && selfBox[3] > ty * TS - T * LH() && selfBox[1] < (ty + 1) * TS) { alpha = GHOST_A; fade.add(ty * S.w + tx); }
    }
    if (tunnelAt(tx, ty)) for (const dx of [-1, 1]) if (inMap(tx + dx, ty) && lvl(tx + dx, ty) === 0) {          // a tunnel that comes out at the LEFT or RIGHT of the cliff: a doorway on the open ground beside it, at the height of the ground (not up on the roof)
      doors.push({ tx, ty, dx });
      list.push({ y: ty * TS + 0.5, draw: () => { const w = TS * 0.5 * s, h = TS * 0.95 * s, x0 = dx < 0 ? X(tx) - w : X(tx + 1), y1 = Y(ty) + h, y0 = y1 - h;
        ctx.save(); ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0, y0 + w / 2); ctx.arc(x0 + w / 2, y0 + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x0 + w, y1); ctx.closePath();
        ctx.fillStyle = 'rgba(12,9,6,0.82)'; ctx.fill(); ctx.lineWidth = 3 * s; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke(); ctx.restore(); } });
    }
    list.push({ y: ty * TS, draw: () => drawColumn(tx, ty, 0, X, Y, s, alpha) });
    if (net.has(ty * S.w + tx)) list.push({ y: (ty + 1) * TS - 0.4, draw: () => drawSideWalls(tx, ty, X, Y, s) });
    if (hole) list.push({ y: (ty + 1) * TS - 0.5, draw: () => drawColumn(tx, ty, 1, X, Y, s, alpha) });
  }
  S.doors = doors; S.fadeSet = fade; S.netSet = net; S.tunnelF = tF;       // inside a tunnel: everything on a higher level than your floor is see-through and cannot be clicked (tF = your floor, -1 = not in a tunnel)
  const keyOf = (rx, ry, fl) => { const tx = Math.floor(rx / TS), ty = Math.floor(ry / TS); return hasHoleC(tx, ty) && fl >= lvl(tx, ty) ? (ty + 1) * TS - 0.25 : ry; };      // standing on the roof of a tunnel: in front of it
  for (const o of S.objs.values()) {
    if (o.x > x1 || o.y > y1 || o.x + o.w - 1 < x0 || o.y + o.h - 1 < y0) continue;
    const bd = BUILDING[o.type]; if (bd && bd.cliff) continue;                                       // cliff blocks are drawn with the ground
    const zs = objZ(o) * lhs, YL = ty => Y(ty) - zs, px = sx((o.x + o.w / 2) * TS), py = sy((o.y + o.h / 2) * TS) - zs;       // centre of the footprint, raised with the ground it stands on
    const gh = ghost(objZ(o)), drawIt = () => { if (gh) ctx.globalAlpha = GHOST_A; drawBuilding(o, bd, px, py, s, X, YL); drawTeamMark(o, bd, s, X, YL); ctx.globalAlpha = 1; };
    if (bd && groundLevel(bd) && zs > 0) {                                                       // a flat thing (a slope, a rug) on raised ground lies OVER the top of its column, but under whoever walks there: drawn right after the column of each of its rows
      if (o.h === 1) list.push({ y: o.y * TS + 0.01, draw: drawIt });
      else for (let r = 0; r < o.h; r++) list.push({ y: (o.y + r) * TS + 0.01, draw: () => { ctx.save(); ctx.beginPath(); ctx.rect(X(o.x) - 4, YL(o.y + r), X(o.x + o.w) - X(o.x) + 8, YL(o.y + r + 1) - YL(o.y + r)); ctx.clip(); drawIt(); ctx.restore(); } });
    } else list.push({ y: sortKey(o, bd), draw: drawIt });
  }
  for (const p of S.players.values()) {
    if (p.rx === 0 && p.ry === 0 && p.pendingName) continue;
    p.animT += dt;
    if (Math.abs(p.rx - cx) > w / 2 / s + 160 || Math.abs(p.ry - cy) > h / 2 / s + 200) continue;               // off the screen: not drawn
    const ch = CFG.characters[Math.min(p.cls || 0, CFG.characters.length - 1)];
    const zp = zpxOf(p), syP = y => sy(y - zp);
    list.push({ y: keyOf(p.rx, p.ry, p.fl || 0), draw: () => { if (p.id !== S.myId && ghost(zp / LH())) ctx.globalAlpha = GHOST_A + 0.05; drawActor(ch, p, animList(ch._anim || {}, p.anim, ANIM_CHAIN, ch.rows), p.name + (p.level > 1 ? ' [' + p.level + ']' : ''), p.hp, (ch.hp || 100) * lvMul('hp', p.level), p.id === S.myId, s, sx, syP); ctx.globalAlpha = 1; } });
  }
  for (const cr of S.creatures.values()) {
    const cfg = CFG.creatures[cr.type]; if (!cfg) continue;
    cr.animT += dt;
    if (Math.abs(cr.rx - cx) > w / 2 / s + 160 || Math.abs(cr.ry - cy) > h / 2 / s + 200) continue;          // off the screen: not drawn
    if (cfg.flying) {                                                                                // a bird: drawn over everything on the ground, with its shadow below it
      const lift = (cfg.flyHeight === undefined ? 44 : cfg.flyHeight | 0) + zpxOf(cr);
      sky.push(() => { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(sx(cr.rx), sy(cr.ry - zpxOf(cr)) + 4 * s, 14 * s * (cr.scale || 1), 5 * s * (cr.scale || 1), 0, 0, 7); ctx.fill(); drawActor(cfg, cr, animList(cfg._anim || {}, cr.anim, CREATURE_CHAIN, cfg.rows), '', cr.hp, cfg.hp || 3, false, s, sx, y => sy(y) - lift * s); });
    } else { const zc = zpxOf(cr), syC = y => sy(y - zc); list.push({ y: cr.ry, draw: () => { if (ghost(zc / LH())) ctx.globalAlpha = GHOST_A + 0.05; drawActor(cfg, cr, animList(cfg._anim || {}, cr.anim, CREATURE_CHAIN, cfg.rows), '', cr.hp, cfg.hp || 3, false, s, sx, syC); ctx.globalAlpha = 1; } }); }
  }
  list.sort((a, b) => a.y - b.y); for (const d of list) d.draw(); for (const f of sky) f();       // birds: over players and everything else on the ground

  // arrows in flight (the picture must point RIGHT; it is turned to the flight direction)
  for (const a of S.arrows) {
    const ch = CFG.characters[Math.min(a.cls, CFG.characters.length - 1)], img = ch && ch._arrowImg;
    ctx.save(); ctx.translate(sx(a.x), sy(a.y)); ctx.rotate(a.angle);
    if (img) { const [aw, ah] = (ch.attack.arrow.size || [img.width, img.height]); ctx.drawImage(img, -aw * s / 2, -ah * s / 2, aw * s, ah * s); }
    else { ctx.strokeStyle = '#5a3b1c'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(-14 * s, 0); ctx.lineTo(12 * s, 0); ctx.stroke(); ctx.fillStyle = '#ccd'; ctx.beginPath(); ctx.moveTo(16 * s, 0); ctx.lineTo(8 * s, -4 * s); ctx.lineTo(8 * s, 4 * s); ctx.fill(); }
    ctx.restore();
  }
  // heal effect on the body of the one who was healed (attack.effect of the character that healed)
  for (let i = S.effects.length - 1; i >= 0; i--) {
    const e = S.effects[i], ch = CFG.characters[Math.min(e.cls, CFG.characters.length - 1)], ef = ch && ch.attack && ch.attack.effect;
    const fxRow = ch && ch._anim && ch._anim.HEALFX;                          // the HEALFX row of the healer's own sheet, drawn over the healed body like a character picture
    if (fxRow && fxRow.length && ch._img) {
      const k = Math.floor((now - e.t) / ((ch.sprite && ch.sprite.seconds) || 0.15)); if (k >= fxRow.length) { S.effects.splice(i, 1); continue; }
      const f = fxRow[k], sp = ch.sprite || {}, [ew, eh] = fpOf(ch), cxp = sx(e.x), cyp = sy(e.y + 10), off = (sp.offsetY || 0) * s;
      if (sp.size) { const size = sp.size * s, ww = size * f[2] / f[3]; ctx.drawImage(ch._img, f[0], f[1], f[2], f[3], cxp - ww / 2, cyp - size / 2 + off, ww, size); }
      else { const dw = ew * TS * s, dh = eh * TS * s; ctx.drawImage(ch._img, f[0], f[1], f[2], f[3], cxp - dw / 2, cyp + TS * s / 2 - dh + off, dw, dh); }
      continue;
    }
    if (!ef || !ch._effectImg) { S.effects.splice(i, 1); continue; }
    const n = ef.frames || 1, secs = ef.seconds || 0.1, k = Math.floor((now - e.t) / secs); if (k >= n) { S.effects.splice(i, 1); continue; }
    const fw = ef.frame ? ef.frame[0] : ch._effectImg.width / n, fh = ef.frame ? ef.frame[1] : ch._effectImg.height, [dw, dh] = ef.size || [fw, fh];
    ctx.drawImage(ch._effectImg, k * fw, (ef.row || 0) * fh, fw, fh, sx(e.x) - dw * s / 2, sy(e.y) - dh * s / 2 + (ef.offsetY || 0) * s, dw * s, dh * s);
  }
  // floating damage / heal numbers
  ctx.font = 'bold ' + Math.round(18 * Math.max(s, 0.9)) + 'px system-ui'; ctx.textAlign = 'center';
  for (let i = S.fx.length - 1; i >= 0; i--) {
    const f = S.fx[i], age = now - f.t; if (age > 1) { S.fx.splice(i, 1); continue; }
    ctx.globalAlpha = 1 - age; ctx.fillStyle = '#000'; ctx.fillText(f.text, sx(f.x) + 1, sy(f.y) - age * 45 * s - 29 * s); ctx.fillStyle = f.color; ctx.fillText(f.text, sx(f.x), sy(f.y) - age * 45 * s - 30 * s); ctx.globalAlpha = 1;
  }

  // walking: outline the face of a block under the cursor (it can be mined), or the trunk
  if (tool === WALK && hover && hover.face === 1 && !hover.dir && !hover.band && canDigFace(hover[0], hover[1])) { ctx.strokeStyle = 'rgba(255,210,80,0.95)'; ctx.lineWidth = 2; ctx.strokeRect(X(hover[0]) + 1, Y(hover[1] + 1) - hover.face * lhs + 1, X(hover[0] + 1) - X(hover[0]) - 2, Math.ceil(lhs) - 2); }
  if (tool === WALK && hover && !hover.face) {
    const hit = interactAt(hover[0], hover[1]), o = hit && hit.o;
    if (o && (!BUILDING[o.type].isMaterial || CFG.materialOutline)) {
      const bd = BUILDING[o.type], m = o.state === 2 ? bd._istump : bd._imask, [fw] = fpOf(bd), marked = m && m.some(v => v);
      ctx.strokeStyle = 'rgba(255,210,80,0.9)'; ctx.lineWidth = 2;
      for (let ty = o.y; ty < o.y + o.h; ty++) for (let tx = o.x; tx < o.x + o.w; tx++) if (!marked || (tx - o.x < fw && m[(ty - o.y) * fw + (tx - o.x)])) ctx.strokeRect(X(tx) + 1, Y(ty) + 1 - objZ(o) * lhs, X(tx + 1) - X(tx) - 2, Y(ty + 1) - Y(ty) - 2);
    }
  }
  // cursor / rectangle / building footprint preview
  if (tool !== WALK && hover) {
    ctx.lineWidth = 2;
    const isRect = drag && drag.mode === 'rect';
    let boxes, ok;
    if (isRect) { const [a, b, c2, d] = rectOf(drag); boxes = []; for (let y = b; y <= d; y++) for (let x = a; x <= c2; x++) boxes.push([x, y]); }
    else if (tool.kind === 'obj') { const f = footprint(tool, hover[0], hover[1]); boxes = []; for (let y = f.ay; y < f.ay + f.fh; y++) for (let x = f.ax; x < f.ax + f.fw; x++) boxes.push([x, y]); }
    else boxes = [hover];
    ok = isRect ? true : canApply(tool, hover[0], hover[1]);
    ctx.fillStyle = 'rgba(' + (ok ? tool.color : '120,120,120') + ',0.35)';
    const pz = (x, y) => (tool.kind === 'obj' && hasHoleC(x, y)) ? 0 : lvl(x, y);               // a building in a tunnel stands on the ground of the tunnel
    for (const [tx, ty] of boxes) cell(tx, ty, (x, y, dw, dh) => ctx.fillRect(x, y - pz(tx, ty) * lhs, dw, dh));
    if (!isRect) {                                           // white outline around the whole shape
      const xs = boxes.map(b2 => b2[0]), ys = boxes.map(b2 => b2[1]), bx = Math.min(...xs), by = Math.min(...ys);
      ctx.strokeStyle = '#fff'; ctx.strokeRect(X(bx) + 1, Y(by) + 1 - pz(bx, by) * lhs, X(Math.max(...xs) + 1) - X(bx) - 2, Y(Math.max(...ys) + 1) - Y(by) - 2);
    }
  }

  // night: everything outside a light is DARK. A dark layer is made, every light cuts a soft hole in it (the real picture shows through, fully bright
  // in the middle), the layer is put over the picture, and the colour of the flames is added on top. Without light you see nothing.
  const dark = clamp(CFG.nightDarkness === undefined ? 0.9 : CFG.nightDarkness, 0, 1) * (1 - df);
  if (dark > 0.002) {
    const dw = Math.ceil(canvas.width * DARK_SCALE), dh = Math.ceil(canvas.height * DARK_SCALE);
    if (darkCanvas.width !== dw || darkCanvas.height !== dh) { darkCanvas.width = dw; darkCanvas.height = dh; }
    const d = canvas.width / w * DARK_SCALE, night = clamp(1 - df / 0.5, 0, 1), num = (v, dflt) => (v === undefined ? dflt : +v), lit = [];
    for (const it of S.objs.values()) {
      const bd = BUILDING[it.type]; if (!bd || !bd.light || it.x < x0 - 8 || it.x > x1 + 8 || it.y < y0 - 8 || it.y > y1 + 8 || !isLit(it, bd)) continue;
      const bl = bd.light * fuelLight(it, bd);                                          // a fire with less fuel gives a little less light
      const inten = num(bd.lightIntensity, 1), fl = num(bd.flicker, 1), t = now * num(bd.flickerSpeed, 1) + it.noise, rp = it.phase, rm = it.mult, lo = bd.lightOffset || [0, 0];
      const comb = Math.sin((t + rp) * 0.6 * 3.2 * rm) * 0.3 + Math.sin(t * 0.6 * 1.7 + rp * 0.5) * 0.4 + Math.sin(t * 1.2 + rp * 0.3) * 0.2 + Math.sin((t + rp * 2) * 0.6 * 8.5) * 0.03, v = ((comb + 1) / 2 - 0.5) * 0.7 * fl;
      lit.push({ spr: lightSpriteFor(bd), x: sx((it.x + it.w / 2) * TS) + lo[0] * s, y: sy((it.y + it.h / 2) * TS) + lo[1] * s - objZ(it) * lhs, r: bl * s, dif: num(bd.lightDiffusion, 0.1), cut: (0.9 + v) * inten, tint: (0.65 + v) * night * inten,
        wtx: it.x + it.w / 2, wty: it.y + it.h / 2, rt: bl / TS * 1.4 + 1.5, lv: objZ(it) });
    }
    const self = me(), sl = CFG.nightSelfLight | 0;                         // optional small lantern for every player (0 = none: nobody sees without a flame)
    if (sl > 0 && self) lit.push({ spr: lightSpriteFor({}), x: sx(self.rx), y: sy(self.ry) - zpxOf(self) * s, r: sl * s, dif: 0.1, cut: 0.9, tint: 0.2 * night, wtx: self.rx / TS, wty: self.ry / TS, rt: sl / TS * 1.4 + 1.5, lv: self.fl || 0 });
    dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.globalCompositeOperation = 'source-over'; dctx.globalAlpha = 1; dctx.clearRect(0, 0, darkCanvas.width, darkCanvas.height);
    dctx.setTransform(d, 0, 0, d, 0, 0); dctx.fillStyle = 'rgba(5,5,25,' + dark.toFixed(3) + ')'; dctx.fillRect(0, 0, w, h);
    dctx.globalCompositeOperation = 'destination-out';
    const lh64 = LH(), fadeS = S.fadeSet;
    const unhidden = (tx, ty, a, b) => {                                              // the parts of a surface (world y from a to b, in the column of tile tx) that are not covered by a column drawn in front of it (south of it): light must not shine through the rock onto another level
      let segs = [[a, b]];
      for (let cy = ty + 1; cy <= ty + 9 && segs.length; cy++) {
        if (!inMap(tx, cy) || !colAt(tx, cy) || (fadeS && fadeS.has(cy * S.w + tx))) continue;
        const ca = cy * TS - lvl(tx, cy) * lh64, cb = (cy + 1) * TS, next = [];
        for (const [s0, s1] of segs) { const o0 = Math.max(s0, ca), o1 = Math.min(s1, cb); if (o0 >= o1) { next.push([s0, s1]); continue; } if (s0 < o0) next.push([s0, o0]); if (o1 < s1) next.push([o1, s1]); }
        segs = next;
      }
      return segs;
    };
    const lightClip = (g, Lt) => {                                                      // a light shines on the floors of its own level (the top of that height, a tunnel floor) and on the ONE face right above that floor, only where they can be seen
      if (!S.anyLevel) return false;
      g.beginPath();
      const add = (tx, ty, a, b) => { const cw = X(tx + 1) - X(tx); for (const [s0, s1] of unhidden(tx, ty, a, b)) { const y0 = Y(s0 / TS), y1 = Y(s1 / TS); if (y1 > y0) g.rect(X(tx), y0, cw, y1 - y0); } };
      for (let ty = Math.floor(Lt.wty - Lt.rt) - 1; ty <= Math.ceil(Lt.wty + Lt.rt) + 9; ty++) for (let tx = Math.floor(Lt.wtx - Lt.rt); tx <= Math.ceil(Lt.wtx + Lt.rt); tx++) {
        if (!inMap(tx, ty)) continue; const T = lvl(tx, ty);
        if (floorOkC(tx, ty, Lt.lv)) add(tx, ty, ty * TS - Lt.lv * lh64, (ty + 1) * TS - Lt.lv * lh64);
        const j = Lt.lv + 1; if (j <= T && solidC(tx, ty, j) && !solidC(tx, ty + 1, j)) add(tx, ty, (ty + 1) * TS - j * lh64, (ty + 1) * TS - (j - 1) * lh64);
      }
      g.clip(); return true;
    };
    for (const Lt of lit) { dctx.save(); lightClip(dctx, Lt); for (let k = 0; k < 2; k++) { dctx.globalAlpha = clamp(Lt.cut * (k ? 0.5 : 1.15), 0, 1); const rr = Lt.r * (1 + Lt.dif * k); dctx.drawImage(Lt.spr, Lt.x - rr, Lt.y - rr, rr * 2, rr * 2); } dctx.restore(); }
    dctx.globalAlpha = 1; dctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(darkCanvas, 0, 0, dw, dh, 0, 0, canvas.width, canvas.height); ctx.restore(); ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';                               // the colour of the flames
    for (const Lt of lit) { ctx.save(); lightClip(ctx, Lt); ctx.globalAlpha = clamp(Lt.tint * 0.35, 0, 1); ctx.drawImage(Lt.spr, Lt.x - Lt.r, Lt.y - Lt.r, Lt.r * 2, Lt.r * 2); ctx.restore(); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  if (S.real) drawFog(x0, x1, y0, y1, X, Y);

  // click marker
  if (S.marker && now - S.marker.t < 0.7) {
    const k = (now - S.marker.t) / 0.7, r = (12 + 22 * k) * s; ctx.strokeStyle = (S.marker.atk ? 'rgba(255,90,90,' : S.marker.chop ? 'rgba(255,200,80,' : 'rgba(255,255,255,') + (1 - k).toFixed(2) + ')'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(sx(S.marker.x), sy(S.marker.y - (S.marker.z || 0)), r, r * 0.55, 0, 0, 7); ctx.stroke();
  }
  canvas.style.cursor = tool === WALK ? ((hoverW && entityAt(hoverW[0], hoverW[1])) || (hover && ((hover.face === 1 && ((hover.dir || hover.band) ? canDigC(hover[0], hover[1]) : canDigFace(hover[0], hover[1]))) || interactAt(hover[0], hover[1]) || enemyBuildingAt(hover[0], hover[1]))) ? 'pointer' : 'default') : 'crosshair';
}

// REAL mode: ground your team has never seen is black, ground it saw before but cannot see now is dimmed (what stands there is the last thing it saw)
let fogBuf = null;
function drawFog(x0, x1, y0, y1, X, Y) {
  const ax = Math.max(0, x0), bx = Math.min(S.w - 1, x1), ay = Math.max(0, y0), by = Math.min(S.h - 1, y1), cw = bx - ax + 1, ch = by - ay + 1; if (cw <= 0 || ch <= 0) return;
  if (!fogBuf || fogBuf.length < cw * ch) fogBuf = new Uint8Array(cw * ch); else fogBuf.fill(0, 0, cw * ch);
  const mark = (px, py, R) => { for (let y = Math.max(ay, Math.floor(py - R)); y <= Math.min(by, Math.ceil(py + R)); y++) for (let x = Math.max(ax, Math.floor(px - R)); x <= Math.min(bx, Math.ceil(px + R)); x++) { const dx = x + 0.5 - px, dy = y + 0.5 - py; if (dx * dx + dy * dy <= R * R) fogBuf[(y - ay) * cw + (x - ax)] = 1; } };
  for (const p of S.players.values()) if (p.team === S.myTeam && p.hp !== 0 && p.rx !== undefined) mark(p.rx / TS, p.ry / TS, S.visP);
  for (const o of S.objs.values()) { const bd = BUILDING[o.type], owner = bd && bd.castle ? (bd.castle === 'blue' ? 2 : 1) : o.team; if (owner === S.myTeam) mark(o.x + o.w / 2, o.y + o.h / 2, S.visB + Math.max(o.w, o.h) / 2); }
  for (let ty = ay; ty <= by; ty++) {
    let tx = ax;
    while (tx <= bx) {
      const st = i2 => !S.known[ty * S.w + i2] ? 2 : fogBuf[(ty - ay) * cw + (i2 - ax)] ? 0 : 1, s0 = st(tx); let e = tx;
      while (e + 1 <= bx && st(e + 1) === s0) e++;
      if (s0) { ctx.fillStyle = s0 === 2 ? '#000' : 'rgba(0,0,0,0.5)'; ctx.fillRect(X(tx), Y(ty), X(e + 1) - X(tx), Y(ty + 1) - Y(ty)); }
      tx = e + 1;
    }
  }
}

// An animated flame (bd.fire = a row of frames). Its centre is the middle of the building + offset [x, y] pixels (+ right, + down).
// ---- fires that burn wood: fuel is counted down here between the server's messages (each unit lasts bd.fuel.seconds) ----
function fuelNow(o, bd) { return Math.max(0, (o.fuel || 0) - (now - (o.fuelT || now)) / (bd.fuel.seconds || 30)); }
const isLit = (o, bd) => !bd._fuelOk || fuelNow(o, bd) > 0;
function fuelLight(o, bd) { if (!bd._fuelOk) return 1; const dim = clamp(bd.fuel.dim === undefined ? 0.6 : bd.fuel.dim, 0, 1); return dim + (1 - dim) * clamp(fuelNow(o, bd) / (bd.fuel.capacity || 10), 0, 1); }
function drawFuel(o, bd, px, y, dw, s) {                                    // "7/10" and a small bar above the building
  const cap = bd.fuel.capacity || 10, f = fuelNow(o, bd), k = clamp(f / cap, 0, 1), bw = 40 * s, bx = px - bw / 2, by = y - 12 * s;
  ctx.fillStyle = '#000b'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6 * s + 2); ctx.fillStyle = f > 0 ? (k > 0.3 ? '#f0a020' : '#e05030') : '#555'; ctx.fillRect(bx, by, bw * k, 6 * s);
  ctx.font = 'bold ' + Math.max(9, Math.round(11 * s)) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#000c'; const txt = Math.ceil(f - 1e-6) + '/' + cap + ' ' + (bd.fuel.item || 'Wood');
  ctx.strokeText(txt, px, by - 3 * s); ctx.fillStyle = f > 0 ? '#fff' : '#ff9a8a'; ctx.fillText(txt, px, by - 3 * s); ctx.textAlign = 'start';
}
function drawFire(bd, px, py, s, dOff, dSize) {
  const F = bd.fire, im = bd._fire; if (!F || !im) return false;
  const n = F.frames || 1, fr = F.frame || [im.width / n, im.height], k = Math.floor(now / (F.seconds || 0.12)) % n, off = F.offset || dOff, [dw, dh] = F.size || dSize || fr;
  ctx.drawImage(im, k * fr[0], (F.row || 0) * fr[1], fr[0], fr[1], px + (off[0] - dw / 2) * s, py + (off[1] - dh / 2) * s, dw * s, dh * s);
  return true;
}
function drawTeamMark(o, bd, s, X, Y) {        // a small flag in the team colour on a team's building, and a health bar once it is damaged
  if (!bd || bd.isMaterial) return;
  const x = X(o.x), y = Y(o.y), dw = X(o.x + o.w) - x, max = healthOf(bd), cur = o.bhp || max;
  if (o.team && !bd.castle && !bd.cliff && !bd.slope) { const fx = x + dw - 12 * s, fy = y + 4 * s; ctx.fillStyle = '#2a1a0c'; ctx.fillRect(fx, fy, 2 * s, 22 * s); ctx.fillStyle = TEAM_COLOR[o.team]; ctx.beginPath(); ctx.moveTo(fx + 2 * s, fy); ctx.lineTo(fx + 15 * s, fy + 5 * s); ctx.lineTo(fx + 2 * s, fy + 10 * s); ctx.fill(); }
  if (max > 0 && cur < max) { const bw = Math.min(dw, 96 * s), bx = x + (dw - bw) / 2, by = y - 6 * s, k = clamp(cur / max, 0, 1); ctx.fillStyle = '#000a'; ctx.fillRect(bx - 1, by - 1, bw + 2, 7 * s + 2); ctx.fillStyle = k > 0.5 ? '#4ccf5a' : k > 0.25 ? '#e0b030' : '#e04040'; ctx.fillRect(bx, by, bw * k, 7 * s); }
}
function slopeFlip(o, bd) {          // a slope is drawn for a cliff on ONE side (bd.slopeFaces: 'right' by default); when the cliff (or its wall) is on the other side, the picture is turned over
  const L0 = lvl(o.x, o.y), side = (x, y) => lvl(x, y) > L0, e = side(o.x + o.w, o.y), w = side(o.x - 1, o.y);
  if (e === w) return false;
  return (e ? 'right' : 'left') !== (bd.slopeFaces === 'left' ? 'left' : 'right');
}
function drawWallPiece(o, bd, X, Y) {                                        // a wall (a normal building drawn with a cliff-style picture), placed on the ground like a cliff block: the top is the tile itself (joined to the wall pieces around it), the face is drawn on the tile below it
  const A = CFG.autotile, B = A.bits, im = bd._img, k = cliffCfg(bd), same = (tx, ty) => { const n = objAtTile(tx, ty); return !!n && n.type === o.type; };
  for (let r = 0; r < o.h; r++) for (let q = 0; q < o.w; q++) {
    const tx = o.x + q, ty = o.y + r, m = (same(tx, ty - 1) ? B.N : 0) | (same(tx + 1, ty) ? B.E : 0) | (same(tx, ty + 1) ? B.S : 0) | (same(tx - 1, ty) ? B.W : 0), idx = A.maskToTile[m];
    ctx.drawImage(im, (idx % 4) * TS, Math.floor(idx / 4) * TS, TS, TS, X(tx), Y(ty), X(tx + 1) - X(tx), Y(ty + 1) - Y(ty));
    if (same(tx, ty + 1)) continue;                                           // another wall piece below: no face here
    const w = same(tx - 1, ty) && !same(tx - 1, ty + 1), e = same(tx + 1, ty) && !same(tx + 1, ty + 1);
    ctx.drawImage(im, (w && e ? k.col.middle : e ? k.col.left : w ? k.col.right : k.col.single) * TS, k.faceRow * TS, TS, TS, X(tx), Y(ty + 1), X(tx + 1) - X(tx), Y(ty + 2) - Y(ty + 1));
  }
}
function drawBuilding(o, bd, px, py, s, X, Y) {
  const x = X(o.x), y = Y(o.y), dw = X(o.x + o.w) - x, dh = Y(o.y + o.h) - y, half = TS / 2 * s;
  if (!bd) { ctx.fillStyle = '#c040c0'; ctx.fillRect(x, y, dw, dh); return; }
  if (bd.isMaterial) { drawMaterial(o, bd, px, py, s, x, y, dw, dh); return; }                      // type without an entry in CFG.buildings
  const lit = isLit(o, bd), own = bd.sprite && bd._img && (bd.draw === 'torch' || bd.draw === 'campfire');       // a picture was given for a torch / campfire: it is drawn instead of the built-in one
  if (bd.draw === 'torch' && !own) {
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(px - 3 * s, py - 14 * s, 6 * s, 30 * s);
    ctx.fillStyle = '#3d2a16'; ctx.fillRect(px - 5 * s, py - 16 * s, 10 * s, 5 * s);
    if (lit && !drawFire(bd, px, py, s, [0, -26])) flame(px, py - 14 * s, s, o, 22);
  } else if (bd.draw === 'campfire' && !own) {
    if (bd._img) ctx.drawImage(bd._img, 0, 0, bd._img.width, bd._img.height, px - half, py - half, TS * s, TS * s);
    else { ctx.fillStyle = '#6b4a2a'; for (const a of [-0.5, 0.5]) { ctx.save(); ctx.translate(px, py + 10 * s); ctx.rotate(a); ctx.fillRect(-22 * s, -4 * s, 44 * s, 8 * s); ctx.restore(); } }
    if (lit && !drawFire(bd, px, py, s, [0, -24], [TS, TS])) flame(px, py + 6 * s, s, o, 40);
  } else if (bd.wall && bd._img && bd._img.width >= 4 * TS && bd._img.height >= 5 * TS) {
    drawWallPiece(o, bd, X, Y);
  } else if (bd.sprite && bd._img) {
    const P_ = bd.sprite, n = P_.frames || 1, f = Math.floor(now / (P_.seconds || 0.2)) % n, fr = P_.frame || [bd._img.width / n, bd._img.height], off = (P_.offsetY || 0) * s, row = (P_.row || 0) * fr[1];
    const flip = bd.slope && slopeFlip(o, bd); if (flip) { ctx.save(); ctx.translate(px, 0); ctx.scale(-1, 1); ctx.translate(-px, 0); }
    if (P_.size) { const size = P_.size * s, ww = size * fr[0] / fr[1]; ctx.drawImage(bd._img, f * fr[0], row, fr[0], fr[1], px - ww / 2, py - size / 2 + off, ww, size); }
    else ctx.drawImage(bd._img, f * fr[0], row, fr[0], fr[1], x, y + off, dw, dh);                                  // stretched over the whole footprint
    if (flip) ctx.restore();
  } else { ctx.fillStyle = bd.color; ctx.fillRect(x + dw * 0.1, y + dh * 0.1, dw * 0.8, dh * 0.8); }      // plain coloured square
  if (lit) { if (own) drawFire(bd, px, py, s, bd.draw === 'torch' ? [0, -26] : [0, -24], bd.draw === 'campfire' ? [TS, TS] : undefined);
    else if (bd.draw !== 'torch' && bd.draw !== 'campfire') drawFire(bd, px, py, s, [0, 0]); }
  if (bd._fuelOk) drawFuel(o, bd, px, y, dw, s);                 // a flame row on top of any other building (a lamp ...)
}
function drawMaterial(o, bd, px, py, s, x, y, dw, dh) {
  const P_ = bd.sprite, off = ((P_ && P_.offsetY) || 0) * s, stump = o.state === 2, hitting = o.state === 1 || (o.hitAt !== undefined && now - o.hitAt < 0.35), shake = hitting ? Math.sin(now * 50) * 2 * s : 0;
  if (P_ && bd._img) {
    const fr = P_.frame || [bd._img.width, bd._img.height];
    let f = null, list = null;
    if (bd._frames) { list = bd._frames[stump ? 'REMAIN' : hitting ? 'CHOPPING' : 'IDLE'] || (stump ? null : bd._frames.IDLE); f = list && list.length ? (stump ? list[0] : frameOf(list, now + o.noise * 3, P_.seconds || 0.15)) : null; }
    if (!f && !bd._frames) f = [0, 0, Math.min(fr[0], bd._img.width), Math.min(fr[1], bd._img.height)];
    if (f) {
      if (P_.size) { const size = P_.size * s, ww = size * f[2] / f[3]; ctx.drawImage(bd._img, f[0], f[1], f[2], f[3], px - ww / 2 + shake, py - size / 2 + off, ww, size); }
      else ctx.drawImage(bd._img, f[0], f[1], f[2], f[3], x + shake, y + off, dw, dh);                       // stretched over the whole footprint
    }
  } else if (stump) { ctx.fillStyle = '#5a3b1c'; ctx.beginPath(); ctx.ellipse(px, py + 8 * s, 14 * s, 8 * s, 0, 0, 7); ctx.fill(); }
  else {
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(px - 6 * s + shake, py - 6 * s, 12 * s, 26 * s);
    ctx.fillStyle = hitting ? '#3f9a3f' : '#2f7d32'; ctx.beginPath(); ctx.arc(px + shake, py - 22 * s, 24 * s, 0, 7); ctx.fill();
  }
  const maxHp = stump ? (bd.stumpHp === true ? bd.hp : (bd.stumpHp | 0)) : bd.hp;
  if (maxHp > 0 && o.hitAt !== undefined && now - o.hitAt < 3 && o.hp < maxHp && (!stump || o.hp > 0)) {          // health bar for a moment after a hit
    const bw = 44 * s, bx = px - bw / 2, by = py - (stump ? 0 : (P_ && P_.size ? P_.size * 0.5 : 50)) * s + (stump ? -30 : 14) * s + off;
    ctx.fillStyle = '#000a'; ctx.fillRect(bx - 1, by - 1, bw + 2, 7 * s + 2); ctx.fillStyle = stump ? '#e0a040' : '#e04040'; ctx.fillRect(bx, by, bw * o.hp / maxHp, 7 * s);
  }
}
function flame(px, py, s, o, size) {          // simple animated flame, bottom centre at (px, py)
  const t = now * 9 + o.phase, k = 1 + 0.12 * Math.sin(t) + 0.08 * Math.sin(t * 2.3);
  for (const [r, col] of [[1, '#ff6a1a'], [0.68, '#ffb52e'], [0.38, '#fff0a0']]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(px + Math.sin(t * 1.3) * size * 0.05 * s, py - size * r * k * 0.55 * s, size * 0.32 * r * s, size * 0.55 * r * k * s, 0, 0, 7); ctx.fill();
  }
}

let lastHudT = -1, lastHudHtml = '';
function hud() {
  if (now - lastHudT < 0.2) return; lastHudT = now;                                          // the text changes slowly: 5 times a second is plenty (and does not make the phone redo the page layout every frame)
  const hh = String(Math.floor(S.minutes / 60) % 24), mm = String(Math.floor(S.minutes) % 60).padStart(2, '0');
  const names = [...S.players.values()].map(p => (p.id === S.myId ? '\u25B6 ' : '') + p.name).join(', ');
  const help = tool === WALK ? 'Click to walk - click a tree, rock or animal to work - click a player or an enemy building to attack / heal - menus below to build' : tool.name + ' - click or drag' + (tool.kind === 'tile' || tool.kind === 'level' ? ' (hold Shift: rectangle)' : '') + ' | right click: erase';
  const mo = me(), mch = myClass(), xpv = S.xp, hpTxt = mo && mch ? ' &nbsp; ' + mch.name + ' HP <b>' + (mo.hp === undefined ? '' : mo.hp + '/' + Math.round((mch.hp || 100) * lvMul('hp', mo.level))) + '</b>' : '';
  const xpTxt = xpv ? ' &nbsp; Lv <b>' + xpv.level + '</b> <span style="display:inline-block;width:80px;height:8px;background:#0009;border:1px solid #fff7;vertical-align:middle"><span style="display:block;height:100%;width:' + (xpv.to > xpv.from ? clamp((xpv.xp - xpv.from) / (xpv.to - xpv.from), 0, 1) * 100 : 100).toFixed(0) + '%;background:#7dff8a"></span></span> <small>' + Math.floor(xpv.xp - xpv.from) + '/' + Math.ceil(xpv.to - xpv.from) + ' xp</small>' : '';
  const teamTxt = S.myTeam ? '<b style="color:' + TEAM_LABEL[S.myTeam] + '">' + TEAM_NAME[S.myTeam] + ' team</b> &nbsp; ' : '';
  const html = teamTxt + hh + ':' + mm + hpTxt + xpTxt + ' &nbsp; ' + ITEM_NAMES.map((n, i) => itemHtml(n, S.items[i] || 0) + (CFG.survival && n === CFG.survival.food && mch && mch.hunger ? ' <small>(-' + mch.hunger + '/s)</small>' : '')).join(' &nbsp; ') + (mo && mo.starving ? ' &nbsp; <b style="color:#ff6a6a">STARVING</b>' : '') + '<br><small>' + help + '</small><br><small>' + names + '</small>';
  if (html !== lastHudHtml) { lastHudHtml = html; $('hud').innerHTML = html; }                // only touch the page when the text really changed
}


// ---- sound: every building, material, character and creature can have a  sound: { ... }  block in content.json (made in the editor's Sound section); files are in assets/audio/ ----
const AUD = (() => {
  const MAXLOOPS = 8, CKEYS = ['idle', 'move', 'hurt', 'attack'], LONG = new Set(['move', 'chop', 'pick', 'knife', 'fish', 'gather']);
  let ctx = null, master = null, active = 0, preloaded = false, muted = localStorage.getItem('tbMute') === '1', loopT = 0;
  const bufs = new Map(), durs = new Map(), aloops = new Map(), warned = new Set(), loops = new Map(), lastPlay = new Map(), lastPick = new Map(), lists = new Map();
  const ensure = () => { if (ctx) return ctx; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination); return ctx; };
  const unlock = () => { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); };
  for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, unlock, { passive: true });
  const list = v => { if (Array.isArray(v)) return v; const k = String(v || ''); if (!lists.has(k)) lists.set(k, k.split(',').map(s => s.trim()).filter(Boolean)); return lists.get(k); };
  const choose = (v, key) => { const l = list(v); if (!l.length) return ''; if (l.length === 1) return l[0]; let i, tries = 0; do { i = Math.floor(Math.random() * l.length); } while (i === lastPick.get(key) && ++tries < 5); lastPick.set(key, i); return l[i]; };
  let packP = null, pack = null;
  const packReady = () => packP || (packP = fetch('assets/audio/sounds.pack', { cache: 'no-cache' })      // all sounds in ONE file (made by pack_sounds.bat): one request, no per-sound downloads
    .then(r => r.ok ? r.arrayBuffer() : null)
    .then(ab => { if (!ab) return; const hl = new DataView(ab).getUint32(0, true), idx = new Map(JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, hl))).map(e => [e.n, [4 + hl + e.o, e.l]])); pack = { ab, idx }; console.log('[audio] sounds.pack loaded:', idx.size, 'sounds'); })
    .catch(e => { console.warn('[audio] sounds.pack not usable, single files are used', e && e.message || e); }));
  const load = name => {
    if (!bufs.has(name)) bufs.set(name, (async () => {
      try {
        await packReady(); const e = pack && pack.idx.get(name); let ab;
        if (e) ab = pack.ab.slice(e[0], e[0] + e[1]);
        else { const r = await fetch('assets/audio/' + name); if (!r.ok) throw new Error('HTTP ' + r.status); ab = await r.arrayBuffer(); }
        const buf = await new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)); durs.set(name, buf.duration); return buf;
      } catch (e) { if (!warned.has(name)) { warned.add(name); console.warn('[audio] cannot load', name, e && e.message || e); } return null; }
    })());
    return bufs.get(name);
  };
  const spatial = (x, y, radius) => {                                                    // volume falls with the distance to the camera (the player), the sound pans left / right
    const [lx, ly] = camPos(), R = radius * TS, d = Math.hypot(x - lx, y - ly); if (d >= R) return null;
    return { g: Math.pow(1 - d / R, 2), pan: clamp((x - lx) / (R * 0.6), -1, 1) };
  };
  const node = (g, pan) => { const gn = ctx.createGain(); gn.gain.value = g; let end = gn; if (ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = pan; gn.connect(pn); end = pn; } end.connect(master); return gn; };
  function play(sn, key, x, y, o = {}) {                                                // one sound from the block sn at a world position (no position = the player's own, full volume)
    if (!sn || !sn[key] || !ensure() || ctx.state !== 'running') return;
    const ck = key + '|' + (o.id === undefined ? '' : o.id); if (now - (lastPlay.get(ck) || -9) < (o.cool === undefined ? 0.08 : o.cool)) return; lastPlay.set(ck, now);
    const sp = x === undefined ? { g: 1, pan: 0 } : spatial(x, y, sn.radius || o.r || 10); if (!sp || sp.g < 0.01) return;
    const name = choose(sn[key], ck); if (!name) return;
    load(name).then(buf => { if (!buf) return; const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = 1 + (Math.random() - 0.5) * 0.12; if (active >= 24) return; const gn = node(sp.g * (sn.volume === undefined ? 1 : sn.volume), sp.pan); src.connect(gn); active++; src.onended = () => { active--; try { src.disconnect(); gn.disconnect(); } catch (e) {} }; src.start(); });
  }
  const startLoop = (name, fromStart) => {
    const L = { name, dead: false, gn: ctx.createGain(), pn: ctx.createStereoPanner ? ctx.createStereoPanner() : null, src: null }; L.gn.gain.value = 0;
    if (L.pn) { L.gn.connect(L.pn); L.pn.connect(master); } else L.gn.connect(master);
    load(name).then(buf => { if (L.dead || !buf) return; L.src = ctx.createBufferSource(); L.src.buffer = buf; L.src.loop = true; L.src.connect(L.gn); L.src.start(0, fromStart ? 0 : Math.random() * buf.duration); });
    return L;
  };
  const stopLoop = (L, tc = 0.06) => { L.dead = true; L.gn.gain.setTargetAtTime(0, ctx.currentTime, tc); setTimeout(() => { try { if (L.src) { L.src.stop(); L.src.disconnect(); } L.gn.disconnect(); } catch (e) {} }, Math.max(500, tc * 6000)); };
  function updateLoops() {                                                               // the sounds of buildings that spread around them: the nearest few play, the rest are silent
    const want = [];
    for (const o of S.objs.values()) {
      const bd = BUILDING[o.type], sn = bd && bd.sound; if (!sn || !(sn.loop || sn.loopOff)) continue;
      const lit = !bd._fuelOk || isLit(o, bd), name = list(lit ? sn.loop : sn.loopOff)[0]; if (!name) continue;
      const sp = spatial((o.x + o.w / 2) * TS, (o.y + o.h / 2) * TS, sn.radius || 8); if (sp) want.push({ id: o.id, name, sp, v: sp.g * (sn.volume === undefined ? 1 : sn.volume) });
    }
    want.sort((a, b) => b.v - a.v); const keep = new Set(), t = ctx.currentTime;
    for (const w of want.slice(0, MAXLOOPS)) {
      keep.add(w.id); let L = loops.get(w.id);
      if (L && L.name !== w.name) { stopLoop(L); loops.delete(w.id); L = null; }
      if (!L) { L = startLoop(w.name); loops.set(w.id, L); }
      L.gn.gain.setTargetAtTime(w.v, t, 0.2); if (L.pn) L.pn.pan.setTargetAtTime(w.sp.pan, t, 0.2);
    }
    for (const [id, L] of loops) if (!keep.has(id)) { stopLoop(L); loops.delete(id); }
  }
  const actorLoop = (id, name, sn, o) => {                                              // a sound that plays all the time while the actor does this (walking ...) and stops with it
    let L = aloops.get(id); if (L && L.name !== name) { stopLoop(L); aloops.delete(id); L = null; }
    const sp = spatial(o.rx, o.ry, sn.radius || 10), v = sp ? sp.g * (sn.volume === undefined ? 1 : sn.volume) : 0;
    if (!L) { if (!sp || aloops.size >= 8) return; L = startLoop(name, true); aloops.set(id, L); }
    L.gn.gain.setTargetAtTime(v, ctx.currentTime, 0.05); if (L.pn && sp) L.pn.pan.setTargetAtTime(sp.pan, ctx.currentTime, 0.05);
  };
  function actors(creature, cfgOf, map, tag) {                                           // footsteps and the sound of the action an actor is doing, repeated with its animation
    const seen = new Set();
    for (const o of map.values()) {
      const cfg = cfgOf(o), sn = cfg && cfg.sound; if (!sn) continue;
      const code = o.anim | 0, key = creature ? CKEYS[code] : ROW_KEYS[code];
      let lp = key && sn[key + 'Loop'] ? list(sn[key + 'Loop'])[0] : '', auto = false;
      if (!lp && key && LONG.has(key) && sn[key]) { const nm = list(sn[key])[0]; if ((durs.get(nm) || 0) >= 1.2) { lp = nm; auto = true; } }     // a LONG sound in a walking / working field is a loop: it plays as long as the action lasts, not once
      if (lp) { seen.add(tag + o.id); actorLoop(tag + o.id, lp, sn, o); }
      if (key !== o._sk) { o._sk = key; o._sn = key === 'move' ? now + 0.05 : key === 'idle' ? now + 4 + Math.random() * 10 : now + cycle(cfg, code, creature) * (sn.offset === undefined ? 0.5 : sn.offset); }
      if (now < o._sn) continue;
      if (key === 'move') { if (!lp) play(sn, 'move', o.rx, o.ry, { id: o.id, cool: 0.12 }); o._sn = now + (sn.stepEvery || 0.38); }
      else if (key === 'idle') { if (creature) play(sn, 'idle', o.rx, o.ry, { id: o.id }); o._sn = now + 8 + Math.random() * 14; }
      else if (sn[key] && !auto) { play(sn, key, o.rx, o.ry, { id: o.id, cool: 0.15 }); o._sn = now + cycle(cfg, code, creature); }
      else o._sn = Infinity;
    }
    for (const [id, L] of aloops) if (id.startsWith(tag) && !seen.has(id)) { stopLoop(L); aloops.delete(id); }
  }
  const bioLoops = new Map(); let bioT = 0, placeT = 0;
  function updateBiomes() {                                                              // the background sound of the ground around you: every biome (and the sea) that is near plays, the more of it around you the louder
    const m = me(); if (!m) return;
    const R = 8, cx = Math.floor(m.rx / TS), cy = Math.floor(m.ry / TS), n = CFG.biomes.length, wt = new Float32Array(n + 1); let total = 0;
    for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) {
      if (!inMap(x, y)) continue; if (S.real && !S.known[y * S.w + x]) continue;
      const d = Math.hypot(x - cx, y - cy); if (d > R) continue; const w = 1 - d / R, t = Math.min(tileVal(x, y), n); wt[t] += w; total += w;
    }
    const night = daylight() < 0.3, t = ctx.currentTime;
    for (let i = 0; i <= n; i++) {
      const sn = i === 0 ? CFG.seaSound : (CFG.biomes[i - 1] && CFG.biomes[i - 1].sound);
      const name = sn ? list(night && sn.loopNight ? sn.loopNight : sn.loop)[0] : '', frac = total ? wt[i] / total : 0;
      let L = bioLoops.get(i);
      if (L && (L.name !== name || frac < 0.02)) { stopLoop(L, 0.7); bioLoops.delete(i); L = null; }
      if (!name || frac < 0.05) continue;
      if (!L) { L = startLoop(name, false); bioLoops.set(i, L); }
      L.gn.gain.setTargetAtTime(frac * (sn.volume === undefined ? 0.5 : sn.volume), t, 0.7);
    }
  }
  const cycle = (cfg, code, creature) => { const l = animList(cfg._anim || {}, code, creature ? CREATURE_CHAIN : ANIM_CHAIN, cfg.rows); return Math.max(0.25, (l ? l.length : 1) * ((cfg.sprite && cfg.sprite.seconds) || 0.15)); };
  const chOf = p => CFG.characters[Math.min(p.cls || 0, CFG.characters.length - 1)];
  const at = o => [(o.x + o.w / 2) * TS, (o.y + o.h / 2) * TS];
  const api = {
    preload() {                                                                          // every sound file named in content.json is fetched and decoded once, before it is needed
      if (preloaded || !ensure()) return; preloaded = true; const names = new Set();
      const add = sn => { if (sn) for (const k of Object.keys(sn)) if (typeof sn[k] === 'string') list(sn[k]).forEach(n => { if (/\.(ogg|wav|mp3|m4a|flac)$/i.test(n)) names.add(n); }); };
      for (const kind of ['buildings', 'materials', 'characters', 'creatures', 'biomes']) for (const e of CFG[kind]) add(e.sound);
      add(CFG.seaSound);
      const q = [...names], worker = async () => { while (q.length) await load(q.shift()); }; worker(); worker(); worker();
    },
    stopAll() { for (const m of [loops, aloops, bioLoops]) { for (const L of m.values()) stopLoop(L, 0.4); m.clear(); } },
    update(dt) {
      placeT -= dt; if (placeT <= 0) { placeT = 0.4; if (api.place) api.place(); }
      if (!ctx || ctx.state !== 'running') return;
      if (!preloaded) api.preload();
      actors(false, chOf, S.players, 'p'); actors(true, c => CFG.creatures[c.type], S.creatures, 'c');
      loopT -= dt; if (loopT <= 0) { loopT = 0.15; updateLoops(); }
      bioT -= dt; if (bioT <= 0) { bioT = 0.25; updateBiomes(); }
    },
    objState(o, m) {
      const bd = BUILDING[o.type], sn = bd && bd.sound; if (!sn) return; const [x, y] = at(o);
      if (bd.isMaterial) { if (m.state === 1 || m.hp < o.hp) play(sn, 'hit', x, y, { id: o.id, cool: 0.1 }); if (m.state === 2 && o.state !== 2) play(sn, 'down', x, y, { id: o.id }); }
      else if (bd._fuelOk && m.fuel > fuelNow(o, bd) + 0.5) play(sn, 'use', x, y, { id: o.id });       // somebody filled the fire
    },
    objAdd(m) { const bd = BUILDING[m.type], sn = bd && bd.sound; if (sn && S.joined) { const [x, y] = at(m); play(sn, 'built', x, y, { id: m.id }); } },
    objRemove(o) { const bd = BUILDING[o.type], sn = bd && bd.sound; if (!sn) return; const [x, y] = at(o); if (bd.isMaterial) { if (o.hitAt !== undefined && now - o.hitAt < 1.5) play(sn, 'down', x, y, { id: o.id }); } else play(sn, 'destroyed', x, y, { id: o.id }); },
    cls(p) {                                                                             // somebody became another character: the building he stood at (Woodcutting ...) answers, else the character's own sound
      const ch = CFG.characters[p.cls]; if (!ch) return; let best = null, bd2 = 5 * TS;
      for (const o of S.objs.values()) { const bd = BUILDING[o.type]; if (!bd || bd.becomes !== ch.name || !bd.sound || !bd.sound.use) continue; const [x, y] = at(o), d = Math.hypot(x - p.x, y - p.y); if (d < bd2) { bd2 = d; best = bd; } }
      if (best) play(best.sound, 'use', p.x, p.y, { id: 'cls' + p.id }); else if (ch.sound) play(ch.sound, 'change', p.x, p.y, { id: 'cls' + p.id });
    },
    hurt(o, creature) { const cfg = creature ? CFG.creatures[o.type] : chOf(o); if (cfg && cfg.sound) play(cfg.sound, 'hurt', o.rx, o.ry, { id: o.id, cool: 0.2 }); },
    gone(o) { if (!o || o.hurtAt === undefined || now - o.hurtAt > 2) return; const cfg = CFG.creatures[o.type]; if (cfg && cfg.sound) play(cfg.sound, 'die', o.rx, o.ry, { id: 'die' + o.id }); },
  };
  const btn = document.createElement('button'); btn.id = 'mutebtn'; btn.style.cssText = 'position:fixed;z-index:60;display:none;cursor:pointer;align-items:center;justify-content:center;box-sizing:border-box';
  const show = () => { btn.textContent = muted ? '\uD83D\uDD07' : '\uD83D\uDD0A'; btn.title = muted ? 'Sound is off (click to turn it on)' : 'Sound is on (click to mute)'; }; show();
  const COPY = ['backgroundColor', 'backgroundImage', 'borderRadius', 'boxShadow', 'color', 'fontFamily', 'fontSize', 'fontWeight', 'opacity', 'lineHeight'];
  function placeBtn() {                                                                  // it looks like the map button and sits right under it (under the zoom buttons too, if they are there)
    const mb = document.getElementById('mapbtn'); if (!mb) return; const cs = getComputedStyle(mb);
    if (cs.display === 'none') { btn.style.display = 'none'; return; }
    const r = mb.getBoundingClientRect(); let bottom = r.bottom;
    for (const id of ['zoomin', 'zoomout']) { const z = document.getElementById(id); if (!z) continue; const zr = z.getBoundingClientRect(); if (zr.width && Math.abs(zr.left - r.left) < 40 && zr.top >= r.top - 2) bottom = Math.max(bottom, zr.bottom); }
    for (const p of COPY) btn.style[p] = cs[p];
    btn.style.border = cs.borderTopWidth + ' ' + cs.borderTopStyle + ' ' + cs.borderTopColor;
    btn.style.width = r.width + 'px'; btn.style.height = r.height + 'px'; btn.style.left = r.left + 'px'; btn.style.top = (bottom + 8) + 'px'; btn.style.display = 'flex'; btn.style.opacity = '1';
  }
  addEventListener('resize', placeBtn);
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); unlock(); muted = !muted; localStorage.setItem('tbMute', muted ? '1' : '0'); if (master) master.gain.value = muted ? 0 : 1; show(); });
  document.body.appendChild(btn); api.place = placeBtn;
  return api;
})();

let last = performance.now(), lastMapT = -1;
function frame(t) {
  const dt = Math.min(0.1, (t - last) / 1000); last = t; now += dt;
  if (S.joined) {
    if (S.victoryObj) {                                                          // walking to a victory building: when he stands next to it, the game is won
      const vo = S.objs.get(S.victoryObj), vm = me();
      if (!vo || !vm) S.victoryObj = 0;
      else { const dx = Math.max(vo.x * TS - vm.rx, 0, vm.rx - (vo.x + vo.w) * TS), dy = Math.max(vo.y * TS - vm.ry, 0, vm.ry - (vo.y + vo.h) * TS); if (Math.hypot(dx, dy) <= TS * 0.9) { S.victoryObj = 0; showVictory(BUILDING[vo.type]); } }
    }
    for (const p of S.players.values()) {
      if (p.pendingName) { p.rx = p.x; p.ry = p.y; delete p.pendingName; }
      const k = 1 - Math.exp(-dt * 18); if (Math.hypot(p.x - p.rx, p.y - p.ry) > 300) { p.rx = p.x; p.ry = p.y; } else { p.rx += (p.x - p.rx) * k; p.ry += (p.y - p.ry) * k; }
    }
    for (const p of S.creatures.values()) { const k = 1 - Math.exp(-dt * 14); if (Math.hypot(p.x - p.rx, p.y - p.ry) > 200) { p.rx = p.x; p.ry = p.y; } else { p.rx += (p.x - p.rx) * k; p.ry += (p.y - p.ry) * k; } }
    flushWalkDrag(); render(dt); hud(); AUD.update(dt); if (showMap && now - lastMapT > (S.w * S.h > 600000 ? 1.5 : 0.5)) { lastMapT = now; drawMinimap(); }                 // the overview map 2 times a second
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- join ----------------------------------------------------------------------------------
// ---- the first screen: a loading bar while the pictures load; nobody can join before they are all here ----
LOAD.total = countAssets();
const loadBar = document.createElement('div'), loadFill = document.createElement('div');
loadBar.style.cssText = 'width:260px;height:16px;background:#0008;border:2px solid #fff6;border-radius:9px;overflow:hidden';
loadFill.style.cssText = 'height:100%;width:0;background:#3a9a4a;transition:width .15s'; loadBar.appendChild(loadFill); $('join').insertBefore(loadBar, $('status'));
const setBar = (f, text) => { loadFill.style.width = (clamp(f, 0, 1) * 100).toFixed(0) + '%'; $('status').textContent = text; };
myTeam = +localStorage.getItem('tb_team') === 2 ? 2 : 1;                                  // red or blue: chosen here, remembered for next time
const teamRow = document.createElement('div'); teamRow.style.cssText = 'display:flex;gap:10px;justify-content:center';
const teamBtns = [1, 2].map(t => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = TEAM_NAME[t] + ' team';
  b.style.cssText = 'padding:12px 18px;border-radius:10px;border:3px solid transparent;color:#fff;font-size:17px;font-weight:700;background:' + TEAM_COLOR[t];
  b.addEventListener('click', () => { myTeam = t; localStorage.setItem('tb_team', String(t)); paintTeams(); }); teamRow.appendChild(b); return b;
});
const paintTeams = () => teamBtns.forEach((b, i) => { b.style.borderColor = myTeam === i + 1 ? '#fff' : 'transparent'; b.style.opacity = myTeam === i + 1 ? '1' : '0.55'; });
paintTeams(); $('join').insertBefore(teamRow, $('joinbtn'));
$('joinbtn').disabled = true; $('joinbtn').textContent = 'Loading...';
LOAD.paint = () => { if (!S.joined) setBar(LOAD.done / LOAD.total, 'Loading pictures ' + Math.min(LOAD.done, LOAD.total) + ' / ' + LOAD.total); };
LOAD.paintMap = f => setBar(f, 'Loading the map ' + (clamp(f, 0, 1) * 100).toFixed(0) + '%');
LOAD.paint();
let retries = 0, assetsReady = null;
const runLoad = () => {                                                                  // starts at once, while the player types his name
  LOAD.done = 0; NET.failed.length = 0; $('joinbtn').disabled = true; $('joinbtn').textContent = 'Loading...'; LOAD.paint();
  return loadAssets().catch(e => { console.warn('loading failed:', e); }).then(() => {
    if (NET.failed.length) { setBar(1, NET.failed.length + ' picture(s) could not be downloaded (' + NET.failed.map(f => f.split('/').pop()).join(', ') + ')'); $('joinbtn').textContent = retries >= 2 ? 'Join anyway' : 'Retry'; }
    else { setBar(1, 'Ready'); $('joinbtn').textContent = DEMO ? 'New game' : 'Join'; }
    $('joinbtn').disabled = false;
  });
};
assetsReady = runLoad();
setInterval(() => { if (S.joined && NET.failed.length && !NET.busy) { NET.busy = true; NET.failed.length = 0; loadAssets().finally(() => { NET.busy = false; }); } }, 15000);      // a picture still missing while playing is asked for again in the background
buildPalette();
$('name').value = localStorage.getItem('tb_name') || '';
$('joinbtn').addEventListener('click', async () => {
  if (NET.failed.length && retries < 2) { retries++; assetsReady = runLoad(); return; }                       // the button says Retry
  myName = ($('name').value || '').trim() || 'Player' + Math.floor(Math.random() * 900 + 100);
  localStorage.setItem('tb_name', myName);
  $('joinbtn').disabled = true; $('joinbtn').textContent = 'Joining...'; setBar(0, 'Connecting...');
  await assetsReady; connect();
});
if (DEMO) {                                                                          // the demo: no name, no team - straight into the game as red
  myTeam = 1; $('name').value = 'Guest'; $('name').style.display = 'none'; teamRow.style.display = 'none';
}
})();
(async () => {
'use strict';
const P = Protocol, $ = id => document.getElementById(id);

// ======================= SETTINGS - edit the numbers / file names here =======================
// Pictures are read from assets/textures. A list of file names means "use the first file that exists".
const CFG = {
  tile: 64,                                                       // pixels per map tile (must match shared/config.h)
  sea: '#1f5fa8',                                                 // colour around your land
  maxPixelRatio: 1.5,                                             // speed on phones: how sharp the picture is drawn (1 = fastest, 2 = sharpest). The art is pixel art: 1.5 looks fine
  materialOutline: false,                                         // true: a yellow outline shows the clickable tiles of a tree / rock under the cursor (buildings you click always show it)
  itemIcons: {},                                                  // little pictures for the items at the top of the screen, by item name: { Wood: 'icon_wood.png', Stone: 'icon_stone.png', Gold: 'icon_gold.png', Meat: 'icon_food.png' } (files in assets/textures). A material / animal can also say itemIcon: 'file.png'
  cliffLevelPx: 64,                                                 // how many pixels high ONE level of a cliff is drawn: 64 = one tile, the face picture as it is (a cliff of level 7 shows 7 faces)
  nightDarkness: 0.98,                                            // how dark the night gets (0 = not at all, 1 = pitch black). Outside the light of a flame, torch or campfire nothing can be seen
  nightSelfLight: 0,                                              // radius (pixels) of a small lantern every player carries at night: 0 = none (you only see near flames), try 90 for a little
  // The neighbour bitmask used by every biome: bit values and, for each mask 0..15, the cell of the 4x4 sheet (column = v % 4, row = floor(v / 4)).
  autotile: {
    bits: { W: 1, S: 2, E: 4, N: 8 },                             // bit added when the neighbour on that side is land
    maskToTile: [15, 14, 3, 2, 12, 13, 0, 1, 11, 10, 7, 6, 8, 9, 4, 5],
    joinNeighbours: true,                                         // true: any land counts as neighbour (biomes meet without a coast). false: only the same biome.
  },

  // ============================ CONTENT: add biomes and buildings here ============================
  // Everything in these two lists shows up in the bottom menus automatically (Environment / Building).

  // BIOMES (menu "Environment"). Each is one 4x4 sheet of 64x64 tiles. The first is tile value 1 (the start island), the second 2, ...
  // up to MAX_BIOMES in shared/config.h. color = map overview colour + fallback when the file is missing + menu highlight.
  // Optional: maskToTile: [...] if that sheet is arranged differently.
  biomes: [
    { name: 'Grass', files: ['grass_autotile.png', 'grass_autotile.jpg', 'grass_autotile.jpeg', 'grass_autotile.webp', 'grass_autotile'], color: '#3f8f3f' },
    // { name: 'Sand', files: ['sand_autotile.png'], color: '#d8c690' },
  ],

  // BUILDINGS (menu "Building"). type = unique number 1..32 (the server stores it). blocks: true = players cannot walk through it
  // (the page tells the server when it joins, no rebuild). light = how far (pixels) you can see around it at night (0 = none).
  // blocks can also say WHICH tiles of a big building block: h rows of w numbers, top row first, 1 = blocks, 0 = walk through. For expand [3, 2]:
  //   blocks: [[0, 1, 0],
  //            [1, 1, 1]]
  // becomes: 'Soldier' = clicking the building (on a tile marked in blocks, or any tile if none is marked) makes the player walk up to it and turn
  //   into that character (a name from the characters list below): barracks -> soldier, church -> saint ...
  // How it is drawn - use ONE of:
  //   draw: 'torch' | 'campfire'                        built-in animated drawings (campfire can use pictures: base / fire)
  //   fire: { files: ['flame.png'], frames: 6, frame: [w, h], row: 0, seconds: 0.12, offset: [x, y], size: [w, h] }
  //           a row of flame frames, for a torch, a campfire or ANY building (a lamp on top of its sprite). offset = move the flame [x, y] pixels from the
  //           middle of the building (+ right, + down); size = draw size in pixels (default = frame size). Without fire the built-in flame is drawn.
  //   lightOffset: [x, y]                               move the night glow (light) [x, y] pixels from the middle of the building
  //   THE LIGHT AT NIGHT: outside every light it is dark (CFG.nightDarkness); a light cuts a bright, soft hole in the darkness. All optional: light = radius in pixels.  lightColor: '#ffaa44'  lightIntensity: 1 (brightness, 0 = off, 2 = twice)
  //     lightGlow: 0.35 (size of the bright core, 0.05 - 0.95)  lightDiffusion: 0.1 (how far the soft outer halo spreads: 0 = none, 1 = twice the radius)
  //     flicker: 1 (how much it flickers, 0 = steady)  flickerSpeed: 1
  //   sprite: { files, frames, seconds, frame, size, offsetY }   one picture or a row of animation frames. frame [w, h] = pixels of one frame
  //           (left out = the whole picture divided by frames). The picture is stretched over the whole building footprint (see expand).
  //           Only if you give size (height in pixels) it is drawn at that size, centred, instead.
  //   (nothing)                                         a plain coloured square (color)
  // expand: [w, h] = how many tiles the building covers (default [1, 1]). [2, 1] = 2 wide, 1 high; [2, 2]; [3, 2] ... (max 8). Buildings never overlap,
  // the placing preview takes the same shape, and removing/erasing any of its tiles removes the whole building.
  buildings: [
    { name: 'Torch', type: 2, color: '#ffd23c', light: 220, draw: 'torch' },
    { name: 'Campfire', type: 3, color: '#ff8228', light: 380, draw: 'campfire',
      base: ['campfire.png'], fire: { files: ['fire1.png'], frames: 7, frame: [64, 64], seconds: 0.12 },
      fuel: { item: 'Wood', capacity: 10, seconds: 30, dim: 0.6 } },       // fuel: it burns only while it holds wood: click it to fill it (capacity = how many, seconds = how long each lasts, dim = the light it gives when almost empty, 0.6 = 60%)
    // The two team castles (never damaged, never built by players, each team starts next to its own). Pictures: castle_red.png / castle_blue.png (192x192 = 3x3 tiles).
    { name: 'Red Castle', type: 30, color: '#c03030', castle: 'red', expand: [3, 3], blocks: [[0, 0, 0], [1, 1, 1], [1, 1, 1]], sprite: { files: ['castle_red.png'] } },
    { name: 'Blue Castle', type: 31, color: '#3060c0', castle: 'blue', expand: [3, 3], blocks: [[0, 0, 0], [1, 1, 1], [1, 1, 1]], sprite: { files: ['castle_blue.png'] } },
    // Every building can also have:  health: 100 (hit points - the other team can destroy it, 0 = cannot be damaged)   cost: 'Wood 5, Stone 2'  (what it takes to build it; whoever destroys it gets half of it)
    // { name: 'Chest', type: 5, color: '#a0703c', blocks: true, expand: [2, 1], sprite: { files: ['chest.png'] } },        // 128x64 picture over 2x1 tiles. Type numbers in use: 2, 3 (these), 4 (Tree) - every number may be used ONCE
    // { name: 'Barracks', type: 6, color: '#aa4444', expand: [3, 3], blocks: [[0,0,0],[1,1,1],[1,1,1]], becomes: 'Soldier', sprite: { files: ['barracks.png'] } },
    // { name: 'Church',   type: 7, color: '#ccccee', expand: [2, 3], blocks: [[0,0],[1,1],[1,1]],       becomes: 'Saint',   sprite: { files: ['church.png'] } },
    // { name: 'Archery',  type: 8, color: '#33aa44', expand: [3, 3], blocks: [[0,0,0],[1,1,1],[1,1,1]], becomes: 'Archer',  sprite: { files: ['archery.png'] } },
    // { name: 'House',    type: 9, color: '#aa8844', expand: [2, 2], blocks: [[0,0],[1,1]],             becomes: 'Worker',  sprite: { files: ['house.png'] } },     // back to a worker
  ],
  // MATERIALS (menu "Material"): things the player can harvest by clicking them. Same as a building plus:
  //   hp = how many axe hits it takes, yield = wood the player gets when it is down, stumpHp / stumpYield = hits and wood for the stump (see Tree), blocks / stumpBlocks / expand / light as for buildings.
  //   sprite.mapping = a frame file like spirit_tree_mapping.txt with the lines IDLE, CHOPPING (while being hit) and REMAIN (the stump);
  //   sprite.frame = pixels of one frame, size = height on screen, offsetY = move the picture up (-) or down (+).
  //   tool: 'axe' (default) or 'pickaxe' = which tool harvests it (a worker has both; a character needs it in its tools list).
  //   respawn: { seconds: 180, biomes: ['Grass'] } = when one is harvested away (the stump chopped, or a rock mined) a new one grows after that many seconds
  //     on a random free spot of these biomes (anywhere on the map, where the whole footprint fits). Leave out = it never grows back. The "Remove object"
  //     tool does not start it. A bush on grass and a cactus on sand: give each its own biomes.
  //   Without art a simple tree is drawn. type must be unique across buildings AND materials (1..32).
  materials: [
    // A 192x192 tree = expand [3, 3]. Only the trunk blocks: the middle tile and the one below it (you can walk behind / under the leaves).
    // stumpBlocks = what still blocks after it was chopped: true = same as blocks, false = nothing, or its own rows (here only the bottom-middle tile).
    { name: 'Tree', type: 4, color: '#2e7d32', hp: 10, yield: 5, expand: [3, 3],
      blocks:      [[0, 0, 0],
                    [0, 1, 0],
                    [0, 1, 0]],
      stumpBlocks: [[0, 0, 0],
                    [0, 0, 0],
                    [0, 1, 0]],
      stumpHp: true, stumpYield: 2,      // the stump can be chopped too: true = the same number of hits as the tree (or a number), then it disappears and gives stumpYield wood. Leave out = stump stays for good.
      sprite: { files: ['tree1.png', 'tree_1.png'], mapping: 'spirit_tree_mapping.txt', frame: [192, 192], size: 192, seconds: 0.15, offsetY: 0 } },
    // A bush: one tile, nobody is blocked by it, one hit and it is gone.
    // { name: 'Bush', type: 6, color: '#4caf50', hp: 3, yield: 1, blocks: false, sprite: { files: ['bush.png'], frame: [64, 64], size: 64 } },
  ],
  // ================================================================================================

  // CHARACTERS: what the players look like and what they can do. Everybody starts as the FIRST one; buildings with becomes: 'Name' change you into another.
  //   expand [w, h] = size in tiles ([1, 1] worker, [1, 2] soldier ...). The picture is stretched over it with the feet on the bottom tile.
  //   (Or give sprite.size = height in pixels: then it is drawn that big, centred on the player, like before.)
  //   body [w, h] = the part that blocks, in pixels, at the bottom (the feet): it bumps into trees and the sea, the head never does.
  //   speed = pixels per second.  hp = hit points (dying = back to the start as the first character).
  //   tools = what it may use on things: 'axe' (trees), 'pickaxe' (rocks), 'knife' (animals).  Leave out = all three.  []  = none.
  //   rows: { chop: 'CHOPPING', pick: 'PICKAXE', ... } = optional: the row names YOUR sheet / mapping file uses, if they differ from the defaults below.
  //
  //   WHAT A CHARACTER CAN DO - every action is switched on by one line, and shown by one row of its sheet (the default row name is in the table):
  //     idle .................. always ............................................................ row IDLE
  //     move .................. always ............................................................ row MOVE
  //     chop trees ............ tools has 'axe' ................................................... row CHOP
  //     mine rocks ............ tools has 'pickaxe' ............................................... row PICK
  //     knife (animals) ....... tools has 'knife' ................................................. row KNIFE
  //     attack ................ attack: { kind: 'melee', range, damage, cooldown, windup } ......... row ATTACK1
  //     power attack .......... attack.power: { damage, cooldown, every: 3 }  = every 3rd hit on the same target ... row ATTACK2   (leave power out = none)
  //     shoot an arrow ........ attack: { kind: 'arrow', range, damage, cooldown, windup, speed, arrow: {...} } ...... row SHOOT
  //     heal ................... attack: { kind: 'heal', range, damage (= amount), cooldown, windup, effect: {...} } .... row HEAL
  //   A missing row falls back to the next best one (PICK -> CHOP -> ATTACK1 -> IDLE; KNIFE -> CHOP ...; ATTACK2 -> ATTACK1; HEAL, SHOOT -> ATTACK1).
  //   range is in tiles, damage / hp are numbers, cooldown / windup in seconds (windup = time from the start of the swing until it lands / the arrow leaves).
  //   arrow: { files: ['arrow.png'], size: [32, 8] }       (picture pointing RIGHT, the game turns it)
  //   HEAL EFFECT: put a row named HEALFX in the saint's own sheet (same frame size as the other rows, drawn over the healed body, plays once).
  //   (Older way: effect: { files: ['heal_fx.png'], frame: [64, 64], frames: 6, seconds: 0.08 } - a separate picture.)
  //   Hurt characters flash red for a moment, nothing to set up.
  //   Example of a new kind: a timbersaw = tools ['axe', 'knife'] + attack { kind: 'melee', ... } without power -> can fight, chop and use a knife, no pickaxe.
  characters: [
    { name: 'Worker', expand: [1, 1], body: [24, 24], speed: 200, hp: 100, tools: ['axe', 'pickaxe', 'knife'], hunger: 1, starve: 2,
      sprite: { files: ['player.png'], mapping: 'player_mapping.txt', frame: [80, 80], size: 80, seconds: 0.15, offsetY: 0 } },
    // { name: 'Soldier', expand: [1, 2], body: [24, 24], speed: 170, hp: 150, tools: [],
    //   attack: { kind: 'melee', range: 1.3, damage: 12, cooldown: 0.7, windup: 0.25, power: { damage: 30, cooldown: 2.5, every: 3 } },
    //   sprite: { files: ['soldier.png'], mapping: 'soldier_mapping.txt', frame: [64, 128], seconds: 0.15 } },
    // { name: 'Saint', expand: [1, 2], body: [24, 24], speed: 150, hp: 80, tools: [],
    //   attack: { kind: 'heal', range: 4, damage: 30, cooldown: 3, windup: 0.4, effect: { files: ['heal_fx.png'], frame: [64, 64], frames: 6, seconds: 0.08 } },
    //   sprite: { files: ['saint.png'], mapping: 'saint_mapping.txt', frame: [64, 128], seconds: 0.15 } },
    // { name: 'Timbersaw', expand: [1, 1], body: [24, 24], speed: 190, hp: 130, tools: ['axe', 'knife'],
    //   attack: { kind: 'melee', range: 1.3, damage: 15, cooldown: 0.8, windup: 0.3 },
    //   sprite: { files: ['timbersaw.png'], mapping: 'timbersaw_mapping.txt', frame: [80, 80], size: 80, seconds: 0.15 } },
    // { name: 'Archer', expand: [1, 2], body: [24, 24], speed: 180, hp: 90, tools: [],
    //   attack: { kind: 'arrow', range: 6, damage: 8, cooldown: 1, windup: 0.35, speed: 600, arrow: { files: ['arrow.png'], size: [32, 8] } },
    //   sprite: { files: ['archer.png'], mapping: 'archer_mapping.txt', frame: [64, 128], seconds: 0.15 } },
  ],

  // SURVIVAL: a character with hunger > 0 eats that many units of food per second. Food = the item named here (one of the collected items, e.g. what
  //   the knife gives). With none left it starves: it loses starve hit points per second (and dies = back to the start). hunger / starve are set per
  //   character (hunger: 1, starve: 2 inside its entry; hunger left out = it never needs food). startFood = what a new player starts with.
  survival: { food: 'Meat', startFood: 30 },

  // EXPERIENCE: every action gives experience points to the PLAYER (not to the character): they are kept when he changes character and when he comes
  //   back with the same name. Every level makes EVERY character stronger: perLevel = how much of the base value each level adds
  //   (0.08 = +8% hit points per level; level 5 = +32%).  Level 2 needs `first` xp, every next level `growth` times more, up to maxLevel.
  //   gain = experience for each action. A character can have its own numbers:  xp: { chop: 2, kill: 50 }  inside its entry (the others stay as here).
  //     chop / pick  = every hit on a tree / rock       chopDone / pickDone = the tree is down / the rock is mined
  //     knife        = every knife hit on an animal      knifeKill = the animal is dead (and dropped its food)
  //     hit          = every hit that hurts a player or an animal (sword or arrow)     kill = a player killed     killAnimal = an animal killed with a weapon
  //     heal         = for every hit point healed (0.3 = 3 xp for healing 10)
  xp: {
    first: 50, growth: 1.4, maxLevel: 30,
    perLevel: { hp: 0.08, damage: 0.08, speed: 0.01, heal: 0.08 },
    gain: { chop: 1, chopDone: 4, pick: 2, pickDone: 8, knife: 1, knifeKill: 6, hit: 1, kill: 30, killAnimal: 3, heal: 0.3 },
  },

  // CREATURES (menu "Creature"): animals that walk around near the tile where they were put / born. A worker with a knife clicks one to kill it and
  //   gets what it drops; soldiers / archers can kill it too (nothing dropped).
  //   STAYING ALIVE as a population - use one or both:
  //     respawn: 30  = a killed animal comes back after 30 seconds at the place it was put / born (0 = never; left out and no perDay = 30).
  //     perDay: 1    = BREEDING: animals of one kind that are close to each other (herd = tiles) are one herd; once per game day a herd of 2 or more
  //                    gets perDay young next to one of them, until it has max animals. Kill the whole herd and it is gone for good.
  //   biomes: ['Grass'] = they are only put / born / walk on these biomes (leave out = any land).
  //   MOTHER AND HERD: the animal you put on the map is a MOTHER. litter: 1 = when she is fully grown she has that many babies next to her; the next baby
  //   only when that one is fully grown too, and never more than herdSize: 4 animals (herself included) of her family alive. Only the mother has babies.
  //   A killed baby is gone for good. A killed mother comes back after respawn: 60 seconds at the same place (newborn) and starts again - so one mother
  //   keeps a herd of 4 for ever. (To get rid of a herd use "Remove animal": it takes the mother away without a comeback.)  birthEvery = least seconds between births.
  //   GROWING: scale: [0.5, 1.5] = size when born / grown up, growth: 0.01 = size gained per second, foodPerSec: 1 = food value gained per second of growing:
  //   the knife gives  yield + foodPerSec x age (seconds)  of the item (so a grown sheep feeds a worker much longer than a lamb).
  //   hp = hits, speed = pixels/second, radius = how far (tiles) they wander, item / yield = what the knife gives. expand / body / sprite like a character
  //   (rows: IDLE, MOVE, HURT).
  creatures: [
    // { name: 'Sheep', color: '#eeeeee', expand: [1, 1], body: [24, 24], hp: 3, speed: 50, radius: 3, item: 'Meat', yield: 0, scale: [0.5, 1.5], growth: 0.01, foodPerSec: 1, litter: 1, herdSize: 4, respawn: 60, biomes: ['Grass'],
    //   sprite: { files: ['sheep.png'], frame: [64, 64], seconds: 0.2, anim: { IDLE: { row: 0, frames: 2 }, MOVE: { row: 1, frames: 4 }, HURT: { row: 2, frames: 1 } } } },
  ],
  keyWhiteAbove: 250,                                             // .jpg files: pixels this white become transparent (255 = off)
};
// =============================================================================================

// ---- things made with the visual editor (editor.html) are stored in assets/data/content.json and added to the lists above ----
// (an entry with the same name as one written in code above replaces it)
try {
  const r = await fetch('assets/data/content.json', { cache: 'no-store' });
  if (r.ok) { const j = await r.json(); if (Array.isArray(j.items)) CFG.items = j.items; for (const k of ['biomes', 'buildings', 'materials', 'characters', 'creatures']) for (const e of (Array.isArray(j[k]) ? j[k] : [])) { if (k === 'buildings' && e.castle) CFG.buildings = CFG.buildings.filter(x => x.castle !== e.castle || x.name === e.name);       // your own castle of that team replaces the built-in one
      const i = CFG[k].findIndex(x => x.name === e.name); if (i >= 0) CFG[k][i] = e; else CFG[k].push(e); } }
} catch (e) { console.warn('content.json not read:', e); }
// ---- your own settings: assets/data/settings.json (optional) is laid over the settings above, so they survive when client.js is replaced by a new version.
// Example:  { "nightDarkness": 0.98, "maxPixelRatio": 1, "survival": { "startFood": 20 }, "xp": { "perLevel": { "hp": 0.1 } } }   (lists like characters stay in content.json)
try {
  const r = await fetch('assets/data/settings.json', { cache: 'no-store' });
  if (r.ok) { const mix = (dst, src) => { for (const k of Object.keys(src)) { if (dst[k] && src[k] && typeof dst[k] === 'object' && typeof src[k] === 'object' && !Array.isArray(dst[k]) && !Array.isArray(src[k])) mix(dst[k], src[k]); else dst[k] = src[k]; } }; mix(CFG, await r.json()); }
} catch (e) { console.warn('settings.json not read:', e); }
{ const fi = (CFG.items || []).find(i => i && i.food && i.name); if (fi) CFG.survival = Object.assign({}, CFG.survival, { food: fi.name }); }       // the Resource tab of the editor: the one ticked Food is what characters eat

for (const b of CFG.buildings) if (b.cliff) { if (b.hp === undefined) b.hp = 6; if (b.yield === undefined) b.yield = 2; if (!b.item) b.item = 'Stone'; if (!b.tool) b.tool = 'pickaxe'; }       // a cliff block is mined: these are what it does when nothing is set
const TS = CFG.tile, MAX_RECT = 64;
const canvas = $('game'), ctx = canvas.getContext('2d');
// ---- touch screens: no blue flash on a tap, no text / picture selection or menu on a long press, no pinch / double-tap page zoom ----
{
  const st = document.createElement('style');
  st.textContent = 'html,body,canvas,#hud,#palette,#menu,#notice,button{-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;}' +
    'canvas{touch-action:none;outline:none;}input{-webkit-user-select:text;user-select:text;}';
  document.head.appendChild(st);
  const notInput = e => !(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'));
  document.addEventListener('selectstart', e => { if (notInput(e)) e.preventDefault(); });
  document.addEventListener('contextmenu', e => { if (notInput(e)) e.preventDefault(); });
  document.addEventListener('dragstart', e => e.preventDefault());
  document.addEventListener('gesturestart', e => e.preventDefault());                     // iOS pinch zoom of the page
  document.addEventListener('dblclick', e => { if (notInput(e)) e.preventDefault(); });
  canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });     // the game uses pointer events: the touch must not also start a selection / click
  canvas.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
}

const NOTICES = { 1: 'Not possible there', 2: 'Needs land (a grass tile)', 3: 'That tile already has something', 4: 'A player is standing there', 5: 'Nothing to remove', 6: "Can't get there", 7: "Your character can't do that", 8: 'You died - back at the start as a ' + 'worker', 9: 'Nobody to heal - already at full health', 10: 'You are starving! Find food (kill an animal with a knife)', 11: 'Not enough materials for that building', 17: 'That block holds up the rock above it (or beside it): it would fall in. Dig where a block at the side holds the roof', 15: 'You have nothing to put in it (see what it burns in the label above it)', 16: 'It is full', 12: 'This goes on water (a boat dock: on land right next to water)', 14: 'No free water next to this dock for a boat', 13: 'Sail right next to the shore to step out', 90: 'Saved: the map, the animals and everything on it' };

const S = { joined: false, myId: 0, w: 0, h: 0, minutes: 0, items: new Array(8).fill(0), marker: null, tiles: new Uint8Array(0), objGrid: new Uint32Array(0), objs: new Map(), players: new Map(), creatures: new Map(), arrows: [], fx: [], effects: [], xp: null };
window.tileBuilder = { S, screenToWorld };
let ws = null, myName = '', myTeam = 0, now = 0, zoomUser = 1, showMap = false, noticeTimer = 0, drag = null, hover = null, hoverW = null;
let rectMode = false, shiftDown = false;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- tools and menus (built from CFG.biomes / CFG.buildings) -------------------------------
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const fpOf = bd => [clamp((bd && bd.expand && bd.expand[0]) | 0 || 1, 1, 8), clamp((bd && bd.expand && bd.expand[1]) | 0 || 1, 1, 8)];
const TEAM_NAME = ['', 'Red', 'Blue'], TEAM_COLOR = ['#aaaaaa', '#d83a3a', '#3a74e0'], TEAM_LABEL = ['#ffffff', '#ff9a9a', '#9ab8ff'];
const healthOf = b => !b || b.castle || b.cliff || b.slope || b.isMaterial ? 0 : (b.health === undefined ? 100 : clamp(b.health | 0, 0, 65000));      // hit points of a building (castles and materials: none)
function parseCost(v) {                                    // 'Wood 5, Stone 2' or { Wood: 5, Stone: 2 }  ->  [['Wood', 5], ['Stone', 2]]
  const out = [], add = (n, k) => { n = String(n).trim(); k = k | 0; if (n && k > 0) out.push([n, Math.min(k, 255)]); };
  if (typeof v === 'string') { for (const part of v.split(',')) { const m = part.trim().match(/^(.*?)[\s:=]+(\d+)$/); if (m) add(m[1], +m[2]); } }
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) add(k, v[k]);
  return out;
}
const costText = list => list.map(([n, k]) => n + ' ' + k).join(', ');
const WALK = { id: 'walk', name: 'Walk' };
const MENUS = [
  { name: 'Environment', tools: [
    ...CFG.biomes.map((b, i) => ({ id: 'biome' + (i + 1), name: b.name, kind: 'tile', val: i + 1, color: rgb(b.color).join(',') })),
    { id: 'erase', name: 'Erase tile', kind: 'tile', val: 0, color: '230,70,70' } ] },
  { name: 'Building', tools: [
    ...CFG.buildings.filter(b => !b.castle && !b.cliff && !b.slope).map(b => ({ id: 'build' + b.type, name: b.name, kind: 'obj', type: b.type, fp: fpOf(b), color: rgb(b.color).join(','), cost: parseCost(b.cost) })),
    { id: 'remove', name: 'Remove object', kind: 'remove', color: '230,70,70' } ] },
  ...(CFG.buildings.some(b => b.cliff || b.slope) || true ? [{ name: 'Cliff', tools: [                                // the height of the ground, painted like a biome (the server keeps it in the tile); slopes join two levels
    { id: 'lvlup', name: 'Raise +1', kind: 'level', val: 32, color: '170,190,230' }, { id: 'lvldn', name: 'Lower -1', kind: 'level', val: 33, color: '120,140,190' },
    ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ id: 'lvl' + n, name: 'Level ' + n, kind: 'level', val: 16 + n, color: [200 - n * 18, 210 - n * 12, 255].join(',') })),
    { id: 'lvl0', name: 'Flat (level 0)', kind: 'level', val: 16, color: '230,200,120' },
    ...CFG.buildings.filter(b => b.slope).map(b => ({ id: 'build' + b.type, name: b.name, kind: 'obj', type: b.type, fp: fpOf(b), color: rgb(b.color).join(','), cost: parseCost(b.cost) })),
    { id: 'removecliff', name: 'Remove object', kind: 'remove', color: '230,70,70' } ] }] : []),
  { name: 'Material', tools: CFG.materials.map(b => ({ id: 'mat' + b.type, name: b.name, kind: 'obj', type: b.type, fp: fpOf(b), color: rgb(b.color).join(',') })) },
  ...(CFG.creatures.length ? [{ name: 'Creature', tools: [...CFG.creatures.map((b, i) => ({ id: 'cre' + i, name: b.name, kind: 'spawn', cidx: i, color: rgb(b.color || '#ffffff').join(',') })), { id: 'delcre', name: 'Remove animal', kind: 'delcreature', color: '230,70,70' }] }] : []),
];
const TOOLS = [WALK, ...MENUS.flatMap(m => m.tools)];
TOOLS.forEach((t, i) => { t.key = i < 10 ? String(i) : ''; t.menu = MENUS.find(m => m.tools.includes(t)) || null; });
const TYPE_PROBLEMS = [];
{ const seen = new Map(); for (const b of [...CFG.buildings, ...CFG.materials]) {
  if (!(b.type >= 1 && b.type <= 32)) TYPE_PROBLEMS.push('"' + b.name + '" needs a type number between 1 and 32');
  else if (seen.has(b.type)) TYPE_PROBLEMS.push('"' + b.name + '" and "' + seen.get(b.type) + '" both use type ' + b.type + ' - give one of them another number');
  else seen.set(b.type, b.name);
} TYPE_PROBLEMS.forEach(p => console.error(p)); }
CFG.materials.forEach(m => { m.isMaterial = true; });
const BUILDING = {}; for (const b of [...CFG.buildings, ...CFG.materials]) BUILDING[b.type] = b;
let tool = WALK, openMenu = -1; const menuButtons = []; let rectButton = null;

// ---- assets --------------------------------------------------------------------------------
const art = { biomes: [] };
// Pictures are downloaded at most 6 at a time (a simple server on a PC, a weak phone connection and 40 requests at once make some of them fail),
// and a picture that fails because of the network is asked for again (up to 4 times). A file that really does not exist (404) is not asked again.
const NET = { free: 6, queue: [], failed: [], last: '' };
const netTake = () => new Promise(res => { if (NET.free > 0) { NET.free--; res(); } else NET.queue.push(res); });
const netGive = () => { const n = NET.queue.shift(); if (n) n(); else NET.free++; };
async function loadImage(path) {
  await netTake();
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const r = await fetch(path, { cache: attempt ? 'reload' : 'default' });
        if (r.status === 404) { if (attempt >= 1) return null; continue; }                      // not there: one more look, straight from the server (not from the browser's memory), then give up
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const url = URL.createObjectURL(await r.blob());
        const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('the picture is damaged / cut off')); i.src = url; });
        URL.revokeObjectURL(url); return im;
      } catch (e) { NET.last = path + ' - ' + e.message; console.warn('picture failed (try ' + (attempt + 1) + '):', NET.last); await new Promise(r => setTimeout(r, 300 * (attempt + 1))); }
    }
    if (!NET.failed.includes(path)) NET.failed.push(path);
    return null;
  } finally { netGive(); }
}
function keyWhite(im) {
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d');
  g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) if (Math.min(a[i], a[i + 1], a[i + 2]) >= CFG.keyWhiteAbove) a[i + 3] = 0;
  g.putImageData(d, 0, 0); return c;
}
const LOAD = { done: 0, total: 1, paint: () => {} };                  // how many pictures are loaded (the loading bar on the first screen)
async function loadFirst(names) {
  try {
    for (const n of names) { const im = await loadImage('assets/textures/' + n); if (im) return /\.jpe?g$/i.test(n) ? keyWhite(im) : im; }
    return null;
  } finally { LOAD.done++; LOAD.paint(); }
}
function countAssets() {                                              // one per loadFirst call in loadAssets
  let n = CFG.biomes.length + CFG.characters.length + CFG.creatures.filter(x => x.sprite).length + CFG.materials.filter(x => x.sprite).length;
  for (const ch of CFG.characters) { if (ch.attack && ch.attack.arrow) n++; if (ch.attack && ch.attack.effect) n++; }
  for (const b of CFG.buildings) { if (b.sprite || b.draw === 'campfire') n++; if (b.fire) n++; }
  return Math.max(1, n);
}
const loadText = async path => { try { const r = await fetch(path); return r.ok ? await r.text() : ''; } catch { return ''; } };
function parseMapping(text, fw, fh) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const p = line.trim().split(/\s+/); if (p.length < 4) continue;
    const sc = +p[1], sr = +p[2], fc = +p[3], frames = [];
    for (let i = 0; i < fc; i++) frames.push([(sc + i) * fw, sr * fh, fw, fh]);
    out[p[0]] = frames;
  }
  return out;
}
// animation rows: sprite.anim = { IDLE: { row: 0, frames: 4 }, MOVE: { row: 1, frames: 6, col: 0 }, ... } (from the editor), or a mapping file "NAME col row count"
function animFrames(sp) {
  const out = {}, fw = sp.frame[0], fh = sp.frame[1];
  for (const [name, a] of Object.entries(sp.anim || {})) { const fr = []; for (let i = 0; i < (a.frames | 0); i++) fr.push([((a.col | 0) + i) * fw, (a.row | 0) * fh, fw, fh]); out[name] = fr; }
  return out;
}
async function spriteFrames(sp) { return sp.anim ? animFrames(sp) : sp.mapping ? parseMapping(await loadText('assets/data/' + sp.mapping), sp.frame[0], sp.frame[1]) : null; }
const ART_PROBLEMS = [];
async function loadAssets() {
  art.biomes = await Promise.all(CFG.biomes.map(b => loadFirst(b.files)));
  await Promise.all(CFG.characters.map(async ch => {
    ch._img = await loadFirst(ch.sprite.files);
    ch._anim = (await spriteFrames(ch.sprite)) || {};
  }));
  await Promise.all(CFG.characters.map(async ch => { const ar = ch.attack && ch.attack.arrow, ef = ch.attack && ch.attack.effect; if (ar) ch._arrowImg = await loadFirst(ar.files || []); if (ef) ch._effectImg = await loadFirst(ef.files || []); }));
  await Promise.all(CFG.creatures.map(async cr => { if (cr.sprite) { cr._img = await loadFirst(cr.sprite.files); cr._anim = (await spriteFrames(cr.sprite)) || {}; } }));
  await Promise.all(CFG.materials.map(async m => {
    if (m.sprite) { m._img = await loadFirst(m.sprite.files); m._frames = await spriteFrames(m.sprite); }
  }));
  await Promise.all(CFG.buildings.map(async b => {
    if (b.sprite) b._img = await loadFirst(b.sprite.files);
    else if (b.draw === 'campfire') b._img = await loadFirst(b.base || []);
    if (b.fire) b._fire = await loadFirst(b.fire.files || []);                        // a row of flame frames: torch, campfire or any building
  }));
  ART_PROBLEMS.length = 0;                                                               // pictures that are missing or do not fit their frame: shown on screen when you join
  for (const b of [...CFG.buildings, ...CFG.materials]) {
    const sp = b.sprite; if (!sp) continue;
    if (!b._img) { if ((sp.files || []).length) ART_PROBLEMS.push('"' + b.name + '": picture ' + sp.files.join(' / ') + ' not found in assets/textures'); continue; }       // no file chosen yet = nothing to report
    const fr = sp.frame, n = sp.frames || 1;
    if (fr && !sp.mapping && !sp.anim && (fr[0] * n > b._img.width + 1 || fr[1] > b._img.height + 1 || (n === 1 && (fr[0] < b._img.width - 1 || fr[1] < b._img.height - 1)))) ART_PROBLEMS.push('"' + b.name + '": the picture is ' + b._img.width + 'x' + b._img.height + ' but its frame is ' + fr[0] + 'x' + fr[1] + ' - set the frame to the picture size');
  }
  ART_PROBLEMS.forEach(p => console.warn(p));
  art.biomes.forEach((im, i) => { if (im && (im.width < 4 * TS || im.height < 4 * TS)) console.warn(CFG.biomes[i].name + ' sheet should be 4x4 tiles of ' + TS + 'px = ' + 4 * TS + 'x' + 4 * TS + ' px, got ' + im.width + 'x' + im.height); });
}
// soft additive light sprite: one per colour / glow setting, made once
const lightCache = new Map();
function lightSpriteFor(bd) {
  const color = bd.lightColor || '', glow = bd.lightGlow === undefined ? 0.35 : clamp(+bd.lightGlow, 0.02, 0.95), key = color + '|' + glow;
  let cv = lightCache.get(key); if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  if (color) { const [R, G, B] = rgb(color); r.addColorStop(0, `rgba(${R},${G},${B},1)`); r.addColorStop(glow, `rgba(${R},${G},${B},0.45)`); r.addColorStop(1, `rgba(${R},${G},${B},0)`); }
  else { r.addColorStop(0, 'rgba(255,170,68,1)'); r.addColorStop(glow, 'rgba(255,140,50,0.45)'); r.addColorStop(1, 'rgba(255,100,34,0)'); }
  g.fillStyle = r; g.fillRect(0, 0, 256, 256); lightCache.set(key, cv); return cv;
}

// ---- helpers -------------------------------------------------------------------------------
function daylight() {
  if (window.tileBuilder && window.tileBuilder.forceNight) return 0;                    // (a test switch)
  const m = S.minutes, h0 = Math.floor(m / 60) % 24, mi = Math.floor(m) % 60;
  let h = h0 + mi / 60; if (h < 3) h += 24;
  if (h >= 21 && h <= 27) return 0;
  return Math.sin((h - 3) / 18 * Math.PI);
}
const inMap = (tx, ty) => tx >= 0 && ty >= 0 && tx < S.w && ty < S.h;
const tileVal = (tx, ty) => inMap(tx, ty) ? (S.tiles[ty * S.w + tx] & 15) : 0;     // 0 sea, 1.. biome (the high 4 bits of the byte are the height level)
const isLand = (tx, ty) => tileVal(tx, ty) > 0;
const objAtTile = (tx, ty) => inMap(tx, ty) && S.objGrid[ty * S.w + tx] ? S.objs.get(S.objGrid[ty * S.w + tx]) : null;
const me = () => S.players.get(S.myId);
function line(x0, y0, x1, y1) {
  const out = []; let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy, x = x0, y = y0;
  for (;;) { out.push([x, y]); if ((x === x1 && y === y1) || out.length > 300) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x += sx; } if (e2 <= dx) { err += dx; y += sy; } }
  return out;
}
function notice(text, ms = 2000) { const n = $('notice'); n.textContent = text; n.style.display = 'block'; clearTimeout(noticeTimer); if (ms) noticeTimer = setTimeout(() => n.style.display = 'none', ms); }

// ---- the web demo (index.html?demo): the server runs in this page as WebAssembly (demo_server.js), LocalSocket stands in for the WebSocket ----
const DEMO = true;           // this is the DEMO client: the server runs inside the page
let demoServer = null;
function loadDemoServer() {
  if (!demoServer) demoServer = new Promise((res, rej) => {
    const opts = { locateFile: f => f, print: t => { console.log(t); if (t.indexOf('[demo] WARNING') === 0) setTimeout(() => notice(t.replace('[demo] WARNING: ', ''), 30000), 4000); }, printErr: t => console.warn(t), onAbort: w => rej(new Error('the server stopped: ' + w)) };
    window.Module = Object.assign(opts, { postRun: [() => res(window.Module)] });             // a plain build (no MODULARIZE) starts by itself and uses this global Module
    const s = document.createElement('script'); s.src = 'demo_server.js';
    s.onload = () => { if (typeof createDemoServer === 'function') createDemoServer(opts).then(res, rej); };      // a MODULARIZE build is started here; a plain one is already running
    s.onerror = () => rej(new Error('demo_server.js not found')); document.head.appendChild(s);
  });
  return demoServer;
}

async function installSave(M) {                                                         // the world every visitor starts from: assets/save/ (read live, no rebuild needed)
  const names = ['world.sav', 'world.sav.creatures', 'world.sav.regrow', 'world.sav.fog'];
  const head = await fetch('assets/save/world.sav', { method: 'HEAD', cache: 'no-store' }).catch(() => null);
  const have = !!(head && head.ok); let files = null;
  if (have) { files = []; for (const n of names) { const r = await fetch('assets/save/' + n, { cache: 'no-store' }).catch(() => null); files.push([n, r && r.ok ? new Uint8Array(await r.arrayBuffer()) : null]); } console.log('[demo] the world is read from assets/save'); }
  if (!files || !files[0][1]) { setTimeout(() => notice('No saved world was found in assets/save - an empty map is used', 30000), 4000); return false; }
  files.forEach(([n, data], i) => { if (!data) return; for (let k = 0; k < data.length; k++) M._demo_push(data[k]); M._demo_file(i); });
  M._demo_reload(); return true;
}
function demoDownload(ab) {                                                             // the exported world: 3 files
  const u = new Uint8Array(ab), v = new DataView(ab), files = [], flag = u[1]; let p = 2;
  for (let i = 0; i < 4 && p < u.length; i++) { const nl = u[p++], name = new TextDecoder().decode(u.subarray(p, p + nl)); p += nl; const n = v.getUint32(p, true); p += 4; files.push([name, u.slice(p, p + n)]); p += n; }
  files.forEach(([name, data], i) => setTimeout(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, i * 700));
  notice('World exported: put the 4 files in assets/save (no rebuild needed)', 8000);
}
class LocalSocket {
  constructor() {
    this.readyState = 0; this.binaryType = 'arraybuffer'; $('status').textContent = 'Starting the game server...'; console.log('[demo] loading demo_server.js'); this.queue = []; this.timer = 0; this.onopen = this.onmessage = this.onclose = this.onerror = null;
    loadDemoServer().then(async M => {
      if (this.readyState === 3) return;
      this.M = M; M.onServerSend = (id, ab) => { this.queue.push(ab); if (!this.timer) this.timer = setTimeout(() => this.flush(), 0); };      // answers arrive after the call that caused them, like on a network
      await installSave(M).catch(e => console.warn('[demo] saved world could not be installed', e));
      console.log('[demo] server module ready'); this.readyState = 1; if (M._demo_open) M._demo_open(1); else if (M.ccall) M.ccall('demo_open', null, ['number'], [1]); else throw new Error('demo_open is not exported by demo_server.js'); if (this.onopen) this.onopen();
    }).catch(e => { this.readyState = 3; console.error(e); $('status').style.display = ''; $('status').textContent = 'The demo could not start: ' + (e && e.message ? e.message : e); });
    setTimeout(() => { if (this.readyState === 0) { $('status').textContent = 'The demo server is not starting. Press F12 and read the Console (red text).'; } }, 20000);
  }
  flush() { this.timer = 0; const q = this.queue; this.queue = []; for (const ab of q) { if (new Uint8Array(ab, 0, 1)[0] === 250) { demoDownload(ab); continue; } if (this.onmessage) this.onmessage({ data: ab }); } }
  send(ab) {
    if (this.readyState !== 1) return; const M = this.M;
    const u = ab instanceof ArrayBuffer ? new Uint8Array(ab) : new Uint8Array(ab.buffer, ab.byteOffset, ab.byteLength);
    if (M._demo_push && M._demo_send) { for (let i = 0; i < u.length; i++) M._demo_push(u[i]); M._demo_send(1); }          // works with any build: the bytes go in one by one
    else if (M._malloc && M.HEAPU8) { const p = M._malloc(u.length); M.HEAPU8.set(u, p); M._demo_message(1, p, u.length); M._free(p); }
    else if (M.ccall) M.ccall('demo_message', null, ['number', 'array', 'number'], [1, u, u.length]);          // a build that only exports ccall
    else throw new Error('the server build exports neither _malloc/HEAPU8 nor ccall');
  }

  close() { if (this.readyState === 1 && this.M && this.M._demo_close) this.M._demo_close(1); this.readyState = 3; }
}

// ---- network -------------------------------------------------------------------------------
// ---- victory: a building with "Victory" ticked in the editor ends the game for the player who walks up to it: VICTORY, then back to the first screen (New game) ----
function showVictory(bd) {
  if ($('victory')) return;
  const d = document.createElement('div'); d.id = 'victory';
  d.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:200;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;background:rgba(0,0,0,.8);color:#ffd23c;text-align:center;padding:20px;font-family:system-ui,sans-serif';
  const h = document.createElement('div'); h.textContent = 'VICTORY'; h.style.cssText = 'font-weight:800;font-size:clamp(44px,12vw,120px);letter-spacing:4px;text-shadow:0 5px 0 #000';
  const t = document.createElement('div'); t.textContent = (bd && bd.victoryText) || ('You took ' + (bd ? bd.name : 'the capital') + '!'); t.style.cssText = 'color:#fff;font-weight:600;font-size:clamp(16px,3.5vw,30px)';
  const b = document.createElement('button'); b.textContent = DEMO ? 'New game' : 'Play again'; b.style.cssText = 'font:700 22px system-ui;padding:12px 34px;border-radius:12px;border:2px solid #fff;background:#2b7a3a;color:#fff;cursor:pointer';
  b.addEventListener('click', leaveToMenu); d.append(h, t, b); document.body.appendChild(d);
  AUD.stopAll();
}
function leaveToMenu() {                                                                 // back to the first screen: the player leaves this game, a new one starts when he presses the button
  const v = $('victory'); if (v) v.remove();
  if (ws) { ws.onclose = null; try { ws.close(); } catch (e) {} ws = null; }
  S.joined = false; S.victoryObj = 0; S.players.clear(); S.objs.clear(); S.creatures.clear(); S.arrows = []; AUD.stopAll();
  for (const id of ['mapbtn', 'zoomin', 'zoomout', 'palette', 'menu', 'notice', 'minimap', 'hud']) { const el = $(id); if (el) el.style.display = 'none'; }
  showMap = false; $('join').style.display = '';
  $('joinbtn').disabled = false; $('joinbtn').textContent = DEMO ? 'New game' : 'Join'; $('status').textContent = 'Ready';
}
function connect() {
  ws = DEMO ? new LocalSocket() : new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/');
  ws.binaryType = 'arraybuffer';
  ws.onopen = () => ws.send(P.encode.hello(myName, typeTable(), charTable(), creatureTable(), xpTable(), CFG.survival && CFG.survival.food ? ITEM_NAMES.indexOf(CFG.survival.food) : 255, CFG.survival ? CFG.survival.startFood | 0 : 0, DEMO ? 1 : myTeam));
  ws.onmessage = e => handle(P.decode(e.data));
  ws.onclose = () => { S.joined = false; $('status').textContent = 'Connection lost. Retrying...'; if (!$('join').style.display || $('join').style.display === 'none') notice('Reconnecting...', 0); setTimeout(connect, 1500); };
  ws.onerror = () => {};
}
const MASK_PROBLEMS = [];
function maskOf(spec, w, h, label) {              // true = every tile, false = none, or h rows of w numbers (top row first)
  const out = new Array(w * h).fill(0);
  if (spec === true) out.fill(1);
  else if (Array.isArray(spec)) {
    if (spec.length !== h || spec.some(r => !Array.isArray(r) || r.length !== w)) MASK_PROBLEMS.push(label + ' must be true, false or ' + h + ' rows of ' + w + ' numbers (expand is [' + w + ', ' + h + '])');
    else for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = spec[y][x] ? 1 : 0;
  }
  return out;
}
const FOODNAME = (CFG.survival && CFG.survival.food) || 'Meat';             // what an animal drops when it has no item of its own
const ITEM_NAMES = [];                          // collected materials: the names used by `item` of the materials (default 'Wood'), at most 8
for (const it of CFG.items || []) if (it && it.name && !ITEM_NAMES.includes(it.name) && ITEM_NAMES.length < 8) ITEM_NAMES.push(it.name);       // the Resource tab of the editor decides the order at the top of the screen
for (const m of CFG.materials) { const n = m.item || 'Wood'; if (!ITEM_NAMES.includes(n)) ITEM_NAMES.push(n); }
for (const cr of CFG.creatures) { const n = cr.item || FOODNAME; if (!ITEM_NAMES.includes(n)) ITEM_NAMES.push(n); }
if (CFG.survival && CFG.survival.food && !ITEM_NAMES.includes(CFG.survival.food)) ITEM_NAMES.push(CFG.survival.food);
const ITEM_ICON = {};                                                       // item name -> picture file (settings: itemIcons, or itemIcon on a material / animal / cliff)
for (const m of CFG.materials) if (m.itemIcon) ITEM_ICON[m.item || 'Wood'] = m.itemIcon;
for (const cr of CFG.creatures) if (cr.itemIcon) ITEM_ICON[cr.item || FOODNAME] = cr.itemIcon;
for (const b of CFG.buildings) if (b.itemIcon && b.item) ITEM_ICON[b.item] = b.itemIcon;
for (const it of CFG.items || []) if (it && it.icon) ITEM_ICON[it.name] = it.icon;
Object.assign(ITEM_ICON, CFG.itemIcons || {});
const iconTag = (n, px) => ITEM_ICON[n] ? '<img src="assets/textures/' + encodeURI(ITEM_ICON[n]) + '" alt="' + n + '" title="' + n + '" style="height:' + px + 'px;vertical-align:middle;image-rendering:pixelated" onerror="this.replaceWith(document.createTextNode(this.alt + \' \'))">' : '';
const itemHtml = (n, k) => ITEM_ICON[n] ? iconTag(n, 22) + '<b>' + k + '</b>' : n + ': <b>' + k + '</b>';      // 'Wood: 5' or [wood icon] 5
const costHtml = list => list.map(([n, k]) => ITEM_ICON[n] ? iconTag(n, 16) + k : n + ' ' + k).join(' ');
for (const ch of CFG.characters) if (ch.food && !ITEM_NAMES.includes(ch.food) && ITEM_NAMES.length < 8) ITEM_NAMES.push(ch.food);
for (const b of CFG.buildings) if (b.item && !ITEM_NAMES.includes(b.item)) ITEM_NAMES.push(b.item);       // a building that can be mined (a cliff) gives this item
for (const b of CFG.buildings) for (const [n] of parseCost(b.cost)) if (!ITEM_NAMES.includes(n)) ITEM_NAMES.push(n);       // what buildings cost (after the others: the numbers of the older items stay)
if (!ITEM_NAMES.length) ITEM_NAMES.push('Wood');
const typeTable = () => {                     // what the server must know about every object type
  MASK_PROBLEMS.length = 0; const t = [];
  if (ITEM_NAMES.length > 8) MASK_PROBLEMS.push('more than 8 different material items (' + ITEM_NAMES.join(', ') + ')');
  for (let n = 1; n <= 32; n++) {
    const b = BUILDING[n], [w, h] = fpOf(b), name = b ? '"' + b.name + '"' : '', zero = () => new Array(w * h).fill(0);
    const hp = b && b.hp ? clamp(b.hp | 0, 0, 255) : 0;
    let becomes = 0;
    if (b && b.becomes) { becomes = CFG.characters.findIndex(ch => ch.name === b.becomes) + 1; if (!becomes) MASK_PROBLEMS.push(name + ' becomes "' + b.becomes + '" but there is no character with that name'); }
    if (b && b.victory && !becomes && CFG.characters.length) becomes = 1;          // a victory building: the server walks the player up to it (this "turns him into" the first character, harmless: he leaves the game at once)
    const bch = becomes ? CFG.characters[becomes - 1] : null;
    if (b && bch && bch.sail && !b.boat) MASK_PROBLEMS.push(name + ' turns you into the sailing character "' + bch.name + '" but is not a boat dock: tick "This building is a boat dock"');
    if (b && b.boat && !(bch && bch.sail)) MASK_PROBLEMS.push(name + ' is a boat dock: "Clicking it turns you into" must be a character that has Sails ticked');
    if (CFG.characters[0] && CFG.characters[0].sail && !MASK_PROBLEMS.some(s => s.includes('first character'))) MASK_PROBLEMS.push('"' + CFG.characters[0].name + '" is the first character (everybody starts as it, on land), so it cannot have Sails ticked: make a separate Boat character');
    const sb = b && (b.stumpBlocks === true ? b.blocks : b.stumpBlocks);                      // what blocks after it became a remain
    const si = b && (b.stumpInteract === undefined ? sb : (b.stumpInteract === true ? b.interact === undefined ? b.blocks : b.interact : b.stumpInteract));
    const noRemainArt = b && b.sprite && b.sprite.anim && !(b.sprite.anim.REMAIN && b.sprite.anim.REMAIN.frames > 0);   // an empty REMAIN row = nothing is left
    const remain = b && b.isMaterial ? (b.after !== 'remove' && !noRemainArt) : false;
    const fuelOf = b => { const F = b && b.fuel; if (!F) return { item: 0, cap: 0, sec: 30 }; const ix = ITEM_NAMES.indexOf(F.item || 'Wood'); if (ix < 0 || ix > 7) { MASK_PROBLEMS.push(name + ' burns "' + (F.item || 'Wood') + '" but no material gives that item'); return { item: 0, cap: 0, sec: 30 }; } return { item: ix, cap: clamp(F.capacity | 0 || 10, 1, 255), sec: clamp(Math.round(F.seconds || 30), 1, 65000) }; };
    const costArr = new Array(8).fill(0); if (b) for (const [n, k] of parseCost(b.cost)) { const ix = ITEM_NAMES.indexOf(n); if (ix >= 0 && ix < 8) costArr[ix] = k; }
    const e = { health: healthOf(b), castle: (b && b.castle ? (b.castle === 'blue' ? 2 : 1) : 0) | (b && b.slope ? 4 : 0) | (b && b.cliff ? 8 : 0) | (b && b.tower ? 16 : 0) | (b && b.boat ? 32 : 0) | (b && b.water ? 64 : 0) | (b && !b.isMaterial && !b.cliff && !b.slope ? 128 : 0),
      towerRange: b && b.tower ? clamp(Math.round((b.towerRange || 7) * TS), 1, 65000) : 0, towerDmg: b && b.tower ? clamp((b.towerDamage === undefined ? 8 : b.towerDamage) | 0, 0, 65000) : 0, towerCd: b && b.tower ? clamp(Math.round((b.towerCooldown || 1.2) * 1000), 100, 65000) : 0, towerSpeed: b && b.tower ? clamp((b.towerSpeed || 600) | 0, 100, 3000) : 0, towerCls: b && b.tower ? towerArrowClass(b) : 0, cost: costArr, w, h, hp, yield: b && b.yield ? clamp(b.yield | 0, 0, 255) : 0, item: Math.max(0, ITEM_NAMES.indexOf((b && b.item) || 'Wood')) & 7, remain,
      stumpHp: b ? clamp(b.stumpHp === true ? hp : (b.stumpHp | 0), 0, 255) : 0, stumpYield: b && b.stumpYield ? clamp(b.stumpYield | 0, 0, 255) : 0, becomes, tool: b && b.tool && TOOL_NUM[b.tool] !== undefined ? TOOL_NUM[b.tool] : 0,
      wallFace: b && b.wall ? 1 : 0, lamp: b && b.light > 0 ? 1 : 0, fuelItem: fuelOf(b).item, fuelCap: fuelOf(b).cap, fuelSec: fuelOf(b).sec,
      regrowSec: b && b.respawn ? clamp(b.respawn.seconds | 0, 0, 65000) : 0, regrowBiomes: b && b.respawn ? biomeMask(b.respawn.biomes) : 255,
      mask: b ? maskOf(b.blocks, w, h, name + ' blocks') : zero(), stump: b ? maskOf(sb, w, h, name + ' stumpBlocks') : zero(),
      imask: b ? maskOf(b.interact === undefined ? b.blocks : b.interact, w, h, name + ' interact') : zero(), istump: b ? maskOf(si, w, h, name + ' stumpInteract') : zero() };
    t.push(e);
    if (b) { b._fuelOk = e.fuelCap > 0; b._mask = e.mask; b._stump = e.stump; b._imask = e.imask; b._istump = e.istump; b._remain = remain; }
  }
  while (t.length) { const l = t[t.length - 1]; if (l.w === 1 && l.h === 1 && !l.hp && !l.yield && !l.stumpHp && !l.stumpYield && !l.becomes && !l.item && !l.health && !l.castle && !l.towerRange && !l.fuelCap && !l.wallFace && !l.lamp && !l.cost.some(v => v) && l.remain === false && !l.mask[0] && !l.stump[0] && !l.imask[0] && !l.istump[0]) t.pop(); else break; }
  return t;
};
function towerArrowClass(b) {                                           // which character's arrow picture a tower's arrows use: the one named in towerArrow, else the first archer
  let i = b.towerArrow ? CFG.characters.findIndex(ch => ch.name === b.towerArrow) : -1;
  if (i < 0) i = CFG.characters.findIndex(ch => ch.attack && ch.attack.kind === 'arrow'); return Math.max(0, i);
}
const TOOL_BITS = { axe: 1, pickaxe: 2, knife: 4, net: 16, hands: 32 };
const TOOL_NUM = { axe: 0, pickaxe: 1, knife: 2, net: 3, hands: 4 };                 // the tool numbers the server knows (what a material / an animal is harvested with)
const ATK_KINDS = { melee: 1, arrow: 2, heal: 3 };
const XP_KEYS = ['chop', 'chopDone', 'pick', 'pickDone', 'knife', 'knifeKill', 'hit', 'kill', 'killAnimal', 'heal'];      // the order the server knows
const xpTable = () => { const x = CFG.xp, l = x.perLevel || {}, k1000 = v => clamp(Math.round((v || 0) * 1000), 0, 65000); return { first: clamp(x.first | 0 || 50, 1, 65000), growth: clamp(Math.round((x.growth || 1.4) * 100), 100, 65000), maxLevel: clamp(x.maxLevel | 0 || 30, 1, 255), perHp: k1000(l.hp), perDmg: k1000(l.damage), perSpeed: k1000(l.speed), perHeal: k1000(l.heal) }; };
const lvMul = (key, level) => 1 + ((CFG.xp.perLevel || {})[key] || 0) * ((level || 1) - 1);
const charTable = () => CFG.characters.map((ch, ci) => {
  const a = ch.attack || null, ms = v => clamp(Math.round((v || 0) * 1000), 0, 65000), tiles = v => clamp(Math.round((v || 0) * TS), 0, 65000);
  const tools = Array.isArray(ch.tools) ? ch.tools : (ch.canChop === false ? [] : ['axe', 'pickaxe', 'knife']);
  return { bw: clamp((ch.body && ch.body[0]) | 0 || 24, 4, 60), bh: clamp((ch.body && ch.body[1]) | 0 || 24, 4, 60), speed: clamp(ch.speed | 0 || 200, 20, 800),
    tools: tools.reduce((m, t) => m | (TOOL_BITS[t] || 0), 0) | (ch.sail && ci > 0 ? 8 : 0), hp: clamp(ch.hp | 0 || 100, 1, 65000),
    atk: a ? (ATK_KINDS[a.kind] || 0) : 0, range: a ? tiles(a.range) : 0, dmg: a ? clamp(a.damage | 0, 0, 65000) : 0, cd: a ? ms(a.cooldown || 0.8) : 800, windup: a ? ms(a.windup === undefined ? 0.25 : a.windup) : 250,
    pdmg: a && a.power ? clamp(a.power.damage | 0, 0, 65000) : 0, powerEvery: a && a.power ? clamp(a.power.every === undefined ? 3 : a.power.every | 0, 0, 255) : 0, pcd: a && a.power ? ms(a.power.cooldown || 2) : 2000, aspeed: a ? clamp(a.speed | 0 || 600, 50, 3000) : 600, aradius: 14,
    hunger: clamp(Math.round((ch.hunger || 0) * 100), 0, 65000), starve: clamp(Math.round((ch.starve === undefined ? 1 : ch.starve) * 100), 0, 65000),
    food: ch.food && ITEM_NAMES.indexOf(ch.food) >= 0 ? ITEM_NAMES.indexOf(ch.food) : 255,           // what this character eats (255 = the game's food)
    xpGain: XP_KEYS.map(k => clamp(Math.round((((ch.xp && ch.xp[k] !== undefined) ? ch.xp[k] : (CFG.xp.gain || {})[k]) || 0) * 10), 0, 65000)) };
});
// 'Grass' or ['Grass', 'Sand'] -> the bits the server uses (bit n = biome number n+1 of the BIOMES list). Nothing given = any biome.
const biomeMask = names => { const list = typeof names === 'string' ? [names] : (Array.isArray(names) ? names : []); if (!list.length) return 255; let m = 0; for (const n of list) { const i = CFG.biomes.findIndex(b => b.name === n); if (i >= 0 && i < 8) m |= 1 << i; else MASK_PROBLEMS.push('biome ' + n + ' does not exist'); } return m || 255; };
const creatureTable = () => CFG.creatures.map(cr => ({ hp: clamp(cr.hp | 0 || 3, 1, 255), speed: clamp(cr.speed | 0 || 50, 10, 400), item: Math.max(0, ITEM_NAMES.indexOf(cr.item || FOODNAME)) & 7, yield: clamp(cr.yield | 0, 0, 255),
  bw: clamp((cr.body && cr.body[0]) | 0 || 24, 4, 60), bh: clamp((cr.body && cr.body[1]) | 0 || 24, 4, 60), max: clamp(cr.max | 0 || 8, 1, 50), births: clamp(cr.perDay | 0, 0, 20), respawn: clamp(cr.respawn === undefined ? (cr.perDay ? 0 : 30) : cr.respawn | 0, 0, 65000),
  radius: clamp(cr.radius | 0 || 3, 1, 12), herd: clamp(cr.herd | 0 || 10, 1, 60), biomes: cr.biomes && cr.biomes.length ? biomeMask(cr.biomes) : 0,
  scale0: clamp(Math.round(((cr.scale && cr.scale[0]) || 1) * 100), 10, 255), scale1: clamp(Math.round(((cr.scale && cr.scale[1]) || (cr.scale && cr.scale[0]) || 1) * 100), 10, 255), growth: clamp(Math.round((cr.growth || 0) * 10000), 0, 65000), foodRate: clamp(Math.round((cr.foodPerSec || 0) * 100), 0, 65000),
  litter: clamp(cr.litter | 0, 0, 10), herdSize: clamp(cr.herdSize | 0 || 4, 1, 100), birthEvery: clamp(cr.birthEvery | 0, 0, 65000),
  arrowOnly: cr.harvest === 'arrow' ? 1 : 0, harvestTool: cr.harvest && TOOL_NUM[cr.harvest] !== undefined ? TOOL_NUM[cr.harvest] : 2, flying: cr.flying ? 1 : 0, hostile: cr.hostile ? 1 : 0, sight: clamp(Math.round((cr.sight || 5) * TS), 32, 65000), reach: clamp(Math.round((cr.reach || 0.9) * TS), 16, 65000), dmg: clamp((cr.damage === undefined ? 6 : cr.damage) | 0, 0, 65000),
  cd: clamp(Math.round((cr.biteEvery || 1) * 1000), 100, 65000), chase: clamp(cr.chaseSpeed ? cr.chaseSpeed | 0 : Math.round(clamp(cr.speed | 0 || 50, 10, 400) * 1.6), 0, 1000), leash: clamp(cr.leash | 0 || 12, 2, 60) }));
const myClass = () => { const m = me(); return CFG.characters[Math.min((m && m.cls) || 0, CFG.characters.length - 1)]; };
const send = ab => { if (ws && ws.readyState === 1) ws.send(ab); };

function handle(m) {
  switch (m.t) {
    case 'welcome':
      S.tilesGot = 0; S.mapReady = false; S.myTeam = myTeam;
      S.myId = m.id; S.w = m.w; S.h = m.h; S.minutes = m.minutes; S.joined = true;
      S.names = new Map(); S.anyLevel = false; S.real = !!m.real; S.visP = m.visP || 9; S.visB = m.visB || 7; S.known = new Uint8Array(m.w * m.h); if (!S.real) S.known.fill(1);
      S.items.fill(0); S.xp = null; S.creatures.clear(); S.arrows = []; S.fx.length = 0; S.effects.length = 0; S.tiles = new Uint8Array(m.w * m.h); S.cols = new Uint8Array(m.w * m.h); S.fadeSet = new Set(); S.objGrid = new Uint32Array(m.w * m.h); S.objs.clear(); S.players.clear();
      $('notice').style.display = 'none'; $('status').textContent = 'Loading the map...';                 // the first screen stays until the whole map is here
      if (TYPE_PROBLEMS.length || MASK_PROBLEMS.length || ART_PROBLEMS.length) notice('SETTINGS PROBLEM: ' + [...TYPE_PROBLEMS, ...MASK_PROBLEMS, ...ART_PROBLEMS].join('; '), 0);
      for (const id of ['mapbtn', 'zoomin', 'zoomout']) $(id).style.display = 'flex';
      $('palette').style.display = 'flex'; menuButtons.length = 0; buildPalette();                       // REAL mode: only the Building tab
      break;
    case 'span': if (m.y < S.h && m.y * S.w + m.x + m.n <= S.w * S.h) { S.tiles.set(m.data, m.y * S.w + m.x); S.cols.set(m.cols, m.y * S.w + m.x); if (S.real) S.known.fill(1, m.y * S.w + m.x, m.y * S.w + m.x + m.n); }
      if (S.real && m.n === 0 && !S.mapReady) { S.mapReady = true; setTimeout(() => { $('join').style.display = 'none'; }, 350); break; }       // REAL mode: an empty span ends the map
      if (!S.anyLevel) for (let i = 0; i < m.data.length; i++) if (m.data[i] > 15) { S.anyLevel = true; break; }
      S.tilesGot += m.n; LOAD.paintMap && LOAD.paintMap(S.tilesGot / (S.w * S.h));
      if (S.tilesGot >= S.w * S.h && !S.mapReady) { S.mapReady = true; setTimeout(() => { $('join').style.display = 'none'; }, 350); }       // the objects follow the map in the same burst
      break;      // may be many rows at once
    case 'snapshot': {
      S.minutes = m.minutes;
      const seen = new Set();
      for (const p of m.players) {
        seen.add(p.id);
        let o = S.players.get(p.id);
        if (!o) { o = { id: p.id, name: S.names.get(p.id) || '?', rx: p.x, ry: p.y, animT: 0, anim: p.anim, cls: p.cls }; S.players.set(p.id, o); }
        o.team = p.team; if (p.id === S.myId) S.myTeam = p.team;
        if (o.cls !== p.cls) { const was = o.cls; o.cls = p.cls; if (was !== undefined) AUD.cls(p); if (p.id === S.myId && was !== undefined) { notice('You are now a ' + (CFG.characters[p.cls] ? CFG.characters[p.cls].name : 'character'), 2500); } }
        if (o.anim !== p.anim) { o.animT = 0; o.anim = p.anim; }
        if (o.hp !== undefined && p.hp < o.hp) { o.hurtAt = now; AUD.hurt(o, false); }
        o.x = p.x; o.y = p.y; o.left = p.left; o.hp = p.hp; o.level = p.level; o.fl = p.fl; o.starving = p.starving;
      }
      for (const id of [...S.players.keys()]) if (!seen.has(id)) S.players.delete(id);
      const seenC = new Set();
      for (const cr of m.creatures) {
        seenC.add(cr.id); let o = S.creatures.get(cr.id);
        if (!o) { o = { id: cr.id, type: cr.type, rx: cr.x, ry: cr.y, animT: 0, anim: cr.anim }; S.creatures.set(cr.id, o); }
        if (o.anim !== cr.anim) { o.animT = 0; o.anim = cr.anim; }
        if (o.hp !== undefined && cr.hp < o.hp) { o.hurtAt = now; AUD.hurt(o, true); }
        o.x = cr.x; o.y = cr.y; o.left = cr.left; o.hp = cr.hp; o.type = cr.type; o.scale = cr.scale;
      }
      for (const id of [...S.creatures.keys()]) if (!seenC.has(id)) { AUD.gone(S.creatures.get(id)); S.creatures.delete(id); }
      S.arrows = m.arrows;
      break;
    }
    case 'fx': if (m.kind === 1) S.effects.push({ x: m.x, y: m.y, cls: m.cls, t: now });
      S.fx.push({ x: m.x, y: m.y, text: m.kind === 2 ? 'LEVEL ' + m.amount + '!' : (m.kind === 1 ? '+' : '-') + m.amount, color: m.kind === 2 ? '#ffd23c' : m.kind === 1 ? '#7dff8a' : '#ff6a6a', t: now }); break;
    case 'xp': if (S.xp && m.level > S.xp.level) notice('Level ' + m.level + '!  Every character is stronger now', 3000); S.xp = m; break;
    case 'objState': { const o = S.objs.get(m.id); if (o) { AUD.objState(o, m); if (m.state === 1 || m.hp < o.hp) o.hitAt = now; o.state = m.state; o.hp = m.hp; o.bhp = m.bhp; o.fuel = m.fuel; o.fuelT = now; } break; }
    case 'items': S.items = m.items; if (openMenu >= 0) { const om = openMenu; openMenu = -1; showMenu(om); } break;       // the menu shows what you can afford

    case 'objAdd': if (inMap(m.x, m.y) && inMap(m.x + m.w - 1, m.y + m.h - 1)) { m.fuelT = now; S.objs.set(m.id, m); AUD.objAdd(m); for (let y = m.y; y < m.y + m.h; y++) for (let x = m.x; x < m.x + m.w; x++) S.objGrid[y * S.w + x] = m.id; } break;
    case 'objRemove': { const o = S.objs.get(m.id); if (o) { AUD.objRemove(o); for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) if (S.objGrid[y * S.w + x] === m.id) S.objGrid[y * S.w + x] = 0; S.objs.delete(m.id); } break; }
    case 'playerInfo': { S.names.set(m.id, m.name); const o = S.players.get(m.id); if (o) o.name = m.name; else S.players.set(m.id, { id: m.id, name: m.name, rx: 0, ry: 0, x: 0, y: 0, animT: 0, anim: 0, pendingName: m.name }); break; }
    case 'playerLeave': S.players.delete(m.id); break;
    case 'notice': if (m.code === 90) clearTimeout(saveTimer); if (NOTICES[m.code]) notice(NOTICES[m.code], m.code === 90 ? 2500 : undefined); break;
  }
}

// ---- building ------------------------------------------------------------------------------
const affordable = t => !t.cost || t.cost.every(([n, k]) => (S.items[ITEM_NAMES.indexOf(n)] || 0) >= k);       // enough materials for this building?
function footprint(t, tx, ty) {              // the tiles a building tool would cover with the cursor on (tx, ty): the cursor is in the middle
  const [fw, fh] = t.fp || [1, 1]; return { ax: tx - Math.floor((fw - 1) / 2), ay: ty - Math.floor((fh - 1) / 2), fw, fh };
}
function canApply(t, tx, ty) {
  if (t.kind === 'tile') return inMap(tx, ty) && tileVal(tx, ty) !== t.val;
  if (t.kind === 'level') return isLand(tx, ty);
  if (t.kind === 'remove') return !!objAtTile(tx, ty);
  if (t.kind === 'spawn') return isLand(tx, ty);
  if (t.kind === 'delcreature') return true;
  if (t.kind !== 'obj') return false;
  if (!affordable(t)) return false;
  const { ax, ay, fw, fh } = footprint(t, tx, ty);
  if (S.real) for (let y = ay; y < ay + fh; y++) for (let x = ax; x < ax + fw; x++) if (!inMap(x, y) || !S.known[y * S.w + x]) return false;      // REAL mode: only on ground your team has seen
  const tb = BUILDING[t.type];
  if (tb && tb.water) {                                                       // a fish: only on free water tiles
    for (let y = ay; y < ay + fh; y++) for (let x = ax; x < ax + fw; x++) if (!inMap(x, y) || isLand(x, y) || objAtTile(x, y)) return false;
    return true;
  }
  if (tb && tb.boat) {                                                        // a boat dock: on land, with water right next to it
    let water = false;
    for (let y = ay - 1; y <= ay + fh; y++) for (let x = ax - 1; x <= ax + fw; x++) if (inMap(x, y) && !isLand(x, y)) water = true;
    if (!water) return false;
  }
  if (tb && tb.cliff) return false;                                          // the cliff entry is only settings: the ground is raised with the Cliff tools
  for (let y = ay; y < ay + fh; y++) for (let x = ax; x < ax + fw; x++) {
    if (!isLand(x, y) || objAtTile(x, y) || hasHoleC(x, y) !== hasHoleC(ax, ay)) return false;      // all of it in a tunnel, or none of it
    if (S.tunnelF >= 0 && (hasHoleC(x, y) ? 0 : lvl(x, y)) !== S.tunnelF) return false;               // in a tunnel: only on your own ground
    if (hasHoleC(x, y)) { if (!floorOkC(x, y, 0) || (tb && tb.slope)) return false; }          // anything can be built on the floor of a tunnel (not a slope)
    else if (!(tb && tb.slope) && lvl(x, y) !== lvl(ax, ay)) return false;          // a building stands on ONE level
  }
  if (tb && tb.slope) { let joins = false; for (let y = ay; y < ay + fh; y++) for (let x = ax; x < ax + fw; x++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (isLand(x + dx, y + dy) && Math.abs(lvl(x + dx, y + dy) - lvl(x, y)) === 1) joins = true; if (!joins) return false; }      // a slope: where the ground changes one level
  return true;
}
function apply(t, tx, ty) {
  if (!canApply(t, tx, ty)) { if (t.kind === 'obj' && !affordable(t)) notice('Needs ' + costText(t.cost), 1200); return; }
  if (t.kind === 'tile' || t.kind === 'level') send(P.encode.tiles(tx, ty, tx, ty, t.val));
  else if (t.kind === 'spawn') send(P.encode.spawn(t.cidx, tx, ty));
  else if (t.kind === 'obj') {
    const f = footprint(t, tx, ty);
    if (drag && drag.sent && drag.sent.some(r => f.ax < r.ax + r.fw && r.ax < f.ax + f.fw && f.ay < r.ay + r.fh && r.ay < f.ay + f.fh)) return;   // already placed by this drag (server answer not here yet)
    if (drag && drag.sent) drag.sent.push(f);
    send(P.encode.place(t.type, f.ax, f.ay));
  } else send(P.encode.remove(tx, ty));
}
function quickErase(tx, ty) {
  if (tool.kind === 'level' || (tool.menu && tool.menu.name === 'Cliff')) { if (objAtTile(tx, ty)) send(P.encode.remove(tx, ty)); else send(P.encode.tiles(tx, ty, tx, ty, 33)); return; }       // right button with a Cliff tool: one level lower
  if (S.real && !objAtTile(tx, ty)) return;          // right mouse button: remove the object, or else the grass
  if (objAtTile(tx, ty)) send(P.encode.remove(tx, ty)); else if (isLand(tx, ty)) send(P.encode.tiles(tx, ty, tx, ty, 0));
}
function rectOf(d) {
  const x0 = Math.min(d.start[0], d.end[0]), y0 = Math.min(d.start[1], d.end[1]), lim = tool.kind === 'delcreature' ? 100 : MAX_RECT;
  return [x0, y0, Math.min(Math.max(d.start[0], d.end[0]), x0 + lim - 1), Math.min(Math.max(d.start[1], d.end[1]), y0 + lim - 1)];
}
function removeCreaturesIn(x0, y0, x1, y1) {                                 // every animal standing in the rectangle (the ones the server shows you), a few at a time so the server's flood guard is not hit
  const ids = []; for (const c of S.creatures.values()) { const tx = Math.floor(c.rx / TS), ty = Math.floor(c.ry / TS); if (tx >= x0 && tx <= x1 && ty >= y0 && ty <= y1) ids.push(c.id); }
  if (!ids.length) { notice('No animal in that rectangle', 1500); return; }
  let i = 0; const step = () => { for (let n = 0; n < 40 && i < ids.length; n++) send(P.encode.removeCreature(ids[i++])); if (i < ids.length) setTimeout(step, 200); }; step();
  notice('Removing ' + ids.length + ' animals', 2000);
}
function selectTool(id) {
  tool = TOOLS.find(t => t.id === id) || WALK; if (S.real && tool.menu && tool.menu.name !== 'Building') tool = WALK; drag = null; showMenu(-1);
  refreshBar();
}
// A small picture of a building (the first picture of its sheet, stretched over its footprint like in the game / the editor)
function previewOf(bd) {
  if (!bd) return '';
  if (bd._prev) return bd._prev;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const [fw, fh] = fpOf(bd), mx = Math.max(fw, fh), dw = 60 * fw / mx, dh = 60 * fh / mx, P_ = bd.sprite;
  if (P_ && bd._img) { const n = P_.frames || 1, fr = P_.frame || [bd._img.width / n, bd._img.height]; g.drawImage(bd._img, 0, (P_.row || 0) * fr[1], fr[0], fr[1], (64 - dw) / 2, (64 - dh) / 2, dw, dh); }
  else { g.fillStyle = bd.color || '#888'; g.fillRect((64 - dw) / 2 + 4, (64 - dh) / 2 + 4, dw - 8, dh - 8); g.strokeStyle = '#fff6'; g.strokeRect((64 - dw) / 2 + 4, (64 - dh) / 2 + 4, dw - 8, dh - 8); }
  const url = cv.toDataURL(); if (!P_ || bd._img) bd._prev = url; return url;
}
function showMenu(i) {
  openMenu = i === openMenu ? -1 : i;
  const m = $('menu'); m.innerHTML = '';
  if (openMenu < 0) { m.style.display = 'none'; refreshBar(); return; }
  const cards = MENUS[openMenu].name === 'Building'; m.classList.toggle('cards', cards);
  for (const t of MENUS[openMenu].tools) {
    const b = document.createElement('button');
    if (cards && t.kind === 'obj') {                                                  // Building tab: a card with a picture, the name and the recipe
      const bd = BUILDING[t.type], hpv = bd ? healthOf(bd) : 0;
      const recipe = t.cost && t.cost.length ? t.cost.map(([n, k]) => { const have = S.items[ITEM_NAMES.indexOf(n)] || 0; return '<span class="rc' + (have < k ? ' no' : '') + '">' + (ITEM_ICON[n] ? iconTag(n, 18) : n + ' ') + k + '</span>'; }).join('') : '<span class="rc free">Free</span>';
      b.className = 'card'; b.innerHTML = '<img class="pv" src="' + previewOf(bd) + '"><span class="nm">' + t.name + '</span><span class="rcs">' + recipe + '</span>' + (hpv > 0 ? '<span class="hp">\u2665 ' + hpv + '</span>' : '');
      b.title = t.name + (t.cost && t.cost.length ? ' - needs ' + costText(t.cost) : ' - free') + (hpv > 0 ? ' - health ' + hpv : '');
    } else {
      const sub = [t.cost && t.cost.length ? costHtml(t.cost) : '', t.key].filter(Boolean).join(' \u00B7 ');
      b.innerHTML = t.name + (sub ? '<small>' + sub + '</small>' : ''); if (cards) b.className = 'card rem';
    }
    if (t === tool) b.classList.add('on'); if (!affordable(t)) b.style.opacity = '0.5';
    if (t.color) b.style.borderColor = 'rgb(' + t.color + ')';
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); selectTool(t.id); });
    m.appendChild(b);
  }
  m.style.bottom = ($('palette').offsetHeight + 16) + 'px'; m.style.display = 'flex'; refreshBar();      // sits right above the bar, however many rows the bar has
}
function refreshBar() {
  menuButtons.forEach(([m, b, i]) => { b.classList.toggle('on', tool.menu === m || openMenu === i); b.innerHTML = m.name + ' \u25B4<small>' + (tool.menu === m ? tool.name : '') + '</small>'; });
  if (walkButton) walkButton.classList.toggle('on', tool === WALK);
  if (rectButton) { rectButton.style.display = tool.kind === 'tile' || tool.kind === 'level' || tool.kind === 'delcreature' ? 'block' : 'none'; rectButton.classList.toggle('on', rectMode); }
}
let walkButton = null;
let saveTimer = 0;
function buildPalette() {
  const p = $('palette'); p.innerHTML = '';
  walkButton = document.createElement('button'); walkButton.innerHTML = 'Walk<small>0</small>';
  walkButton.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); selectTool('walk'); });
  p.appendChild(walkButton);
  MENUS.forEach((m, i) => {
    if (S.real && m.name !== 'Building') return;                                      // REAL mode: only the Building tab
    const b = document.createElement('button');
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); showMenu(i); });
    p.appendChild(b); menuButtons.push([m, b, i]);
  });
  if (!S.real && !DEMO) {                                                               // God mode: write everything to the disk now (the server also saves by itself every 15 s)
    const sb = document.createElement('button'); sb.innerHTML = 'Save map<small>now</small>'; sb.title = 'Writes the map, the animals and the grass regrowth to the disk now';
    sb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); send(new Uint8Array([200])); notice('Saving...', 3000); clearTimeout(saveTimer); saveTimer = setTimeout(() => notice('The server did not answer: it needs the new main.cpp for this button', 5000), 3500); });
    p.appendChild(sb);
  }
  rectButton = document.createElement('button'); rectButton.innerHTML = 'Rectangle<small>Shift</small>'; rectButton.style.display = 'none';
  rectButton.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); rectMode = !rectMode; refreshBar(); });
  p.appendChild(rectButton);
  selectTool('walk');
}

// ---- input ---------------------------------------------------------------------------------
window.addEventListener('keydown', e => {
  if (!S.joined || e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'shift') shiftDown = true;
  else if (k === 'escape') selectTool('walk');
  else if (k === 'm') toggleMap();
  else if (k === '+' || k === '=') zoomUser = clamp(zoomUser * 1.2, 0.4, 2.5);
  else if (k === '-') zoomUser = clamp(zoomUser / 1.2, 0.4, 2.5);
  else if (TOOLS.some(t => t.key === k)) selectTool(TOOLS.find(t => t.key === k).id);
});
window.addEventListener('keyup', e => { if (e.key.toLowerCase() === 'shift') shiftDown = false; });

const W = () => innerWidth, H = () => innerHeight;
const scale = () => clamp(H() / 620, 0.55, 1.5) * zoomUser;
const camPos = () => { const m = me(); return m ? [m.rx, m.ry - zpxOf(m)] : [S.w * TS / 2, S.h * TS / 2]; };
function screenToWorld(sx, sy) { const [cx, cy] = camPos(), s = scale(); return [(sx - W() / 2) / s + cx, (sy - H() / 2) / s + cy]; }
const tileAt = (sx, sy) => pickAt(sx, sy);
function pickAt(sx, sy) {                // what is under the cursor: a face of a block (r.face = its level), or the floor of a tile (r.fl = the floor: the ground, a tunnel floor, the top of a block). Front to back, like it is drawn.
  const [wx, wy] = screenToWorld(sx, sy), tx = Math.floor(wx / TS), lh = LH(), base = Math.floor(wy / TS), fade = S.fadeSet;
  if (S.doors) for (const d of S.doors) {                                                         // the doorway of a tunnel that comes out at the side: a click on it walks into the tunnel
    const x0 = d.dx < 0 ? d.tx * TS - TS * 0.5 : (d.tx + 1) * TS;
    if (wx >= x0 && wx < x0 + TS * 0.5 && wy >= d.ty * TS && wy < d.ty * TS + TS * 0.95) { const r = [d.tx, d.ty]; r.fl = 0; return r; }
  }
  if (S.anyLevel && S.netSet && S.netSet.size) {                                                  // the side walls of the tunnel you are in
    const ty = base;
    if (inMap(tx, ty) && S.netSet.has(ty * S.w + tx)) {
      const lx = wx - tx * TS, ly = wy - ty * TS;
      if (ly < WALL_BAND && solidC(tx, ty - 1, 1) && canDigC(tx, ty - 1)) { const r = [tx, ty - 1]; r.face = 1; r.dir = 0; r.band = 3; r.fl = 0; return r; }        // straight ahead
      if (solidC(tx, ty + 1, 1) || S.netSet.has((ty + 1) * S.w + tx)) {                                                                                         // left / right: not at the mouth (the first cell); from the second cell on
        if (lx < WALL_BAND && solidC(tx - 1, ty, 1) && canDigC(tx - 1, ty)) { const r = [tx - 1, ty]; r.face = 1; r.dir = 1; r.fl = 0; return r; }
        if (lx > TS - WALL_BAND && solidC(tx + 1, ty, 1) && canDigC(tx + 1, ty)) { const r = [tx + 1, ty]; r.face = 1; r.dir = 2; r.fl = 0; return r; }
      }
    }
  }
  if (S.anyLevel && inMap(tx, base)) for (let ty = Math.min(S.h - 1, base + Math.ceil(8 * lh / TS) + 1); ty >= base; ty--) {
    if (!inMap(tx, ty)) continue; const m = colAt(tx, ty), faded = fade && fade.has(ty * S.w + tx);
    const above = S.tunnelF >= 0 && lvl(tx, ty) > S.tunnelF && !(S.netSet && S.netSet.has(ty * S.w + tx));          // in a tunnel: a column higher than your floor cannot be clicked at all
    if (m && !faded && !above) for (let j = 8; j >= 1; j--) if (((m >> (j - 1)) & 1) && !solidC(tx, ty + 1, j)) { const y1 = (ty + 1) * TS - (j - 1) * lh, y0 = y1 - lh; if (wy >= y0 && wy < y1) { const r = [tx, ty]; r.face = j; r.fl = j - 1; return r; } }
    for (let f = 8; f >= 0; f--) {
      if (Math.floor((wy + f * lh) / TS) !== ty || !floorOkC(tx, ty, f)) continue;
      if ((faded && f > 0) || (S.tunnelF >= 0 && f > S.tunnelF)) continue;                       // a faded roof cannot be clicked: the click goes through to the floor inside
      const r = [tx, ty]; r.fl = f; return r;
    }
  }
  const r = [tx, base]; r.fl = S.tunnelF >= 0 ? Math.min(lvl(tx, base), S.tunnelF) : lvl(tx, base); return r;
}

// Playing: left click on the ground = walk there, left click on a tree = walk to it and chop it. Building tools: click / drag to build.
// What you can click: the TRUNK tiles of a material (to chop it) or of a building that turns you into another character (becomes).
// Trunk = the tiles marked in blocks (in stumpBlocks once a tree is a stump); the rest of the footprint (leaves, roof overhang) is just ground and walking.
// Without marks every tile of the object can be clicked.
function interactAt(tx, ty) {
  const o = objAtTile(tx, ty), bd = o && BUILDING[o.type]; if (!bd) return null;
  if (S.tunnelF >= 0 && objZ(o) > S.tunnelF) return null;                                            // in a tunnel: what stands on a higher level cannot be clicked
  let kind = null;
  if (bd.isMaterial) { if (bd.hp > 0 && !(o.state === 2 && !(o.hp > 0))) kind = 'chop'; }        // a stump only while it has hit points
  else if (bd.victory) { const cT = bd.castle === 'red' ? 1 : bd.castle === 'blue' ? 2 : 0; kind = ((o.team && o.team === S.myTeam) || cT === S.myTeam) ? null : 'use'; }          // the victory building of the other team (or of nobody): your own does not count
  else if (bd.becomes || bd._fuelOk) kind = (bd.becomes && o.team && o.team !== S.myTeam) ? null : 'use';          // the other team's barracks does not serve you (a fire can be fed by anybody)
  if (!kind) return null;
  const m = o.state === 2 ? bd._istump : bd._imask, [fw, fh] = fpOf(bd), dx = tx - o.x, dy = ty - o.y;
  if (!m || !m.some(v => v)) return { o, kind };
  return dx < fw && dy < fh && m[dy * fw + dx] ? { o, kind } : null;
}
// A click on a character or an animal (not on a tree / building) becomes an order: attack, shoot, heal or use the knife - the server walks you into range.
function entityAt(wx, wy, onlyAnimals) {
  const mine = myClass(), canSelf = !!(mine && mine.attack && mine.attack.kind === 'heal'); let best = null, bd = 1e9;
  const inside = (cfg, x, y, sc = 1) => {                                  // the picture is scaled about the feet (animals grow), so the click box is too
    const sp = cfg.sprite || {}, [ew, eh] = fpOf(cfg); let l, r, t, b;
    if (sp.size) { const hs = sp.size * 0.35 * sc; l = x - hs; r = x + hs; t = y + (-sp.size * 0.5 + (sp.offsetY || 0)) * sc; b = y + 24 * sc; }
    else { l = x - ew * TS * 0.4 * sc; r = x + ew * TS * 0.4 * sc; t = y + (TS / 2 - eh * TS) * sc; b = y + TS / 2 * sc; }
    l = Math.min(l, x - 22); r = Math.max(r, x + 22); t = Math.min(t, y - 40); b = Math.max(b, y + 12);          // never smaller than a fingertip: a baby animal is still easy to click
    return wx >= l && wx <= r && wy >= t && wy <= b;
  };

  for (const p of S.players.values()) {
    if (onlyAnimals || (p.id === S.myId && !canSelf) || p.pendingName) continue;
    const ch = CFG.characters[Math.min(p.cls || 0, CFG.characters.length - 1)];
    const zp = zpxOf(p); if (!(S.tunnelF >= 0 && zp / LH() > S.tunnelF + 0.01) && inside(ch, p.rx, p.ry - zp)) { const d = Math.abs(wy - (p.ry - zp)); if (d < bd) { bd = d; best = { kind: 0, id: p.id, x: p.rx, y: p.ry - zp }; } }
  }
  for (const c of S.creatures.values()) {
    const cfg = CFG.creatures[c.type]; if (!cfg) continue;
    const bird = cfg.flying || cfg.harvest === 'arrow', lift = cfg.flying ? (cfg.flyHeight === undefined ? 44 : cfg.flyHeight | 0) : 0;
    if (bird && !(mine && mine.attack && mine.attack.kind === 'arrow')) continue;                  // a bird can only be touched by an archer: for everybody else the click goes through
    const zc = zpxOf(c); if (!(S.tunnelF >= 0 && zc / LH() > S.tunnelF + 0.01) && inside(cfg, c.rx, c.ry - lift - zc, c.scale || 1)) { const d = Math.abs(wy - (c.ry - zc)); if (d < bd) { bd = d; best = { kind: 1, id: c.id, x: c.rx, y: c.ry - zc }; } }
  }
  return best;
}
function enemyBuildingAt(tx, ty) {          // a building of the other team (or nobody's) that my character can attack: a click on its marked tiles
  const o = objAtTile(tx, ty), bd = o && BUILDING[o.type], at = myClass() && myClass().attack;
  if (o && S.tunnelF >= 0 && objZ(o) > S.tunnelF) return null;
  if (!bd || bd.isMaterial || bd.castle || !healthOf(bd) || !at || (at.kind !== 'melee' && at.kind !== 'arrow') || o.team === S.myTeam) return null;
  const m = bd._imask, [fw, fh] = fpOf(bd); if (m && m.some(v => v) && !m[(ty - o.y) * fw + (tx - o.x)]) return null;
  return o;
}
function sendTarget(ent) {
  S.victoryObj = 0;
  send(P.encode.target(ent.kind, ent.id, false)); S.marker = { x: ent.x, y: ent.y, t: now, atk: true };
}
function walkClick(t, first) {
  if (S.tunnelF >= 0 && !t.face && lvl(t[0], t[1]) > S.tunnelF && !(S.netSet && S.netSet.has(t[1] * S.w + t[0]))) return false;          // in a tunnel: what is higher cannot be clicked
  if (t.face) {                                                                                  // the face of a block: mined from the ground in front of it
    if (first && t.face === 1 && ((t.dir || t.band) ? canDigC(t[0], t[1]) : canDigFace(t[0], t[1]))) { send(P.encode.work(t[0], t[1], t.face | ((t.dir || 0) << 4))); S.marker = { x: (t[0] + 0.5) * TS, y: (t[1] + (t.dir || t.band ? 0.5 : 1.2)) * TS, t: now, chop: true }; }
    return false;
  }
  const hit = interactAt(t[0], t[1]);
  if (hit) { if (first) { const o = hit.o; send(hit.kind === 'chop' ? P.encode.work(hit.tx === undefined ? t[0] : hit.tx, hit.ty === undefined ? t[1] : hit.ty) : P.encode.use(t[0], t[1])); S.marker = { x: (o.x + o.w / 2) * TS, y: (o.y + o.h / 2) * TS, t: now, chop: true, z: objZ(o) * LH() }; S.victoryObj = BUILDING[o.type] && BUILDING[o.type].victory ? o.id : 0; } return false; }
  const sail = myClass() && myClass().sail;                                  // a boat goes on water; a click on land next to it steps ashore
  if (sail ? !inMap(t[0], t[1]) : !isLand(t[0], t[1])) return true;
  send(P.encode.move(t[0], t[1], t.fl)); S.victoryObj = 0; S.marker = { x: (t[0] + 0.5) * TS, y: (t[1] + 0.5) * TS, t: now, chop: false, z: (t.fl || 0) * LH() }; return true;
}
canvas.addEventListener('pointerdown', e => {
  if (!S.joined) return;
  if (openMenu >= 0) showMenu(openMenu);
  canvas.setPointerCapture(e.pointerId);
  const t = tileAt(e.clientX, e.clientY); hover = t;
  if (drag) return;
  if (tool === WALK) {
    if (e.button !== 0) return;
    const ent = entityAt(...screenToWorld(e.clientX, e.clientY));
    if (ent) { sendTarget(ent); return; }
    const eb = enemyBuildingAt(t[0], t[1]);
    if (eb) { send(P.encode.target(2, eb.id, false)); S.marker = { x: (eb.x + eb.w / 2) * TS, y: (eb.y + eb.h / 2) * TS, t: now, atk: true, z: objZ(eb) * LH() }; return; }
    const moving = walkClick(t, true);
    if (moving) drag = { pid: e.pointerId, mode: 'walk', last: t, sentAt: now };                  // keep the button down and drag: the player follows
    return;
  }
  if (e.button === 2) { drag = { pid: e.pointerId, mode: 'quick', last: t }; quickErase(t[0], t[1]); return; }
  if (tool.kind === 'spawn') { apply(tool, t[0], t[1]); return; }                          // one animal per click
  if (tool.kind === 'delcreature' && (rectMode || e.shiftKey)) { drag = { pid: e.pointerId, mode: 'rect', last: t, start: t, end: t, sent: [] }; return; }       // drag a rectangle: every animal inside is removed
  if (tool.kind === 'delcreature') { const [wx, wy] = screenToWorld(e.clientX, e.clientY), an = entityAt(wx, wy, true); if (an) send(P.encode.removeCreature(an.id)); else notice('Click an animal to remove it', 1500); return; }      // an animal is taken away for good
  const rect = (tool.kind === 'tile' || tool.kind === 'level') && (rectMode || e.shiftKey);
  drag = { pid: e.pointerId, mode: rect ? 'rect' : 'paint', last: t, start: t, end: t, sent: [] };
  if (!rect) apply(tool, t[0], t[1]);
});
canvas.addEventListener('pointermove', e => {
  if (!S.joined) return;
  const t = tileAt(e.clientX, e.clientY); hover = t; hoverW = screenToWorld(e.clientX, e.clientY);
  if (drag && e.pointerId === drag.pid) {
    if (drag.mode === 'walk') { if (t[0] !== drag.last[0] || t[1] !== drag.last[1]) { drag.pending = t; flushWalkDrag(); } }
    else if (drag.mode === 'rect') drag.end = t;
    else if (t[0] !== drag.last[0] || t[1] !== drag.last[1]) {
      for (const [x, y] of line(drag.last[0], drag.last[1], t[0], t[1]).slice(1)) { if (drag.mode === 'quick') quickErase(x, y); else apply(tool, x, y); }
      drag.last = t;
    }
  }
});
function flushWalkDrag() {                    // while the button is held, the player follows the cursor (at most ~7 orders per second)
  if (!drag || drag.mode !== 'walk' || !drag.pending || now - drag.sentAt < 0.15) return;
  const t = drag.pending; drag.pending = null;
  const sail = myClass() && myClass().sail;
  if (t.face || (S.tunnelF >= 0 && lvl(t[0], t[1]) > S.tunnelF && !(S.netSet && S.netSet.has(t[1] * S.w + t[0]))) || interactAt(t[0], t[1]) || (sail ? (!inMap(t[0], t[1]) || isLand(t[0], t[1])) : !isLand(t[0], t[1]))) return;      // dragging a boat never steps ashore by accident
  send(P.encode.move(t[0], t[1], t.fl)); S.marker = { x: (t[0] + 0.5) * TS, y: (t[1] + 0.5) * TS, t: now, chop: false, z: (t.fl || 0) * LH() }; drag.last = t; drag.sentAt = now;
}
function endPointer(e) {
  if (drag && e.pointerId === drag.pid) {
    if (drag.mode === 'walk' && drag.pending) { drag.sentAt = -1; flushWalkDrag(); }                // the last tile under the cursor
    if (drag.mode === 'rect' && e.type === 'pointerup') { const [x0, y0, x1, y1] = rectOf(drag); if (tool.kind === 'delcreature') removeCreaturesIn(x0, y0, x1, y1); else send(P.encode.tiles(x0, y0, x1, y1, tool.val)); }
    drag = null;
  }
}
canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomUser = clamp(zoomUser * (e.deltaY < 0 ? 1.1 : 1 / 1.1), 0.4, 2.5); }, { passive: false });

const bind = (id, fn) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fn(); }); };
function toggleMap() { showMap = !showMap; $('minimap').style.display = showMap ? 'block' : 'none'; }
bind('mapbtn', toggleMap);
bind('zoomin', () => zoomUser = clamp(zoomUser * 1.2, 0.4, 2.5)); bind('zoomout', () => zoomUser = clamp(zoomUser / 1.2, 0.4, 2.5));

// ---- map overview --------------------------------------------------------------------------
let miniColors = null;
function drawMinimap() {
  if (!miniColors) {                                                                    // the colours worked out once (not parsed again for every tile: a 1024 x 1024 map is a million tiles)
    const pack = hex => { const c = rgb(hex); return (0xFF000000 | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0; };
    miniColors = { sea: pack(CFG.sea), odd: pack('#c040c0'), biome: CFG.biomes.map(bi => pack(bi.color)), type: Array.from({ length: 33 }, (_, k) => pack((BUILDING[k] || { color: '#ffffff' }).color)) };
  }
  const c = $('minimap'); if (c.width !== S.w || c.height !== S.h) { c.width = S.w; c.height = S.h; }
  const g = c.getContext('2d'), id = g.createImageData(S.w, S.h), px = new Uint32Array(id.data.buffer), mc = miniColors;
  for (let i = 0; i < S.tiles.length; i++) {
    if (S.real && !S.known[i]) { px[i] = 0xFF000000; continue; }
    const oid = S.objGrid[i];
    if (oid) { const o = S.objs.get(oid); px[i] = o ? mc.type[o.type] : mc.odd; }
    else { const v = S.tiles[i] & 15; px[i] = v ? (mc.biome[v - 1] || mc.odd) : mc.sea; }
  }
  g.putImageData(id, 0, 0);
  for (const p of S.players.values()) { g.fillStyle = p.id === S.myId ? '#ff3030' : '#ffff40'; g.beginPath(); g.arc(p.rx / TS, p.ry / TS, 3, 0, 7); g.fill(); }
}

// ---- rendering -----------------------------------------------------------------------------
function resize() {
  const d = Math.min(devicePixelRatio || 1, CFG.maxPixelRatio || 1.5);                  // phones have 3x screens: a smaller picture is much faster
  canvas.width = Math.floor(W() * d); canvas.height = Math.floor(H() * d);
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.imageSmoothingEnabled = false;
}
addEventListener('resize', resize); resize();

// which row to show for the animation code the server sends (0 idle, 1 walk, 2 chop, 3 pick, 4 knife, 5 attack, 6 power attack, 7 heal, 8 shoot); a missing row falls back to the next one
const ANIM_CHAIN = [['IDLE'], ['MOVE', 'IDLE'], ['CHOP', 'ATTACK1', 'IDLE'], ['PICK', 'CHOP', 'ATTACK1', 'IDLE'], ['KNIFE', 'CHOP', 'ATTACK1', 'IDLE'], ['ATTACK1', 'IDLE'], ['ATTACK2', 'ATTACK1', 'IDLE'], ['HEAL', 'ATTACK1', 'IDLE'], ['SHOOT', 'ATTACK1', 'IDLE'], ['FISH', 'PICK', 'CHOP', 'ATTACK1', 'IDLE'], ['GATHER', 'PICK', 'CHOP', 'ATTACK1', 'IDLE']];
const CREATURE_CHAIN = [['IDLE'], ['MOVE', 'IDLE'], ['HURT', 'IDLE'], ['ATTACK', 'MOVE', 'IDLE']];
const ROW_KEYS = ['idle', 'move', 'chop', 'pick', 'knife', 'attack', 'power', 'heal', 'shoot', 'fish', 'gather'];      // names usable in a character's  rows: { chop: 'CHOPPING', ... }
const animList = (anim, code, chains = ANIM_CHAIN, rows) => {
  const own = rows && rows[ROW_KEYS[code]]; if (own && anim[own] && anim[own].length) return anim[own];
  for (const n of (chains[code] || chains[0])) if (anim[n] && anim[n].length) return anim[n];
  return anim.IDLE;
};
const frameOf = (list, t, speed) => list && list.length ? list[Math.floor(t / speed) % list.length] : null;

// draws one character or animal: the picture (stretched over its expand tiles, feet on the bottom tile, or sprite.size centred), its name and a health bar once it is hurt
const redCanvas = document.createElement('canvas');
function reddened(img, f) {                         // the frame, tinted red (used for a moment after a hit)
  redCanvas.width = f[2]; redCanvas.height = f[3]; const g = redCanvas.getContext('2d');
  g.globalCompositeOperation = 'source-over'; g.drawImage(img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,0,0,0.55)'; g.fillRect(0, 0, f[2], f[3]); return redCanvas;
}
function drawActor(cfg, o, frames, label, hp, hpMax, isMe, s, sx, sy) {
  const sp = cfg.sprite || {}; let f = frameOf(frames, o.animT, sp.seconds || 0.15); const cxp = sx(o.rx), cyp = sy(o.ry), off = (sp.offsetY || 0) * s, [ew, eh] = fpOf(cfg);
  const sc = o.scale || 1;                                                  // animals grow
  let top = cyp - 40 * s;                                                  // where the name goes
  const hurt = o.hurtAt !== undefined && now - o.hurtAt < 0.25;
  if (o.team) { ctx.strokeStyle = TEAM_COLOR[o.team]; ctx.lineWidth = (isMe ? 4 : 3) * s; ctx.beginPath(); ctx.ellipse(cxp, cyp + 12 * s, 17 * s, 7 * s, 0, 0, 6.283); ctx.stroke(); }          // a ring in the team colour under the feet
  if (cfg._img && f) {
    let img = cfg._img; if (hurt) { img = reddened(img, f); f = [0, 0, f[2], f[3]]; }
    ctx.save(); ctx.translate(cxp, cyp); ctx.scale(o.left ? -sc : sc, sc);
    if (sp.size) { const size = sp.size * s, ww = size * f[2] / f[3]; ctx.drawImage(img, f[0], f[1], f[2], f[3], -ww / 2, -size / 2 + off, ww, size); }
    else { const dw = ew * TS * s, dh = eh * TS * s; ctx.drawImage(img, f[0], f[1], f[2], f[3], -dw / 2, TS * s / 2 - dh + off, dw, dh); top = cyp + TS * s / 2 - dh + off - 4 * s; }   // feet on the bottom tile
    ctx.restore();
  } else {
    const dh = eh * TS * s * 0.9; ctx.fillStyle = hurt ? '#e03030' : isMe ? '#40d060' : (cfg.color || '#d0a040'); ctx.fillRect(cxp - 14 * s, cyp + 12 * s - dh, 28 * s, dh); top = cyp + 12 * s - dh - 4 * s;
  }
  top = cyp + (top - cyp) * sc;
  if (label) {
    ctx.font = 'bold ' + Math.round(13 * Math.max(s, 0.8)) + 'px system-ui'; ctx.textAlign = 'center';
    ctx.fillStyle = '#000a'; ctx.fillText(label, cxp + 1, top + 1); ctx.fillStyle = o.team ? TEAM_LABEL[o.team] : isMe ? '#9dffb0' : '#fff'; ctx.fillText(label, cxp, top);
  }
  if (hp !== undefined && hp < hpMax) {                                    // health bar
    const bw = 40 * s, bx = cxp - bw / 2, by = top - (label ? 16 : 4) * s, k = clamp(hp / hpMax, 0, 1);
    ctx.fillStyle = '#000a'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6 * s + 2); ctx.fillStyle = k > 0.5 ? '#4ccf5a' : k > 0.25 ? '#e0b030' : '#e04040'; ctx.fillRect(bx, by, bw * k, 6 * s);
  }
}

// ---- cliffs: buildings with cliff: true, placed on the ground. Their picture is 4x4 tiles (the top of the plateau, chosen by the neighbours like a biome) + 2 rows of the wall:
// the wall is drawn on the tile BELOW a cliff block, over the ground (row 5) or over the sea (row 6). Cliffs are drawn with the ground (under players and other buildings).
const HAS_CLIFF = CFG.buildings.some(b => b.cliff), CLIFF_BD = CFG.buildings.find(b => b.cliff);
// Levels: a cliff block has a level 1..8 (the server keeps it in bhp; building a cliff on a cliff raises it). A slope that stands where a block was keeps that level in hp. Each level is the same picture in a colder colour.
const slopeObjAt = (x, y) => { const o = objAtTile(x, y), bd = o && BUILDING[o.type]; return !!(bd && bd.slope); };
const lvl = (x, y) => inMap(x, y) ? (S.tiles[y * S.w + x] >> 4) : 0;                // the height of the ground here (0..8): part of the tile, painted with the Cliff tools
const colAt = (x, y) => { if (!inMap(x, y)) return 0; const i = y * S.w + x, T = S.tiles[i] >> 4; if (T < 1) return 0; return ((S.cols[i] & ((1 << T) - 1)) | (1 << (T - 1))); };      // the blocks of a column: bit k-1 = level k is solid (a hole under the top = a tunnel)
const tunnelAt = (x, y) => hasHoleC(x, y) && floorOkC(x, y, 0);                                    // a dug cell
const canDigFace = (x, y) => canDigC(x, y) && !tunnelAt(x - 1, y) && !tunnelAt(x + 1, y);           // the front faces right beside a tunnel are left alone (the tunnel is widened from inside, deeper in)
const canDigC = (x, y) => !!(CLIFF_BD && CLIFF_BD.hp > 0) && lvl(x, y) >= 2;          // the area of cliffs of level 2 to 8 can be dug (the foot of it); a cliff of level 1 is only for walking and building
const solidC = (x, y, k) => k >= 1 && k <= 8 && ((colAt(x, y) >> (k - 1)) & 1) === 1;
const objZ = o => hasHoleC(o.x, o.y) ? 0 : lvl(o.x, o.y);                         // the floor a building stands on (a light in a tunnel: the ground)
const hasHoleC = (x, y) => { const T = lvl(x, y); return T > 0 && colAt(x, y) !== (1 << T) - 1; };
const floorOkC = (x, y, f) => isLand(x, y) && f >= 0 && f <= 8 && (f === 0 || solidC(x, y, f)) && (f === 8 || !solidC(x, y, f + 1));      // a floor: the ground, or the top of a block with room above
const LH = () => CLIFF_BD && CLIFF_BD.cliffLevelPx ? +CLIFF_BD.cliffLevelPx : (+CFG.cliffLevelPx || 64);
const tileLightLevel = (x, y) => lvl(x, y);
function zLevels(px, py, fl) {                                      // how many levels high something at this world position is (a slope is a ramp between two floors)
  const tx = Math.floor(px / TS), ty = Math.floor(py / TS), T = lvl(tx, ty);
  if (slopeObjAt(tx, ty)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const Tn = lvl(tx + dx, ty + dy); if (Math.abs(Tn - T) !== 1) continue;
    const u = dx ? (px - (tx + 0.5) * TS) * dx / TS + 0.5 : (py - (ty + 0.5) * TS) * dy / TS + 0.5;          // 0 at the far edge, 1 at the edge next to the neighbour
    return T + (Tn - T) * clamp(u, 0, 1);
  }
  return fl === undefined ? T : fl;
}
const zpxOf = e => zLevels(e.rx, e.ry, e.fl) * LH();                 // the lift in world pixels of a player / animal
const cliffCfg = b => ({ faceRow: b.cliffFaceRow === undefined ? 4 : b.cliffFaceRow | 0, waterRow: b.cliffWaterRow === undefined ? 5 : b.cliffWaterRow | 0,
  col: { left: b.cliffLeft | 0, middle: b.cliffMiddle === undefined ? 1 : b.cliffMiddle | 0, right: b.cliffRight === undefined ? 2 : b.cliffRight | 0, single: b.cliffSingle === undefined ? 3 : b.cliffSingle | 0 } });
const tintCache = new Map();
function levelColors(bd) {                                                           // the multiply colour of each level: higher = colder. cliffTints: ['#ffffff', '#dde8ff', ...] (or 'a, b, c') replaces them
  let list = bd.cliffTints; if (typeof list === 'string') list = list.split(',').map(s => s.trim()).filter(Boolean);
  return Array.from({ length: 8 }, (_, i) => { if (Array.isArray(list) && /^#[0-9a-f]{6}$/i.test(list[i] || '')) return rgb(list[i]); const t = i / 7; return [Math.round(255 * (1 - 0.5 * t)), Math.round(255 * (1 - 0.25 * t)), 255]; });
}
function cliffImage(bd, L) {                                                         // the picture of a level: level 1 as drawn, higher levels multiplied by their colour (made once)
  const im = bd._img; if (!im || L <= 1) return im;
  const key = bd.name + '|' + L; let cv = tintCache.get(key); if (cv) return cv;
  const col = levelColors(bd)[L - 1]; if (col[0] === 255 && col[1] === 255 && col[2] === 255) return im;
  cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d');
  g.drawImage(im, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(' + col.join(',') + ')'; g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0); tintCache.set(key, cv); return cv;
}
function faceImage(bd, j) { return bd && bd._img ? (bd.cliffTints && String(bd.cliffTints).trim() ? cliffImage(bd, j) : bd._img) : null; }
function drawTop(tx, ty, T, x, y, dw, dh) {                                       // the top of a column: the 4x4 block of the picture, joined to every neighbour that is as high or higher (like a biome)
  const bd = CLIFF_BD, base = bd && bd._img;
  if (!base || base.width < 4 * TS || base.height < 4 * TS) { ctx.fillStyle = 'rgb(' + Math.min(255, 150 + T * 12) + ',' + Math.min(255, 135 + T * 12) + ',' + Math.min(255, 105 + T * 12) + ')'; ctx.fillRect(x, y, dw, dh); return; }
  const A = CFG.autotile, B = A.bits, im = faceImage(bd, T) || base;
  const m = (lvl(tx, ty - 1) >= T ? B.N : 0) | (lvl(tx + 1, ty) >= T ? B.E : 0) | (lvl(tx, ty + 1) >= T ? B.S : 0) | (lvl(tx - 1, ty) >= T ? B.W : 0), idx = A.maskToTile[m];
  ctx.drawImage(im, (idx % 4) * TS, Math.floor(idx / 4) * TS, TS, TS, x, y, dw, dh);
}
function drawFace(tx, ty, j, x, y, dw, dh) {                                       // the face of level j of a column: left end / middle / right end / single piece, squeezed to one level's height
  const bd = CLIFF_BD, base = bd && bd._img;
  if (!base || base.height < 5 * TS) { ctx.fillStyle = (j % 2 ? '#6b5a48' : '#5e4e3e'); ctx.fillRect(x, y, dw, dh); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + dh - 2, dw, 2); return; }
  const k = cliffCfg(bd), vis = (xx) => solidC(xx, ty, j) && !solidC(xx, ty + 1, j), w = vis(tx - 1), e = vis(tx + 1), col = w && e ? k.col.middle : e ? k.col.left : w ? k.col.right : k.col.single;
  const row = j === 1 && !isLand(tx, ty + 1) && base.height >= 6 * TS ? k.waterRow : k.faceRow;
  ctx.drawImage(faceImage(bd, j) || base, col * TS, row * TS, TS, TS, x, y, dw, dh);
}
const GHOST_A = 0.3;                                                                 // what is higher than you, seen from a tunnel: 70% see-through
const WALL_BAND = 20;                                                                // the side walls of a tunnel are edge-on in this view: they are shown (and clicked) as a thin band at the side of the floor
function drawSideWalls(tx, ty, X, Y, s) {                                        // the rock around the tunnel cell you are in: click it to dig on. Straight ahead (north) always; left and right only deeper in, not at the mouth of the tunnel
  const bd = CLIFF_BD, base = bd && bd._img, k = bd ? cliffCfg(bd) : null, h = Y(ty + 1) - Y(ty), w = X(tx + 1) - X(tx), bw = WALL_BAND * s, inside = solidC(tx, ty + 1, 1) || !!(S.netSet && S.netSet.has((ty + 1) * S.w + tx));          // not the mouth: behind this cell there is rock, or another cell of the tunnel
  const piece = (x, y, pw, ph, col, on) => {
    if (base && base.height >= 5 * TS) ctx.drawImage(faceImage(bd, 1) || base, col * TS, k.faceRow * TS, TS, TS, x, y, pw, ph); else { ctx.fillStyle = '#5e4e3e'; ctx.fillRect(x, y, pw, ph); }
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x, y, pw, ph);
    if (on) { ctx.strokeStyle = 'rgba(255,210,80,0.95)'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, pw - 2, ph - 2); }
  };
  if (solidC(tx, ty - 1, 1) && canDigC(tx, ty - 1)) piece(X(tx), Y(ty), w, bw, k ? k.col.middle : 1, hover && hover.band === 3 && hover[0] === tx && hover[1] === ty - 1);       // ahead
  if (!inside) return;                                                            // the mouth of the tunnel: its sides stay (dig one cell further in first)
  for (const dir of [1, 2]) {                                                    // dir 1: the block is to the west of this cell, dir 2: to the east
    const bx = tx + (dir === 1 ? -1 : 1); if (!solidC(bx, ty, 1) || !canDigC(bx, ty)) continue;
    piece(dir === 1 ? X(tx) : X(tx + 1) - bw, Y(ty), bw, h, k ? (dir === 1 ? k.col.right : k.col.left) : 1, hover && hover.dir === dir && hover[0] === bx && hover[1] === ty);
  }
}

function drawColumn(tx, ty, part, X, Y, s, alpha) {                                 // a column of blocks drawn RAISED: a face under the top for every level (part 1 = what is above a tunnel: drawn over the players inside it)
  const m = colAt(tx, ty); if (!m) return; const T = lvl(tx, ty), lh = LH() * s; let gap = 0;
  for (let j = 1; j < T; j++) if (!((m >> (j - 1)) & 1)) { gap = j; break; }
  if (part === 1 && !gap) return;
  const from = part === 1 ? gap + 1 : 1, to = part === 1 ? T : (gap ? gap - 1 : T), x = X(tx), dw = X(tx + 1) - x, yb = Y(ty + 1);
  if (alpha < 1) ctx.globalAlpha = alpha;
  for (let j = from; j <= to; j++) if (((m >> (j - 1)) & 1) && !solidC(tx, ty + 1, j)) drawFace(tx, ty, j, x, yb - j * lh, dw, Math.ceil(lh));
  if (part === 0 && gap) for (let j = gap; j < T; j++) if (!((m >> (j - 1)) & 1) && !solidC(tx, ty + 1, j)) { ctx.fillStyle = 'rgba(8,6,4,0.55)'; ctx.fillRect(x, yb - j * lh, dw, Math.ceil(lh)); }          // the dark opening of a tunnel
  if (to === T && !(part === 0 && gap)) drawTop(tx, ty, T, x, Y(ty) - T * lh, dw, Y(ty + 1) - Y(ty));
  ctx.globalAlpha = 1;
}
// Draw order: everything is sorted by its lower edge (what is further down the screen is in front). A building's edge is the lowest row that BLOCKS walking (so the porch of a house, or a
// slope, never flickers behind it while a character walks over it). A passable flat building (no blocking tile; slopes always; or ground: true) lies on the ground: characters are drawn over it.
function groundLevel(bd) { if (!bd || bd.isMaterial) return false; if (bd.ground !== undefined) return !!bd.ground; if (bd.slope) return true; return !bd.draw && !!bd._mask && !bd._mask.some(v => v); }
function sortKey(o, bd) {
  if (bd && bd.isMaterial) return (o.y + o.h) * TS;
  if (groundLevel(bd)) return o.y * TS - 1e7;
  let row = o.h - 1;
  if (bd && bd._mask && bd._mask.some(v => v)) for (let r = o.h - 1; r >= 0; r--) { let any = false; for (let x = 0; x < o.w; x++) if (bd._mask[r * o.w + x]) any = true; if (any) { row = r; break; } }
  return (o.y + row + 0.5) * TS;
}
const darkCanvas = document.createElement('canvas'), dctx = darkCanvas.getContext('2d'), DARK_SCALE = 0.5;            // the night layer is soft anyway: half the size = 4x less work on a phone
function render(dt) {
  const s = scale(), w = W(), h = H(), [cx, cy] = camPos();
  const X = tx => Math.round((tx * TS - cx) * s + w / 2), Y = ty => Math.round((ty * TS - cy) * s + h / 2);
  const sx = x => (x - cx) * s + w / 2, sy = y => (y - cy) * s + h / 2;
  ctx.fillStyle = CFG.sea; ctx.fillRect(0, 0, w, h);
  const x0 = Math.floor((cx - w / 2 / s) / TS) - 1, x1 = Math.ceil((cx + w / 2 / s) / TS) + 1;
  const y0 = Math.floor((cy - h / 2 / s) / TS) - 1, y1 = Math.ceil((cy + h / 2 / s) / TS) + 1;
  const cell = (tx, ty, f) => f(X(tx), Y(ty), X(tx + 1) - X(tx), Y(ty + 1) - Y(ty));

  // land: every tile uses the sheet of its biome and the cell that fits its neighbours
  const A = CFG.autotile, B = A.bits;
  for (let ty = Math.max(0, y0); ty <= Math.min(S.h - 1, y1); ty++) for (let tx = Math.max(0, x0); tx <= Math.min(S.w - 1, x1); tx++) {
    const raw = S.tiles[ty * S.w + tx], v = raw & 15; if (!v) continue;
    const bi = CFG.biomes[v - 1], im = art.biomes[v - 1];
    if (!bi) { ctx.fillStyle = '#c040c0'; cell(tx, ty, (x, y, dw, dh) => ctx.fillRect(x, y, dw, dh)); continue; }      // tile value without a biome entry
    if (!im || im.width < 4 * TS || im.height < 4 * TS) { ctx.fillStyle = bi.color; cell(tx, ty, (x, y, dw, dh) => ctx.fillRect(x, y, dw, dh)); continue; }
    const same = (x, y) => A.joinNeighbours ? isLand(x, y) : tileVal(x, y) === v;
    const m = (same(tx, ty - 1) ? B.N : 0) | (same(tx + 1, ty) ? B.E : 0) | (same(tx, ty + 1) ? B.S : 0) | (same(tx - 1, ty) ? B.W : 0), idx = (bi.maskToTile || A.maskToTile)[m];
    cell(tx, ty, (x, y, dw, dh) => ctx.drawImage(im, (idx % 4) * TS, Math.floor(idx / 4) * TS, TS, TS, x, y, dw, dh));
  }

  // objects and players, sorted by their lower edge
  const df = daylight(), list = [], sky = [], lhs = LH() * s, selfP = me();
  // the columns of blocks: raised, a face for every level; a tunnel's roof is drawn after what is inside it, and fades when it would hide the player
  const doors = [], fade = new Set(), net = new Set(), selfZ = selfP ? zpxOf(selfP) : 0, selfBox = selfP ? [selfP.rx - 30, selfP.ry - selfZ - 110, selfP.rx + 30, selfP.ry - selfZ + 14] : null;
  if (selfP && S.anyLevel) {                                                                       // in a tunnel: every opening on the same floor that is joined to it (also the ones further on) is seen through
    const f = selfP.fl || 0, stx = Math.floor(selfP.rx / TS), sty = Math.floor(selfP.ry / TS);
    if (inMap(stx, sty) && lvl(stx, sty) > f && floorOkC(stx, sty, f)) {
      const q = [[stx, sty]]; net.add(sty * S.w + stx);
      for (let qi = 0; qi < q.length && q.length < 900; qi++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = q[qi][0] + dx, ny = q[qi][1] + dy, k = ny * S.w + nx; if (!inMap(nx, ny) || net.has(k) || !floorOkC(nx, ny, f) || lvl(nx, ny) <= f) continue; net.add(k); q.push([nx, ny]);
      }
    }
  }
  const tF = net.size && selfP ? (selfP.fl || 0) : -1, ghost = z => tF >= 0 && z > tF + 0.01;
  if (S.anyLevel) for (let ty = Math.max(0, y0); ty <= Math.min(S.h - 1, y1 + Math.ceil(8 * LH() / TS) + 1); ty++) for (let tx = Math.max(0, x0); tx <= Math.min(S.w - 1, x1); tx++) {
    const m = colAt(tx, ty); if (!m) continue; const T = lvl(tx, ty), hole = hasHoleC(tx, ty);
    let alpha = 1; if (net.has(ty * S.w + tx) || ghost(T)) { alpha = GHOST_A; fade.add(ty * S.w + tx); }          // the tunnel itself, and every column higher than your floor
    if (selfBox) {                                                                                 // the column covers the player (he is behind it or inside it): see through it
      const key = hole ? (ty + 1) * TS - 0.5 : ty * TS, selfKey = selfP.ry;
      if (key > selfKey && selfBox[2] > tx * TS && selfBox[0] < (tx + 1) * TS && selfBox[3] > ty * TS - T * LH() && selfBox[1] < (ty + 1) * TS) { alpha = GHOST_A; fade.add(ty * S.w + tx); }
    }
    if (tunnelAt(tx, ty)) for (const dx of [-1, 1]) if (inMap(tx + dx, ty) && lvl(tx + dx, ty) === 0) {          // a tunnel that comes out at the LEFT or RIGHT of the cliff: a doorway on the open ground beside it, at the height of the ground (not up on the roof)
      doors.push({ tx, ty, dx });
      list.push({ y: ty * TS + 0.5, draw: () => { const w = TS * 0.5 * s, h = TS * 0.95 * s, x0 = dx < 0 ? X(tx) - w : X(tx + 1), y1 = Y(ty) + h, y0 = y1 - h;
        ctx.save(); ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0, y0 + w / 2); ctx.arc(x0 + w / 2, y0 + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x0 + w, y1); ctx.closePath();
        ctx.fillStyle = 'rgba(12,9,6,0.82)'; ctx.fill(); ctx.lineWidth = 3 * s; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke(); ctx.restore(); } });
    }
    list.push({ y: ty * TS, draw: () => drawColumn(tx, ty, 0, X, Y, s, alpha) });
    if (net.has(ty * S.w + tx)) list.push({ y: (ty + 1) * TS - 0.4, draw: () => drawSideWalls(tx, ty, X, Y, s) });
    if (hole) list.push({ y: (ty + 1) * TS - 0.5, draw: () => drawColumn(tx, ty, 1, X, Y, s, alpha) });
  }
  S.doors = doors; S.fadeSet = fade; S.netSet = net; S.tunnelF = tF;       // inside a tunnel: everything on a higher level than your floor is see-through and cannot be clicked (tF = your floor, -1 = not in a tunnel)
  const keyOf = (rx, ry, fl) => { const tx = Math.floor(rx / TS), ty = Math.floor(ry / TS); return hasHoleC(tx, ty) && fl >= lvl(tx, ty) ? (ty + 1) * TS - 0.25 : ry; };      // standing on the roof of a tunnel: in front of it
  for (const o of S.objs.values()) {
    if (o.x > x1 || o.y > y1 || o.x + o.w - 1 < x0 || o.y + o.h - 1 < y0) continue;
    const bd = BUILDING[o.type]; if (bd && bd.cliff) continue;                                       // cliff blocks are drawn with the ground
    const zs = objZ(o) * lhs, YL = ty => Y(ty) - zs, px = sx((o.x + o.w / 2) * TS), py = sy((o.y + o.h / 2) * TS) - zs;       // centre of the footprint, raised with the ground it stands on
    const gh = ghost(objZ(o)), drawIt = () => { if (gh) ctx.globalAlpha = GHOST_A; drawBuilding(o, bd, px, py, s, X, YL); drawTeamMark(o, bd, s, X, YL); ctx.globalAlpha = 1; };
    if (bd && groundLevel(bd) && zs > 0) {                                                       // a flat thing (a slope, a rug) on raised ground lies OVER the top of its column, but under whoever walks there: drawn right after the column of each of its rows
      if (o.h === 1) list.push({ y: o.y * TS + 0.01, draw: drawIt });
      else for (let r = 0; r < o.h; r++) list.push({ y: (o.y + r) * TS + 0.01, draw: () => { ctx.save(); ctx.beginPath(); ctx.rect(X(o.x) - 4, YL(o.y + r), X(o.x + o.w) - X(o.x) + 8, YL(o.y + r + 1) - YL(o.y + r)); ctx.clip(); drawIt(); ctx.restore(); } });
    } else list.push({ y: sortKey(o, bd), draw: drawIt });
  }
  for (const p of S.players.values()) {
    if (p.rx === 0 && p.ry === 0 && p.pendingName) continue;
    p.animT += dt;
    if (Math.abs(p.rx - cx) > w / 2 / s + 160 || Math.abs(p.ry - cy) > h / 2 / s + 200) continue;               // off the screen: not drawn
    const ch = CFG.characters[Math.min(p.cls || 0, CFG.characters.length - 1)];
    const zp = zpxOf(p), syP = y => sy(y - zp);
    list.push({ y: keyOf(p.rx, p.ry, p.fl || 0), draw: () => { if (p.id !== S.myId && ghost(zp / LH())) ctx.globalAlpha = GHOST_A + 0.05; drawActor(ch, p, animList(ch._anim || {}, p.anim, ANIM_CHAIN, ch.rows), p.name + (p.level > 1 ? ' [' + p.level + ']' : ''), p.hp, (ch.hp || 100) * lvMul('hp', p.level), p.id === S.myId, s, sx, syP); ctx.globalAlpha = 1; } });
  }
  for (const cr of S.creatures.values()) {
    const cfg = CFG.creatures[cr.type]; if (!cfg) continue;
    cr.animT += dt;
    if (Math.abs(cr.rx - cx) > w / 2 / s + 160 || Math.abs(cr.ry - cy) > h / 2 / s + 200) continue;          // off the screen: not drawn
    if (cfg.flying) {                                                                                // a bird: drawn over everything on the ground, with its shadow below it
      const lift = (cfg.flyHeight === undefined ? 44 : cfg.flyHeight | 0) + zpxOf(cr);
      sky.push(() => { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(sx(cr.rx), sy(cr.ry - zpxOf(cr)) + 4 * s, 14 * s * (cr.scale || 1), 5 * s * (cr.scale || 1), 0, 0, 7); ctx.fill(); drawActor(cfg, cr, animList(cfg._anim || {}, cr.anim, CREATURE_CHAIN, cfg.rows), '', cr.hp, cfg.hp || 3, false, s, sx, y => sy(y) - lift * s); });
    } else { const zc = zpxOf(cr), syC = y => sy(y - zc); list.push({ y: cr.ry, draw: () => { if (ghost(zc / LH())) ctx.globalAlpha = GHOST_A + 0.05; drawActor(cfg, cr, animList(cfg._anim || {}, cr.anim, CREATURE_CHAIN, cfg.rows), '', cr.hp, cfg.hp || 3, false, s, sx, syC); ctx.globalAlpha = 1; } }); }
  }
  list.sort((a, b) => a.y - b.y); for (const d of list) d.draw(); for (const f of sky) f();       // birds: over players and everything else on the ground

  // arrows in flight (the picture must point RIGHT; it is turned to the flight direction)
  for (const a of S.arrows) {
    const ch = CFG.characters[Math.min(a.cls, CFG.characters.length - 1)], img = ch && ch._arrowImg;
    ctx.save(); ctx.translate(sx(a.x), sy(a.y)); ctx.rotate(a.angle);
    if (img) { const [aw, ah] = (ch.attack.arrow.size || [img.width, img.height]); ctx.drawImage(img, -aw * s / 2, -ah * s / 2, aw * s, ah * s); }
    else { ctx.strokeStyle = '#5a3b1c'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(-14 * s, 0); ctx.lineTo(12 * s, 0); ctx.stroke(); ctx.fillStyle = '#ccd'; ctx.beginPath(); ctx.moveTo(16 * s, 0); ctx.lineTo(8 * s, -4 * s); ctx.lineTo(8 * s, 4 * s); ctx.fill(); }
    ctx.restore();
  }
  // heal effect on the body of the one who was healed (attack.effect of the character that healed)
  for (let i = S.effects.length - 1; i >= 0; i--) {
    const e = S.effects[i], ch = CFG.characters[Math.min(e.cls, CFG.characters.length - 1)], ef = ch && ch.attack && ch.attack.effect;
    const fxRow = ch && ch._anim && ch._anim.HEALFX;                          // the HEALFX row of the healer's own sheet, drawn over the healed body like a character picture
    if (fxRow && fxRow.length && ch._img) {
      const k = Math.floor((now - e.t) / ((ch.sprite && ch.sprite.seconds) || 0.15)); if (k >= fxRow.length) { S.effects.splice(i, 1); continue; }
      const f = fxRow[k], sp = ch.sprite || {}, [ew, eh] = fpOf(ch), cxp = sx(e.x), cyp = sy(e.y + 10), off = (sp.offsetY || 0) * s;
      if (sp.size) { const size = sp.size * s, ww = size * f[2] / f[3]; ctx.drawImage(ch._img, f[0], f[1], f[2], f[3], cxp - ww / 2, cyp - size / 2 + off, ww, size); }
      else { const dw = ew * TS * s, dh = eh * TS * s; ctx.drawImage(ch._img, f[0], f[1], f[2], f[3], cxp - dw / 2, cyp + TS * s / 2 - dh + off, dw, dh); }
      continue;
    }
    if (!ef || !ch._effectImg) { S.effects.splice(i, 1); continue; }
    const n = ef.frames || 1, secs = ef.seconds || 0.1, k = Math.floor((now - e.t) / secs); if (k >= n) { S.effects.splice(i, 1); continue; }
    const fw = ef.frame ? ef.frame[0] : ch._effectImg.width / n, fh = ef.frame ? ef.frame[1] : ch._effectImg.height, [dw, dh] = ef.size || [fw, fh];
    ctx.drawImage(ch._effectImg, k * fw, (ef.row || 0) * fh, fw, fh, sx(e.x) - dw * s / 2, sy(e.y) - dh * s / 2 + (ef.offsetY || 0) * s, dw * s, dh * s);
  }
  // floating damage / heal numbers
  ctx.font = 'bold ' + Math.round(18 * Math.max(s, 0.9)) + 'px system-ui'; ctx.textAlign = 'center';
  for (let i = S.fx.length - 1; i >= 0; i--) {
    const f = S.fx[i], age = now - f.t; if (age > 1) { S.fx.splice(i, 1); continue; }
    ctx.globalAlpha = 1 - age; ctx.fillStyle = '#000'; ctx.fillText(f.text, sx(f.x) + 1, sy(f.y) - age * 45 * s - 29 * s); ctx.fillStyle = f.color; ctx.fillText(f.text, sx(f.x), sy(f.y) - age * 45 * s - 30 * s); ctx.globalAlpha = 1;
  }

  // walking: outline the face of a block under the cursor (it can be mined), or the trunk
  if (tool === WALK && hover && hover.face === 1 && !hover.dir && !hover.band && canDigFace(hover[0], hover[1])) { ctx.strokeStyle = 'rgba(255,210,80,0.95)'; ctx.lineWidth = 2; ctx.strokeRect(X(hover[0]) + 1, Y(hover[1] + 1) - hover.face * lhs + 1, X(hover[0] + 1) - X(hover[0]) - 2, Math.ceil(lhs) - 2); }
  if (tool === WALK && hover && !hover.face) {
    const hit = interactAt(hover[0], hover[1]), o = hit && hit.o;
    if (o && (!BUILDING[o.type].isMaterial || CFG.materialOutline)) {
      const bd = BUILDING[o.type], m = o.state === 2 ? bd._istump : bd._imask, [fw] = fpOf(bd), marked = m && m.some(v => v);
      ctx.strokeStyle = 'rgba(255,210,80,0.9)'; ctx.lineWidth = 2;
      for (let ty = o.y; ty < o.y + o.h; ty++) for (let tx = o.x; tx < o.x + o.w; tx++) if (!marked || (tx - o.x < fw && m[(ty - o.y) * fw + (tx - o.x)])) ctx.strokeRect(X(tx) + 1, Y(ty) + 1 - objZ(o) * lhs, X(tx + 1) - X(tx) - 2, Y(ty + 1) - Y(ty) - 2);
    }
  }
  // cursor / rectangle / building footprint preview
  if (tool !== WALK && hover) {
    ctx.lineWidth = 2;
    const isRect = drag && drag.mode === 'rect';
    let boxes, ok;
    if (isRect) { const [a, b, c2, d] = rectOf(drag); boxes = []; for (let y = b; y <= d; y++) for (let x = a; x <= c2; x++) boxes.push([x, y]); }
    else if (tool.kind === 'obj') { const f = footprint(tool, hover[0], hover[1]); boxes = []; for (let y = f.ay; y < f.ay + f.fh; y++) for (let x = f.ax; x < f.ax + f.fw; x++) boxes.push([x, y]); }
    else boxes = [hover];
    ok = isRect ? true : canApply(tool, hover[0], hover[1]);
    ctx.fillStyle = 'rgba(' + (ok ? tool.color : '120,120,120') + ',0.35)';
    const pz = (x, y) => (tool.kind === 'obj' && hasHoleC(x, y)) ? 0 : lvl(x, y);               // a building in a tunnel stands on the ground of the tunnel
    for (const [tx, ty] of boxes) cell(tx, ty, (x, y, dw, dh) => ctx.fillRect(x, y - pz(tx, ty) * lhs, dw, dh));
    if (!isRect) {                                           // white outline around the whole shape
      const xs = boxes.map(b2 => b2[0]), ys = boxes.map(b2 => b2[1]), bx = Math.min(...xs), by = Math.min(...ys);
      ctx.strokeStyle = '#fff'; ctx.strokeRect(X(bx) + 1, Y(by) + 1 - pz(bx, by) * lhs, X(Math.max(...xs) + 1) - X(bx) - 2, Y(Math.max(...ys) + 1) - Y(by) - 2);
    }
  }

  // night: everything outside a light is DARK. A dark layer is made, every light cuts a soft hole in it (the real picture shows through, fully bright
  // in the middle), the layer is put over the picture, and the colour of the flames is added on top. Without light you see nothing.
  const dark = clamp(CFG.nightDarkness === undefined ? 0.9 : CFG.nightDarkness, 0, 1) * (1 - df);
  if (dark > 0.002) {
    const dw = Math.ceil(canvas.width * DARK_SCALE), dh = Math.ceil(canvas.height * DARK_SCALE);
    if (darkCanvas.width !== dw || darkCanvas.height !== dh) { darkCanvas.width = dw; darkCanvas.height = dh; }
    const d = canvas.width / w * DARK_SCALE, night = clamp(1 - df / 0.5, 0, 1), num = (v, dflt) => (v === undefined ? dflt : +v), lit = [];
    for (const it of S.objs.values()) {
      const bd = BUILDING[it.type]; if (!bd || !bd.light || it.x < x0 - 8 || it.x > x1 + 8 || it.y < y0 - 8 || it.y > y1 + 8 || !isLit(it, bd)) continue;
      const bl = bd.light * fuelLight(it, bd);                                          // a fire with less fuel gives a little less light
      const inten = num(bd.lightIntensity, 1), fl = num(bd.flicker, 1), t = now * num(bd.flickerSpeed, 1) + it.noise, rp = it.phase, rm = it.mult, lo = bd.lightOffset || [0, 0];
      const comb = Math.sin((t + rp) * 0.6 * 3.2 * rm) * 0.3 + Math.sin(t * 0.6 * 1.7 + rp * 0.5) * 0.4 + Math.sin(t * 1.2 + rp * 0.3) * 0.2 + Math.sin((t + rp * 2) * 0.6 * 8.5) * 0.03, v = ((comb + 1) / 2 - 0.5) * 0.7 * fl;
      lit.push({ spr: lightSpriteFor(bd), x: sx((it.x + it.w / 2) * TS) + lo[0] * s, y: sy((it.y + it.h / 2) * TS) + lo[1] * s - objZ(it) * lhs, r: bl * s, dif: num(bd.lightDiffusion, 0.1), cut: (0.9 + v) * inten, tint: (0.65 + v) * night * inten,
        wtx: it.x + it.w / 2, wty: it.y + it.h / 2, rt: bl / TS * 1.4 + 1.5, lv: objZ(it) });
    }
    const self = me(), sl = CFG.nightSelfLight | 0;                         // optional small lantern for every player (0 = none: nobody sees without a flame)
    if (sl > 0 && self) lit.push({ spr: lightSpriteFor({}), x: sx(self.rx), y: sy(self.ry) - zpxOf(self) * s, r: sl * s, dif: 0.1, cut: 0.9, tint: 0.2 * night, wtx: self.rx / TS, wty: self.ry / TS, rt: sl / TS * 1.4 + 1.5, lv: self.fl || 0 });
    dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.globalCompositeOperation = 'source-over'; dctx.globalAlpha = 1; dctx.clearRect(0, 0, darkCanvas.width, darkCanvas.height);
    dctx.setTransform(d, 0, 0, d, 0, 0); dctx.fillStyle = 'rgba(5,5,25,' + dark.toFixed(3) + ')'; dctx.fillRect(0, 0, w, h);
    dctx.globalCompositeOperation = 'destination-out';
    const lh64 = LH(), fadeS = S.fadeSet;
    const unhidden = (tx, ty, a, b) => {                                              // the parts of a surface (world y from a to b, in the column of tile tx) that are not covered by a column drawn in front of it (south of it): light must not shine through the rock onto another level
      let segs = [[a, b]];
      for (let cy = ty + 1; cy <= ty + 9 && segs.length; cy++) {
        if (!inMap(tx, cy) || !colAt(tx, cy) || (fadeS && fadeS.has(cy * S.w + tx))) continue;
        const ca = cy * TS - lvl(tx, cy) * lh64, cb = (cy + 1) * TS, next = [];
        for (const [s0, s1] of segs) { const o0 = Math.max(s0, ca), o1 = Math.min(s1, cb); if (o0 >= o1) { next.push([s0, s1]); continue; } if (s0 < o0) next.push([s0, o0]); if (o1 < s1) next.push([o1, s1]); }
        segs = next;
      }
      return segs;
    };
    const lightClip = (g, Lt) => {                                                      // a light shines on the floors of its own level (the top of that height, a tunnel floor) and on the ONE face right above that floor, only where they can be seen
      if (!S.anyLevel) return false;
      g.beginPath();
      const add = (tx, ty, a, b) => { const cw = X(tx + 1) - X(tx); for (const [s0, s1] of unhidden(tx, ty, a, b)) { const y0 = Y(s0 / TS), y1 = Y(s1 / TS); if (y1 > y0) g.rect(X(tx), y0, cw, y1 - y0); } };
      for (let ty = Math.floor(Lt.wty - Lt.rt) - 1; ty <= Math.ceil(Lt.wty + Lt.rt) + 9; ty++) for (let tx = Math.floor(Lt.wtx - Lt.rt); tx <= Math.ceil(Lt.wtx + Lt.rt); tx++) {
        if (!inMap(tx, ty)) continue; const T = lvl(tx, ty);
        if (floorOkC(tx, ty, Lt.lv)) add(tx, ty, ty * TS - Lt.lv * lh64, (ty + 1) * TS - Lt.lv * lh64);
        const j = Lt.lv + 1; if (j <= T && solidC(tx, ty, j) && !solidC(tx, ty + 1, j)) add(tx, ty, (ty + 1) * TS - j * lh64, (ty + 1) * TS - (j - 1) * lh64);
      }
      g.clip(); return true;
    };
    for (const Lt of lit) { dctx.save(); lightClip(dctx, Lt); for (let k = 0; k < 2; k++) { dctx.globalAlpha = clamp(Lt.cut * (k ? 0.5 : 1.15), 0, 1); const rr = Lt.r * (1 + Lt.dif * k); dctx.drawImage(Lt.spr, Lt.x - rr, Lt.y - rr, rr * 2, rr * 2); } dctx.restore(); }
    dctx.globalAlpha = 1; dctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(darkCanvas, 0, 0, dw, dh, 0, 0, canvas.width, canvas.height); ctx.restore(); ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';                               // the colour of the flames
    for (const Lt of lit) { ctx.save(); lightClip(ctx, Lt); ctx.globalAlpha = clamp(Lt.tint * 0.35, 0, 1); ctx.drawImage(Lt.spr, Lt.x - Lt.r, Lt.y - Lt.r, Lt.r * 2, Lt.r * 2); ctx.restore(); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  if (S.real) drawFog(x0, x1, y0, y1, X, Y);

  // click marker
  if (S.marker && now - S.marker.t < 0.7) {
    const k = (now - S.marker.t) / 0.7, r = (12 + 22 * k) * s; ctx.strokeStyle = (S.marker.atk ? 'rgba(255,90,90,' : S.marker.chop ? 'rgba(255,200,80,' : 'rgba(255,255,255,') + (1 - k).toFixed(2) + ')'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(sx(S.marker.x), sy(S.marker.y - (S.marker.z || 0)), r, r * 0.55, 0, 0, 7); ctx.stroke();
  }
  canvas.style.cursor = tool === WALK ? ((hoverW && entityAt(hoverW[0], hoverW[1])) || (hover && ((hover.face === 1 && ((hover.dir || hover.band) ? canDigC(hover[0], hover[1]) : canDigFace(hover[0], hover[1]))) || interactAt(hover[0], hover[1]) || enemyBuildingAt(hover[0], hover[1]))) ? 'pointer' : 'default') : 'crosshair';
}

// REAL mode: ground your team has never seen is black, ground it saw before but cannot see now is dimmed (what stands there is the last thing it saw)
let fogBuf = null;
function drawFog(x0, x1, y0, y1, X, Y) {
  const ax = Math.max(0, x0), bx = Math.min(S.w - 1, x1), ay = Math.max(0, y0), by = Math.min(S.h - 1, y1), cw = bx - ax + 1, ch = by - ay + 1; if (cw <= 0 || ch <= 0) return;
  if (!fogBuf || fogBuf.length < cw * ch) fogBuf = new Uint8Array(cw * ch); else fogBuf.fill(0, 0, cw * ch);
  const mark = (px, py, R) => { for (let y = Math.max(ay, Math.floor(py - R)); y <= Math.min(by, Math.ceil(py + R)); y++) for (let x = Math.max(ax, Math.floor(px - R)); x <= Math.min(bx, Math.ceil(px + R)); x++) { const dx = x + 0.5 - px, dy = y + 0.5 - py; if (dx * dx + dy * dy <= R * R) fogBuf[(y - ay) * cw + (x - ax)] = 1; } };
  for (const p of S.players.values()) if (p.team === S.myTeam && p.hp !== 0 && p.rx !== undefined) mark(p.rx / TS, p.ry / TS, S.visP);
  for (const o of S.objs.values()) { const bd = BUILDING[o.type], owner = bd && bd.castle ? (bd.castle === 'blue' ? 2 : 1) : o.team; if (owner === S.myTeam) mark(o.x + o.w / 2, o.y + o.h / 2, S.visB + Math.max(o.w, o.h) / 2); }
  for (let ty = ay; ty <= by; ty++) {
    let tx = ax;
    while (tx <= bx) {
      const st = i2 => !S.known[ty * S.w + i2] ? 2 : fogBuf[(ty - ay) * cw + (i2 - ax)] ? 0 : 1, s0 = st(tx); let e = tx;
      while (e + 1 <= bx && st(e + 1) === s0) e++;
      if (s0) { ctx.fillStyle = s0 === 2 ? '#000' : 'rgba(0,0,0,0.5)'; ctx.fillRect(X(tx), Y(ty), X(e + 1) - X(tx), Y(ty + 1) - Y(ty)); }
      tx = e + 1;
    }
  }
}

// An animated flame (bd.fire = a row of frames). Its centre is the middle of the building + offset [x, y] pixels (+ right, + down).
// ---- fires that burn wood: fuel is counted down here between the server's messages (each unit lasts bd.fuel.seconds) ----
function fuelNow(o, bd) { return Math.max(0, (o.fuel || 0) - (now - (o.fuelT || now)) / (bd.fuel.seconds || 30)); }
const isLit = (o, bd) => !bd._fuelOk || fuelNow(o, bd) > 0;
function fuelLight(o, bd) { if (!bd._fuelOk) return 1; const dim = clamp(bd.fuel.dim === undefined ? 0.6 : bd.fuel.dim, 0, 1); return dim + (1 - dim) * clamp(fuelNow(o, bd) / (bd.fuel.capacity || 10), 0, 1); }
function drawFuel(o, bd, px, y, dw, s) {                                    // "7/10" and a small bar above the building
  const cap = bd.fuel.capacity || 10, f = fuelNow(o, bd), k = clamp(f / cap, 0, 1), bw = 40 * s, bx = px - bw / 2, by = y - 12 * s;
  ctx.fillStyle = '#000b'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6 * s + 2); ctx.fillStyle = f > 0 ? (k > 0.3 ? '#f0a020' : '#e05030') : '#555'; ctx.fillRect(bx, by, bw * k, 6 * s);
  ctx.font = 'bold ' + Math.max(9, Math.round(11 * s)) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#000c'; const txt = Math.ceil(f - 1e-6) + '/' + cap + ' ' + (bd.fuel.item || 'Wood');
  ctx.strokeText(txt, px, by - 3 * s); ctx.fillStyle = f > 0 ? '#fff' : '#ff9a8a'; ctx.fillText(txt, px, by - 3 * s); ctx.textAlign = 'start';
}
function drawFire(bd, px, py, s, dOff, dSize) {
  const F = bd.fire, im = bd._fire; if (!F || !im) return false;
  const n = F.frames || 1, fr = F.frame || [im.width / n, im.height], k = Math.floor(now / (F.seconds || 0.12)) % n, off = F.offset || dOff, [dw, dh] = F.size || dSize || fr;
  ctx.drawImage(im, k * fr[0], (F.row || 0) * fr[1], fr[0], fr[1], px + (off[0] - dw / 2) * s, py + (off[1] - dh / 2) * s, dw * s, dh * s);
  return true;
}
function drawTeamMark(o, bd, s, X, Y) {        // a small flag in the team colour on a team's building, and a health bar once it is damaged
  if (!bd || bd.isMaterial) return;
  const x = X(o.x), y = Y(o.y), dw = X(o.x + o.w) - x, max = healthOf(bd), cur = o.bhp || max;
  if (o.team && !bd.castle && !bd.cliff && !bd.slope) { const fx = x + dw - 12 * s, fy = y + 4 * s; ctx.fillStyle = '#2a1a0c'; ctx.fillRect(fx, fy, 2 * s, 22 * s); ctx.fillStyle = TEAM_COLOR[o.team]; ctx.beginPath(); ctx.moveTo(fx + 2 * s, fy); ctx.lineTo(fx + 15 * s, fy + 5 * s); ctx.lineTo(fx + 2 * s, fy + 10 * s); ctx.fill(); }
  if (max > 0 && cur < max) { const bw = Math.min(dw, 96 * s), bx = x + (dw - bw) / 2, by = y - 6 * s, k = clamp(cur / max, 0, 1); ctx.fillStyle = '#000a'; ctx.fillRect(bx - 1, by - 1, bw + 2, 7 * s + 2); ctx.fillStyle = k > 0.5 ? '#4ccf5a' : k > 0.25 ? '#e0b030' : '#e04040'; ctx.fillRect(bx, by, bw * k, 7 * s); }
}
function slopeFlip(o, bd) {          // a slope is drawn for a cliff on ONE side (bd.slopeFaces: 'right' by default); when the cliff (or its wall) is on the other side, the picture is turned over
  const L0 = lvl(o.x, o.y), side = (x, y) => lvl(x, y) > L0, e = side(o.x + o.w, o.y), w = side(o.x - 1, o.y);
  if (e === w) return false;
  return (e ? 'right' : 'left') !== (bd.slopeFaces === 'left' ? 'left' : 'right');
}
function drawWallPiece(o, bd, X, Y) {                                        // a wall (a normal building drawn with a cliff-style picture), placed on the ground like a cliff block: the top is the tile itself (joined to the wall pieces around it), the face is drawn on the tile below it
  const A = CFG.autotile, B = A.bits, im = bd._img, k = cliffCfg(bd), same = (tx, ty) => { const n = objAtTile(tx, ty); return !!n && n.type === o.type; };
  for (let r = 0; r < o.h; r++) for (let q = 0; q < o.w; q++) {
    const tx = o.x + q, ty = o.y + r, m = (same(tx, ty - 1) ? B.N : 0) | (same(tx + 1, ty) ? B.E : 0) | (same(tx, ty + 1) ? B.S : 0) | (same(tx - 1, ty) ? B.W : 0), idx = A.maskToTile[m];
    ctx.drawImage(im, (idx % 4) * TS, Math.floor(idx / 4) * TS, TS, TS, X(tx), Y(ty), X(tx + 1) - X(tx), Y(ty + 1) - Y(ty));
    if (same(tx, ty + 1)) continue;                                           // another wall piece below: no face here
    const w = same(tx - 1, ty) && !same(tx - 1, ty + 1), e = same(tx + 1, ty) && !same(tx + 1, ty + 1);
    ctx.drawImage(im, (w && e ? k.col.middle : e ? k.col.left : w ? k.col.right : k.col.single) * TS, k.faceRow * TS, TS, TS, X(tx), Y(ty + 1), X(tx + 1) - X(tx), Y(ty + 2) - Y(ty + 1));
  }
}
function drawBuilding(o, bd, px, py, s, X, Y) {
  const x = X(o.x), y = Y(o.y), dw = X(o.x + o.w) - x, dh = Y(o.y + o.h) - y, half = TS / 2 * s;
  if (!bd) { ctx.fillStyle = '#c040c0'; ctx.fillRect(x, y, dw, dh); return; }
  if (bd.isMaterial) { drawMaterial(o, bd, px, py, s, x, y, dw, dh); return; }                      // type without an entry in CFG.buildings
  const lit = isLit(o, bd), own = bd.sprite && bd._img && (bd.draw === 'torch' || bd.draw === 'campfire');       // a picture was given for a torch / campfire: it is drawn instead of the built-in one
  if (bd.draw === 'torch' && !own) {
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(px - 3 * s, py - 14 * s, 6 * s, 30 * s);
    ctx.fillStyle = '#3d2a16'; ctx.fillRect(px - 5 * s, py - 16 * s, 10 * s, 5 * s);
    if (lit && !drawFire(bd, px, py, s, [0, -26])) flame(px, py - 14 * s, s, o, 22);
  } else if (bd.draw === 'campfire' && !own) {
    if (bd._img) ctx.drawImage(bd._img, 0, 0, bd._img.width, bd._img.height, px - half, py - half, TS * s, TS * s);
    else { ctx.fillStyle = '#6b4a2a'; for (const a of [-0.5, 0.5]) { ctx.save(); ctx.translate(px, py + 10 * s); ctx.rotate(a); ctx.fillRect(-22 * s, -4 * s, 44 * s, 8 * s); ctx.restore(); } }
    if (lit && !drawFire(bd, px, py, s, [0, -24], [TS, TS])) flame(px, py + 6 * s, s, o, 40);
  } else if (bd.wall && bd._img && bd._img.width >= 4 * TS && bd._img.height >= 5 * TS) {
    drawWallPiece(o, bd, X, Y);
  } else if (bd.sprite && bd._img) {
    const P_ = bd.sprite, n = P_.frames || 1, f = Math.floor(now / (P_.seconds || 0.2)) % n, fr = P_.frame || [bd._img.width / n, bd._img.height], off = (P_.offsetY || 0) * s, row = (P_.row || 0) * fr[1];
    const flip = bd.slope && slopeFlip(o, bd); if (flip) { ctx.save(); ctx.translate(px, 0); ctx.scale(-1, 1); ctx.translate(-px, 0); }
    if (P_.size) { const size = P_.size * s, ww = size * fr[0] / fr[1]; ctx.drawImage(bd._img, f * fr[0], row, fr[0], fr[1], px - ww / 2, py - size / 2 + off, ww, size); }
    else ctx.drawImage(bd._img, f * fr[0], row, fr[0], fr[1], x, y + off, dw, dh);                                  // stretched over the whole footprint
    if (flip) ctx.restore();
  } else { ctx.fillStyle = bd.color; ctx.fillRect(x + dw * 0.1, y + dh * 0.1, dw * 0.8, dh * 0.8); }      // plain coloured square
  if (lit) { if (own) drawFire(bd, px, py, s, bd.draw === 'torch' ? [0, -26] : [0, -24], bd.draw === 'campfire' ? [TS, TS] : undefined);
    else if (bd.draw !== 'torch' && bd.draw !== 'campfire') drawFire(bd, px, py, s, [0, 0]); }
  if (bd._fuelOk) drawFuel(o, bd, px, y, dw, s);                 // a flame row on top of any other building (a lamp ...)
}
function drawMaterial(o, bd, px, py, s, x, y, dw, dh) {
  const P_ = bd.sprite, off = ((P_ && P_.offsetY) || 0) * s, stump = o.state === 2, hitting = o.state === 1 || (o.hitAt !== undefined && now - o.hitAt < 0.35), shake = hitting ? Math.sin(now * 50) * 2 * s : 0;
  if (P_ && bd._img) {
    const fr = P_.frame || [bd._img.width, bd._img.height];
    let f = null, list = null;
    if (bd._frames) { list = bd._frames[stump ? 'REMAIN' : hitting ? 'CHOPPING' : 'IDLE'] || (stump ? null : bd._frames.IDLE); f = list && list.length ? (stump ? list[0] : frameOf(list, now + o.noise * 3, P_.seconds || 0.15)) : null; }
    if (!f && !bd._frames) f = [0, 0, Math.min(fr[0], bd._img.width), Math.min(fr[1], bd._img.height)];
    if (f) {
      if (P_.size) { const size = P_.size * s, ww = size * f[2] / f[3]; ctx.drawImage(bd._img, f[0], f[1], f[2], f[3], px - ww / 2 + shake, py - size / 2 + off, ww, size); }
      else ctx.drawImage(bd._img, f[0], f[1], f[2], f[3], x + shake, y + off, dw, dh);                       // stretched over the whole footprint
    }
  } else if (stump) { ctx.fillStyle = '#5a3b1c'; ctx.beginPath(); ctx.ellipse(px, py + 8 * s, 14 * s, 8 * s, 0, 0, 7); ctx.fill(); }
  else {
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(px - 6 * s + shake, py - 6 * s, 12 * s, 26 * s);
    ctx.fillStyle = hitting ? '#3f9a3f' : '#2f7d32'; ctx.beginPath(); ctx.arc(px + shake, py - 22 * s, 24 * s, 0, 7); ctx.fill();
  }
  const maxHp = stump ? (bd.stumpHp === true ? bd.hp : (bd.stumpHp | 0)) : bd.hp;
  if (maxHp > 0 && o.hitAt !== undefined && now - o.hitAt < 3 && o.hp < maxHp && (!stump || o.hp > 0)) {          // health bar for a moment after a hit
    const bw = 44 * s, bx = px - bw / 2, by = py - (stump ? 0 : (P_ && P_.size ? P_.size * 0.5 : 50)) * s + (stump ? -30 : 14) * s + off;
    ctx.fillStyle = '#000a'; ctx.fillRect(bx - 1, by - 1, bw + 2, 7 * s + 2); ctx.fillStyle = stump ? '#e0a040' : '#e04040'; ctx.fillRect(bx, by, bw * o.hp / maxHp, 7 * s);
  }
}
function flame(px, py, s, o, size) {          // simple animated flame, bottom centre at (px, py)
  const t = now * 9 + o.phase, k = 1 + 0.12 * Math.sin(t) + 0.08 * Math.sin(t * 2.3);
  for (const [r, col] of [[1, '#ff6a1a'], [0.68, '#ffb52e'], [0.38, '#fff0a0']]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(px + Math.sin(t * 1.3) * size * 0.05 * s, py - size * r * k * 0.55 * s, size * 0.32 * r * s, size * 0.55 * r * k * s, 0, 0, 7); ctx.fill();
  }
}

let lastHudT = -1, lastHudHtml = '';
function hud() {
  if (now - lastHudT < 0.2) return; lastHudT = now;                                          // the text changes slowly: 5 times a second is plenty (and does not make the phone redo the page layout every frame)
  const hh = String(Math.floor(S.minutes / 60) % 24), mm = String(Math.floor(S.minutes) % 60).padStart(2, '0');
  const names = [...S.players.values()].map(p => (p.id === S.myId ? '\u25B6 ' : '') + p.name).join(', ');
  const help = tool === WALK ? 'Click to walk - click a tree, rock or animal to work - click a player or an enemy building to attack / heal - menus below to build' : tool.name + ' - click or drag' + (tool.kind === 'tile' || tool.kind === 'level' ? ' (hold Shift: rectangle)' : '') + ' | right click: erase';
  const mo = me(), mch = myClass(), xpv = S.xp, hpTxt = mo && mch ? ' &nbsp; ' + mch.name + ' HP <b>' + (mo.hp === undefined ? '' : mo.hp + '/' + Math.round((mch.hp || 100) * lvMul('hp', mo.level))) + '</b>' : '';
  const xpTxt = xpv ? ' &nbsp; Lv <b>' + xpv.level + '</b> <span style="display:inline-block;width:80px;height:8px;background:#0009;border:1px solid #fff7;vertical-align:middle"><span style="display:block;height:100%;width:' + (xpv.to > xpv.from ? clamp((xpv.xp - xpv.from) / (xpv.to - xpv.from), 0, 1) * 100 : 100).toFixed(0) + '%;background:#7dff8a"></span></span> <small>' + Math.floor(xpv.xp - xpv.from) + '/' + Math.ceil(xpv.to - xpv.from) + ' xp</small>' : '';
  const teamTxt = S.myTeam ? '<b style="color:' + TEAM_LABEL[S.myTeam] + '">' + TEAM_NAME[S.myTeam] + ' team</b> &nbsp; ' : '';
  const html = teamTxt + hh + ':' + mm + hpTxt + xpTxt + ' &nbsp; ' + ITEM_NAMES.map((n, i) => itemHtml(n, S.items[i] || 0) + (CFG.survival && n === CFG.survival.food && mch && mch.hunger ? ' <small>(-' + mch.hunger + '/s)</small>' : '')).join(' &nbsp; ') + (mo && mo.starving ? ' &nbsp; <b style="color:#ff6a6a">STARVING</b>' : '') + '<br><small>' + help + '</small><br><small>' + names + '</small>';
  if (html !== lastHudHtml) { lastHudHtml = html; $('hud').innerHTML = html; }                // only touch the page when the text really changed
}


// ---- sound: every building, material, character and creature can have a  sound: { ... }  block in content.json (made in the editor's Sound section); files are in assets/audio/ ----
const AUD = (() => {
  const MAXLOOPS = 8, CKEYS = ['idle', 'move', 'hurt', 'attack'], LONG = new Set(['move', 'chop', 'pick', 'knife', 'fish', 'gather']);
  let ctx = null, master = null, active = 0, preloaded = false, muted = localStorage.getItem('tbMute') === '1', loopT = 0;
  const bufs = new Map(), durs = new Map(), aloops = new Map(), warned = new Set(), loops = new Map(), lastPlay = new Map(), lastPick = new Map(), lists = new Map();
  const ensure = () => { if (ctx) return ctx; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination); return ctx; };
  const unlock = () => { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); };
  for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, unlock, { passive: true });
  const list = v => { if (Array.isArray(v)) return v; const k = String(v || ''); if (!lists.has(k)) lists.set(k, k.split(',').map(s => s.trim()).filter(Boolean)); return lists.get(k); };
  const choose = (v, key) => { const l = list(v); if (!l.length) return ''; if (l.length === 1) return l[0]; let i, tries = 0; do { i = Math.floor(Math.random() * l.length); } while (i === lastPick.get(key) && ++tries < 5); lastPick.set(key, i); return l[i]; };
  let packP = null, pack = null;
  const packReady = () => packP || (packP = fetch('assets/audio/sounds.pack', { cache: 'no-cache' })      // all sounds in ONE file (made by pack_sounds.bat): one request, no per-sound downloads
    .then(r => r.ok ? r.arrayBuffer() : null)
    .then(ab => { if (!ab) return; const hl = new DataView(ab).getUint32(0, true), idx = new Map(JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, hl))).map(e => [e.n, [4 + hl + e.o, e.l]])); pack = { ab, idx }; console.log('[audio] sounds.pack loaded:', idx.size, 'sounds'); })
    .catch(e => { console.warn('[audio] sounds.pack not usable, single files are used', e && e.message || e); }));
  const load = name => {
    if (!bufs.has(name)) bufs.set(name, (async () => {
      try {
        await packReady(); const e = pack && pack.idx.get(name); let ab;
        if (e) ab = pack.ab.slice(e[0], e[0] + e[1]);
        else { const r = await fetch('assets/audio/' + name); if (!r.ok) throw new Error('HTTP ' + r.status); ab = await r.arrayBuffer(); }
        const buf = await new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)); durs.set(name, buf.duration); return buf;
      } catch (e) { if (!warned.has(name)) { warned.add(name); console.warn('[audio] cannot load', name, e && e.message || e); } return null; }
    })());
    return bufs.get(name);
  };
  const spatial = (x, y, radius) => {                                                    // volume falls with the distance to the camera (the player), the sound pans left / right
    const [lx, ly] = camPos(), R = radius * TS, d = Math.hypot(x - lx, y - ly); if (d >= R) return null;
    return { g: Math.pow(1 - d / R, 2), pan: clamp((x - lx) / (R * 0.6), -1, 1) };
  };
  const node = (g, pan) => { const gn = ctx.createGain(); gn.gain.value = g; let end = gn; if (ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = pan; gn.connect(pn); end = pn; } end.connect(master); return gn; };
  function play(sn, key, x, y, o = {}) {                                                // one sound from the block sn at a world position (no position = the player's own, full volume)
    if (!sn || !sn[key] || !ensure() || ctx.state !== 'running') return;
    const ck = key + '|' + (o.id === undefined ? '' : o.id); if (now - (lastPlay.get(ck) || -9) < (o.cool === undefined ? 0.08 : o.cool)) return; lastPlay.set(ck, now);
    const sp = x === undefined ? { g: 1, pan: 0 } : spatial(x, y, sn.radius || o.r || 10); if (!sp || sp.g < 0.01) return;
    const name = choose(sn[key], ck); if (!name) return;
    load(name).then(buf => { if (!buf) return; const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = 1 + (Math.random() - 0.5) * 0.12; if (active >= 24) return; const gn = node(sp.g * (sn.volume === undefined ? 1 : sn.volume), sp.pan); src.connect(gn); active++; src.onended = () => { active--; try { src.disconnect(); gn.disconnect(); } catch (e) {} }; src.start(); });
  }
  const startLoop = (name, fromStart) => {
    const L = { name, dead: false, gn: ctx.createGain(), pn: ctx.createStereoPanner ? ctx.createStereoPanner() : null, src: null }; L.gn.gain.value = 0;
    if (L.pn) { L.gn.connect(L.pn); L.pn.connect(master); } else L.gn.connect(master);
    load(name).then(buf => { if (L.dead || !buf) return; L.src = ctx.createBufferSource(); L.src.buffer = buf; L.src.loop = true; L.src.connect(L.gn); L.src.start(0, fromStart ? 0 : Math.random() * buf.duration); });
    return L;
  };
  const stopLoop = (L, tc = 0.06) => { L.dead = true; L.gn.gain.setTargetAtTime(0, ctx.currentTime, tc); setTimeout(() => { try { if (L.src) { L.src.stop(); L.src.disconnect(); } L.gn.disconnect(); } catch (e) {} }, Math.max(500, tc * 6000)); };
  function updateLoops() {                                                               // the sounds of buildings that spread around them: the nearest few play, the rest are silent
    const want = [];
    for (const o of S.objs.values()) {
      const bd = BUILDING[o.type], sn = bd && bd.sound; if (!sn || !(sn.loop || sn.loopOff)) continue;
      const lit = !bd._fuelOk || isLit(o, bd), name = list(lit ? sn.loop : sn.loopOff)[0]; if (!name) continue;
      const sp = spatial((o.x + o.w / 2) * TS, (o.y + o.h / 2) * TS, sn.radius || 8); if (sp) want.push({ id: o.id, name, sp, v: sp.g * (sn.volume === undefined ? 1 : sn.volume) });
    }
    want.sort((a, b) => b.v - a.v); const keep = new Set(), t = ctx.currentTime;
    for (const w of want.slice(0, MAXLOOPS)) {
      keep.add(w.id); let L = loops.get(w.id);
      if (L && L.name !== w.name) { stopLoop(L); loops.delete(w.id); L = null; }
      if (!L) { L = startLoop(w.name); loops.set(w.id, L); }
      L.gn.gain.setTargetAtTime(w.v, t, 0.2); if (L.pn) L.pn.pan.setTargetAtTime(w.sp.pan, t, 0.2);
    }
    for (const [id, L] of loops) if (!keep.has(id)) { stopLoop(L); loops.delete(id); }
  }
  const actorLoop = (id, name, sn, o) => {                                              // a sound that plays all the time while the actor does this (walking ...) and stops with it
    let L = aloops.get(id); if (L && L.name !== name) { stopLoop(L); aloops.delete(id); L = null; }
    const sp = spatial(o.rx, o.ry, sn.radius || 10), v = sp ? sp.g * (sn.volume === undefined ? 1 : sn.volume) : 0;
    if (!L) { if (!sp || aloops.size >= 8) return; L = startLoop(name, true); aloops.set(id, L); }
    L.gn.gain.setTargetAtTime(v, ctx.currentTime, 0.05); if (L.pn && sp) L.pn.pan.setTargetAtTime(sp.pan, ctx.currentTime, 0.05);
  };
  function actors(creature, cfgOf, map, tag) {                                           // footsteps and the sound of the action an actor is doing, repeated with its animation
    const seen = new Set();
    for (const o of map.values()) {
      const cfg = cfgOf(o), sn = cfg && cfg.sound; if (!sn) continue;
      const code = o.anim | 0, key = creature ? CKEYS[code] : ROW_KEYS[code];
      let lp = key && sn[key + 'Loop'] ? list(sn[key + 'Loop'])[0] : '', auto = false;
      if (!lp && key && LONG.has(key) && sn[key]) { const nm = list(sn[key])[0]; if ((durs.get(nm) || 0) >= 1.2) { lp = nm; auto = true; } }     // a LONG sound in a walking / working field is a loop: it plays as long as the action lasts, not once
      if (lp) { seen.add(tag + o.id); actorLoop(tag + o.id, lp, sn, o); }
      if (key !== o._sk) { o._sk = key; o._sn = key === 'move' ? now + 0.05 : key === 'idle' ? now + 4 + Math.random() * 10 : now + cycle(cfg, code, creature) * (sn.offset === undefined ? 0.5 : sn.offset); }
      if (now < o._sn) continue;
      if (key === 'move') { if (!lp) play(sn, 'move', o.rx, o.ry, { id: o.id, cool: 0.12 }); o._sn = now + (sn.stepEvery || 0.38); }
      else if (key === 'idle') { if (creature) play(sn, 'idle', o.rx, o.ry, { id: o.id }); o._sn = now + 8 + Math.random() * 14; }
      else if (sn[key] && !auto) { play(sn, key, o.rx, o.ry, { id: o.id, cool: 0.15 }); o._sn = now + cycle(cfg, code, creature); }
      else o._sn = Infinity;
    }
    for (const [id, L] of aloops) if (id.startsWith(tag) && !seen.has(id)) { stopLoop(L); aloops.delete(id); }
  }
  const bioLoops = new Map(); let bioT = 0, placeT = 0;
  function updateBiomes() {                                                              // the background sound of the ground around you: every biome (and the sea) that is near plays, the more of it around you the louder
    const m = me(); if (!m) return;
    const R = 8, cx = Math.floor(m.rx / TS), cy = Math.floor(m.ry / TS), n = CFG.biomes.length, wt = new Float32Array(n + 1); let total = 0;
    for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) {
      if (!inMap(x, y)) continue; if (S.real && !S.known[y * S.w + x]) continue;
      const d = Math.hypot(x - cx, y - cy); if (d > R) continue; const w = 1 - d / R, t = Math.min(tileVal(x, y), n); wt[t] += w; total += w;
    }
    const night = daylight() < 0.3, t = ctx.currentTime;
    for (let i = 0; i <= n; i++) {
      const sn = i === 0 ? CFG.seaSound : (CFG.biomes[i - 1] && CFG.biomes[i - 1].sound);
      const name = sn ? list(night && sn.loopNight ? sn.loopNight : sn.loop)[0] : '', frac = total ? wt[i] / total : 0;
      let L = bioLoops.get(i);
      if (L && (L.name !== name || frac < 0.02)) { stopLoop(L, 0.7); bioLoops.delete(i); L = null; }
      if (!name || frac < 0.05) continue;
      if (!L) { L = startLoop(name, false); bioLoops.set(i, L); }
      L.gn.gain.setTargetAtTime(frac * (sn.volume === undefined ? 0.5 : sn.volume), t, 0.7);
    }
  }
  const cycle = (cfg, code, creature) => { const l = animList(cfg._anim || {}, code, creature ? CREATURE_CHAIN : ANIM_CHAIN, cfg.rows); return Math.max(0.25, (l ? l.length : 1) * ((cfg.sprite && cfg.sprite.seconds) || 0.15)); };
  const chOf = p => CFG.characters[Math.min(p.cls || 0, CFG.characters.length - 1)];
  const at = o => [(o.x + o.w / 2) * TS, (o.y + o.h / 2) * TS];
  const api = {
    preload() {                                                                          // every sound file named in content.json is fetched and decoded once, before it is needed
      if (preloaded || !ensure()) return; preloaded = true; const names = new Set();
      const add = sn => { if (sn) for (const k of Object.keys(sn)) if (typeof sn[k] === 'string') list(sn[k]).forEach(n => { if (/\.(ogg|wav|mp3|m4a|flac)$/i.test(n)) names.add(n); }); };
      for (const kind of ['buildings', 'materials', 'characters', 'creatures', 'biomes']) for (const e of CFG[kind]) add(e.sound);
      add(CFG.seaSound);
      const q = [...names], worker = async () => { while (q.length) await load(q.shift()); }; worker(); worker(); worker();
    },
    stopAll() { for (const m of [loops, aloops, bioLoops]) { for (const L of m.values()) stopLoop(L, 0.4); m.clear(); } },
    update(dt) {
      placeT -= dt; if (placeT <= 0) { placeT = 0.4; if (api.place) api.place(); }
      if (!ctx || ctx.state !== 'running') return;
      if (!preloaded) api.preload();
      actors(false, chOf, S.players, 'p'); actors(true, c => CFG.creatures[c.type], S.creatures, 'c');
      loopT -= dt; if (loopT <= 0) { loopT = 0.15; updateLoops(); }
      bioT -= dt; if (bioT <= 0) { bioT = 0.25; updateBiomes(); }
    },
    objState(o, m) {
      const bd = BUILDING[o.type], sn = bd && bd.sound; if (!sn) return; const [x, y] = at(o);
      if (bd.isMaterial) { if (m.state === 1 || m.hp < o.hp) play(sn, 'hit', x, y, { id: o.id, cool: 0.1 }); if (m.state === 2 && o.state !== 2) play(sn, 'down', x, y, { id: o.id }); }
      else if (bd._fuelOk && m.fuel > fuelNow(o, bd) + 0.5) play(sn, 'use', x, y, { id: o.id });       // somebody filled the fire
    },
    objAdd(m) { const bd = BUILDING[m.type], sn = bd && bd.sound; if (sn && S.joined) { const [x, y] = at(m); play(sn, 'built', x, y, { id: m.id }); } },
    objRemove(o) { const bd = BUILDING[o.type], sn = bd && bd.sound; if (!sn) return; const [x, y] = at(o); if (bd.isMaterial) { if (o.hitAt !== undefined && now - o.hitAt < 1.5) play(sn, 'down', x, y, { id: o.id }); } else play(sn, 'destroyed', x, y, { id: o.id }); },
    cls(p) {                                                                             // somebody became another character: the building he stood at (Woodcutting ...) answers, else the character's own sound
      const ch = CFG.characters[p.cls]; if (!ch) return; let best = null, bd2 = 5 * TS;
      for (const o of S.objs.values()) { const bd = BUILDING[o.type]; if (!bd || bd.becomes !== ch.name || !bd.sound || !bd.sound.use) continue; const [x, y] = at(o), d = Math.hypot(x - p.x, y - p.y); if (d < bd2) { bd2 = d; best = bd; } }
      if (best) play(best.sound, 'use', p.x, p.y, { id: 'cls' + p.id }); else if (ch.sound) play(ch.sound, 'change', p.x, p.y, { id: 'cls' + p.id });
    },
    hurt(o, creature) { const cfg = creature ? CFG.creatures[o.type] : chOf(o); if (cfg && cfg.sound) play(cfg.sound, 'hurt', o.rx, o.ry, { id: o.id, cool: 0.2 }); },
    gone(o) { if (!o || o.hurtAt === undefined || now - o.hurtAt > 2) return; const cfg = CFG.creatures[o.type]; if (cfg && cfg.sound) play(cfg.sound, 'die', o.rx, o.ry, { id: 'die' + o.id }); },
  };
  const btn = document.createElement('button'); btn.id = 'mutebtn'; btn.style.cssText = 'position:fixed;z-index:60;display:none;cursor:pointer;align-items:center;justify-content:center;box-sizing:border-box';
  const show = () => { btn.textContent = muted ? '\uD83D\uDD07' : '\uD83D\uDD0A'; btn.title = muted ? 'Sound is off (click to turn it on)' : 'Sound is on (click to mute)'; }; show();
  const COPY = ['backgroundColor', 'backgroundImage', 'borderRadius', 'boxShadow', 'color', 'fontFamily', 'fontSize', 'fontWeight', 'opacity', 'lineHeight'];
  function placeBtn() {                                                                  // it looks like the map button and sits right under it (under the zoom buttons too, if they are there)
    const mb = document.getElementById('mapbtn'); if (!mb) return; const cs = getComputedStyle(mb);
    if (cs.display === 'none') { btn.style.display = 'none'; return; }
    const r = mb.getBoundingClientRect(); let bottom = r.bottom;
    for (const id of ['zoomin', 'zoomout']) { const z = document.getElementById(id); if (!z) continue; const zr = z.getBoundingClientRect(); if (zr.width && Math.abs(zr.left - r.left) < 40 && zr.top >= r.top - 2) bottom = Math.max(bottom, zr.bottom); }
    for (const p of COPY) btn.style[p] = cs[p];
    btn.style.border = cs.borderTopWidth + ' ' + cs.borderTopStyle + ' ' + cs.borderTopColor;
    btn.style.width = r.width + 'px'; btn.style.height = r.height + 'px'; btn.style.left = r.left + 'px'; btn.style.top = (bottom + 8) + 'px'; btn.style.display = 'flex'; btn.style.opacity = '1';
  }
  addEventListener('resize', placeBtn);
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); unlock(); muted = !muted; localStorage.setItem('tbMute', muted ? '1' : '0'); if (master) master.gain.value = muted ? 0 : 1; show(); });
  document.body.appendChild(btn); api.place = placeBtn;
  return api;
})();

let last = performance.now(), lastMapT = -1;
function frame(t) {
  const dt = Math.min(0.1, (t - last) / 1000); last = t; now += dt;
  if (S.joined) {
    if (S.victoryObj) {                                                          // walking to a victory building: when he stands next to it, the game is won
      const vo = S.objs.get(S.victoryObj), vm = me();
      if (!vo || !vm) S.victoryObj = 0;
      else { const dx = Math.max(vo.x * TS - vm.rx, 0, vm.rx - (vo.x + vo.w) * TS), dy = Math.max(vo.y * TS - vm.ry, 0, vm.ry - (vo.y + vo.h) * TS); if (Math.hypot(dx, dy) <= TS * 0.9) { S.victoryObj = 0; showVictory(BUILDING[vo.type]); } }
    }
    for (const p of S.players.values()) {
      if (p.pendingName) { p.rx = p.x; p.ry = p.y; delete p.pendingName; }
      const k = 1 - Math.exp(-dt * 18); if (Math.hypot(p.x - p.rx, p.y - p.ry) > 300) { p.rx = p.x; p.ry = p.y; } else { p.rx += (p.x - p.rx) * k; p.ry += (p.y - p.ry) * k; }
    }
    for (const p of S.creatures.values()) { const k = 1 - Math.exp(-dt * 14); if (Math.hypot(p.x - p.rx, p.y - p.ry) > 200) { p.rx = p.x; p.ry = p.y; } else { p.rx += (p.x - p.rx) * k; p.ry += (p.y - p.ry) * k; } }
    flushWalkDrag(); render(dt); hud(); AUD.update(dt); if (showMap && now - lastMapT > (S.w * S.h > 600000 ? 1.5 : 0.5)) { lastMapT = now; drawMinimap(); }                 // the overview map 2 times a second
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- join ----------------------------------------------------------------------------------
// ---- the first screen: a loading bar while the pictures load; nobody can join before they are all here ----
LOAD.total = countAssets();
const loadBar = document.createElement('div'), loadFill = document.createElement('div');
loadBar.style.cssText = 'width:260px;height:16px;background:#0008;border:2px solid #fff6;border-radius:9px;overflow:hidden';
loadFill.style.cssText = 'height:100%;width:0;background:#3a9a4a;transition:width .15s'; loadBar.appendChild(loadFill); $('join').insertBefore(loadBar, $('status'));
const setBar = (f, text) => { loadFill.style.width = (clamp(f, 0, 1) * 100).toFixed(0) + '%'; $('status').textContent = text; };
myTeam = +localStorage.getItem('tb_team') === 2 ? 2 : 1;                                  // red or blue: chosen here, remembered for next time
const teamRow = document.createElement('div'); teamRow.style.cssText = 'display:flex;gap:10px;justify-content:center';
const teamBtns = [1, 2].map(t => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = TEAM_NAME[t] + ' team';
  b.style.cssText = 'padding:12px 18px;border-radius:10px;border:3px solid transparent;color:#fff;font-size:17px;font-weight:700;background:' + TEAM_COLOR[t];
  b.addEventListener('click', () => { myTeam = t; localStorage.setItem('tb_team', String(t)); paintTeams(); }); teamRow.appendChild(b); return b;
});
const paintTeams = () => teamBtns.forEach((b, i) => { b.style.borderColor = myTeam === i + 1 ? '#fff' : 'transparent'; b.style.opacity = myTeam === i + 1 ? '1' : '0.55'; });
paintTeams(); $('join').insertBefore(teamRow, $('joinbtn'));
$('joinbtn').disabled = true; $('joinbtn').textContent = 'Loading...';
LOAD.paint = () => { if (!S.joined) setBar(LOAD.done / LOAD.total, 'Loading pictures ' + Math.min(LOAD.done, LOAD.total) + ' / ' + LOAD.total); };
LOAD.paintMap = f => setBar(f, 'Loading the map ' + (clamp(f, 0, 1) * 100).toFixed(0) + '%');
LOAD.paint();
let retries = 0, assetsReady = null;
const runLoad = () => {                                                                  // starts at once, while the player types his name
  LOAD.done = 0; NET.failed.length = 0; $('joinbtn').disabled = true; $('joinbtn').textContent = 'Loading...'; LOAD.paint();
  return loadAssets().catch(e => { console.warn('loading failed:', e); }).then(() => {
    if (NET.failed.length) { setBar(1, NET.failed.length + ' picture(s) could not be downloaded (' + NET.failed.map(f => f.split('/').pop()).join(', ') + ')'); $('joinbtn').textContent = retries >= 2 ? 'Join anyway' : 'Retry'; }
    else { setBar(1, 'Ready'); $('joinbtn').textContent = DEMO ? 'New game' : 'Join'; }
    $('joinbtn').disabled = false;
  });
};
assetsReady = runLoad();
setInterval(() => { if (S.joined && NET.failed.length && !NET.busy) { NET.busy = true; NET.failed.length = 0; loadAssets().finally(() => { NET.busy = false; }); } }, 15000);      // a picture still missing while playing is asked for again in the background
buildPalette();
$('name').value = localStorage.getItem('tb_name') || '';
$('joinbtn').addEventListener('click', async () => {
  if (NET.failed.length && retries < 2) { retries++; assetsReady = runLoad(); return; }                       // the button says Retry
  myName = ($('name').value || '').trim() || 'Player' + Math.floor(Math.random() * 900 + 100);
  localStorage.setItem('tb_name', myName);
  $('joinbtn').disabled = true; $('joinbtn').textContent = 'Joining...'; setBar(0, 'Connecting...');
  await assetsReady; connect();
});
if (DEMO) {                                                                          // the demo: no name, no team - straight into the game as red
  myTeam = 1; $('name').value = 'Guest'; $('name').style.display = 'none'; teamRow.style.display = 'none';
}
})();
