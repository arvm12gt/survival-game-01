// Emberkeep — the particle system: leaf bursts when a pine falls, sparks when
// the hatchet lands, wood chips when a build goes up, ash puffs when a hound
// dies. Short-lived, purely visual, and the reason hits read instantly.
export function createParticles() {
  return [];
}

export function spawnBurst(particles, x, y, color, count, speed, life, size, gravity) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.4 + Math.random() * 0.8);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - speed * 0.3,
      color,
      life: life * (0.6 + Math.random() * 0.7),
      maxLife: life,
      size: size * (0.7 + Math.random() * 0.6),
      gravity: gravity ?? 220,
    });
  }
  if (particles.length > 220) particles.splice(0, particles.length - 220);
}

export function updateParticles(particles, dt) {
  for (const p of particles) {
    p.life -= dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - dt * 1.2;
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    if (particles[i].life <= 0) particles.splice(i, 1);
  }
}

export function drawParticles(ctx, particles, camera) {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - camera.x, p.y - camera.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
