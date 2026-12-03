import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  Bell,
  Bot,
  Brain,
  CheckCircle2,
  Clock,
  Database,
  Flag,
  GitBranch,
  Handshake,
  Loader2,
  MessageSquare,
  ShieldAlert,
  Smile,
  Tags,
} from 'lucide-react';
import type { SopFlowNode, SopNodeType } from '@/types';
import { NODE_META } from '@/data/sopTemplates';
import { useAppStore } from '@/store/AppStoreContext';
import { cn } from '@/lib/utils';

const NODE_ICONS: Record<SopNodeType, typeof MessageSquare> = {
  start: MessageSquare,
  schedule: Clock,
  vector_recall: Database,
  intent: Brain,
  condition: GitBranch,
  llm: Bot,
  retention: ShieldAlert,
  sticker: Smile,
  memory_write: Tags,
  followup: Bell,
  handoff: Handshake,
  end: Flag,
};

function WorkflowCustomNodeComponent({ data, selected }: NodeProps<SopFlowNode>) {
  const { emotions } = useAppStore();
  const meta = NODE_META[data.type];
  const Icon = NODE_ICONS[data.type];
  const cfg = data.config ?? {};
  const runState = data.runState ?? 'idle';

  const branches: { id: string; label: string; expr: string }[] =
    data.type === 'condition' && Array.isArray(cfg.branches) ? cfg.branches : [];

  const emotionName =
    data.type === 'sticker'
      ? emotions.find((e) => e.id === cfg.emotionId)?.name ?? '未选情绪'
      : '';

  return (
    <div
      className={cn(
        'relative w-[264px] rounded-2xl border bg-white text-slate-900 shadow-sm transition-all dark:bg-[#141928] dark:text-slate-100',
        selected
          ? 'border-emerald-500 ring-2 ring-emerald-500/25 shadow-md'
          : 'border-slate-200/90 hover:border-slate-300 dark:border-white/10 dark:hover:border-white/25',
        runState === 'running' &&
          'border-indigo-500 ring-4 ring-indigo-500/25 shadow-[0_0_24px_rgba(99,102,241,0.35)]',
        runState === 'done' && 'border-emerald-500 ring-2 ring-emerald-500/20',
        runState === 'skipped' && 'opacity-45',
      )}
    >
      {/* Left target handle */}
      {data.type !== 'start' && (
        <Handle
          type="target"
          position={Position.Left}
          className="!-left-[6px] !size-3 !border-2 !border-white !bg-slate-400 dark:!border-[#141928]"
        />
      )}

      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 dark:border-white/5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex size-7 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
            style={{ backgroundColor: meta.color }}
          >
            <Icon className="size-3.5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold leading-tight">{data.title}</div>
            <div className="truncate font-mono text-[10px] text-slate-400">{meta.label}</div>
          </div>
        </div>

        {/* Run state indicator */}
        {runState === 'running' && <Loader2 className="size-4 shrink-0 animate-spin text-indigo-500" />}
        {runState === 'done' && (
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-3" />
            {data.runMs ?? 42}ms
          </span>
        )}
      </div>

      {/* Body summary */}
      <div className="space-y-1.5 px-3 py-2.5 text-[11px]">
        {data.description && (
          <p className="line-clamp-2 leading-4 text-slate-500 dark:text-slate-400">{data.description}</p>
        )}

        {/* Type-specific Dify-style pill badges */}
        {data.type === 'schedule' && (
          <div className="flex flex-wrap gap-1">
            <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300">
              定时 {cfg.cron ?? '08:30'} · {cfg.repeat === 'daily' ? '每天' : cfg.repeat === 'weekly' ? '每周' : '单次'}
            </span>
          </div>
        )}

        {data.type === 'vector_recall' && (
          <div className="flex flex-wrap gap-1">
            <span className="rounded-md bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-700 dark:text-violet-300">
              TopK {cfg.topK ?? 3} · ≥{cfg.threshold ?? 0.72}
            </span>
            {Array.isArray(cfg.fields) &&
              cfg.fields.slice(0, 2).map((f: string) => (
                <span key={f} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-white/10 dark:text-slate-300">
                  {f}
                </span>
              ))}
          </div>
        )}

        {data.type === 'intent' && Array.isArray(cfg.intents) && (
          <div className="flex flex-wrap gap-1">
            {cfg.intents.slice(0, 4).map((it: string) => (
              <span key={it} className="rounded-md bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300">
                {it}
              </span>
            ))}
          </div>
        )}

        {data.type === 'retention' && (
          <div className="flex flex-wrap gap-1">
            <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
              固定 {cfg.attempts ?? 3} 轮挽留
            </span>
            {cfg.coupon && (
              <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                {cfg.coupon}
              </span>
            )}
          </div>
        )}

        {data.type === 'sticker' && (
          <div className="flex flex-wrap gap-1">
            <span className="rounded-md bg-pink-500/15 px-2 py-0.5 text-[10px] font-bold text-pink-700 dark:text-pink-300">
              情绪：{emotionName}
            </span>
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] dark:bg-white/10">
              概率 {cfg.probability ?? 80}%
            </span>
          </div>
        )}

        {data.type === 'llm' && (
          <div className="flex flex-wrap gap-1">
            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
              {cfg.model ?? 'qwen-plus'}
            </span>
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] dark:bg-white/10">
              T={cfg.temperature ?? 0.7}
            </span>
          </div>
        )}

        {data.type === 'memory_write' && Array.isArray(cfg.fields) && (
          <div className="flex flex-wrap gap-1">
            {cfg.fields.slice(0, 3).map((f: string) => (
              <span key={f} className="rounded-md bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-medium text-teal-700 dark:text-teal-300">
                +{f}
              </span>
            ))}
          </div>
        )}

        {data.type === 'handoff' && (
          <span className="inline-block rounded-md bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-300">
            交接对象：{cfg.target ?? '销售主管'}
          </span>
        )}

        {data.type === 'followup' && (
          <span className="inline-block rounded-md bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold text-orange-700 dark:text-orange-300">
            延迟：{cfg.delay ?? '次日 09:00'}
          </span>
        )}

        {/* Condition branches with aligned per-branch source handles */}
        {data.type === 'condition' && (
          <div className="mt-1 space-y-1.5 pt-1">
            {branches.map((b) => (
              <div
                key={b.id}
                className="relative flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10px] dark:border-white/10 dark:bg-white/5"
              >
                <span className="font-bold uppercase text-indigo-600 dark:text-indigo-400">{b.id}</span>
                <span className="truncate pl-2 font-medium">{b.label}</span>
                <Handle
                  id={b.id}
                  type="source"
                  position={Position.Right}
                  className="!-right-[18px] !size-3 !border-2 !border-white !bg-indigo-500 dark:!border-[#141928]"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Standard right source handle */}
      {data.type !== 'end' && data.type !== 'condition' && (
        <Handle
          type="source"
          position={Position.Right}
          className="!-right-[6px] !size-3 !border-2 !border-white !bg-emerald-500 dark:!border-[#141928]"
        />
      )}
    </div>
  );
}

export const WorkflowCustomNode = memo(WorkflowCustomNodeComponent);
