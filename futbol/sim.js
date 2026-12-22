// Simulación pura (sin Three.js ni DOM). Metros y segundos.
// Portería en z=0, centrada en x=0; se ataca hacia -z; la línea de medio campo está en z=L.
(function (root) {
'use strict';
const W = 54, L = 44, GW = 3.66, GH = 2.44, GD = 2, POST = .06, R = .17, G = 9.81;
const DT = 1 / 120;
const DRAG = .013, MAGNUS = .0058, BOUNCE = .58, MU = .45, ROLL = .9;
const SPEED = { me: 7.2, dribble: 6.2, mate: 6.2, def: 6.4, gk: 4.6 };
const hyp = Math.hypot, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const POSTS = [[-GW, 0, -GW, GH], [GW, 0, GW, GH], [-GW, GH, GW, GH]];

// ---------- balón ----------
function friction(b, jn) { // roce en el punto de apoyo: acopla velocidad y giro (esfera hueca)
  const ux = b.vx + b.wz * R, uz = b.vz - b.wx * R, u = hyp(ux, uz);
  if (u < 1e-6) return;
  const j = Math.min(MU * jn, u * .4), fx = -ux / u * j, fz = -uz / u * j;
  b.vx += fx; b.vz += fz;
  b.wx += -fz * 1.5 / R; b.wz += fx * 1.5 / R;
}
function setRoll(b) { b.wx = b.vz / R; b.wz = -b.vx / R; b.wy = 0; }

function stepBall(b, dt) {
  const px = b.x, py = b.y, pz = b.z, s = hyp(b.vx, b.vy, b.vz);
  const air = b.y > R + .01 ? 1 : 0;
  const ax = -DRAG * s * b.vx + air * MAGNUS * (b.wy * b.vz - b.wz * b.vy);
  const ay = -DRAG * s * b.vy + air * MAGNUS * (b.wz * b.vx - b.wx * b.vz) - G;
  const az = -DRAG * s * b.vz + air * MAGNUS * (b.wx * b.vy - b.wy * b.vx);
  b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  b.wy *= 1 - .5 * dt;

  if (b.y < R) {
    b.y = R;
    const vn = -b.vy;
    if (vn > .6) { b.vy = vn * BOUNCE; friction(b, vn * (1 + BOUNCE)); }
    else {
      b.vy = 0; friction(b, G * dt);
      const h = hyp(b.vx, b.vz), k = h > ROLL * dt ? 1 - ROLL * dt / h : 0;
      b.vx *= k; b.vz *= k; b.wx *= k; b.wz *= k; b.wy *= 1 - 3 * dt;
    }
  }
  if (b.z < -9.2 && b.y < 1.1 && pz >= -9.2) { b.z = -9.2; b.vz *= -.4; } // valla del fondo
  for (const [x1, y1, x2, y2] of POSTS) { // postes y larguero
    const t = clamp(((b.x - x1) * (x2 - x1) + (b.y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2), 0, 1);
    const nx = b.x - x1 - t * (x2 - x1), ny = b.y - y1 - t * (y2 - y1), nz = b.z, d = hyp(nx, ny, nz);
    if (d >= R + POST || d === 0) continue;
    const vn = (b.vx * nx + b.vy * ny + b.vz * nz) / d, k = (R + POST - d) / d;
    b.x += nx * k; b.y += ny * k; b.z += nz * k;
    if (vn < 0) { const j = -1.65 * vn / d; b.vx += nx * j; b.vy += ny * j; b.vz += nz * j; }
  }
  if (!b.inGoal && pz >= -R && b.z < -R && Math.abs(b.x) < GW && b.y < GH) b.inGoal = true;
  if (b.z >= -R) b.inGoal = false;
  const soft = (n, a, c) => { b[n] *= -.04; b[a] *= .55; b[c] *= .55; }; // la red absorbe
  if (b.inGoal) {
    if (b.z < -GD + R) { b.z = -GD + R; soft('vz', 'vx', 'vy'); }
    if (Math.abs(b.x) > GW - R) { b.x = Math.sign(b.x) * (GW - R); soft('vx', 'vz', 'vy'); }
    if (b.y > GH - R) { b.y = GH - R; soft('vy', 'vx', 'vz'); }
  } else if (b.z < -R && b.z > -GD - R && Math.abs(b.x) < GW + R && b.y < GH + R) { // red por fuera
    if (Math.abs(px) >= GW + R) { b.x = Math.sign(px) * (GW + R); soft('vx', 'vz', 'vy'); }
    else if (py >= GH + R) { b.y = GH + R; soft('vy', 'vx', 'vz'); }
    else if (pz <= -GD - R) { b.z = -GD - R; soft('vz', 'vx', 'vy'); }
  }
}

// ---------- partido ----------
function createGame(rnd = Math.random) {
  const mk = (team, i, gk) => ({ team, i, gk: !!gk, x: 0, z: 0, vx: 0, vz: 0, h: 0, px: 0, pz: 0, ph: 0, cd: 0, stun: 0, kick: 0,
    touch: 0, tdx: 0, tdz: 0, think: 0, tx: 0, tz: 0, tilt: 0, tiltTo: 0, dive: 0, slide: 0, ready: 0 });
  const me = [0, 1, 2].map(i => mk('me', i)), def = [0, 1].map(i => mk('def', i)), gk = mk('def', 2, true);
  const g = { me, def, gk, all: [...me, ...def, gk], ball: {}, owner: null, ctrl: me[0], receiver: null, passDir: null,
    goals: 0, plays: 0, state: 'play', timer: 0, msg: '', charge: 0, charging: false, path: [], pathT: 0,
    sinceKick: 9, shot: null, presser: def[0], hold: 0, time: 0, passTarget: null };

  function reset() {
    const put = (p, x, z, h) => Object.assign(p, { x, z, px: x, pz: z, h, ph: h, vx: 0, vz: 0, cd: 0, stun: 0, kick: 0, touch: 0,
      think: 0, tx: x, tz: z, tilt: 0, tiltTo: 0, dive: 0, slide: 0, ready: 0 });
    put(me[0], 0, 34, Math.PI); put(me[1], -13, 28, Math.PI); put(me[2], 13, 28, Math.PI);
    const s = rnd() < .5 ? -1 : 1;
    put(def[0], s * 2, 17, 0); put(def[1], -s * 5, 11, 0); put(gk, 0, 1.2, 0);
    Object.assign(g.ball, { x: .3, y: R, z: 33.5, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, px: .3, py: R, pz: 33.5, inGoal: false });
    Object.assign(g, { owner: me[0], ctrl: me[0], receiver: null, state: 'play', timer: 0, msg: '', charge: 0, charging: false,
      sinceKick: 9, shot: null, presser: def[0], hold: 0, pathT: 0 });
  }
  function end(state, msg, t) {
    if (g.state !== 'play') return;
    Object.assign(g, { state, msg, timer: t, charge: 0, charging: false, receiver: null });
    g.plays++; if (state === 'goal') g.goals++;
  }

  const dB = p => hyp(g.ball.x - p.x, g.ball.z - p.z);
  function run(p, dx, dz, sp, dt) { // (dx,dz) de módulo <= 1
    if (p.stun > 0) sp *= .2;
    let ax = dx * sp - p.vx, az = dz * sp - p.vz; const a = hyp(ax, az), m = 24 * dt;
    if (a > m) { ax *= m / a; az *= m / a; }
    p.vx += ax; p.vz += az; p.x += p.vx * dt; p.z += p.vz * dt;
    p.x = clamp(p.x, -W / 2 - 1.5, W / 2 + 1.5); p.z = clamp(p.z, .4, L + 1.5);
    if (hyp(p.vx, p.vz) > .6) turn(p, Math.atan2(p.vx, p.vz), 13 * dt);
  }
  function turn(p, h, m) { const d = Math.atan2(Math.sin(h - p.h), Math.cos(h - p.h)); p.h += clamp(d, -m, m); }
  function go(p, x, z, sp, dt) {
    const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz), k = d < .12 ? 0 : Math.min(1, d * 4 / sp) / d;
    run(p, dx * k, dz * k, sp, dt);
    if (d < .6) turn(p, Math.atan2(g.ball.x - p.x, g.ball.z - p.z), 8 * dt);
  }

  function predict() {
    const c = { ...g.ball }; g.path.length = 0;
    for (let i = 0; i <= 180; i++) { g.path.push({ x: c.x, y: c.y, z: c.z, t: i / 60 }); stepBall(c, 1 / 60); }
  }
  function intercept(p, sp) { // primer punto del recorrido al que llega a tiempo
    for (let i = 0; i < g.path.length; i += 3) {
      const q = g.path[i];
      if (q.y < 1.1 && Math.max(0, hyp(q.x - p.x, q.z - p.z) - .5) / sp <= q.t) return q;
    }
    return g.path[g.path.length - 1];
  }
  function laneGap(ax, az, bx, bz, ps) { // holgura mínima de los rivales a la línea de pase
    let m = 9; const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1;
    for (const p of ps) { const t = clamp(((p.x - ax) * dx + (p.z - az) * dz) / l, 0, 1); m = Math.min(m, hyp(ax + t * dx - p.x, az + t * dz - p.z)); }
    return m;
  }

  function release(p) { g.owner = null; g.receiver = null; g.shot = null; g.sinceKick = 0; g.pathT = 0; p.cd = .35; p.kick = .3; }

  function choosePass(from, inp) {
    const l = hyp(inp.x, inp.z), dx = l > .3 ? inp.x / l : Math.sin(from.h), dz = l > .3 ? inp.z / l : Math.cos(from.h);
    let best = null, bs = -1e9;
    for (const m of me) if (m !== from) {
      const x = m.x - from.x, z = m.z - from.z, d = hyp(x, z) || 1, s = (x * dx + z * dz) / d * 3 - d * .03;
      if (s > bs) { bs = s; best = m; }
    }
    return best;
  }
  function pass(from, to, inp) {
    const b = g.ball; let x = to.x, z = to.z, v = 0;
    for (let i = 0; i < 3; i++) { // adelanta el pase a la carrera del compañero
      const d = hyp(x - b.x, z - b.z); v = clamp(Math.sqrt(60 + 7.6 * d), 9, 22);
      const t = d / (v * .8); x = clamp(to.x + to.vx * t * .8, -W / 2 + 1, W / 2 - 1); z = clamp(to.z + to.vz * t * .8, 1.5, L - 1);
    }
    const a = Math.atan2(x - b.x, z - b.z) + (rnd() - .5) * .04;
    b.vx = Math.sin(a) * v; b.vz = Math.cos(a) * v; b.vy = .5; setRoll(b);
    release(from); from.h = a; g.receiver = to; g.ctrl = to; g.passDir = { x: inp.x, z: inp.z };
  }
  function shoot(p, power, inp) {
    const b = g.ball, l = hyp(inp.x, inp.z);
    // sin dirección lateral apunta a donde mira; con ella, al palo elegido
    const sz = Math.cos(p.h), ray = sz < -.3 ? p.x + Math.sin(p.h) / -sz * p.z : 0;
    let tx = l > .3 && Math.abs(inp.x) > .3 ? inp.x * 3.3 : clamp(ray, -2.6, 2.6);
    let ty = power < .85 ? .25 + power * 2 : 1.95 + (power - .85) * 9;
    const near = Math.min(...def.map(d => hyp(d.x - p.x, d.z - p.z)));
    const err = .2 + power * power * .5 + (near < 1.5 ? .35 : 0);
    tx += (rnd() + rnd() - 1) * err; ty = Math.max(.15, ty + (rnd() + rnd() - 1) * err * .6);
    const v = 14 + 16 * power, curl = clamp(tx - b.x * .3, -3, 3) * 5;
    let ax = tx, ay = ty, vel;
    for (let i = 0; i < 6; i++) { // corrige puntería con la misma física del balón (caída, roce y efecto)
      const dx = ax - b.x, dz = -b.z, d = hyp(dx, dz) || 1, vy = Math.min((ay - b.y) / d * v + G * d / v / 2, v * .7);
      vel = { vx: dx / d * v, vy, vz: dz / d * v, wx: 0, wy: curl, wz: 0 };
      const c = { ...b, ...vel }; let n = 0;
      while (c.z > .3 && n++ < 240) stepBall(c, 1 / 120);
      if (c.z > .3) break;
      ax += tx - c.x; if (ty > .5) ay = clamp(ay + (ty - c.y) * .8, -2, 9);
    }
    Object.assign(b, vel); p.h = Math.atan2(b.vx, b.vz);
    release(p); g.shot = { react: .1 + rnd() * .1, off: (rnd() - .5) * 1.3 * power };
  }

  function dribble(p, dx, dz, dt) { // toques: entre uno y otro el balón rueda libre
    const b = g.ball, sp = hyp(p.vx, p.vz), l = hyp(dx, dz), moving = l > .15;
    if (dB(p) > 1.9 || b.y > 1) { g.owner = null; g.pathT = 0; return; }
    if (moving) { dx /= l; dz /= l; } else { dx = Math.sin(p.h); dz = Math.cos(p.h); }
    p.touch -= dt;
    if (p.touch > 0 && (p.touch > .16 || dx * p.tdx + dz * p.tdz > .85)) return;
    const T = moving ? .26 : .16, lead = moving ? .4 + sp * .06 : .42;
    // un poco hacia el pie derecho: desde atrás el cuerpo no tapa el balón
    let vx = (p.x + p.vx * T + dx * lead - dz * .3 - b.x) / T, vz = (p.z + p.vz * T + dz * lead + dx * .3 - b.z) / T;
    const v = hyp(vx, vz), k = v > 10 ? 10 / v : v < .4 ? 0 : 1;
    b.vx = vx * k; b.vz = vz * k; b.vy = 0; setRoll(b);
    p.touch = T; p.tdx = dx; p.tdz = dz;
  }

  function support(p, dt) { // compañero sin balón: busca un hueco con línea de pase
    const b = g.ball, other = me.find(m => m !== p && m !== g.owner && m !== g.receiver) || p;
    p.think -= dt;
    if (p.think <= 0) {
      p.think = .3 + rnd() * .15;
      const side = p.x < other.x || (p.x === other.x && p.i < other.i) ? -1 : 1;
      const val = (x, z) => Math.min(laneGap(b.x, b.z, x, z, def), 3.5) * 1.5 + Math.min(...def.map(d => hyp(d.x - x, d.z - z)), 6) * .5
        - Math.abs(hyp(x - b.x, z - b.z) - 13) * .3 - hyp(x - p.x, z - p.z) * .12 - z * .2
        - (other !== p ? Math.max(0, 9 - hyp(x - other.x, z - other.z)) * .5 : 0) - Math.abs(x - side * 9) * .1;
      let bs = val(p.tx, p.tz) + .8;
      for (let i = 0; i < 14; i++) {
        const x = (rnd() - .5) * 42, z = 6 + rnd() * clamp(b.z, 6, 32), s = val(x, z);
        if (s > bs) { bs = s; p.tx = x; p.tz = z; }
      }
    }
    go(p, p.tx, p.tz, SPEED.mate * .9, dt);
  }

  function defend(dt) {
    const b = g.ball, o = g.owner;
    if (o && o.team === 'def') {
      for (const d of def) d === o ? (run(d, 0, 0, 1, dt), dribble(d, 0, 0, dt)) : go(d, d.x, d.z + 1, 3, dt);
      if ((g.hold -= dt) <= 0 && g.owner) { // despeja hacia el lado más libre
        let a = 0, s = -1;
        for (let i = -4; i <= 4; i++) { const t = i * .25, q = laneGap(o.x, o.z, o.x + Math.sin(t) * 15, o.z + Math.cos(t) * 15, me); if (q > s) { s = q; a = t; } }
        b.vx = Math.sin(a) * 16; b.vz = Math.cos(a) * 16; b.vy = 5.5; b.wx = b.wy = b.wz = 0; release(o); o.h = a;
      }
      return;
    }
    if (!o && g.sinceKick < .3) { for (const d of def) go(d, d.x + d.vx * .3, d.z + d.vz * .3, SPEED.def, dt); return; } // tiempo de reacción
    // presiona el más cercano; si ya fue superado, le cuesta más y releva el otro
    const at = def.map(d => (o ? dB(d) + (d.z > b.z + .8 ? 4 : 0) : intercept(d, SPEED.def).t * 6) - (d === g.presser ? 1.2 : 0));
    g.presser = def[at[0] <= at[1] ? 0 : 1];
    const pr = g.presser, co = def[pr === def[0] ? 1 : 0];
    if (o) {
      const far = dB(pr) > 2.5, gl = hyp(b.x, b.z) || 1; // lejos: cierra el camino a portería; cerca: va al balón
      go(pr, b.x + (far ? o.vx * .35 - b.x / gl : 0), b.z + (far ? o.vz * .35 - b.z / gl : 0), SPEED.def, dt);
    } else { const q = intercept(pr, SPEED.def); go(pr, q.x, q.z, SPEED.def, dt); }
    // el otro tapa la línea hacia el compañero más peligroso
    let m = null, th = 1e9;
    for (const q of me) if (q !== (o || g.receiver)) { const s = hyp(q.x, q.z) + hyp(q.x - co.x, q.z - co.z) * .35; if (s < th) { th = s; m = q; } }
    go(co, (m.x * .68 + b.x * .32) * .93, Math.max(2.5, (m.z * .68 + b.z * .32) * .93), SPEED.def * .95, dt);
  }

  function tackle() {
    const b = g.ball, o = g.owner;
    if (!o || o.team !== 'me') return;
    for (const d of def) if (d.cd <= 0 && d.stun <= 0 && dB(d) < .85) {
      d.kick = .3;
      if (rnd() < .6) {
        const a = Math.atan2(b.x - o.x, b.z - o.z) + (rnd() < .5 ? -1 : 1) * (1 + rnd()), v = 4 + rnd() * 3; // la saca de lado
        b.vx = d.vx * .4 + Math.sin(a) * v; b.vz = d.vz * .4 + Math.cos(a) * v; setRoll(b);
        g.owner = null; g.receiver = null; g.pathT = 0; g.sinceKick = 9; o.cd = .6; o.stun = .3; d.cd = .1; return;
      }
      d.stun = .6; d.cd = 1.1; // falló la entrada
    }
  }

  function keeper(dt) {
    const b = g.ball, k = gk, o = g.owner, bs = hyp(b.vx, b.vz);
    k.dive -= dt; k.tilt += clamp(k.tiltTo - k.tilt, -7.5 * dt, 7.5 * dt); k.ready = 0;
    if (k.dive > 0) { k.x += k.slide * dt; k.slide *= 1 - dt; k.vx = k.vz = 0; return; }
    k.tiltTo = 0;
    if (!o && bs > 8 && b.vz < 0 && b.z > k.z && g.sinceKick > (g.shot ? g.shot.react : .2)) {
      const q = g.path.find(q => q.z <= k.z + .1);
      if (q && Math.abs(q.x) < GW + .7 && q.y < GH + .5) {
        const left = q.t - (g.time - g.pathAt), dx = q.x + (g.shot ? g.shot.off : 0) - k.x;
        k.ready = 1;
        if (left < .5 && Math.abs(dx) > .4) {
          // lo que no alcanza estirándose lo cubre desplazándose
          const arm = Math.min(Math.abs(dx), Math.max(.5, Math.sqrt(Math.max(0, 3.8 - q.y * q.y)))), sg = Math.sign(dx);
          k.tiltTo = sg * Math.min(1.4, Math.atan2(arm, Math.max(q.y, .25))); k.dive = 1.05;
          k.slide = sg * Math.min((Math.abs(dx) - arm) * 1.2 / Math.max(left, .15), 3.2);
        } else run(k, clamp(dx * 3, -1, 1), 0, SPEED.gk, dt);
        turn(k, 0, 9 * dt); return;
      }
    }
    if (!o && g.sinceKick > .25) { // sale por un balón suelto si llega antes
      const q = intercept(k, SPEED.gk + 1);
      if (q.z < 13 && Math.abs(q.x) < 15 && q.t + .1 < Math.min(...me.map(m => intercept(m, SPEED.me).t))) { go(k, q.x, q.z, SPEED.gk + 1, dt); return; }
    }
    const d = hyp(b.x, b.z) || 1, out = clamp((24 - d) * .16, .9, 3);
    if (o && o.team === 'me' && d < 6.5) go(k, b.x, b.z, SPEED.gk + .6, dt); // mano a mano
    else go(k, clamp(b.x / d * out, -3.2, 3.2), Math.max(.7, b.z / d * out), SPEED.gk, dt);
    turn(k, Math.atan2(b.x - k.x, b.z - k.z), 9 * dt);
  }
  function save() {
    const b = g.ball, k = gk; if (k.cd > 0 || b.inGoal) return;
    const sx = Math.sin(k.tilt) * 2.05, sy = Math.cos(k.tilt) * 2.05; // cuerpo + brazos como segmento
    const t = clamp(((b.x - k.x) * sx + (b.y - .15) * sy) / 4.2, 0, 1);
    if (hyp(b.x - k.x - t * sx, b.y - .15 - t * sy, b.z - k.z) > .32 + R) return;
    const s = hyp(b.vx, b.vy, b.vz);
    if (s < 17 || (t < .6 && s < 22)) { g.owner = k; b.vx = b.vy = b.vz = 0; end('stop', 'Atajada', 1.3); return; }
    const side = Math.sign(b.x - k.x) || 1; // rechace hacia afuera
    b.vx = b.vx * .3 + side * (3 + rnd() * 4); b.vz = Math.abs(b.vz) * (.12 + rnd() * .2); b.vy = Math.abs(b.vy) * .3 + 1 + rnd() * 2;
    b.wy = 0; k.cd = .4; g.shot = null; g.sinceKick = .1; g.pathT = 0; g.receiver = null;
  }

  function contacts() {
    const b = g.ball, ps = g.all;
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const p = ps[i], q = ps[j], x = q.x - p.x, z = q.z - p.z, d = hyp(x, z);
      if (d < .75 && d > 0) { const k = (.75 - d) / d / 2; p.x -= x * k; p.z -= z * k; q.x += x * k; q.z += z * k; }
    }
    if (g.owner) return;
    let best = null, bd = 9;
    for (const p of ps) if (!p.gk && p.cd <= 0 && p.stun <= 0) { const d = dB(p); if (d < bd) { bd = d; best = p; } }
    if (!best || b.inGoal) return;
    const p = best, rel = hyp(b.vx - p.vx, b.vz - p.vz), mine = p.team === 'me';
    if (bd < (mine ? .95 : .75) && b.y < 1.1 && rel < (mine ? 21 : 13)) {
      g.owner = p; g.receiver = null; g.shot = null; p.touch = 0; p.tdx = p.tdz = 0; b.vy = Math.min(b.vy, 0); b.y = Math.min(b.y, .5);
      if (mine) { if (g.ctrl !== p) { g.ctrl = p; g.charging = false; g.charge = 0; } } else g.hold = .3;
    } else if (bd < .36 + R && b.y < 1.85) { // rebota en el cuerpo
      const nx = (b.x - p.x) / (bd || 1), nz = (b.z - p.z) / (bd || 1), vn = (b.vx - p.vx) * nx + (b.vz - p.vz) * nz;
      if (vn < 0) { b.vx -= 1.35 * vn * nx; b.vz -= 1.35 * vn * nz; b.vx *= .8; b.vz *= .8; g.shot = null; g.pathT = 0; g.receiver = null; }
    }
  }

  // inp: {x,z} con módulo <= 1; pass/swap: pulsación de un solo paso; shoot: mantenido; cancel: anula la carga
  function step(inp) {
    const dt = DT, b = g.ball; g.time += dt;
    for (const p of g.all) { p.px = p.x; p.pz = p.z; p.ph = p.h; p.cd -= dt; p.stun -= dt; p.kick -= dt; }
    b.px = b.x; b.py = b.y; b.pz = b.z; g.sinceKick += dt;
    if (g.state !== 'play') {
      for (const p of g.all) if (!p.gk) run(p, 0, 0, 1, dt);
      if (g.owner === gk) { const h = gk.h; b.x += (gk.x + Math.sin(h) * .4 - b.x) * .2; b.z += (gk.z + Math.cos(h) * .4 - b.z) * .2; b.y += (1.1 - b.y) * .1; gk.tiltTo = 0; gk.tilt *= .97; }
      else { gk.tilt += clamp(gk.tiltTo - gk.tilt, -5 * dt, 5 * dt); stepBall(b, dt); }
      if ((g.timer -= dt) <= 0) reset();
      return;
    }
    if ((g.pathT -= dt) <= 0) { predict(); g.pathT = 1 / 30; g.pathAt = g.time; }

    if (inp.swap) {
      const o = g.owner;
      g.ctrl = o && o.team === 'me' ? me[(g.ctrl.i + 1) % 3] : me.filter(m => m !== g.ctrl).sort((p, q) => dB(p) - dB(q))[0];
      g.receiver = null; g.charging = false; g.charge = 0;
    }
    const c = g.ctrl, mineBall = g.owner && g.owner.team === 'me';
    if (inp.cancel) { g.charging = false; g.charge = 0; }
    if (inp.shoot && !inp.cancel) { g.charge = g.charging ? Math.min(1, g.charge + dt / .95) : 0; g.charging = true; }
    else if (g.charging) {
      if (g.owner === c || (!g.owner && c.cd <= 0 && dB(c) < 1.3 && b.y < 1.2)) shoot(c, g.charge, inp);
      g.charging = false; g.charge = 0;
    }
    g.passTarget = g.owner === c ? choosePass(c, inp) : null;
    if (inp.pass && mineBall && g.owner) {
      if (g.owner === c) pass(c, g.passTarget, inp); else pass(g.owner, c, inp); // sin balón: lo pide
      g.charging = false; g.charge = 0;
    }

    let chaser = null;
    if (!g.owner) chaser = me.map(p => [intercept(p, SPEED.me).t, p]).sort((p, q) => p[0] - q[0])[0][1];
    for (const p of me) {
      if (p === g.ctrl) {
        const l = hyp(inp.x, inp.z), pd = g.passDir;
        // tras un pase el receptor va al balón solo, hasta que el jugador cambie de dirección
        const keep = g.receiver === p && pd && (l < .2 || inp.x * pd.x + inp.z * pd.z > .8 * l * hyp(pd.x, pd.z));
        if (!g.owner && (keep || l < .2)) { const q = intercept(p, SPEED.me); go(p, q.x, q.z, SPEED.me, dt); }
        else run(p, inp.x, inp.z, g.owner === p ? SPEED.dribble : SPEED.me, dt);
        if (g.owner === p) dribble(p, inp.x, inp.z, dt);
      } else if (g.owner === p) { run(p, 0, 0, 1, dt); dribble(p, 0, 0, dt); }
      else if (p === chaser && !g.receiver) { const q = intercept(p, SPEED.me); go(p, q.x, q.z, SPEED.mate, dt); }
      else support(p, dt);
    }
    defend(dt); keeper(dt); tackle();
    stepBall(b, dt);
    save(); if (g.state === 'play') contacts();

    if (g.state !== 'play') return;
    if (b.inGoal) end('goal', '¡Gol!', 2.4);
    else if (b.z > L + R) end('stop', g.owner && g.owner.team === 'me' ? 'Fuera' : 'Despejado', 1.1);
    else if (b.z < -R || Math.abs(b.x) > W / 2 + R) end('stop', 'Fuera', 1.1);
    if (g.state !== 'play') g.owner = null;
  }
  reset();
  return { step, laneGap, s: g };
}
root.Sim = { createGame, stepBall, setRoll, DT, W, L, GW, GH, GD, POST, R };
if (typeof module !== 'undefined') module.exports = root.Sim;
})(globalThis);
