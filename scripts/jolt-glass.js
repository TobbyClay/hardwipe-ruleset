// Draw once on impact. CSS reveals the fracture from its strike point and shakes the pane.
export function drawWindshield(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = 1920;
  canvas.height = 1080;
  ctx.translate(canvas.width * 0.44, canvas.height * 0.41);

  const rand = Math.random;
  const point = (angle, radius) => [Math.cos(angle) * radius, Math.sin(angle) * radius];
  const seams = new Path2D();
  const hairlines = new Path2D();

  // The main splits run almost straight. Each changes course at a cross fracture.
  const rays = 36;
  let previous = Array.from({ length: rays }, () => [0, 0]);
  const angles = previous.map((_, i) => (i + rand() * 0.96) * 2 * Math.PI / rays);
  for (const radius of [12, 24, 43, 67, 104, 153, 225, 336, 512, 805, 1510]) {
    const ring = angles.map((angle, i) => {
      angles[i] += (rand() - 0.5) * 0.079;
      return point(angle, radius * (0.81 + rand() * 0.38));
    });
    for (let i = 0; i < rays; i++) {
      const next = (i + 1) % rays;
      const a = previous[i], b = ring[i], c = ring[next];
      const line = i % 4 === 0 || radius < 80 ? seams : hairlines;
      line.moveTo(...a);
      const bend = 0.26 + rand() * 0.52;
      const kink = a.map((v, j) => v + (b[j] - v) * bend + (rand() - 0.5) * radius * 0.049);
      line.lineTo(...kink);
      line.lineTo(...b);
      if (radius > 104 && rand() < 0.28) {
        // A long splinter along the edge of a major split.
        ctx.beginPath();
        ctx.moveTo(...a);
        ctx.lineTo(...kink);
        ctx.lineTo(kink[0] + rand() * 8, kink[1] - rand() * 7);
        ctx.fillStyle = "rgba(211, 244, 255, 0.39)";
        ctx.fill();
      }
      if (rand() < 0.52) {
        hairlines.moveTo(...kink);
        const fork = point(angles[i] + (rand() - 0.5) * 1.45, radius * rand() * 0.32);
        hairlines.lineTo(kink[0] + fork[0], kink[1] + fork[1]);
      }

      // Broken arcs of laminated glass, with flecks of reflected light on individual facets.
      if (rand() * radius > 131) continue;
      hairlines.moveTo(...b);
      hairlines.lineTo((b[0] + c[0]) * 0.49, (b[1] + c[1]) * 0.49);
      hairlines.lineTo(...c);
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.lineTo(...c);
      if (rand() < 0.55) ctx.lineTo(...previous[next]);
      ctx.fillStyle = `rgba(202,234,255,${rand() ** 3 * Math.min(0.95, 31 / radius)})`;
      ctx.fill();
    }
    previous = ring;
  }
  // A dark bevel and a bright edge keep the cracks legible against both sky and asphalt.
  for (const [path, width] of [[hairlines, 1.1], [seams, 2.6]]) {
    ctx.strokeStyle = "rgba(0, 9, 16, 0.74)";
    ctx.lineWidth = width + 1.8;
    ctx.stroke(path);
    ctx.save();
    ctx.translate(0.65, -0.85);
    ctx.strokeStyle = "rgba(225, 249, 255, 0.9)";
    ctx.lineWidth = width;
    ctx.stroke(path);
    ctx.restore();
  }
  // Pulverized glass around the impact, thinning out towards the edges.
  for (let i = 0; i < 850; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = rand() ** 3 * 370;
    const size = rand() ** 2 * 6 + 0.5;
    ctx.beginPath();
    ctx.moveTo(...point(angle, radius));
    ctx.lineTo(...point(angle, radius + size * 2.6));
    ctx.lineTo(...point(angle + size / (radius + 1), radius + size));
    ctx.fillStyle = `rgba(231, 252, 255, ${rand() * 0.95})`;
    ctx.fill();
  }
}
