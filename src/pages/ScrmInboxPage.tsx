import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Brain,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Database,
  Loader2,
  Pin,
  Plus,
  Search,
  Send,
  Smile,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Wand2,
  Workflow,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  CHANNEL_META,
  MEMORY_CATEGORIES,
  SENTIMENT_META,
  STAGE_META,
  type AiTraceMeta,
  type ChannelType,
  type MemoryCategory,
  type SalesStage,
  type StickerItem,
  type TypingStage,
} from '@/types';
import { useAppStore } from '@/store/AppStoreContext';
import { rankAll } from '@/lib/vector';
import { polishText } from '@/lib/aiEngine';
import { cn, formatShortDateTime, formatTime } from '@/lib/utils';
import { RadarChart } from '@/components/scrm/RadarChart';
import { TagEvidenceModal } from '@/components/common/TagEvidenceModal';

const CHANNEL_FILTERS: { id: 'all' | ChannelType; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'wecom', label: '企微' },
  { id: 'wechat', label: '微信' },
  { id: 'xiaohongshu', label: '小红书' },
  { id: 'douyin', label: '抖音' },
  { id: 'feishu', label: '飞书' },
];

const TEST_SCENARIOS = [
  { label: '嫌贵拒绝测试', text: '课程太贵了，我再跟家里商量商量，先不报了吧', tone: 'rose' },
  { label: '考考长期记忆', text: '你还记得我之前跟你说过的孩子情况和偏好吗？', tone: 'violet' },
  { label: '高意向询单', text: '感觉挺合适的！怎么报名购买呀？有优惠链接吗？', tone: 'emerald' },
  { label: '要求转人工', text: '给我发一份正式报价单和合同，我想转人工跟负责人谈', tone: 'amber' },
];

const TYPING_STAGES: { key: Exclude<TypingStage, null>; label: string }[] = [
  { key: 'recalling', label: '检索向量记忆库…' },
  { key: 'sop_matching', label: '匹配 Vibe SOP 路径…' },
  { key: 'sticker', label: '匹配情绪表情包…' },
  { key: 'composing', label: '拟人分段打字中…' },
];

function AiTracePill({ trace }: { trace: AiTraceMeta }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-1.5 flex flex-col items-end">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50/90 px-2.5 py-0.5 text-[11px] font-medium text-violet-700 transition hover:bg-violet-100 cursor-pointer dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300"
      >
        <Brain className="size-3" />
        <span>
          向量召回 {trace.recalledMemories.length} 条 · SOP 追踪 · {trace.latencyMs}ms
        </span>
        {open ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-1.5 w-full max-w-md overflow-hidden rounded-2xl border border-violet-200/80 bg-white/95 p-3 text-left text-xs shadow-sm dark:border-violet-500/25 dark:bg-[#151a2e]"
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-violet-700 dark:text-violet-300">
              <span className="flex items-center gap-1">
                <Workflow className="size-3.5" />
                {trace.sopName}
              </span>
              <span className="font-mono text-[10px] opacity-80">{trace.latencyMs}ms</span>
            </div>

            {trace.matchedNodes.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1">
                {trace.matchedNodes.map((n, i) => (
                  <span key={`${n}-${i}`} className="inline-flex items-center gap-1">
                    <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                      {n}
                    </span>
                    {i < trace.matchedNodes.length - 1 && <span className="ws-muted text-[10px]">→</span>}
                  </span>
                ))}
              </div>
            )}

            {trace.recalledMemories.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                <div className="ws-muted text-[10px] font-semibold uppercase">命中长期向量记忆</div>
                {trace.recalledMemories.map((rm) => (
                  <div
                    key={rm.memoryId}
                    className="rounded-xl border border-slate-200/70 bg-slate-50/80 p-2 dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-violet-600 dark:text-violet-300">{rm.category}</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        余弦相似度 {rm.similarity.toFixed(2)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-4 opacity-90">{rm.content}</p>
                  </div>
                ))}
              </div>
            )}

            {trace.humanLikeStrategy && (
              <div className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] dark:bg-white/5">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">活人感策略：</span>
                {trace.humanLikeStrategy}
              </div>
            )}

            <div className="mt-2 flex flex-wrap gap-1.5">
              {trace.emotionTriggered && (
                <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                  触发情绪：{trace.emotionTriggered}
                </span>
              )}
              {trace.newTagsAdded?.map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300"
                >
                  +自动打标 #{t}
                </span>
              ))}
            </div>

            {trace.newMemoryExtracted && (
              <div className="mt-2 rounded-lg border border-teal-200/70 bg-teal-50/70 px-2.5 py-1.5 text-[11px] text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-200">
                <span className="font-semibold">新写入向量库：</span>
                {trace.newMemoryExtracted}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ScrmInboxPage() {
  const {
    conversations,
    memories,
    emotions,
    stickers,
    sops,
    typing,
    humanLike,
    sendHumanMessage,
    simulateCustomerMessage,
    reanalyzeCustomer,
    addManualMemory,
    togglePinMemory,
    deleteMemory,
    addCustomerTag,
    removeCustomerTag,
    toggleAiManaged,
    setConversationSop,
    markRead,
    spawnIncomingLead,
  } = useAppStore();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialConvId = searchParams.get('c') || conversations[0]?.id || '';
  const [selectedId, setSelectedId] = useState<string>(initialConvId);
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState<'all' | ChannelType>('all');
  const [stageFilter, setStageFilter] = useState<'all' | SalesStage>('all');

  // Composer state
  const [composerMode, setComposerMode] = useState<'customer' | 'human'>('customer');
  const [draft, setDraft] = useState('');
  const [stickerPopoverOpen, setStickerPopoverOpen] = useState(false);
  const [pickerEmoId, setPickerEmoId] = useState(emotions[0]?.id ?? '');
  const [pickedSticker, setPickedSticker] = useState<StickerItem | null>(null);

  // Right inspector state
  const [rightTab, setRightTab] = useState<'portrait' | 'memory'>('portrait');
  const [analyzing, setAnalyzing] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');
  const [inspectTag, setInspectTag] = useState<import('@/types').CustomerTag | null>(null);
  const [memoryQuery, setMemoryQuery] = useState('');
  const [newMemOpen, setNewMemOpen] = useState(false);
  const [newMemCat, setNewMemCat] = useState<MemoryCategory>('核心需求');
  const [newMemText, setNewMemText] = useState('');

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cParam = searchParams.get('c');
    if (cParam && conversations.some((c) => c.id === cParam)) {
      setSelectedId(cParam);
      markRead(cParam);
    }
  }, [searchParams, conversations, markRead]);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? conversations[0],
    [conversations, selectedId],
  );

  const activeTyping = activeConv ? typing[activeConv.id] : null;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv?.messages.length, activeTyping, activeConv?.id]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (channelFilter !== 'all' && c.channel !== channelFilter) return false;
      if (stageFilter !== 'all' && c.portrait.stage !== stageFilter) return false;
      if (!q) return true;
      const hay = `${c.name} ${c.accountName} ${c.tags.map((t) => t.label).join(' ')} ${c.messages[c.messages.length - 1]?.content ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [conversations, channelFilter, stageFilter, search]);

  const customerMemories = useMemo(() => {
    if (!activeConv) return [];
    const list = memories.filter((m) => m.customerId === activeConv.id);
    if (memoryQuery.trim()) {
      return rankAll(memoryQuery.trim(), list);
    }
    return [...list]
      .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((memory) => ({ memory, similarity: 0, keywords: [] as string[] }));
  }, [activeConv, memories, memoryQuery]);

  const totalCustomerRecalls = useMemo(
    () => customerMemories.reduce((sum, item) => sum + item.memory.recallCount, 0),
    [customerMemories],
  );

  const handleSelectConv = (id: string) => {
    setSelectedId(id);
    markRead(id);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('c', id);
      return next;
    });
  };

  const handleSend = async () => {
    if (!activeConv) return;
    if (composerMode === 'customer') {
      if (!draft.trim() || activeTyping) return;
      const text = draft.trim();
      setDraft('');
      await simulateCustomerMessage(activeConv.id, text);
    } else {
      if (!draft.trim() && !pickedSticker) return;
      sendHumanMessage(activeConv.id, draft, pickedSticker ?? undefined);
      setDraft('');
      setPickedSticker(null);
      setStickerPopoverOpen(false);
    }
  };

  const handleReanalyze = async () => {
    if (!activeConv || analyzing) return;
    setAnalyzing(true);
    const res = await reanalyzeCustomer(activeConv.id);
    setAnalyzing(false);
    toast.success('AI 聊天记录深度分析完成', {
      description: `已刷新画像评分，新增 ${res.tags} 个标签、${res.memories} 条向量记忆`,
    });
  };

  const score = activeConv?.portrait.intentScore ?? 0;
  const ringCircumference = 2 * Math.PI * 24;
  const ringOffset = ringCircumference * (1 - score / 100);
  const ringColor = score >= 75 ? '#10b981' : score >= 50 ? '#f59e0b' : '#6366f1';

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden">
      {/* ==================== LEFT: SESSION LIST ==================== */}
      <aside className="ws-border flex h-full w-[290px] shrink-0 flex-col border-r bg-white dark:bg-[#0e121f] lg:w-[310px]">
        <div className="ws-border space-y-2.5 border-b p-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold">多渠道消息聚合</h2>
            <button
              type="button"
              onClick={() => {
                const id = spawnIncomingLead();
                handleSelectConv(id);
                toast.success('新线索已进线，AI 销售正在自动接待…');
              }}
              className="ws-btn ws-btn-emerald px-2.5 py-1 text-[11px]"
            >
              <UserPlus className="size-3.5" />
              模拟进线
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="ws-muted pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索客户、标签或消息…"
              className="ws-input py-1.5 pl-8 text-xs"
            />
          </div>

          {/* Channel filter pills */}
          <div className="flex flex-wrap gap-1">
            {CHANNEL_FILTERS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => setChannelFilter(ch.id)}
                className={cn(
                  'rounded-lg px-2 py-1 text-[11px] font-medium transition cursor-pointer',
                  channelFilter === ch.id
                    ? 'bg-slate-900 text-white dark:bg-emerald-500 dark:text-slate-950'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10',
                )}
              >
                {ch.label}
              </button>
            ))}
          </div>

          {/* Stage select */}
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value as 'all' | SalesStage)}
            className="ws-input py-1 text-xs"
          >
            <option value="all">全部销售阶段 ({conversations.length})</option>
            {(Object.keys(STAGE_META) as SalesStage[]).map((st) => (
              <option key={st} value={st}>
                {STAGE_META[st].label}
              </option>
            ))}
          </select>
        </div>

        {/* Conversations scroll list */}
        <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-white/5">
          {filteredConversations.map((c) => {
            const active = c.id === activeConv?.id;
            const last = c.messages[c.messages.length - 1];
            const chMeta = CHANNEL_META[c.channel];
            const stMeta = STAGE_META[c.portrait.stage];
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelectConv(c.id)}
                className={cn(
                  'flex w-full items-start gap-2.5 p-3 text-left transition cursor-pointer',
                  active
                    ? 'bg-emerald-50/75 dark:bg-emerald-500/10'
                    : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]',
                )}
              >
                <div className="relative shrink-0">
                  <div
                    className="flex size-10 items-center justify-center rounded-xl text-sm font-bold text-white shadow-xs"
                    style={{ background: c.avatarGradient }}
                  >
                    {c.avatarText}
                  </div>
                  <span
                    className="absolute -bottom-1 -right-1 rounded-md border border-white px-1 py-0.2 text-[9px] font-bold text-white dark:border-[#0e121f]"
                    style={{ backgroundColor: chMeta.color }}
                  >
                    {chMeta.short}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-bold">{c.name}</span>
                    <span className="ws-muted shrink-0 text-[10px]">{formatTime(c.updatedAt)}</span>
                  </div>
                  <p className="ws-muted mt-0.5 truncate text-[11px]">
                    {last?.type === 'sticker' ? `[表情包] ${last.content}` : last?.content ?? '暂无消息'}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <span
                        className={cn(
                          'rounded-md border px-1.5 py-0.5 text-[10px] font-semibold',
                          stMeta.cls,
                        )}
                      >
                        {stMeta.label}
                      </span>
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                        意向 {c.portrait.intentScore}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        title={c.aiManaged ? 'AI 托管中' : '人工接管中'}
                        className={cn(
                          'size-2 rounded-full',
                          c.aiManaged ? 'bg-emerald-500' : 'bg-amber-500',
                        )}
                      />
                      {c.unreadCount > 0 && (
                        <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                          {c.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
          {filteredConversations.length === 0 && (
            <div className="ws-muted p-8 text-center text-xs">没有匹配的客户会话</div>
          )}
        </div>
      </aside>

      {/* ==================== CENTER: CHAT WORKSPACE ==================== */}
      {activeConv ? (
        <section className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#f6f5ef] dark:bg-[#090c15]">
          {/* Chat Header */}
          <div className="ws-border flex flex-wrap items-center justify-between gap-2 border-b bg-white px-4 py-2.5 dark:bg-[#101422]">
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className="flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                style={{ background: activeConv.avatarGradient }}
              >
                {activeConv.avatarText}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold">{activeConv.name}</span>
                  <span
                    className={cn(
                      'rounded-md border px-1.5 py-0.5 text-[10px] font-semibold',
                      CHANNEL_META[activeConv.channel].bg,
                    )}
                  >
                    {CHANNEL_META[activeConv.channel].label}
                  </span>
                </div>
                <p className="ws-muted truncate text-[11px]">接入账号：{activeConv.accountName}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Active SOP Switcher */}
              <div className="flex items-center gap-1.5">
                <Workflow className="size-3.5 text-indigo-500" />
                <select
                  value={activeConv.activeSopId}
                  onChange={(e) => {
                    setConversationSop(activeConv.id, e.target.value);
                    toast.success('已切换该会话的 Vibe SOP 工作流');
                  }}
                  className="ws-input max-w-[200px] py-1 text-xs"
                >
                  {sops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* AI / Human Segmented Toggle */}
              <div className="ws-border flex rounded-xl border bg-slate-100 p-0.5 text-xs dark:bg-white/5">
                <button
                  type="button"
                  onClick={() => !activeConv.aiManaged && toggleAiManaged(activeConv.id)}
                  className={cn(
                    'flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer',
                    activeConv.aiManaged
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : 'ws-muted hover:text-slate-900 dark:hover:text-white',
                  )}
                >
                  <Bot className="size-3.5" />
                  AI 托管
                </button>
                <button
                  type="button"
                  onClick={() => activeConv.aiManaged && toggleAiManaged(activeConv.id)}
                  className={cn(
                    'flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer',
                    !activeConv.aiManaged
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'ws-muted hover:text-slate-900 dark:hover:text-white',
                  )}
                >
                  <UserCheck className="size-3.5" />
                  人工接管
                </button>
              </div>
            </div>
          </div>

          {/* 1-Click Scenario Test Strip */}
          <div className="ws-border flex flex-wrap items-center gap-1.5 border-b bg-white/70 px-4 py-2 text-[11px] dark:bg-[#0d111e]/80">
            <span className="ws-muted flex items-center gap-1 font-semibold">
              <Sparkles className="size-3.5 text-emerald-500" />
              一键模拟客户发消息：
            </span>
            {TEST_SCENARIOS.map((sc) => (
              <button
                key={sc.label}
                type="button"
                disabled={!!activeTyping}
                onClick={() => {
                  if (!activeConv.aiManaged) {
                    toggleAiManaged(activeConv.id);
                    toast.info('已自动开启 AI 托管以演示活人感回复');
                  }
                  void simulateCustomerMessage(activeConv.id, sc.text);
                }}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 transition hover:border-emerald-400 hover:text-emerald-700 disabled:opacity-50 cursor-pointer dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:border-emerald-400"
              >
                {sc.label}
              </button>
            ))}
          </div>

          {/* Message Stream */}
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
            {activeConv.messages.map((m) => {
              if (m.sender === 'system') {
                return (
                  <div key={m.id} className="flex flex-col items-center gap-1 py-1">
                    {m.aiTrace && <AiTracePill trace={m.aiTrace} />}
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
                      {m.content}
                    </span>
                  </div>
                );
              }

              const isCust = m.sender === 'customer';
              const isAi = m.sender === 'ai';

              return (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn('flex flex-col', isCust ? 'items-start' : 'items-end')}
                >
                  {isAi && m.aiTrace && <AiTracePill trace={m.aiTrace} />}

                  <div className={cn('flex max-w-[80%] items-end gap-2', !isCust && 'flex-row-reverse')}>
                    <div
                      className={cn(
                        'flex size-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold text-white',
                        isCust ? '' : isAi ? 'bg-gradient-to-br from-emerald-500 to-indigo-600' : 'bg-slate-800',
                      )}
                      style={isCust ? { background: activeConv.avatarGradient } : undefined}
                    >
                      {isCust ? activeConv.avatarText : isAi ? 'AI' : '人'}
                    </div>

                    <div className={cn('flex flex-col', isCust ? 'items-start' : 'items-end')}>
                      {m.type === 'sticker' && m.stickerUrl ? (
                        <div className="ws-card overflow-hidden p-2 text-center shadow-sm">
                          <img
                            src={m.stickerUrl}
                            alt={m.stickerLabel ?? m.content}
                            className="size-32 rounded-xl object-contain"
                          />
                          <div className="mt-1 flex items-center justify-center gap-1 text-[10px]">
                            <span className="rounded-full bg-rose-500/15 px-2 py-0.5 font-semibold text-rose-600 dark:text-rose-300">
                              情绪：{m.stickerEmotion ?? '表情包'}
                            </span>
                          </div>
                        </div>
                      ) : m.type === 'card' ? (
                        <div className="ws-card flex items-center gap-2.5 border-emerald-300/60 bg-emerald-50/70 px-3.5 py-2.5 dark:bg-emerald-500/15">
                          <CreditCard className="size-5 text-emerald-600 dark:text-emerald-400" />
                          <div className="text-xs">
                            <div className="font-bold text-emerald-800 dark:text-emerald-200">{m.content}</div>
                            <div className="ws-muted text-[10px]">合规私域承接卡片 · 点击一键领取</div>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={cn(
                            'rounded-2xl px-3.5 py-2.5 text-sm leading-6 shadow-xs',
                            isCust
                              ? 'ws-card rounded-tl-sm'
                              : isAi
                              ? 'rounded-tr-sm bg-gradient-to-br from-emerald-600 to-teal-600 text-white'
                              : 'rounded-tr-sm bg-slate-900 text-white dark:bg-indigo-600',
                          )}
                        >
                          {m.content}
                        </div>
                      )}
                      <span className="ws-muted mt-1 text-[10px]">
                        {isCust ? activeConv.name : isAi ? '灵犀 AI 销售' : '人工销售'} · {formatTime(m.timestamp)}
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            })}

            {/* Multi-stage live AI thinking indicator */}
            {activeTyping && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex justify-end"
              >
                <div className="ws-card max-w-md border-emerald-300/60 p-3 dark:border-emerald-500/30">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>{TYPING_STAGES.find((s) => s.key === activeTyping)?.label}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    {TYPING_STAGES.map((st, idx) => {
                      const currIdx = TYPING_STAGES.findIndex((x) => x.key === activeTyping);
                      const done = idx < currIdx;
                      const curr = idx === currIdx;
                      return (
                        <span
                          key={st.key}
                          className={cn(
                            'h-1.5 flex-1 rounded-full transition-all',
                            done && 'bg-emerald-500',
                            curr && 'animate-pulse bg-indigo-500',
                            !done && !curr && 'bg-slate-200 dark:bg-white/10',
                          )}
                        />
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Composer */}
          <div className="ws-border relative border-t bg-white p-3 dark:bg-[#101422]">
            {/* Mode Switch + Toolbar */}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex rounded-xl bg-slate-100 p-0.5 text-xs dark:bg-white/5">
                <button
                  type="button"
                  onClick={() => {
                    setComposerMode('customer');
                    setPickedSticker(null);
                    setStickerPopoverOpen(false);
                  }}
                  className={cn(
                    'rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer',
                    composerMode === 'customer'
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : 'ws-muted hover:text-slate-900 dark:hover:text-white',
                  )}
                >
                  模拟客户发送（测试 AI 反应）
                </button>
                <button
                  type="button"
                  onClick={() => setComposerMode('human')}
                  className={cn(
                    'rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer',
                    composerMode === 'human'
                      ? 'bg-slate-900 text-white shadow-xs dark:bg-indigo-500'
                      : 'ws-muted hover:text-slate-900 dark:hover:text-white',
                  )}
                >
                  人工销售回复
                </button>
              </div>

              {composerMode === 'human' && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStickerPopoverOpen((o) => !o)}
                    className="ws-btn py-1 text-xs"
                  >
                    <Smile className="size-3.5 text-rose-500" />
                    情绪表情包
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!draft.trim()) {
                        toast.info('先输入一句回复，再点击活人感润色');
                        return;
                      }
                      setDraft(polishText(draft, humanLike.familiarity));
                      toast.success('已按活人感人设口语化润色');
                    }}
                    className="ws-btn py-1 text-xs"
                  >
                    <Wand2 className="size-3.5 text-indigo-500" />
                    AI 润色活人感
                  </button>
                </div>
              )}
            </div>

            {/* Emotion Sticker Picker Popover */}
            <AnimatePresence>
              {stickerPopoverOpen && composerMode === 'human' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="ws-card absolute bottom-full left-3 right-3 z-30 mb-2 max-w-lg p-3 shadow-xl"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex flex-wrap gap-1">
                      {emotions.map((emo) => (
                        <button
                          key={emo.id}
                          type="button"
                          onClick={() => setPickerEmoId(emo.id)}
                          className={cn(
                            'rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer',
                            pickerEmoId === emo.id
                              ? 'bg-rose-500 text-white'
                              : 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300',
                          )}
                        >
                          {emo.name}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setStickerPopoverOpen(false)}
                      className="ws-muted p-1 hover:text-slate-900"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                  <div className="grid max-h-48 grid-cols-4 gap-2 overflow-y-auto">
                    {stickers
                      .filter((s) => s.categoryId === pickerEmoId && s.enabled)
                      .map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setPickedSticker(s);
                            setStickerPopoverOpen(false);
                          }}
                          className="ws-card-2 flex flex-col items-center p-1.5 transition hover:border-emerald-500 cursor-pointer"
                        >
                          <img src={s.imageUrl} alt={s.label} className="size-16 rounded-lg object-contain" />
                          <span className="mt-1 truncate text-[10px] font-medium">{s.caption}</span>
                        </button>
                      ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Picked sticker preview */}
            {pickedSticker && (
              <div className="mb-2 inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-2.5 py-1 text-xs dark:border-rose-500/30 dark:bg-rose-500/10">
                <img src={pickedSticker.imageUrl} alt={pickedSticker.label} className="size-7 rounded-md" />
                <span className="font-medium">附带表情包：{pickedSticker.caption}</span>
                <button type="button" onClick={() => setPickedSticker(null)} className="ws-muted hover:text-rose-600">
                  <X className="size-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={
                  composerMode === 'customer'
                    ? '以客户身份输入任意消息（如“太贵了先不买了”“还记得我预算多少吗”），按 Enter 触发 AI 活人感回复…'
                    : '以人工销售身份回复客户（按 Enter 发送，Shift+Enter 换行）…'
                }
                className="ws-input min-h-[54px] flex-1 resize-none text-sm"
              />
              <button
                type="button"
                disabled={composerMode === 'customer' ? !draft.trim() || !!activeTyping : !draft.trim() && !pickedSticker}
                onClick={() => void handleSend()}
                className="ws-btn ws-btn-emerald h-[54px] px-4"
              >
                <Send className="size-4" />
                <span>{composerMode === 'customer' ? '模拟发送' : '发送'}</span>
              </button>
            </div>
          </div>
        </section>
      ) : (
        <div className="ws-muted flex flex-1 items-center justify-center text-sm">请选择左侧会话</div>
      )}

      {/* ==================== RIGHT: PORTRAIT & VECTOR MEMORY ==================== */}
      {activeConv && (
        <aside className="ws-border hidden h-full w-[320px] shrink-0 flex-col border-l bg-white lg:flex xl:w-[350px] dark:bg-[#0e121f]">
          {/* Tabs */}
          <div className="ws-border grid grid-cols-2 border-b p-2">
            <button
              type="button"
              onClick={() => setRightTab('portrait')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition cursor-pointer',
                rightTab === 'portrait'
                  ? 'bg-slate-900 text-white dark:bg-emerald-500 dark:text-slate-950'
                  : 'ws-muted hover:bg-slate-100 dark:hover:bg-white/5',
              )}
            >
              <Sparkles className="size-3.5" />
              客户画像
            </button>
            <button
              type="button"
              onClick={() => setRightTab('memory')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition cursor-pointer',
                rightTab === 'memory'
                  ? 'bg-violet-600 text-white'
                  : 'ws-muted hover:bg-slate-100 dark:hover:bg-white/5',
              )}
            >
              <Database className="size-3.5" />
              向量记忆 ({customerMemories.length})
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
            {rightTab === 'portrait' ? (
              <div className="space-y-4">
                {/* Score & Stage Header */}
                <div className="ws-card-2 flex items-center gap-3.5 p-3.5">
                  <div className="relative flex size-16 shrink-0 items-center justify-center">
                    <svg className="size-16 -rotate-90" viewBox="0 0 60 60">
                      <circle cx="30" cy="30" r="24" fill="none" stroke="currentColor" strokeWidth="5" className="text-slate-200 dark:text-white/10" />
                      <circle
                        cx="30"
                        cy="30"
                        r="24"
                        fill="none"
                        stroke={ringColor}
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                      />
                    </svg>
                    <span className="absolute font-mono text-base font-extrabold">{score}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={cn('rounded-md border px-2 py-0.5 text-[11px] font-bold', STAGE_META[activeConv.portrait.stage].cls)}>
                        {STAGE_META[activeConv.portrait.stage].label}
                      </span>
                      <span className={cn('rounded-md border px-2 py-0.5 text-[11px] font-semibold', SENTIMENT_META[activeConv.portrait.sentiment].cls)}>
                        情绪：{SENTIMENT_META[activeConv.portrait.sentiment].label}
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs">
                      <span className="ws-muted">预估成单价值：</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {activeConv.portrait.estimatedValue}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Re-analyze CTA */}
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => void handleReanalyze()}
                  className="ws-btn ws-btn-primary w-full justify-center py-2 text-xs"
                >
                  {analyzing ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                  {analyzing ? '正在深度分析聊天记录并更新标签…' : '重新 AI 分析聊天记录 & 自动打标'}
                </button>

                {/* Auto Tags */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold">客户标签（点击查看分析来源）</span>
                    <span className="ws-muted text-[10px]">{activeConv.tags.length} 个</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeConv.tags.map((t) => (
                      <span
                        key={t.label}
                        className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition hover:shadow-xs', t.tone)}
                      >
                        <button
                          type="button"
                          onClick={() => setInspectTag(t)}
                          title="点击查看 AI 是从哪句对话分析出该标签的"
                          className="inline-flex items-center gap-1 cursor-pointer"
                        >
                          {t.source === 'ai' && <span className="text-[10px]">✦</span>}
                          <span>{t.label}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCustomerTag(activeConv.id, t.label)}
                          className="opacity-60 hover:opacity-100 cursor-pointer"
                        >
                          <X className="size-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <form
                    className="mt-2 flex gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newTagInput.trim()) return;
                      addCustomerTag(activeConv.id, newTagInput);
                      setNewTagInput('');
                    }}
                  >
                    <input
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      placeholder="输入标签回车添加…"
                      className="ws-input py-1 text-xs"
                    />
                    <button type="submit" className="ws-btn px-2.5 py-1 text-xs">
                      <Plus className="size-3.5" />
                    </button>
                  </form>
                </div>

                {/* 5-Axis Radar */}
                <div className="ws-card-2 p-3">
                  <div className="mb-1 text-xs font-bold">五维成交潜力雷达</div>
                  <RadarChart metrics={activeConv.portrait.radarMetrics} />
                </div>

                {/* Structured Attributes */}
                <div className="ws-card-2 space-y-2 p-3 text-xs">
                  <div className="font-bold">结构化客户档案</div>
                  {[
                    ['所属行业', activeConv.portrait.industry],
                    ['客户身份', activeConv.portrait.role],
                    ['预算区间', activeConv.portrait.budget],
                    ['最佳触达', activeConv.portrait.bestContactWindow],
                    ['沟通风格', activeConv.portrait.commStyle],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-start justify-between gap-2 text-[11px]">
                      <span className="ws-muted shrink-0">{k}</span>
                      <span className="text-right font-medium">{v}</span>
                    </div>
                  ))}
                  {activeConv.portrait.painPoints.length > 0 && (
                    <div className="pt-1">
                      <div className="ws-muted mb-1 text-[11px]">核心痛点</div>
                      <div className="flex flex-wrap gap-1">
                        {activeConv.portrait.painPoints.map((p) => (
                          <span key={p} className="rounded-md bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-600 dark:text-rose-300">
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Next Best Action */}
                <div className="rounded-2xl border border-emerald-300/60 bg-emerald-50/70 p-3.5 text-xs dark:border-emerald-500/30 dark:bg-emerald-500/10">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                    <Sparkles className="size-3.5" />
                    AI 下一步行动建议
                  </div>
                  <p className="mt-1.5 leading-5 text-emerald-900 dark:text-emerald-100">
                    {activeConv.portrait.nextBestAction}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Vector Engine Meta */}
                <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-3 dark:border-violet-500/30 dark:bg-violet-500/10">
                  <div className="flex items-center justify-between text-xs font-bold text-violet-800 dark:text-violet-200">
                    <span className="flex items-center gap-1.5">
                      <Database className="size-3.5" />
                      bge-m3-sales · 1024 维向量库
                    </span>
                    <span className="font-mono text-[10px]">召回 {totalCustomerRecalls} 次</span>
                  </div>
                  <p className="mt-1 text-[11px] text-violet-700/80 dark:text-violet-300/80">
                    关键事实自动切片嵌入向量空间，聊天时按余弦相似度实时召回，彻底解决 AI 失忆痛点。
                  </p>
                </div>

                {/* Live Semantic Recall Simulator */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold">实时语义召回测试</label>
                  <div className="relative">
                    <Search className="ws-muted pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2" />
                    <input
                      value={memoryQuery}
                      onChange={(e) => setMemoryQuery(e.target.value)}
                      placeholder="输入关键词如“太贵”“周三”“分期”测试排序…"
                      className="ws-input py-1.5 pl-8 text-xs"
                    />
                  </div>
                </div>

                {/* Manual Memory Add */}
                <div>
                  <button
                    type="button"
                    onClick={() => setNewMemOpen((v) => !v)}
                    className="ws-btn w-full justify-center py-1.5 text-xs"
                  >
                    <Plus className="size-3.5" />
                    手动写入新向量记忆
                  </button>
                  {newMemOpen && (
                    <div className="ws-card-2 mt-2 space-y-2 p-2.5">
                      <select
                        value={newMemCat}
                        onChange={(e) => setNewMemCat(e.target.value as MemoryCategory)}
                        className="ws-input py-1 text-xs"
                      >
                        {MEMORY_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                      <textarea
                        rows={2}
                        value={newMemText}
                        onChange={(e) => setNewMemText(e.target.value)}
                        placeholder="如：客户提到下个月 15 号发年终奖后再决定升级"
                        className="ws-input text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newMemText.trim()) return;
                          addManualMemory(activeConv.id, newMemCat, newMemText);
                          setNewMemText('');
                          setNewMemOpen(false);
                        }}
                        className="ws-btn ws-btn-emerald w-full justify-center py-1 text-xs"
                      >
                        向量化并入库
                      </button>
                    </div>
                  )}
                </div>

                {/* Memory Cards */}
                <div className="space-y-2.5">
                  {customerMemories.map(({ memory, similarity, keywords }) => (
                    <div
                      key={memory.id}
                      className={cn(
                        'ws-card-2 p-3 text-xs transition',
                        memory.pinned && 'border-violet-400/60',
                        memoryQuery.trim() && similarity >= 0.72 && 'border-emerald-400/70 bg-emerald-50/40 dark:bg-emerald-500/10',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-300">
                            {memory.category}
                          </span>
                          <span className="ws-muted text-[10px]">
                            {memory.source === 'auto' ? 'AI 自动抽取' : memory.source === 'manual' ? '手动写入' : '历史对话'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => togglePinMemory(memory.id)}
                            title={memory.pinned ? '取消置顶' : '置顶记忆'}
                            className={cn('rounded p-1 hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer', memory.pinned && 'text-violet-600')}
                          >
                            <Pin className="size-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMemory(memory.id)}
                            title="删除记忆"
                            className="ws-muted rounded p-1 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      </div>

                      <p className="mt-1.5 leading-5">{memory.content}</p>

                      {memoryQuery.trim() && (
                        <div className="mt-2 space-y-1">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              余弦相似度 {(similarity * 100).toFixed(0)}%
                            </span>
                            {keywords.length > 0 && (
                              <span className="ws-muted truncate">命中：{keywords.join('、')}</span>
                            )}
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-500"
                              style={{ width: `${Math.round(similarity * 100)}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* 8-bar Vector Fingerprint + Meta */}
                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-200/60 pt-2 dark:border-white/5">
                        <div className="flex items-end gap-0.5" title="向量指纹预览 (1024-dim 压缩)">
                          {memory.embeddingPreview.map((v, idx) => (
                            <span
                              key={idx}
                              className="w-1.5 rounded-t-xs bg-violet-500/70"
                              style={{ height: `${Math.max(4, Math.round(v * 16))}px` }}
                            />
                          ))}
                        </div>
                        <span className="ws-muted font-mono text-[10px]">
                          已召回 {memory.recallCount} 次 · {formatShortDateTime(memory.createdAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                  {customerMemories.length === 0 && (
                    <div className="ws-muted rounded-xl border border-dashed p-6 text-center text-xs">
                      暂无该客户的长期记忆，发送几轮对话后 AI 将自动提取并写入向量库。
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      )}

      <TagEvidenceModal
        customer={activeConv ?? null}
        tag={inspectTag}
        onClose={() => setInspectTag(null)}
      />
    </div>
  );
}
