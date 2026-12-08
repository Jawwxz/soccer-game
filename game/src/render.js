// render.js — everything you see: the stands, the pitch, the players,
// the ball, the scoreboard and the moments that stop the game. One job:
// draw the current state so it reads at a glance.

import { PITCH, drawPitch, goalMouth } from './pitch.js';
import { TEAMS } from './players.js';

const CROWD_COLORS = ['#ffd54f', '#ff8a65', '#4fc3f7', '#aed581', '#f06292', '#fff176', '#e1bee7', '#80cbc4'];

export function buildCrowd() {
  const dots = [];
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  // Stands: left, right and bottom margins, plus the top corners.
  const addRow = (x0, y0, x1, y1, n) => {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      dots.push({
        x: x0 + (x1 - x0) * t + (rnd() - 0.5) * 8,
        y: y0 + (y1 - y0) * t + (rnd() - 0.5) * 8,
        color: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)],
        phase: rnd() * Math.PI * 2,
        size: 3 + rnd() * 2.5,
      });
    }
  };
  for (let row = 0; row < 4; row++) {
    addRow(18, 150 + row * 30, 118, 150 + row * 30, 12); // left stand
    addRow(1162, 150 + row * 30, 1262, 150 + row * 30, 12); // right stand
  }
  for (let row = 0; row < 3; row++) {
    addRow(160, 700 + row * 26, 1120, 700 + row * 26, 46); // bottom stand
  }
  for (let row = 0; row < 2; row++) {
    addRow(60, 30 + row * 26, 420, 30 + row * 26, 18); // top-left
    addRow(860, 30 + row * 26, 1220, 30 + row * 26, 18); // top-right
  }
  return dots;
}

export function render(ctx, g) {
  const { ball, players, match, crowd, time } = g;
  ctx.clearRect(0, 0, 1280, 800);
  // Stands background.
  ctx.fillStyle = '#12351f';
  ctx.fillRect(0, 0, 1280, 800);

  // The crowd: it bounces when the match excites it.
  for (const d of crowd) {
    const bounce = match.excitement * Math.abs(Math.sin(time * 9 + d.phase)) * 7;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y - bounce, d.size, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPitch(ctx);

  // Players, sorted so the lower ones draw over the higher ones.
  const sorted = [...players].sort((a, b) => a.y - b.y);
  for (const p of sorted) p.draw(ctx);
  ball.draw(ctx);

  drawScoreboard(ctx, match);
  drawPhaseBanner(ctx, match);
}

function drawScoreboard(ctx, match) {
  const cx = 640;
  ctx.fillStyle = 'rgba(10,20,14,0.82)';
  roundRect(ctx, cx - 210, 14, 420, 58, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, cx - 210, 14, 420, 58, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Team names and score.
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText('SENJA', cx - 140, 36);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText('BULAN', cx + 140, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, cx, 36);
  // Clock.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = match.clock <= 15 ? '#ff5252' : '#e8f5e9';
  ctx.fillText(match.clockText, cx, 60);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232,245,233,0.75)';
  ctx.fillText('SENJA SOCCER', cx, 78);
}

function drawPhaseBanner(ctx, match) {
  if (match.phase === 'goal') {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 330, 1280, 90);
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(match.goalText, 640, 368);
    ctx.fillStyle = '#fff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`${match.score[0]} – ${match.score[1]}`, 640, 402);
  } else if (match.phase === 'fulltime') {
    ctx.fillStyle = 'rgba(0,0,0,0.62)';
    ctx.fillRect(0, 300, 1280, 170);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FULL TIME', 640, 340);
    const result = match.winner === null
      ? 'It ends level.'
      : match.winner === 0 ? 'Senja takes the dusk derby!' : 'Bulan takes the dusk derby!';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillStyle = '#ffd54f';
    ctx.fillText(`${match.score[0]} – ${match.score[1]}  ·  ${result}`, 640, 388);
    ctx.fillStyle = '#e8f5e9';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press R to play again', 640, 428);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
