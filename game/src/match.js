// match.js — the match itself: the clock, the score, the kickoff, the
// goal and the full-time whistle. One job: know what the score is and
// when the game is over.

import { PITCH, goalMouth } from './pitch.js';

export const MATCH_SECONDS = 120;

export class Match {
  constructor() {
    this.reset();
  }

  reset() {
    this.clock = MATCH_SECONDS;
    this.score = [0, 0];
    this.phase = 'play'; // play | goal | fulltime
    this.phaseTimer = 0;
    this.goalText = '';
    this.excitement = 0; // crowd energy, 0..1, decays
    this.winner = null;
  }

  get clockText() {
    const s = Math.max(0, Math.ceil(this.clock));
    return `${String(Math.floor(s / 60)).padStart(1, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  get isPlaying() { return this.phase === 'play'; }

  update(dt, ball, sound) {
    if (this.phase === 'play') {
      this.clock -= dt;
      if (this.clock <= 0) {
        this.clock = 0;
        this.phase = 'fulltime';
        this.phaseTimer = 0;
        this.winner = this.score[0] === this.score[1] ? null : (this.score[0] > this.score[1] ? 0 : 1);
        sound.whistle(3);
        return;
      }
      // A goal: the ball crossed a goal line inside the mouth, low enough.
      const mouth = goalMouth();
      const inMouth = ball.y > mouth.top && ball.y < mouth.bottom && ball.z < 26;
      if (inMouth && ball.x < PITCH.x) {
        this.registerGoal(1, ball, sound);
      } else if (inMouth && ball.x > PITCH.x + PITCH.w) {
        this.registerGoal(0, ball, sound);
      }
    } else if (this.phase === 'goal') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) this.phase = 'play';
    }
    // Crowd energy fades.
    this.excitement = Math.max(0, this.excitement - dt * 0.25);
  }

  registerGoal(team, ball, sound) {
    this.score[team] += 1;
    this.phase = 'goal';
    this.phaseTimer = 2.6;
    this.excitement = 1;
    this.lastConceding = 1 - team;
    this.goalText = team === 0 ? 'GOAL! SENJA SCORES!' : 'GOAL! BULAN SCORES!';
    ball.vx = 0; ball.vy = 0; ball.vz = 0;
    sound.cheer();
    sound.whistle(1);
  }

  // Put everyone back for the kickoff; the team that conceded restarts.
  kickoff(players, ball, concedingTeam) {
    for (const p of players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0; p.vy = 0;
      p.stamina = Math.min(100, p.stamina + 25);
    }
    ball.reset();
    // The conceding team's forward takes the kickoff.
    const fw = players.find((p) => p.team === concedingTeam && p.role === 'FW');
    if (fw) { fw.x = ball.x - 24; fw.y = ball.y; }
    return fw;
  }
}
