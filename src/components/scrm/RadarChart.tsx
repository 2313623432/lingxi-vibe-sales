import type { RadarMetrics } from '@/types';

const AXES: { key: keyof RadarMetrics; label: string }[] = [
  { key: 'intent', label: '购买意向' },
  { key: 'trust', label: '信任度' },
  { key: 'urgency', label: '紧迫度' },
  { key: 'budgetFit', label: '预算匹配' },
  { key: 'engagement', label: '活跃度' },
];

export function RadarChart({ metrics }: { metrics: RadarMetrics }) {
  const cx = 110;
  const cy = 96;
  const radius = 64;

  const pt = (idx: number, ratio: number) => {
    const angle = (Math.PI * 2 * idx) / AXES.length - Math.PI / 2;
    return [cx + Math.cos(angle) * radius * ratio, cy + Math.sin(angle) * radius * ratio] as const;
  };

  const dataPoints = AXES.map((a, i) => pt(i, Math.max(0.1, (metrics[a.key] ?? 0) / 100)));
  const poly = dataPoints.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  return (
    <svg viewBox="0 0 220 192" className="mx-auto h-44 w-full max-w-[220px]">
      {[0.33, 0.66, 1].map((lvl) => {
        const pts = AXES.map((_, i) => pt(i, lvl).join(',')).join(' ');
        return (
          <polygon
            key={lvl}
            points={pts}
            fill="none"
            stroke="currentColor"
            className="text-slate-200 dark:text-white/10"
            strokeWidth="1"
          />
        );
      })}

      {AXES.map((axis, i) => {
        const [x, y] = pt(i, 1);
        const [lx, ly] = pt(i, 1.24);
        return (
          <g key={axis.key}>
            <line
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              stroke="currentColor"
              className="text-slate-200 dark:text-white/10"
              strokeWidth="1"
            />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-slate-500 text-[10px] font-medium dark:fill-slate-400"
            >
              {axis.label}
            </text>
          </g>
        );
      })}

      <polygon
        points={poly}
        fill="rgba(16, 185, 129, 0.22)"
        stroke="#10b981"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {dataPoints.map(([x, y], idx) => (
        <circle key={AXES[idx].key} cx={x} cy={y} r="3.2" fill="#10b981" stroke="#fff" strokeWidth="1.2" />
      ))}
    </svg>
  );
}
