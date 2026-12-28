import { useEffect, useRef, useState } from 'react';
import Chart, { type ChartConfiguration, type ChartType } from 'chart.js/auto';

// Configure global enterprise typography defaults once
Chart.defaults.font.family = '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
Chart.defaults.color = '#475569';
Chart.defaults.plugins.tooltip.backgroundColor = '#0f172a';
Chart.defaults.plugins.tooltip.titleColor = '#f8fafc';
Chart.defaults.plugins.tooltip.bodyColor = '#e2e8f0';
Chart.defaults.plugins.tooltip.borderColor = '#334155';
Chart.defaults.plugins.tooltip.borderWidth = 1;
Chart.defaults.plugins.tooltip.padding = 10;
Chart.defaults.plugins.tooltip.cornerRadius = 6;
Chart.defaults.plugins.tooltip.displayColors = true;

function applyThemeToConfig(config: ChartConfiguration, isDark: boolean): ChartConfiguration {
  const textColor = isDark ? '#cbd5e1' : '#475569';
  const gridColor = isDark ? '#24344d' : '#e2e8f0';

  const clonedOptions = {
    ...(config.options ?? {}),
    plugins: {
      ...(config.options?.plugins ?? {}),
      legend: {
        ...(config.options?.plugins?.legend ?? {}),
        labels: {
          ...(config.options?.plugins?.legend?.labels ?? {}),
          color: textColor,
        },
      },
    },
  };

  if (config.options?.scales) {
    const nextScales: Record<string, unknown> = {};
    for (const [axis, scaleCfg] of Object.entries(config.options.scales)) {
      if (!scaleCfg || typeof scaleCfg !== 'object') {
        nextScales[axis] = scaleCfg;
        continue;
      }
      const typed = scaleCfg as Record<string, unknown>;
      const prevGrid = (typed.grid as Record<string, unknown> | undefined) ?? {};
      const prevTicks = (typed.ticks as Record<string, unknown> | undefined) ?? {};
      nextScales[axis] = {
        ...typed,
        ticks: { ...prevTicks, color: textColor },
        grid:
          prevGrid.display === false
            ? prevGrid
            : { ...prevGrid, color: gridColor },
      };
    }
    clonedOptions.scales = nextScales as ChartConfiguration['options'] extends { scales?: infer S } ? S : never;
  }

  let nextData = config.data;
  if (config.type === 'doughnut' && config.data?.datasets) {
    nextData = {
      ...config.data,
      datasets: config.data.datasets.map((ds) => ({
        ...ds,
        borderColor: isDark ? '#111c30' : '#ffffff',
      })),
    };
  }

  return {
    ...config,
    data: nextData,
    options: clonedOptions,
  } as ChartConfiguration;
}

interface ChartCanvasProps<T extends ChartType> {
  config: ChartConfiguration<T>;
  heightClass?: string;
  ariaLabel: string;
  testId?: string;
}

export function ChartCanvas<T extends ChartType>({
  config,
  heightClass = 'h-64',
  ariaLabel,
  testId,
}: ChartCanvasProps<T>) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
  );

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const themedConfig = applyThemeToConfig(config as ChartConfiguration, isDark);
    chartRef.current = new Chart(ctx, themedConfig);

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [config, isDark]);

  return (
    <div className={`relative w-full ${heightClass}`} data-testid={testId}>
      <canvas ref={canvasRef} role="img" aria-label={ariaLabel} />
    </div>
  );
}

interface ChartPanelProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  empty?: boolean;
  emptyMessage?: string;
}

export function ChartPanel({
  title,
  subtitle,
  action,
  children,
  empty = false,
  emptyMessage = 'No data available for the selected period.',
}: ChartPanelProps) {
  return (
    <section className="exec-surface p-5 print-break-inside-avoid">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {subtitle ? (
            <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {empty ? (
        <div className="flex h-60 items-center justify-center rounded-md bg-slate-50 px-4 text-center text-xs text-slate-500">
          {emptyMessage}
        </div>
      ) : (
        children
      )}
    </section>
  );
}
