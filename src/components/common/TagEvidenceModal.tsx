import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Brain,
  Database,
  MessageSquareQuote,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CHANNEL_META, type CustomerConversation, type CustomerTag } from '@/types';
import { cn, formatShortDateTime } from '@/lib/utils';

interface TagEvidenceModalProps {
  customer: CustomerConversation | null;
  tag: CustomerTag | null;
  onClose: () => void;
}

export function TagEvidenceModal({ customer, tag, onClose }: TagEvidenceModalProps) {
  const navigate = useNavigate();

  if (!customer || !tag) return null;

  const ev = tag.evidence;
  const chMeta = CHANNEL_META[ev?.channel ?? customer.channel];

  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => e.stopPropagation()}
          className="ws-card w-full max-w-lg overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <div className="ws-border flex items-center justify-between border-b px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Tag className="size-4.5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold">标签分析溯源</h3>
                  <span className={cn('rounded-full border px-2.5 py-0.5 text-xs font-bold', tag.tone)}>
                    #{tag.label}
                  </span>
                </div>
                <p className="ws-muted mt-0.5 text-[11px]">
                  客户：{customer.name} · {tag.source === 'ai' ? 'AI 自动分析提取' : '人工销售手动标注'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ws-muted rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-white/10"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="space-y-4 p-5 text-xs">
            {ev ? (
              <>
                {/* Source Quote */}
                <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-3.5 dark:border-amber-500/30 dark:bg-amber-500/10">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
                      <MessageSquareQuote className="size-3.5" />
                      客户对话原话依据
                    </span>
                    <span className="ws-muted font-mono text-[10px]">
                      {chMeta.label} · {formatShortDateTime(ev.timestamp)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold leading-6 text-slate-900 dark:text-white">
                    “{ev.quote}”
                  </p>
                </div>

                {/* AI Reasoning */}
                <div className="ws-card-2 p-3.5">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400">
                      <Brain className="size-3.5" />
                      AI 语义推理逻辑
                    </span>
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      置信度 {ev.confidence}%
                    </span>
                  </div>
                  <p className="leading-5 text-slate-700 dark:text-slate-200">{ev.reasoning}</p>
                </div>

                {/* Related Vector Memory */}
                {ev.memorySnippet && (
                  <div className="rounded-2xl border border-violet-200/80 bg-violet-50/60 p-3.5 dark:border-violet-500/30 dark:bg-violet-500/10">
                    <div className="mb-1 flex items-center gap-1.5 font-bold text-violet-700 dark:text-violet-300">
                      <Database className="size-3.5" />
                      交叉印证的向量长期记忆
                    </div>
                    <p className="leading-5 text-violet-950/90 dark:text-violet-100">{ev.memorySnippet}</p>
                  </div>
                )}
              </>
            ) : (
              <div className="ws-card-2 p-4 text-center">
                <Sparkles className="mx-auto size-6 text-slate-400" />
                <p className="mt-2 font-semibold">该标签为人工销售手动补充</p>
                <p className="ws-muted mt-1 text-[11px]">
                  暂无单句原话引用，可在 SCRM 中点击「重新 AI 分析聊天记录」补充自动分析依据。
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button type="button" onClick={onClose} className="ws-btn text-xs">
                关闭
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(`/app/scrm?c=${customer.id}`);
                }}
                className="ws-btn ws-btn-emerald text-xs"
              >
                <span>定位到 SCRM 原对话</span>
                <ArrowUpRight className="size-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
}
