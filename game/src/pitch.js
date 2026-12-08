// pitch.js — the pitch geometry and its painted lines. One job: know where
// the game is played and draw the ground it is played on.

export const PITCH = {
  x: 140, y: 120, w: 1000, h: 560,
  goalWidth: 170,
  goalDepth: 30,
};

export function goalMouth() {
  const cy = PITCH.y + PITCH.h / 2;
  return { top: cy - PITCH.goalWidth / 2, bottom: cy + PITCH.goalWidth / 2, cy };
}

export function clampToPitch(x, y, margin = 0) {
  return {
    x: Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, x)),
    y: Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, y)),
  };
}

export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  const mouth = goalMouth();

  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1f7a3a' : '#1a6b32';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }

  // Boundary and markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fill();

  // Penalty boxes and goal areas, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 150, y + 110, 150, h - 220);
    ctx.strokeRect(side === 0 ? x : x + w - 60, y + 190, 60, h - 380);
    ctx.beginPath();
    ctx.arc(bx, y + h / 2, 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fill();
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(bx + dir * 105, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = side === 0 ? x : x + w;
    const cyTop = y, cyBot = y + h;
    ctx.beginPath();
    ctx.arc(cx, cyTop, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cyBot, 14, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }

  // Goals: white frames standing off the line.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x - PITCH.goalDepth : x + w;
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(gx, mouth.top, PITCH.goalDepth, PITCH.goalWidth);
    ctx.strokeStyle = '#cfd8dc';
    ctx.lineWidth = 2;
    ctx.strokeRect(gx, mouth.top, PITCH.goalDepth, PITCH.goalWidth);
    // Net shading.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(gx + 4, mouth.top + 4, PITCH.goalDepth - 8, PITCH.goalWidth - 8);
  }
}
