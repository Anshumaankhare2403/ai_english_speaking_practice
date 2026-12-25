import { useEffect, useRef } from 'react';

interface WaveformVisualizerProps {
  analyser: AnalyserNode | null;
  active: boolean;
  accent?: 'sky' | 'emerald';
}

export function WaveformVisualizer({
  analyser,
  active,
  accent = 'sky',
}: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const dataArray = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

    const render = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const barCount = 36;
      const gap = 4;
      const barWidth = (width - gap * (barCount - 1)) / barCount;

      if (active && analyser && dataArray) {
        analyser.getByteFrequencyData(dataArray);
      }

      for (let i = 0; i < barCount; i += 1) {
        let ratio = 0.08;
        if (active && dataArray) {
          const binIdx = Math.min(dataArray.length - 1, Math.floor((i / barCount) * (dataArray.length * 0.65)));
          ratio = Math.max(0.1, dataArray[binIdx] / 255);
        } else if (active) {
          ratio = 0.25 + 0.15 * Math.sin(Date.now() / 160 + i * 0.5);
        }

        const barHeight = Math.max(4, ratio * (height - 8));
        const x = i * (barWidth + gap);
        const y = (height - barHeight) / 2;

        const grad = ctx.createLinearGradient(0, y, 0, y + barHeight);
        if (accent === 'emerald') {
          grad.addColorStop(0, '#34d399');
          grad.addColorStop(1, '#38bdf8');
        } else {
          grad.addColorStop(0, '#38bdf8');
          grad.addColorStop(1, '#818cf8');
        }

        ctx.fillStyle = active ? grad : 'rgba(148, 163, 184, 0.28)';
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 4);
        ctx.fill();
      }

      if (active) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [analyser, active, accent]);

  return (
    <canvas
      ref={canvasRef}
      width={360}
      height={56}
      className="h-14 w-full max-w-sm"
      aria-label="Live audio waveform"
    />
  );
}
