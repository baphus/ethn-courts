const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => value * value * (3 - 2 * value);

function point(progress: number) {
  return {
    x: 62 * (1 - progress) ** 2 + 290 * (1 - progress) * progress + 272 * progress ** 2,
    y: 112 * (1 - progress) ** 2 + 96 * (1 - progress) * progress + 48 * progress ** 2,
  };
}

export function loadingFrame(elapsed: number, reducedMotion = false) {
  const time = elapsed % 1400;
  const phase = time / 1400;
  const progress = reducedMotion ? 1 : ease(clamp(phase / 0.72));
  const position = point(progress);
  const trails: string[] = [];
  if (!reducedMotion) {
    for (let index = 0; index < 3; index++) {
      const head = ease(clamp((phase - 0.045 - index * 0.012) / 0.72));
      const tail = ease(clamp((phase - 0.29 - index * 0.025) / 0.72));
      const end = Math.max(0, head - 0.15);
      const start = Math.min(end, tail);
      const offset = (index - 1) * 11;
      const upper: string[] = [];
      const lower: string[] = [];
      for (let step = 0; step <= 28; step++) {
        const fraction = step / 28;
        const along = start + (end - start) * fraction;
        const center = point(along);
        const dx = 166 * (1 - along) + 254 * along;
        const dy = -128 * (1 - along);
        const length = Math.hypot(dx, dy);
        const nx = -dy / length;
        const ny = dx / length;
        const width = (index === 1 ? 4.5 : 2.8) * Math.sin(fraction * Math.PI / 2);
        upper.push(`${center.x + nx * (offset + width)},${center.y + ny * (offset + width)}`);
        lower.push(`${center.x + nx * (offset - width)},${center.y + ny * (offset - width)}`);
      }
      trails.push(end - start > 0.002 ? `M${upper.join(" L")} L${lower.reverse().join(" L")} Z` : "");
    }
  }
  return {
    ...position,
    rotation: reducedMotion ? 0 : ease(clamp(time / (2200 * 0.72))) * 540,
    opacity: reducedMotion ? 1 : Math.min(clamp(phase / 0.06), clamp((1 - phase) / 0.12)),
    trailOpacity: reducedMotion ? 0 : clamp((phase - 0.04) / 0.1) * clamp((0.94 - phase) / 0.18),
    trails,
  };
}
