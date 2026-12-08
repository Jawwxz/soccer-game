// main.js — the game loop and the football itself: who has the ball, who
// presses, who passes, who shoots. One job: run the match.

import { Ball } from './ball.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Match } from './match.js';
import { PITCH, goalMouth } from './pitch.js';
import { createTeams, nearestTo, bestPassTarget } from './players.js';
import { buildCrowd, render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = new Input(canvas);
const sound = new Sound();
const ball = new Ball();
const match = new Match();
const players = createTeams();
const crowd = buildCrowd();

// The player with the ball, or null while it is loose.
let carrier = players.find((p) => p.team === 0 && p.role === 'FW');
let lastPossessionTeam = 0;
let tackleTimer = 0;
let time = 0;
let prevPhase = 'play';

// A pass or a shot needs a beat before the same player can kick again.
function tryKick(p, dx, dy, power, lift) {
  if (p.kickCooldown > 0) return false;
  p.kickCooldown = 0.35;
  ball.kick(dx, dy, power, lift);
  carrier = null;
  sound.kick(Math.min(1, power / 520));
  return true;
}

function passBall(p, aimX, aimY) {
  const target = bestPassTarget(players, p.team, p.x, p.y, aimX, aimY);
  if (!target) return;
  const d = Math.hypot(target.x - p.x, target.y - p.y);
  const power = Math.min(430, 240 + d * 0.55);
  const lift = d > 260 ? 70 : 0; // long balls travel
  if (tryKick(p, target.x - p.x, target.y - p.y, power, lift)) {
    p.stamina = Math.max(0, p.stamina - 4);
  }
}

function shootBall(p) {
  const goal = goalMouth();
  const gx = p.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  // Aim for the far corner from where the shooter stands.
  const aimY = p.y < goal.cy ? goal.bottom - 18 : goal.top + 18;
  const d = Math.hypot(gx - p.x, aimY - p.y);
  if (tryKick(p, gx - p.x, aimY - p.y, 540, 170)) { // a shot rises
    p.stamina = Math.max(0, p.stamina - 8);
  }
}

function opponentGoalX(team) {
  return team === 0 ? PITCH.x + PITCH.w : PITCH.x;
}

function setControlled() {
  let want = null;
  if (carrier && carrier.team === 0) {
    want = carrier;
  } else {
    want = nearestTo(players, 0, ball.x, ball.y);
  }
  const current = players.find((p) => p.controlled);
  if (current === want) return;
  // Hysteresis: only switch when the new pick is clearly better, unless
  // possession just changed hands.
  const possessionTeam = carrier ? carrier.team : -1;
  const changed = possessionTeam !== lastPossessionTeam;
  lastPossessionTeam = possessionTeam;
  if (!changed && current && want) {
    const dNow = Math.hypot(current.x - ball.x, current.y - ball.y);
    const dWant = Math.hypot(want.x - ball.x, want.y - ball.y);
    if (dNow - dWant < 40) return;
  }
  for (const p of players) p.controlled = false;
  if (want) want.controlled = true;
}

function updateCarrier(dt) {
  if (!carrier) return;
  // The ball rides at the carrier's feet.
  const dirLen = Math.hypot(carrier.vx, carrier.vy) || 1;
  ball.x = carrier.x + (carrier.vx / dirLen) * 16;
  ball.y = carrier.y + (carrier.vy / dirLen) * 16;
  ball.z = 0; ball.vz = 0;
  ball.vx = carrier.vx; ball.vy = carrier.vy;
  // A nearby opponent can win it back if they stay on the carrier.
  const foe = nearestTo(players, 1 - carrier.team, ball.x, ball.y);
  if (foe && Math.hypot(foe.x - ball.x, foe.y - ball.y) < 17) {
    tackleTimer += dt;
    if (tackleTimer > 0.35) {
      tackleTimer = 0;
      // The ball pops loose; the press wins it.
      const ang = Math.random() * Math.PI * 2;
      ball.kick(Math.cos(ang), Math.sin(ang), 190, 40);
      carrier = null;
      sound.kick(0.5);
    }
  } else {
    tackleTimer = 0;
  }
}

function updatePossession() {
  if (carrier) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 250 || ball.z > 12) return; // too hot to trap
  let best = null, bestD = 26;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) carrier = best;
}

function updateControlledPlayer(dt) {
  const p = players.find((q) => q.controlled);
  if (!p) return;
  const mv = input.moveVector();
  const sprint = input.down('Shift');
  if (mv.active) {
    p.moveToward(p.x + mv.x * 60, p.y + mv.y * 60, dt, sprint);
  } else {
    p.stop();
  }
  // Pass: Space passes to the best teammate ahead; a click passes toward it.
  if (input.down(' ') && carrier === p) {
    const aimX = p.x + mv.x * 320 + (p.team === 0 ? 120 : -120);
    const aimY = p.y + mv.y * 320;
    passBall(p, aimX, aimY);
  }
  const click = input.consumeClick();
  if (click && carrier === p) passBall(p, click.x, click.y);
  if (input.down('x') && carrier === p) shootBall(p);
}

function updateAI(dt) {
  const ballTeam = carrier ? carrier.team : -1;
  for (const p of players) {
    if (p.controlled) continue;
    p.update(dt);
    const isCarrier = carrier === p;
    if (isCarrier) {
      updateCarrierAI(p, dt);
      continue;
    }
    if (p.role === 'GK') { updateKeeper(p, dt); continue; }
    if (ballTeam === p.team) {
      // Our ball: spread out and offer a pass, one runner goes beyond.
      const attack = p.team === 0 ? 1 : -1;
      const run = p.role === 'FW' ? 130 : 60;
      const tx = p.homeX + attack * run + (ball.x - p.homeX) * 0.12;
      const ty = p.homeY + (p.role === 'MF' ? (ball.y - p.homeY) * 0.3 : 0);
      p.moveToward(tx, ty, dt, false);
    } else if (ballTeam === 1 - p.team) {
      // Their ball: the nearest presses, the rest fall back.
      const presser = nearestTo(players, p.team, ball.x, ball.y);
      if (presser === p) {
        p.moveToward(ball.x, ball.y, dt, true);
      } else {
        const defend = p.team === 0 ? -1 : 1;
        p.moveToward(p.homeX + defend * 50, p.homeY, dt, false);
      }
    } else {
      // Loose ball: the nearest chases it.
      const chaser = nearestTo(players, p.team, ball.x, ball.y);
      if (chaser === p) p.moveToward(ball.x, ball.y, dt, true);
      else p.moveToward(p.homeX, p.homeY, dt, false);
    }
  }
}

function updateCarrierAI(p, dt) {
  const gx = opponentGoalX(p.team);
  const goal = goalMouth();
  const dGoal = Math.hypot(gx - p.x, goal.cy - p.y);
  const presser = nearestTo(players, 1 - p.team, p.x, p.y);
  const pressD = presser ? Math.hypot(presser.x - p.x, presser.y - p.y) : Infinity;
  // Shoot when close and in front of goal.
  if (dGoal < 270 && Math.abs(p.y - goal.cy) < 150) {
    shootBall(p);
    return;
  }
  // Pass when pressed or a teammate is better placed.
  if (pressD < 55) {
    const aimX = p.x + (p.team === 0 ? 260 : -260);
    passBall(p, aimX, p.y + (Math.random() - 0.5) * 160);
    return;
  }
  // Otherwise dribble at the goal, arcing away from the nearest defender.
  let tx = gx, ty = goal.cy;
  if (presser) {
    const away = p.y < presser.y ? -1 : 1;
    ty = p.y + away * 90;
  }
  p.moveToward(tx, ty, dt, false);
}

function updateKeeper(p, dt) {
  const mouth = goalMouth();
  const ownX = p.team === 0 ? PITCH.x + 22 : PITCH.x + PITCH.w - 22;
  // Track the ball across the mouth.
  const ty = Math.max(mouth.top + 12, Math.min(mouth.bottom - 12, ball.y));
  // Rush a loose ball that is close.
  const loose = !carrier && Math.hypot(ball.x - ownX, ball.y - ty) < 130;
  if (loose) p.moveToward(ball.x, ball.y, dt, true);
  else p.moveToward(ownX, ty, dt, false);
}

function step(dt) {
  time += dt;
  if (match.phase === 'fulltime') {
    if (input.down('r')) restart();
    return;
  }
  if (input.down('r')) { restart(); return; }
  const wasGoal = match.phase === 'goal';
  match.update(dt, ball, sound);
  if (wasGoal && match.phase === 'play') {
    // Kickoff after a goal: the team that conceded restarts.
    const conceding = match.lastConceding ?? 1;
    const fw = match.kickoff(players, ball, conceding);
    carrier = fw;
    lastPossessionTeam = conceding;
  }
  if (match.phase !== 'play') return;
  setControlled();
  updateControlledPlayer(dt);
  updateAI(dt);
  updateCarrier(dt);
  updatePossession();
  ball.update(dt);
  for (const p of players) p.update(dt);
}

function restart() {
  match.reset();
  for (const p of players) {
    p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.stamina = 100;
  }
  ball.reset();
  carrier = players.find((p) => p.team === 0 && p.role === 'FW');
  lastPossessionTeam = 0;
  sound.whistle(1);
}

function loop(t) {
  const dt = Math.min(0.033, (t - (loop.last || t)) / 1000);
  loop.last = t;
  step(dt);
  render(ctx, { ball, players, match, crowd, time });
  requestAnimationFrame(loop);
}

// Kickoff: Senja starts with the ball at the centre.
carrier = players.find((p) => p.team === 0 && p.role === 'FW');
for (const p of players) p.controlled = false;
if (carrier) carrier.controlled = true;

// A handle for play-testing and screenshots: a real render of the game,
// driven to a state. window.__senja is the game itself.
window.__senja = {
  match, ball, players, crowd,
  setScore(a, b) { match.score = [a, b]; },
  setClock(s) { match.clock = s; },
  placeBall(x, y) { carrier = null; ball.x = x; ball.y = y; ball.vx = 0; ball.vy = 0; ball.z = 0; },
  goal(team) { match.registerGoal(team, ball, sound); },
  kickoff(team) { carrier = match.kickoff(players, ball, team); },
  restart,
};

requestAnimationFrame(loop);
