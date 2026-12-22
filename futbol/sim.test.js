// node futbol/sim.test.js
const assert = require('assert'), S = require('./sim.js');
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ball = o => ({ x: 0, y: S.R, z: 20, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, ...o });
const sim = (b, t) => { for (let i = 0; i < t * 120; i++) S.stepBall(b, S.DT); return b; };

// física: rebote decreciente, rodadura que se detiene, comba, postes, red
let b = ball({ y: 2 + S.R }), top = 0, hit = false;
for (let i = 0; i < 240; i++) { S.stepBall(b, S.DT); if (b.vy > 0) hit = true; if (hit) top = Math.max(top, b.y - S.R); }
assert(top > .4 && top < .9, 'rebote desde 2 m: ' + top);
b = ball({ vx: 12, z: 20 }); S.setRoll(b); sim(b, 20); assert(Math.hypot(b.vx, b.vz) < .01 && b.x > 20 && b.x < 60, 'rodadura ' + b.x);
b = ball({ y: 1, vz: -22, vy: 4, wy: 40 }); sim(b, .7); assert(Math.abs(b.x) > .5, 'comba ' + b.x);
b = ball({ x: S.GW, y: 1, z: 3, vz: -30 }); sim(b, .3); assert(b.vz > 0 && !b.inGoal, 'poste');
b = ball({ y: S.GH, z: 3, vz: -30, vy: .4 }); sim(b, .15); assert(b.vz > 0, 'larguero');
b = ball({ x: 1, y: 1, z: 3, vz: -30 }); sim(b, 2); assert(b.inGoal && b.z > -S.GD, 'la red retiene');
b = ball({ x: 7, y: .5, z: -1, vx: -15 }); sim(b, 1); assert(!b.inGoal && b.x > S.GW, 'red lateral por fuera no es gol');

// partidos con un bot: no se atasca, nada es NaN, se puede ganar y perder
function play(bot, plays) {
  const G = S.createGame(rnd), g = G.s, msgs = {}; let last = 'play', t = 0, stuck = 0;
  while (g.plays < plays) {
    G.step(bot(g, t++));
    if (g.state !== last) { if (last === 'play') msgs[g.msg] = (msgs[g.msg] || 0) + 1; last = g.state; stuck = 0; }
    assert(++stuck < 120 * 90, 'jugada atascada: ' + JSON.stringify([g.ball, g.owner && g.owner.team]));
    for (const p of [g.ball, ...g.all]) assert(Number.isFinite(p.x + p.z + (p.vx || 0)), 'NaN');
  }
  return { goles: g.goals, segPorJugada: +(t / 120 / plays).toFixed(1), ...msgs };
}
const G0 = S.createGame(rnd), none = { x: 0, z: 0 };
let hold = 0;
const solo = g => g.owner !== g.ctrl ? none : { x: 0, z: -1, shoot: g.ball.z < 17 && (hold = (hold + 1) % 70) !== 0 };
const team = (g, t) => {
  const c = g.ctrl; if (g.owner !== c) return none;
  const near = Math.min(...g.def.map(d => Math.hypot(d.x - c.x, d.z - c.z)));
  const far = c.x > g.gk.x ? -1 : 1;
  if (g.ball.z < 15) return { x: far * .8, z: -.6, shoot: g.charge < .7 };
  // pasa al compañero con más espacio cuando lo aprietan; si no, avanza
  const free = m => Math.min(...g.def.map(d => Math.hypot(d.x - m.x, d.z - m.z)));
  const m = g.me.filter(m => m !== c).sort((p, q) => free(q) - free(p))[0], l = Math.hypot(m.x - c.x, m.z - c.z);
  if (near < 3.5 && free(m) > 3 && G0.laneGap(g.ball.x, g.ball.z, m.x, m.z, g.def) > 2) return { x: (m.x - c.x) / l, z: (m.z - c.z) / l, pass: true };
  return { x: 0, z: -1 };
};
const r1 = play(solo, 100), r2 = play(team, 150), r3 = play(() => none, 10);
console.log({ solo: r1, equipo: r2, quieto: r3 });
assert(r2.goles > 25 && r2.goles < 112, 'dificultad fuera de rango'); assert(r2.goles / 150 > r1.goles / 100, 'pasar debe rendir más que ir solo'); assert.equal(r3.goles, 0);

// reinicio tras gol
{ const G = S.createGame(rnd), g = G.s; g.owner = null; g.sinceKick = 0; g.gk.x = 3; Object.assign(g.ball, { x: -3, y: .5, z: 1, vz: -20 });
  for (let i = 0; i < 60; i++) G.step(none); assert(g.goals === 1 && g.state === 'goal');
  for (let i = 0; i < 300; i++) G.step(none); assert(g.goals === 1 && g.state === 'play' && g.owner === g.me[0], 'reinicio'); }
// cambiar de jugador y pedir el pase
{ const G = S.createGame(rnd), g = G.s; G.step({ ...none, swap: true }); assert.equal(g.ctrl, g.me[1]); G.step({ ...none, pass: true }); assert.equal(g.receiver, g.me[1]); }
console.log('ok');
