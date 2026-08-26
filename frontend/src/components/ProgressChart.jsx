import { useEffect, useMemo, useRef } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Filler,
  Tooltip,
  Legend,
);

const BLUE = '#2f6bff';
const GREEN = '#22a06b';
const RED = '#ef4444';
const AMBER = '#f59e0b';
const MUTED = '#94a3b8';
const INK = '#0b1220';

const DOUGHNUT_COLORS = [GREEN, AMBER, RED];
const SERIES_COLORS = [BLUE, GREEN, AMBER, RED, MUTED];

/** Soft gradient fill under line charts */
const lineFillPlugin = {
  id: 'ilLineFill',
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea } = chart;
    if (!chartArea) return;
    chart.data.datasets.forEach((ds, i) => {
      if (chart.config.type !== 'line') return;
      const meta = chart.getDatasetMeta(i);
      if (!meta?.dataset) return;
      const color = Array.isArray(ds.borderColor) ? BLUE : ds.borderColor || BLUE;
      const g = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
      g.addColorStop(0, withAlpha(color, 0.32));
      g.addColorStop(0.55, withAlpha(color, 0.08));
      g.addColorStop(1, withAlpha(color, 0));
      ds.backgroundColor = g;
    });
  },
};

/** Center label for doughnut */
const doughnutCenterPlugin = {
  id: 'ilDoughnutCenter',
  afterDraw(chart) {
    if (chart.config.type !== 'doughnut') return;
    const { ctx, chartArea } = chart;
    if (!chartArea) return;
    const values = chart.data.datasets[0]?.data || [];
    const total = values.reduce((a, b) => a + Number(b || 0), 0);
    const cx = (chartArea.left + chartArea.right) / 2;
    const cy = (chartArea.top + chartArea.bottom) / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    ctx.font = '800 1.35rem system-ui, sans-serif';
    ctx.fillText(String(total), cx, cy - 8);
    ctx.fillStyle = '#64748b';
    ctx.font = '700 0.65rem system-ui, sans-serif';
    ctx.fillText('CONCEPTS', cx, cy + 12);
    ctx.restore();
  },
};

ChartJS.register(lineFillPlugin, doughnutCenterPlugin);

function withAlpha(hex, alpha) {
  if (typeof hex !== 'string' || !hex.startsWith('#')) {
    return `rgba(47, 107, 255, ${alpha})`;
  }
  const h = hex.replace('#', '');
  const full =
    h.length === 3
      ? h
          .split('')
          .map((c) => c + c)
          .join('')
      : h;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function buildChartData(chart, compact) {
  const type = chart?.type || 'bar';
  const labels = chart?.labels || [];
  const raw = chart?.datasets || [];

  if (type === 'doughnut') {
    return {
      labels,
      datasets: raw.map((ds) => ({
        label: ds.label,
        data: ds.data,
        backgroundColor: ds.backgroundColor || DOUGHNUT_COLORS,
        borderColor: '#fff',
        borderWidth: compact ? 3 : 4,
        hoverOffset: compact ? 6 : 10,
        spacing: 2,
      })),
    };
  }

  if (type === 'line') {
    return {
      labels,
      datasets: raw.map((ds, i) => {
        const color = SERIES_COLORS[i % SERIES_COLORS.length];
        return {
          label: ds.label,
          data: ds.data,
          borderColor: color,
          backgroundColor: withAlpha(color, 0.2),
          fill: true,
          tension: 0.42,
          pointRadius: compact ? 0 : 3.5,
          pointHoverRadius: compact ? 4 : 6,
          pointBackgroundColor: '#fff',
          pointBorderColor: color,
          pointBorderWidth: 2,
          borderWidth: compact ? 2.5 : 3,
          spanGaps: true,
        };
      }),
    };
  }

  return {
    labels,
    datasets: raw.map((ds, i) => {
      const isIncorrect = ds.label?.toLowerCase().includes('incorrect');
      const isCorrect = ds.label?.toLowerCase().includes('correct');
      const color = isIncorrect
        ? RED
        : isCorrect
          ? GREEN
          : SERIES_COLORS[i % SERIES_COLORS.length];

      if (Array.isArray(ds.backgroundColor)) {
        return {
          label: ds.label,
          data: ds.data,
          backgroundColor: ds.backgroundColor,
          borderRadius: compact ? 8 : 10,
          borderSkipped: false,
          maxBarThickness: compact ? 22 : 36,
        };
      }

      return {
        label: ds.label,
        data: ds.data,
        backgroundColor: (ctx) => {
          const { chart: c, chartArea } = ctx;
          if (!chartArea) return withAlpha(color, 0.9);
          const g = c.ctx.createLinearGradient(0, chartArea.bottom, 0, chartArea.top);
          g.addColorStop(0, withAlpha(color, 0.55));
          g.addColorStop(1, withAlpha(color, 0.95));
          return g;
        },
        borderRadius: compact ? 8 : 10,
        borderSkipped: false,
        maxBarThickness: compact ? 22 : 36,
        stack: type === 'stackedBar' ? 'stack' : undefined,
      };
    }),
  };
}

function buildOptions(chart, compact, visual) {
  const type = chart?.type || 'bar';
  const stacked = type === 'stackedBar';
  const isDoughnut = type === 'doughnut';

  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: compact ? 420 : 700,
      easing: 'easeOutQuart',
    },
    interaction: { mode: 'index', intersect: false },
    layout: {
      padding: compact
        ? { top: 4, right: 4, bottom: 0, left: 0 }
        : { top: 8, right: 12, bottom: 4, left: 4 },
    },
    plugins: {
      legend: {
        display:
          visual === 'full' &&
          (isDoughnut || (chart?.datasets?.length || 0) > 1),
        position: isDoughnut ? 'right' : 'top',
        align: 'end',
        labels: {
          boxWidth: 10,
          boxHeight: 10,
          usePointStyle: true,
          pointStyle: 'circle',
          font: { size: 12, weight: '650' },
          color: '#475569',
          padding: 16,
        },
      },
      tooltip: {
        backgroundColor: 'rgba(15, 27, 61, 0.94)',
        titleFont: { size: 13, weight: '700' },
        bodyFont: { size: 12 },
        padding: 12,
        cornerRadius: 10,
        displayColors: true,
        caretSize: 6,
      },
      ilDoughnutCenter: { enabled: isDoughnut },
    },
    scales: isDoughnut
      ? {}
      : {
          x: {
            stacked,
            grid: { display: false },
            ticks: {
              display: visual === 'full',
              color: '#94a3b8',
              font: { size: compact ? 9 : 12, weight: '600' },
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: compact ? 5 : 12,
            },
            border: { display: false },
          },
          y: {
            stacked,
            beginAtZero: true,
            grace: compact ? '2%' : '8%',
            grid: {
              color: 'rgba(15, 40, 100, 0.07)',
              drawTicks: false,
            },
            ticks: {
              display: visual === 'full',
              color: '#94a3b8',
              font: { size: compact ? 9 : 12, weight: '600' },
              maxTicksLimit: compact ? 3 : 7,
              padding: 4,
            },
            border: { display: false },
          },
        },
    cutout: isDoughnut ? (compact ? '68%' : '66%') : undefined,
  };
}

/**
 * Renders one API chart object (line | bar | stackedBar | doughnut).
 * visual: 'compact' | 'full'
 */
export default function ProgressChart({ chart, compact = false, visual }) {
  const mode = visual || (compact ? 'compact' : 'full');
  const chartRef = useRef(null);
  const data = useMemo(
    () => buildChartData(chart, mode === 'compact'),
    [chart, mode],
  );
  const options = useMemo(
    () => buildOptions(chart, mode === 'compact', mode),
    [chart, mode],
  );
  const type = chart?.type || 'bar';

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        chartRef.current?.resize();
      } catch {
        /* chart may unmount mid-frame */
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [chart, mode]);

  if (!chart) return null;

  const shared = { ref: chartRef, data, options };

  let chartEl = null;
  if (type === 'line') {
    chartEl = <Line {...shared} />;
  } else if (type === 'doughnut') {
    chartEl = <Doughnut {...shared} />;
  } else {
    chartEl = <Bar {...shared} />;
  }

  return (
    <div className={`progress-chart-wrap${mode === 'compact' ? ' is-compact' : ''}`}>
      {chartEl}
    </div>
  );
}
