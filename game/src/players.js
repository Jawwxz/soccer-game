// players.js — the two teams: who they are, where they stand, how the
// ones you do not control think. One job: bodies on the pitch.

import { PITCH, clampToPitch } from './pitch.js';

export const TEAMS = [
  { name: 'Senja', short: 'SEN', kit: '#ff8f1f', trim: '#fff3e0', keeperKit: '#ffd54f' },
  { name: 'Bulan', short: 'BUL', kit: '#1e88e5', trim: '#e3f2fd', keeperKit: '#7e57c2' },
];

const FORMATION = [
  // role, home x (0..1 across the pitch, 0 = own goal), home y (0..1 down)
  { role: 'GK', hx: 0.03, hy: 0.5 },
  { role: 'DF', hx: 0.25, hy: 0.22 },
  { role: 'DF', hx: 0.25, hy: 0.78 },
  { role: 'MF', hx: 0.48, hy: 0.35 },
  { role: 'MF', hx: 0.48, hy: 0.65 },
  { role: 'FW', hx: 0.68, hy: 0.5 },
];

export class Player {
  constructor(team, slot, homeX, homeY) {
    this.team = team;
    this.role = FORMATION[slot].role;
    this.number = slot + 1;
    this.homeX = homeX;
    this.homeY = homeY;
    this.x = homeX;
    this.y = homeY;
    this.vx = 0;
    this.vy = 0;
    this.stamina = 100;
    this.sprinting = false;
    this.controlled = false;
    this.kickCooldown = 0;
    this.r = 13;
  }

  get speed() {
    const base = this.role === 'GK' ? 150 : 185;
    const tired = 0.55 + 0.45 * (this.stamina / 100);
    return base * tired * (this.sprinting ? 1.35 : 1);
  }

  moveToward(tx, ty, dt, sprint) {
    const dx = tx - this.x, dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) { this.vx *= 0.8; this.vy *= 0.8; return; }
    this.sprinting = sprint && this.stamina > 8;
    const sp = this.speed;
    this.vx = (dx / d) * sp;
    this.vy = (dy / d) * sp;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const c = clampToPitch(this.x, this.y, this.r + 2);
    this.x = c.x; this.y = c.y;
    // Stamina: sprinting drains it, easing off restores it.
    this.stamina = Math.max(0, Math.min(100,
      this.stamina + (this.sprinting ? -16 : 7) * dt));
  }

  stop() { this.vx = 0; this.vy = 0; this.sprinting = false; }

  update(dt) {
    if (this.kickCooldown > 0) this.kickCooldown -= dt;
  }

  draw(ctx) {
    const kit = this.role === 'GK' ? TEAMS[this.team].keeperKit : TEAMS[this.team].kit;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 10, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kit.
    ctx.fillStyle = kit;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = TEAMS[this.team].trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.number), this.x, this.y + 0.5);
    // Controlled marker.
    if (this.controlled) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r + 5, 0, Math.PI * 2);
      ctx.stroke();
      // Stamina bar under the controlled player.
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(this.x - 14, this.y + 18, 28, 4);
      ctx.fillStyle = this.stamina > 30 ? '#aeea00' : '#ff5252';
      ctx.fillRect(this.x - 13, this.y + 19, 26 * (this.stamina / 100), 2);
    }
  }
}

export function createTeams() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (let slot = 0; slot < FORMATION.length; slot++) {
      const f = FORMATION[slot];
      const hx = team === 0 ? f.hx : 1 - f.hx;
      const x = PITCH.x + PITCH.w * hx;
      const y = PITCH.y + PITCH.h * f.hy;
      players.push(new Player(team, slot, x, y));
    }
  }
  return players;
}

// Who on each team is nearest the ball.
export function nearestTo(players, team, x, y) {
  let best = null, bestD = Infinity;
  for (const p of players) {
    if (p.team !== team) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// The player on `team` best placed to receive a pass from (x, y).
export function bestPassTarget(players, team, fromX, fromY, aimX, aimY) {
  let best = null, bestScore = -Infinity;
  for (const p of players) {
    if (p.team !== team) continue;
    const d = Math.hypot(p.x - fromX, p.y - fromY);
    if (d < 30) continue; // not a pass to yourself
    // Prefer the teammate nearest the aim, and one ahead of the ball.
    const aimD = Math.hypot(p.x - aimX, p.y - aimY);
    const forward = team === 0 ? p.x - fromX : fromX - p.x;
    const score = -aimD * 1.0 + forward * 0.35 - d * 0.08;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}
