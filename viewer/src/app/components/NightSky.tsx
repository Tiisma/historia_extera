import { useLanguage } from '../i18n/LanguageProvider';
import { translateIn } from '../i18n/translations.ts';
import { useEffect, useRef } from 'react';
import type { ExportGalaxy } from '../types';
import { renderNightSky, skyCaption, SKY_HEIGHT, SKY_WIDTH, type NightSky as Sky } from '../nightSky';

/** The sky last worked out for each galaxy, which a reader who comes back does not wait for again. */
const known = new WeakMap<ExportGalaxy, { seed: number; sky: Sky }>();

function draw(ctx: CanvasRenderingContext2D, sky: Sky) {
  const image = ctx.createImageData(SKY_WIDTH, SKY_HEIGHT);
  image.data.set(sky.glow);
  ctx.putImageData(image, 0, 0);

  for (const star of sky.stars) {
    const brightness = Math.min(1, Math.max(0.05, (6.5 - star.mag) / 8));
    const warmth = Math.min(1.6, Math.max(-0.3, star.bv));
    const r = 200 + 55 * warmth;
    const g = 215 - 40 * warmth;
    const b = 245 - 120 * warmth;
    ctx.fillStyle = `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${brightness})`;
    const size = star.mag < 2 ? 1.6 : star.mag < 4 ? 1.15 : 0.85;
    ctx.beginPath();
    ctx.arc(star.x, star.y, size, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * The whole sky from this world, drawn in galactic coordinates and marked at the one place a
 * chronicler can point at: the nucleus. It is not a view from a horizon, and it is not marked as
 * one — a horizon would need a settlement, a latitude and an hour, and the export has none of
 * them. What the band does over a night is said next to the orientation instead.
 */
export function NightSky({ galaxy, seed }: { galaxy: ExportGalaxy; seed: number }) {
  const { language } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, SKY_WIDTH, SKY_HEIGHT);

    const show = (sky: Sky) => {
      known.set(galaxy, { seed, sky });
      draw(ctx, sky);
    };
    const already = known.get(galaxy);
    if (already?.seed === seed) return show(already.sky);

    const worker = new Worker(new URL('./nightSkyWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Sky>) => {
      worker.terminate();
      show(data);
    };
    worker.onerror = () => {
      worker.terminate();
      show(renderNightSky(galaxy, seed));
    };
    worker.postMessage({ galaxy, seed });
    return () => worker.terminate();
  }, [galaxy, seed]);

  return (
    <div>
      <div className="relative overflow-hidden rounded-md border border-[var(--rule)]">
        <canvas
          ref={canvasRef}
          width={SKY_WIDTH}
          height={SKY_HEIGHT}
          className="block h-auto w-full bg-[#070b14]"
          role="img"
          aria-label={translateIn(language, 'inline', "Night sky from this world in galactic coordinates")}
        />
        <div className="pointer-events-none absolute inset-0">
          <span className="absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[rgba(255,240,214,0.75)]" />
          <span className="absolute left-1/2 top-1/2 h-px w-14 translate-y-[-0.5px] bg-[rgba(255,240,214,0.5)]" />
          <div className="absolute left-[calc(50%+3.75rem)] top-1/2 -translate-y-1/2 rounded bg-[rgba(4,6,12,0.62)] px-2 py-1">
            <div className="he-label text-[rgba(255,240,214,0.95)]">{translateIn(language, 'inline', "Galactic centre")}</div>
          </div>
        </div>
      </div>
      <p className="mt-2 text-xs text-[var(--ink-faint)]">
        {nightSkyCaption(language, skyCaption(galaxy))}
      </p>
    </div>
  );
}

/** Translate only known captions; preserve any custom or newer source wording. */
function nightSkyCaption(language: string, caption: string): string {
  return translateIn(language, 'skyCaptions', caption);
}

