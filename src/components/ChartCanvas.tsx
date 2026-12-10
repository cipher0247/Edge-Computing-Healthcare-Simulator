import { useEffect, useRef } from 'react';
import type { ChartInstance } from '../types/simulator';

export interface ReferenceLine {
  value: number;
  color: string;
  label?: string;
  dash?: number[];
}

export interface ChartDatasetInput {
  label: string;
  data: Array<number | null>;
  borderColor: string;
  backgroundColor?: string;
  fill?: boolean;
  tension?: number;
  borderWidth?: number;
  pointRadius?: number | number[];
  pointBackgroundColor?: string | string[];
  pointBorderColor?: string | string[];
  borderDash?: number[];
  spanGaps?: boolean;
}

interface ChartCanvasProps {
  labels: string[];
  datasets: ChartDatasetInput[];
  yMin?: number;
  yMax?: number;
  yUnit?: string;
  xLabel?: string;
  yLabel?: string;
  referenceLines?: ReferenceLine[];
  heightClass?: string;
  emptyMessage?: string;
}

export function ChartCanvas({
  labels,
  datasets,
  yMin,
  yMax,
  yUnit = '',
  xLabel,
  yLabel,
  referenceLines = [],
  heightClass = 'h-60',
  emptyMessage = 'Press Start to begin streaming virtual sensor telemetry.',
}: ChartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<ChartInstance | null>(null);
  const refLinesRef = useRef<ReferenceLine[]>(referenceLines);
  refLinesRef.current = referenceLines;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ChartCtor = window.Chart;
    if (!canvas || !ChartCtor) return;

    const referenceLinePlugin = {
      id: 'horizontalReferenceLines',
      afterDatasetsDraw(chart: {
        ctx: CanvasRenderingContext2D;
        chartArea: { left: number; right: number; top: number; bottom: number };
        scales: { y: { getPixelForValue: (v: number) => number } };
      }) {
        const lines = refLinesRef.current;
        if (!lines || lines.length === 0) return;

        const { ctx, chartArea, scales } = chart;
        if (!chartArea || !scales.y) return;

        ctx.save();
        for (const line of lines) {
          const yPixel = scales.y.getPixelForValue(line.value);
          if (yPixel < chartArea.top - 2 || yPixel > chartArea.bottom + 2) {
            continue;
          }
          ctx.beginPath();
          ctx.strokeStyle = line.color;
          ctx.lineWidth = 1.5;
          ctx.setLineDash(line.dash ?? [6, 4]);
          ctx.moveTo(chartArea.left, yPixel);
          ctx.lineTo(chartArea.right, yPixel);
          ctx.stroke();

          if (line.label) {
            ctx.setLineDash([]);
            ctx.font = '500 11px "IBM Plex Mono", monospace';
            const textWidth = ctx.measureText(line.label).width;
            const boxX = chartArea.right - textWidth - 12;
            const boxY = Math.max(chartArea.top + 4, yPixel - 19);

            ctx.fillStyle = 'rgba(8, 16, 30, 0.88)';
            ctx.fillRect(boxX - 4, boxY - 2, textWidth + 10, 16);

            ctx.fillStyle = line.color;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(line.label, boxX + 1, boxY);
          }
        }
        ctx.restore();
      },
    };

    const instance = new ChartCtor(canvas, {
      type: 'line',
      data: {
        labels: [],
        datasets: [],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            display: datasets.length > 1,
            position: 'top',
            align: 'end',
            labels: {
              color: '#94A3B8',
              boxWidth: 12,
              boxHeight: 2,
              padding: 14,
              font: {
                family: '"Plus Jakarta Sans", sans-serif',
                size: 12,
                weight: '500',
              },
            },
          },
          tooltip: {
            backgroundColor: '#0A1426',
            titleColor: '#E2E8F0',
            bodyColor: '#CBD5E1',
            borderColor: '#1E3250',
            borderWidth: 1,
            padding: 10,
            titleFont: {
              family: '"IBM Plex Mono", monospace',
              size: 11,
            },
            bodyFont: {
              family: '"IBM Plex Mono", monospace',
              size: 12,
            },
            callbacks: {
              label(context: {
                dataset: { label?: string };
                parsed: { y: number | null };
              }) {
                const name = context.dataset.label || '';
                const val = context.parsed.y;
                if (val === null || Number.isNaN(val)) return `${name}: —`;
                return `${name}: ${val.toFixed(1)}${yUnit ? ` ${yUnit}` : ''}`;
              },
            },
          },
        },
        scales: {
          x: {
            title: xLabel
              ? {
                  display: true,
                  text: xLabel,
                  color: '#64748B',
                  font: {
                    family: '"Plus Jakarta Sans", sans-serif',
                    size: 11,
                  },
                }
              : { display: false },
            grid: {
              color: 'rgba(148, 163, 184, 0.08)',
            },
            ticks: {
              color: '#64748B',
              maxTicksLimit: 8,
              font: {
                family: '"IBM Plex Mono", monospace',
                size: 11,
              },
            },
          },
          y: {
            min: yMin,
            max: yMax,
            title: yLabel
              ? {
                  display: true,
                  text: yLabel,
                  color: '#64748B',
                  font: {
                    family: '"Plus Jakarta Sans", sans-serif',
                    size: 11,
                  },
                }
              : { display: false },
            grid: {
              color: 'rgba(148, 163, 184, 0.1)',
            },
            ticks: {
              color: '#94A3B8',
              font: {
                family: '"IBM Plex Mono", monospace',
                size: 11,
              },
            },
          },
        },
      },
      plugins: [referenceLinePlugin],
    });

    chartRef.current = instance;

    return () => {
      instance.destroy();
      chartRef.current = null;
    };
    // Intentionally recreate chart only when static axis configuration changes
  }, [yMin, yMax, yUnit, xLabel, yLabel, datasets.length]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    chart.data.labels = labels;
    chart.data.datasets = datasets.map((ds) => ({
      label: ds.label,
      data: ds.data,
      borderColor: ds.borderColor,
      backgroundColor: ds.backgroundColor ?? 'transparent',
      fill: ds.fill ?? false,
      tension: ds.tension ?? 0.25,
      borderWidth: ds.borderWidth ?? 2,
      pointRadius: ds.pointRadius ?? 2,
      pointHoverRadius: 4,
      pointBackgroundColor: ds.pointBackgroundColor ?? ds.borderColor,
      pointBorderColor: ds.pointBorderColor ?? ds.borderColor,
      borderDash: ds.borderDash,
      spanGaps: ds.spanGaps ?? false,
    }));

    chart.update('none');
  }, [labels, datasets, referenceLines]);

  const hasData = labels.length > 0;

  return (
    <div className={`relative w-full ${heightClass}`}>
      <canvas ref={canvasRef} className="w-full h-full" />
      {!hasData && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p className="text-sm text-slate-400 bg-[#0A1426]/90 px-4 py-2 rounded-lg border border-slate-800/80">
            {emptyMessage}
          </p>
        </div>
      )}
    </div>
  );
}
