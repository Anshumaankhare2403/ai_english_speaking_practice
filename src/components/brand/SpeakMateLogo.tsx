import { cn } from '@/lib/utils';

interface SpeakMateLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

function generateDomeStippleDots() {
  const generated: Array<{ x: number; y: number; r: number; opacity: number }> = [];
  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const cx = 60;
  const cy = 72;
  const radius = 50;

  for (let i = 0; i < 420; i += 1) {
    const angle = rand() * Math.PI;
    const radialBias = Math.pow(rand(), 0.45);
    const dist = radius * (0.48 + 0.51 * radialBias);
    const x = cx + Math.cos(angle) * dist;
    const y = cy - Math.sin(angle) * dist;

    const nx = (x - (cx - radius)) / (radius * 2);
    const ny = (cy - y) / radius;
    const dissolveFactor = nx * 0.6 + ny * 0.55;
    if (dissolveFactor > 0.42 || dist > radius * 0.84) {
      generated.push({
        x: Number(x.toFixed(2)),
        y: Number(y.toFixed(2)),
        r: Number((0.65 + rand() * 1.15).toFixed(2)),
        opacity: Number((0.55 + rand() * 0.45).toFixed(2)),
      });
    }
  }
  return generated;
}

const DOME_STIPPLE_DOTS = generateDomeStippleDots();

/**
 * Deterministic stippled halftone rising-dome mark inspired by editorial print typography.
 */
export function SpeakMateDomeMark({
  className,
  sizePx = 40,
}: {
  className?: string;
  sizePx?: number;
}) {
  return (
    <svg
      width={sizePx}
      height={Math.round(sizePx * 0.72)}
      viewBox="0 0 120 82"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      <defs>
        <clipPath id="speakmate-dome-clip">
          <path d="M10 72 A50 50 0 0 1 110 72 Z" />
        </clipPath>
        <mask id="speakmate-stipple-mask">
          <rect x="0" y="0" width="120" height="82" fill="black" />
          <path
            d="M10 72 C14 40 34 26 56 26 C74 26 84 44 92 72 Z"
            fill="white"
          />
          {DOME_STIPPLE_DOTS.map((d, idx) => (
            <circle
              key={idx}
              cx={d.x}
              cy={d.y}
              r={d.r}
              fill="white"
              fillOpacity={d.opacity}
            />
          ))}
        </mask>
      </defs>

      <rect
        x="8"
        y="16"
        width="104"
        height="58"
        fill="currentColor"
        clipPath="url(#speakmate-dome-clip)"
        mask="url(#speakmate-stipple-mask)"
      />
    </svg>
  );
}

export function SpeakMateLogo({
  size = 'md',
  showWordmark = true,
  subtitle = 'ENGLISH™',
  className,
}: SpeakMateLogoProps) {
  const domePx = size === 'sm' ? 34 : size === 'lg' ? 68 : 42;

  return (
    <div className={cn('flex items-center gap-3 text-[var(--text-primary)]', className)}>
      <div className="flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] px-2 py-1.5">
        <SpeakMateDomeMark sizePx={domePx} />
      </div>
      {showWordmark && (
        <div className="min-w-0 leading-none">
          <div className="flex items-start gap-1">
            <span
              className={cn(
                'font-black uppercase tracking-[0.14em] text-[var(--text-primary)]',
                size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-lg' : 'text-[13px]'
              )}
            >
              SPEAKMATE
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--text-muted)]">
            <span>{subtitle}</span>
          </div>
        </div>
      )}
    </div>
  );
}
