/**
 * The spark / paper-scrap particles: a fixed pool reused round-robin, so a burst never allocates.
 * Moved out of IsoArenaCanvas.tsx unchanged (12.12); the canvas still updates and draws them.
 */
export interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export const MAX_PARTICLES = 240;

const SCRAP_COLORS = ['#ffffff', '#f8fafc', '#fef08a', '#fda4af', '#93c5fd'];

export function createParticlePool(random: () => number = Math.random) {
  const particles: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 1,
    size: 3,
    color: '#fef08a',
  }));
  let cursor = 0;
  const take = (): Particle => {
    const p = particles[cursor];
    cursor = (cursor + 1) % MAX_PARTICLES;
    return p;
  };

  /** A burst of sparks flying out in every direction from (x, y) at height z. */
  const spawnParticles = (x: number, y: number, count: number, color: string, speed = 100, z = 18) => {
    for (let i = 0; i < count; i++) {
      const p = take();
      const ang = random() * Math.PI * 2;
      const spd = (0.3 + random() * 0.9) * speed;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.vz = 80 + random() * 120;
      p.life = 0.5 + random() * 0.55;
      p.maxLife = p.life;
      p.size = 2.5 + random() * 3.5;
      p.color = color;
    }
  };

  /** Paper scrap flakes from the guillotine cutter. */
  const spawnPaperScraps = (x: number, y: number, count = 18) => {
    for (let i = 0; i < count; i++) {
      const p = take();
      const ang = random() * Math.PI * 2;
      const spd = 60 + random() * 90;
      p.active = true;
      p.x = x + (random() * 14 - 7);
      p.y = y + (random() * 14 - 7);
      p.z = 32;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.vz = 70 + random() * 100;
      p.life = 0.7 + random() * 0.4;
      p.maxLife = p.life;
      p.size = 2 + random() * 3;
      p.color = SCRAP_COLORS[i % SCRAP_COLORS.length];
    }
  };

  return { particles, spawnParticles, spawnPaperScraps };
}
