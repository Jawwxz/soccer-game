// ball.js — the ball: how it moves, how it rises, how it reads at speed.

import { PITCH, goalMouth } from './pitch.js';

export class Ball {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = PITCH.x + PITCH.w / 2;
    this.y = PITCH.y + PITCH.h / 2;
    this.z = 0; // height above the ground; a shot rises
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.r = 8;
    this.spin = 0;
  }

  // Give the ball a push along the ground, or a rising shot.
  kick(dx, dy, power, lift = 0) {
    const len = Math.hypot(dx, dy) || 1;
    this.vx = (dx / len) * power;
    this.vy = (dy / len) * power;
    this.vz = lift;
  }

  update(dt) {
    // Ground friction, heavier when the ball is rolling than when it flies.
    const drag = this.z > 2 ? 0.35 : 1.6;
    this.vx -= this.vx * drag * dt;
    this.vy -= this.vy * drag * dt;
    if (Math.hypot(this.vx, this.vy) < 4) { this.vx = 0; this.vy = 0; }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Height: gravity pulls it back down.
    if (this.z > 0 || this.vz > 0) {
      this.vz -= 520 * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) { this.z = 0; this.vz = 0; }
    }
    this.spin += Math.hypot(this.vx, this.vy) * dt * 0.02;

    // Walls, except the goal mouths.
    const mouth = goalMouth();
    const inMouth = this.y > mouth.top && this.y < mouth.bottom;
    if (this.x < PITCH.x + this.r) {
      if (inMouth && this.z < 26) { /* into the goal: the match reads it */ }
      else { this.x = PITCH.x + this.r; this.vx = Math.abs(this.vx) * 0.55; }
    }
    if (this.x > PITCH.x + PITCH.w - this.r) {
      if (inMouth && this.z < 26) { /* into the goal */ }
      else { this.x = PITCH.x + PITCH.w - this.r; this.vx = -Math.abs(this.vx) * 0.55; }
    }
    if (this.y < PITCH.y + this.r) { this.y = PITCH.y + this.r; this.vy = Math.abs(this.vy) * 0.55; }
    if (this.y > PITCH.y + PITCH.h - this.r) { this.y = PITCH.y + PITCH.h - this.r; this.vy = -Math.abs(this.vy) * 0.55; }
  }

  draw(ctx) {
    // Shadow stays on the ground so a rising ball reads.
    const shScale = Math.max(0.35, 1 - this.z / 90);
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 3, this.r * shScale + 2, (this.r * shScale + 2) * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // The ball itself, lifted by its height.
    const bx = this.x, by = this.y - this.z;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, this.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#263238';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Spinning pentagon patches so it reads at speed.
    ctx.fillStyle = '#263238';
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(this.spin);
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(5.5, 0, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-5.5, 0, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
