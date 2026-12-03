import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Database,
  Filter,
  Flame,
  MessageSquareQuote,
  Search,
  Sparkles,
  Tag,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  CHANNEL_META,
  SENTIMENT_META,
  STAGE_META,
  type ChannelType,
  type CustomerConversation,
  type CustomerTag,
  type SalesStage,
} from '@/types';
import { useAppStore } from '@/store/AppStoreContext';
import { cn, formatShortDateTime } from '@/lib/utils';
import { RadarChart } from '@/components/scrm/RadarChart';
import { TagEvidenceModal } from '@/components/common/TagEvidenceModal';

type IntentTier = 'all' | 'high' | 'medium' | 'low';

function getTier(score: number): Exclude<IntentTier, 'all'> {
  if (score >= 75) return 'high';
  if (score >= 50) return 'medium';
  return 'low';
}

const TIER_META: Record<Exclude<IntentTier, 'all'>, { label: string; badge: string; bar: string }> = {
  high: {
    label: '高意向',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
    bar: 'bg-emerald-500',
  },
  medium: {
    label: '中意向',
    badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
    bar: 'bg-amber-500',
  },
  low: {
    label: '低意向',
    badge: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300',
    bar: 'bg-slate-400',
  },
};

export default function LeadsArchivePage() {
  const { conversations, memories, sops } = useAppStore();
  const navigate = useNavigate();

  const [tier, setTier] = useState<IntentTier>('all');
  const [channel, setChannel] = useState<'all' | ChannelType>('all');
  const [stage, setStage] = useState<'all' | SalesStage>('all');
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'score_desc' | 'score_asc' | 'recent'>('score_desc');
  const [activeLeadId, setActiveLeadId] = useState<string>(conversations[0]?.id ?? '');

  // Evidence modal state
  const [evidenceState, setEvidenceState] = useState<{ customer: CustomerConversation; tag: CustomerTag } | null>(null);

  // Aggregate all tags across all leads with counts
  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of conversations) {
      for (const t of c.tags) {
        map.set(t.label, (map.get(t.label) ?? 0) + 1);
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [conversations]);

  const countsByTier = useMemo(() => {
    let high = 0;
    let medium = 0;
    let low = 0;
    for (const c of conversations) {
      const t = getTier(c.portrait.intentScore);
      if (t === 'high') high++;
      else if (t === 'medium') medium++;
      else low++;
    }
    return { all: conversations.length, high, medium, low };
  }, [conversations]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = conversations.filter((c) => {
      if (tier !== 'all' && getTier(c.portrait.intentScore) !== tier) return false;
      if (channel !== 'all' && c.channel !== channel) return false;
      if (stage !== 'all' && c.portrait.stage !== stage) return false;
      if (selectedTagFilter && !c.tags.some((t) => t.label === selectedTagFilter)) return false;
      if (!q) return true;
      const hay = `${c.name} ${c.portrait.role} ${c.portrait.industry} ${c.portrait.budget} ${c.tags.map((t) => t.label).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'score_desc') return b.portrait.intentScore - a.portrait.intentScore;
      if (sortBy === 'score_asc') return a.portrait.intentScore - b.portrait.intentScore;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [conversations, tier, channel, stage, selectedTagFilter, search, sortBy]);

  const activeLead = useMemo(
    () => filteredLeads.find((c) => c.id === activeLeadId) ?? filteredLeads[0] ?? null,
    [filteredLeads, activeLeadId],
  );

  const activeLeadMemories = useMemo(
    () => (activeLead ? memories.filter((m) => m.customerId === activeLead.id) : []),
    [memories, activeLead],
  );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      {/* Top Header + Tier Filter Cards */}
      <div className="ws-border shrink-0 space-y-3 border-b bg-white px-5 py-4 dark:bg-[#101422]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold sm:text-xl">客户线索档案 & 标签溯源中心</h1>
            <p className="ws-muted mt-0.5 text-xs">
              按意向度分层筛选高/中/低意向线索；<strong>点击任意客户标签</strong>即可溯源 AI 是从哪句对话原话与向量记忆分析出来的。
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(tier !== 'all' || channel !== 'all' || stage !== 'all' || selectedTagFilter || search) && (
              <button
                type="button"
                onClick={() => {
                  setTier('all');
                  setChannel('all');
                  setStage('all');
                  setSelectedTagFilter('');
                  setSearch('');
                }}
                className="ws-btn py-1.5 text-xs"
              >
                <X className="size-3.5" />
                清空筛选
              </button>
            )}
          </div>
        </div>

        {/* 4 Intent Tier Cards */}
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {[
            { id: 'all' as const, label: '全部客户线索', count: countsByTier.all, desc: '跨渠道聚合建档', icon: Users, accent: 'text-slate-700 dark:text-slate-200' },
            { id: 'high' as const, label: '高意向客户 (≥75分)', count: countsByTier.high, desc: '临门一脚 / 优先转化', icon: Flame, accent: 'text-emerald-600 dark:text-emerald-400' },
            { id: 'medium' as const, label: '中意向客户 (50–74分)', count: countsByTier.medium, desc: '异议挽留 / 重点培育', icon: TrendingUp, accent: 'text-amber-600 dark:text-amber-400' },
            { id: 'low' as const, label: '低意向客户 (<50分)', count: countsByTier.low, desc: '新线索 / 低频唤醒', icon: TrendingDown, accent: 'text-slate-500 dark:text-slate-400' },
          ].map((item) => {
            const Icon = item.icon;
            const active = tier === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTier(item.id)}
                className={cn(
                  'ws-card-2 flex items-center justify-between p-3 text-left transition cursor-pointer',
                  active
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                    : 'hover:border-slate-400',
                )}
              >
                <div>
                  <div className="text-xs font-bold">{item.label}</div>
                  <div className="ws-muted mt-0.5 text-[11px]">{item.desc}</div>
                </div>
                <div className="flex flex-col items-end">
                  <Icon className={cn('size-4', item.accent)} />
                  <span className="mt-1 font-mono text-xl font-extrabold">{item.count}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Search + Channel + Stage + Tag Cloud */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="ws-muted pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索姓名、身份、预算、标签…"
              className="ws-input py-1.5 pl-8 text-xs"
            />
          </div>

          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value as 'all' | ChannelType)}
            className="ws-input w-auto py-1.5 text-xs"
          >
            <option value="all">全部渠道</option>
            {(Object.keys(CHANNEL_META) as ChannelType[]).map((c) => (
              <option key={c} value={c}>
                {CHANNEL_META[c].label}
              </option>
            ))}
          </select>

          <select
            value={stage}
            onChange={(e) => setStage(e.target.value as 'all' | SalesStage)}
            className="ws-input w-auto py-1.5 text-xs"
          >
            <option value="all">全部阶段</option>
            {(Object.keys(STAGE_META) as SalesStage[]).map((s) => (
              <option key={s} value={s}>
                {STAGE_META[s].label}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="ws-input w-auto py-1.5 text-xs"
          >
            <option value="score_desc">按意向分：从高到低</option>
            <option value="score_asc">按意向分：从低到高</option>
            <option value="recent">按最近互动排序</option>
          </select>
        </div>

        {/* Clickable Global Tag Filter Cloud */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="ws-muted flex items-center gap-1 text-[11px] font-semibold">
            <Filter className="size-3" />
            按标签快筛：
          </span>
          {tagCounts.slice(0, 14).map(([label, count]) => {
            const active = selectedTagFilter === label;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setSelectedTagFilter(active ? '' : label)}
                className={cn(
                  'rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition cursor-pointer',
                  active
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'ws-border bg-slate-50 text-slate-700 hover:border-emerald-400 dark:bg-white/5 dark:text-slate-300',
                )}
              >
                #{label} <span className="font-mono text-[10px] opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Left Lead List + Right Lead Archive Detail */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left List */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="space-y-3">
            {filteredLeads.map((lead) => {
              const t = getTier(lead.portrait.intentScore);
              const tMeta = TIER_META[t];
              const chMeta = CHANNEL_META[lead.channel];
              const stMeta = STAGE_META[lead.portrait.stage];
              const sopName = sops.find((s) => s.id === lead.activeSopId)?.name ?? '默认 SOP';
              const memCount = memories.filter((m) => m.customerId === lead.id).length;
              const selected = activeLead?.id === lead.id;

              return (
                <div
                  key={lead.id}
                  onClick={() => setActiveLeadId(lead.id)}
                  className={cn(
                    'ws-card cursor-pointer p-4 transition',
                    selected
                      ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                      : 'hover:border-slate-300 dark:hover:border-white/20',
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-sm font-bold text-white shadow-xs"
                        style={{ background: lead.avatarGradient }}
                      >
                        {lead.avatarText}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold">{lead.name}</span>
                          <span className={cn('rounded-md border px-1.5 py-0.5 text-[10px] font-semibold', chMeta.bg)}>
                            {chMeta.label}
                          </span>
                          <span className={cn('rounded-md border px-1.5 py-0.5 text-[10px] font-semibold', stMeta.cls)}>
                            {stMeta.label}
                          </span>
                          <span className={cn('rounded-md border px-1.5 py-0.5 text-[10px] font-bold', tMeta.badge)}>
                            {tMeta.label} · {lead.portrait.intentScore}分
                          </span>
                        </div>
                        <div className="ws-muted mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                          <span>{lead.portrait.role} · {lead.portrait.industry}</span>
                          <span>预算：{lead.portrait.budget}</span>
                          <span>预估价值：{lead.portrait.estimatedValue}</span>
                          <span>向量记忆：{memCount} 条</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/app/scrm?c=${lead.id}`);
                        }}
                        className="ws-btn py-1 text-xs"
                      >
                        <span>进入对话</span>
                        <ArrowUpRight className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Clickable Tags with Evidence Indicator */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="ws-muted text-[11px] font-medium">客户标签（点击溯源）：</span>
                    {lead.tags.map((tg) => (
                      <button
                        key={tg.label}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveLeadId(lead.id);
                          setEvidenceState({ customer: lead, tag: tg });
                        }}
                        title="点击查看 AI 是从哪句对话分析出该标签的"
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition hover:scale-[1.03] hover:shadow-xs cursor-pointer',
                          tg.tone,
                        )}
                      >
                        {tg.source === 'ai' && <Sparkles className="size-2.5" />}
                        <span>#{tg.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="ws-border mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[11px]">
                    <span className="ws-muted truncate">生效 SOP：{sopName}</span>
                    <span className="ws-muted">最近互动：{formatShortDateTime(lead.updatedAt)}</span>
                  </div>
                </div>
              );
            })}

            {filteredLeads.length === 0 && (
              <div className="ws-card ws-muted py-16 text-center text-sm">
                没有符合当前意向度或标签条件的客户线索
              </div>
            )}
          </div>
        </div>

        {/* Right Detail Archive Drawer */}
        {activeLead && (
          <aside className="ws-border hidden h-full w-[380px] shrink-0 flex-col border-l bg-white lg:flex dark:bg-[#0e121f]">
            <div className="ws-border flex items-center justify-between border-b px-4 py-3">
              <div className="flex items-center gap-2">
                <div
                  className="flex size-8 items-center justify-center rounded-xl text-xs font-bold text-white"
                  style={{ background: activeLead.avatarGradient }}
                >
                  {activeLead.avatarText}
                </div>
                <div>
                  <div className="text-sm font-bold">{activeLead.name} · 线索档案</div>
                  <div className="ws-muted text-[10px]">{activeLead.accountName}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/app/scrm?c=${activeLead.id}`)}
                className="ws-btn ws-btn-emerald py-1 text-xs"
              >
                去跟进
                <ArrowUpRight className="size-3.5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-xs">
              {/* Intent Bar + Sentiment */}
              <div className="ws-card-2 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold">综合购买意向评分</span>
                  <span className="font-mono text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                    {activeLead.portrait.intentScore} / 100
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div
                    className={cn('h-full rounded-full', TIER_META[getTier(activeLead.portrait.intentScore)].bar)}
                    style={{ width: `${activeLead.portrait.intentScore}%` }}
                  />
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[11px]">
                  <span className={cn('rounded-md border px-2 py-0.5 font-semibold', SENTIMENT_META[activeLead.portrait.sentiment].cls)}>
                    当前情绪：{SENTIMENT_META[activeLead.portrait.sentiment].label}
                  </span>
                  <span className="ws-muted">最佳触达：{activeLead.portrait.bestContactWindow}</span>
                </div>
              </div>

              {/* Tags with inline provenance preview */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-bold">
                    <Tag className="size-3.5 text-emerald-600" />
                    标签分析依据（点击看完整溯源）
                  </span>
                </div>
                <div className="space-y-2">
                  {activeLead.tags.map((tg) => (
                    <button
                      key={tg.label}
                      type="button"
                      onClick={() => setEvidenceState({ customer: activeLead, tag: tg })}
                      className="ws-card-2 w-full p-2.5 text-left transition hover:border-emerald-500 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn('rounded-full border px-2 py-0.5 text-[11px] font-bold', tg.tone)}>
                          #{tg.label}
                        </span>
                        {tg.evidence && (
                          <span className="font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            置信度 {tg.evidence.confidence}%
                          </span>
                        )}
                      </div>
                      {tg.evidence ? (
                        <p className="ws-muted mt-1.5 line-clamp-2 flex items-start gap-1 text-[11px] leading-4">
                          <MessageSquareQuote className="mt-0.5 size-3 shrink-0 text-amber-500" />
                          <span>原话：“{tg.evidence.quote}”</span>
                        </p>
                      ) : (
                        <p className="ws-muted mt-1 text-[11px]">人工标注标签</p>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Radar */}
              <div className="ws-card-2 p-3">
                <div className="mb-1 font-bold">五维成交潜力</div>
                <RadarChart metrics={activeLead.portrait.radarMetrics} />
              </div>

              {/* Vector Memories */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 font-bold">
                  <Database className="size-3.5 text-violet-500" />
                  沉淀的向量长期记忆（{activeLeadMemories.length}）
                </div>
                <div className="space-y-2">
                  {activeLeadMemories.map((m) => (
                    <div key={m.id} className="ws-card-2 p-2.5 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-300">
                          {m.category}
                        </span>
                        <span className="ws-muted font-mono text-[10px]">已召回 {m.recallCount} 次</span>
                      </div>
                      <p className="mt-1 leading-5">{m.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Tag Evidence Provenance Modal */}
      <TagEvidenceModal
        customer={evidenceState?.customer ?? null}
        tag={evidenceState?.tag ?? null}
        onClose={() => setEvidenceState(null)}
      />
    </div>
  );
}
