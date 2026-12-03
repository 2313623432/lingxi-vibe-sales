import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeDollarSign,
  BrainCircuit,
  Building2,
  CalendarClock,
  Copy,
  Database,
  ExternalLink,
  Handshake,
  Loader2,
  PackagePlus,
  Play,
  PlugZap,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { CHANNEL_META, type ChannelType, type SalesProduct } from '@/types';
import { useAppStore } from '@/store/AppStoreContext';
import { classifyIntent, humanize, INTENT_LABEL, splitBubbles } from '@/lib/aiEngine';
import { rankAll } from '@/lib/vector';
import { cn, formatShortDateTime, sleep } from '@/lib/utils';
import { QrCodeLoginModal } from '@/components/channels/QrCodeLoginModal';

interface ProductDraft {
  name: string;
  category: string;
  price: string;
  link: string;
  description: string;
  sellingPoints: string;
  painPoints: string;
  objections: string;
  audience: string;
  enabled: boolean;
}

const EMPTY_PRODUCT: ProductDraft = {
  name: '',
  category: '',
  price: '',
  link: '',
  description: '',
  sellingPoints: '',
  painPoints: '',
  objections: '',
  audience: '',
  enabled: true,
};

const toDatetimeLocal = (d = new Date()) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const splitList = (v: string) =>
  v
    .split(/[\n,，、;；]/)
    .map((s) => s.trim())
    .filter(Boolean);

export default function SalesOverviewPage() {
  const {
    products,
    memories,
    handoffs,
    outreach,
    accounts,
    humanLike,
    saveProduct,
    deleteProduct,
    createOutreachPlan,
    toggleOutreachPlan,
    runDueOutreach,
    replyHandoff,
  } = useAppStore();

  const [qrOpen, setQrOpen] = useState(false);
  const [qrPlatform, setQrPlatform] = useState<ChannelType>('wecom');
  const [refreshing, setRefreshing] = useState(false);

  // Product form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [productDraft, setProductDraft] = useState<ProductDraft>(EMPTY_PRODUCT);
  const [confirmDelProdId, setConfirmDelProdId] = useState<string | null>(null);

  // Pitch sandbox
  const pitchRef = useRef<HTMLDivElement>(null);
  const [leadText, setLeadText] = useState(
    '客户想了解你们的 AI 销售系统，问能不能接入企微和小红书，并希望有人给正式报价。',
  );
  const [customerProfile, setCustomerProfile] = useState('多渠道私域团队，痛点是传统 AI 回复机械、记不住客户。');
  const [selectedProdId, setSelectedProdId] = useState(products[0]?.id ?? '');
  const [pitching, setPitching] = useState(false);
  const [pitchResult, setPitchResult] = useState<{
    intentLabel: string;
    recalled?: { content: string; similarity: number };
    bubbles: string[];
  } | null>(null);

  // Handoff replies
  const [handoffDrafts, setHandoffDrafts] = useState<Record<string, string>>({});

  // Outreach form
  const [outreachName, setOutreachName] = useState('');
  const [outreachProdId, setOutreachProdId] = useState(products[0]?.id ?? '');
  const [outreachTargetType, setOutreachTargetType] = useState<'person' | 'group'>('person');
  const [outreachTargetId, setOutreachTargetId] = useState('');
  const [outreachSegment, setOutreachSegment] = useState('');
  const [outreachTime, setOutreachTime] = useState(toDatetimeLocal());
  const [outreachInterval, setOutreachInterval] = useState(0);
  const [outreachTemplate, setOutreachTemplate] = useState(
    '早安～给你推荐一个适合当前需求的方案：{product_name}。核心卖点：{selling_points}。详情：{link}',
  );

  const openHandoffsCount = useMemo(
    () => handoffs.filter((h) => h.status === 'open').length,
    [handoffs],
  );

  const handleSaveProduct = () => {
    if (!productDraft.name.trim()) {
      toast.error('产品名称不能为空');
      return;
    }
    saveProduct({
      id: editingId ?? undefined,
      name: productDraft.name.trim(),
      category: productDraft.category.trim() || 'AI 销售方案',
      price: productDraft.price.trim() || '咨询报价',
      link: productDraft.link.trim(),
      description: productDraft.description.trim(),
      sellingPoints: splitList(productDraft.sellingPoints),
      painPoints: splitList(productDraft.painPoints),
      objections: splitList(productDraft.objections),
      audience: splitList(productDraft.audience),
      enabled: productDraft.enabled,
    });
    toast.success(editingId ? '产品已更新' : '新产品已入库');
    setEditingId(null);
    setProductDraft(EMPTY_PRODUCT);
  };

  const startEditProduct = (p: SalesProduct) => {
    setEditingId(p.id);
    setProductDraft({
      name: p.name,
      category: p.category,
      price: p.price,
      link: p.link,
      description: p.description,
      sellingPoints: p.sellingPoints.join('\n'),
      painPoints: p.painPoints.join('\n'),
      objections: p.objections.join('\n'),
      audience: p.audience.join('\n'),
      enabled: p.enabled,
    });
  };

  const generatePitch = async () => {
    if (!leadText.trim()) {
      toast.error('请输入客户消息');
      return;
    }
    setPitching(true);
    await sleep(750);
    const intent = classifyIntent(leadText);
    const prod = products.find((p) => p.id === selectedProdId) ?? products[0];
    const topMem = rankAll(leadText, memories)[0];
    const recalled =
      topMem && topMem.similarity >= 0.72
        ? { content: topMem.memory.content, similarity: topMem.similarity }
        : undefined;

    const pts = prod?.sellingPoints.slice(0, 2).join('、') || '向量长期记忆与活人感表情包';
    let raw = '';
    if (intent === 'handoff') {
      raw = `收到您的需求！针对「${customerProfile.slice(0, 18)}」，${prod?.name ?? '我们的方案'}主打${pts}。因为涉及正式报价，我已帮您对接专属顾问并附带上下文摘要，马上联系您哦～`;
    } else if (intent === 'objection') {
      raw = `完全理解您的顾虑呀～${prod?.name ?? '这套方案'}（${prod?.price ?? ''}）核心解决${pts}，我可以先为您申请体验名额，满意再决定！`;
    } else {
      raw = `哈喽～针对您提到的场景，推荐了解 ${prod?.name ?? '灵犀方案'}（${prod?.price ?? ''}），核心亮点是${pts}。${prod?.link ? `详情可以先看下：${prod.link}` : ''}`;
    }

    const bubbles = splitBubbles(humanize(raw, humanLike.familiarity), humanLike.splitMessages);
    setPitchResult({ intentLabel: INTENT_LABEL[intent], recalled, bubbles });
    setPitching(false);
  };

  const handleCreateOutreach = () => {
    if (!outreachTargetId.trim()) {
      toast.error('请填写触达目标（客户名或群名）');
      return;
    }
    createOutreachPlan({
      name: outreachName.trim() || '定时产品触达计划',
      productId: outreachProdId || products[0]?.id || '',
      targetType: outreachTargetType,
      targetId: outreachTargetId.trim(),
      segment: outreachSegment.trim() || '重点线索',
      messageTemplate: outreachTemplate.trim(),
      scheduledAt: outreachTime ? new Date(outreachTime).toISOString() : new Date().toISOString(),
      intervalMinutes: outreachInterval,
      enabled: true,
      lastSentAt: null,
    });
    setOutreachName('');
    setOutreachTargetId('');
    setOutreachSegment('');
    toast.success('定时触达计划已创建');
  };

  return (
    <div className="h-full min-h-0 overflow-y-auto p-3 sm:p-5">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-4">
        {/* Hero Header */}
        <section className="ws-card p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-2.5 inline-flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                <span className="rounded-sm border border-slate-950 bg-white px-1.5 py-0.5 text-[10px] font-black leading-none text-slate-950">
                  灵犀
                </span>
                <BadgeDollarSign className="size-3.5" />
                <span>灵犀智能 · AI 销售工作台</span>
                <span className="font-mono text-[10px] tracking-wider opacity-80">LINGXI VIBE SALES</span>
              </div>
              <h1 className="text-2xl font-bold sm:text-3xl">灵犀 AI 销售总览与产品库</h1>
              <p className="ws-muted mt-1.5 text-sm">
                线索、产品知识、活人感话术沙盒、人工介入队列与定时触达计划集中在同一个运营界面。
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  setRefreshing(true);
                  await sleep(450);
                  setRefreshing(false);
                  toast.success('工作台运营数据已刷新');
                }}
                className="ws-btn"
              >
                <RefreshCw className={cn('size-4', refreshing && 'animate-spin')} />
                刷新
              </button>
              <button
                type="button"
                onClick={() => {
                  pitchRef.current?.scrollIntoView({ behavior: 'smooth' });
                  void generatePitch();
                }}
                className="ws-btn ws-btn-emerald"
              >
                <Sparkles className="size-4" />
                生成活人感话术
              </button>
            </div>
          </div>
        </section>

        {/* 4 KPI Cards */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: '产品数据库', value: products.length, icon: Database, tone: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300' },
            { label: '向量长期记忆', value: memories.length, icon: BrainCircuit, tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
            { label: '待人工接入', value: openHandoffsCount, icon: Handshake, tone: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' },
            { label: '定时触达计划', value: outreach.length, icon: CalendarClock, tone: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' },
          ].map((m) => {
            const Icon = m.icon;
            return (
              <div key={m.label} className="ws-card p-4">
                <div className="flex items-center justify-between">
                  <span className="ws-muted text-sm font-medium">{m.label}</span>
                  <span className={cn('rounded-xl p-2', m.tone)}>
                    <Icon className="size-4" />
                  </span>
                </div>
                <div className="mt-3 font-mono text-3xl font-extrabold">{m.value}</div>
              </div>
            );
          })}
        </section>

        {/* Quick Multi-Channel Onboarding Strip */}
        <section className="ws-card p-5">
          <div className="grid gap-4 lg:grid-cols-[0.9fr_1.4fr] lg:items-center">
            <div>
              <div className="mb-1.5 flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                <Building2 className="size-4" />
                多平台扫码接入
              </div>
              <h2 className="text-lg font-bold">一键扫码托管企微、微信、小红书、抖音与飞书</h2>
              <p className="ws-muted mt-1.5 text-xs leading-5">
                所有渠道消息统一汇聚进 SCRM 收件箱，并共享客户向量长期记忆与情绪表情包库。
              </p>
              <Link to="/app/channels" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:underline dark:text-emerald-400">
                前往扫码接入与表情包配置
                <ExternalLink className="size-3.5" />
              </Link>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {(['wecom', 'wechat', 'xiaohongshu', 'douyin', 'feishu'] as ChannelType[]).map((ch) => {
                const m = CHANNEL_META[ch];
                const cnt = accounts.filter((a) => a.platform === ch && a.enabled).length;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => {
                      setQrPlatform(ch);
                      setQrOpen(true);
                    }}
                    className="ws-card-2 p-3 text-left transition hover:border-emerald-400 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1 text-xs font-bold">
                      <span className="flex items-center gap-1.5">
                        <PlugZap className="size-3.5" style={{ color: m.color }} />
                        {m.short}
                      </span>
                      <span className="ws-muted font-mono text-[10px]">{cnt}</span>
                    </div>
                    <p className="ws-muted mt-1.5 line-clamp-2 text-[11px] leading-4">{m.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Product DB + AI Pitch Sandbox */}
        <section className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
          {/* Product Catalog CRUD */}
          <div className="ws-card overflow-hidden">
            <div className="ws-border flex items-center justify-between border-b px-4 py-3">
              <div className="flex items-center gap-2">
                <PackagePlus className="size-4 text-emerald-600" />
                <h2 className="text-sm font-bold">产品数据库（{products.length}）</h2>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setProductDraft(EMPTY_PRODUCT);
                  }}
                  className="ws-btn py-1 text-xs"
                >
                  取消编辑
                </button>
              )}
            </div>

            <div className="grid gap-4 p-4 lg:grid-cols-[0.95fr_1.05fr]">
              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={productDraft.name}
                    onChange={(e) => setProductDraft((d) => ({ ...d, name: e.target.value }))}
                    placeholder="产品名称 *"
                    className="ws-input text-xs"
                  />
                  <input
                    value={productDraft.category}
                    onChange={(e) => setProductDraft((d) => ({ ...d, category: e.target.value }))}
                    placeholder="产品分类"
                    className="ws-input text-xs"
                  />
                  <input
                    value={productDraft.price}
                    onChange={(e) => setProductDraft((d) => ({ ...d, price: e.target.value }))}
                    placeholder="价格或套餐"
                    className="ws-input text-xs"
                  />
                  <input
                    value={productDraft.link}
                    onChange={(e) => setProductDraft((d) => ({ ...d, link: e.target.value }))}
                    placeholder="详情链接"
                    className="ws-input text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  value={productDraft.description}
                  onChange={(e) => setProductDraft((d) => ({ ...d, description: e.target.value }))}
                  placeholder="产品简介"
                  className="ws-input text-xs"
                />
                <textarea
                  rows={2}
                  value={productDraft.sellingPoints}
                  onChange={(e) => setProductDraft((d) => ({ ...d, sellingPoints: e.target.value }))}
                  placeholder="核心卖点（换行或逗号分隔）"
                  className="ws-input text-xs"
                />
                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={productDraft.enabled}
                      onChange={(e) => setProductDraft((d) => ({ ...d, enabled: e.target.checked }))}
                      className="accent-emerald-500"
                    />
                    启用该产品
                  </label>
                  <button type="button" onClick={handleSaveProduct} className="ws-btn ws-btn-primary text-xs">
                    <Save className="size-3.5" />
                    {editingId ? '更新产品' : '保存到产品库'}
                  </button>
                </div>
              </div>

              <div className="max-h-[300px] space-y-2.5 overflow-y-auto pr-1">
                {products.map((p) => (
                  <div key={p.id} className="ws-card-2 p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 font-bold">
                          <span>{p.name}</span>
                          <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium dark:bg-white/10">
                            {p.category}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          {p.price}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => startEditProduct(p)} className="ws-btn px-2 py-0.5 text-[10px]">
                          编辑
                        </button>
                        {confirmDelProdId === p.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              deleteProduct(p.id);
                              setConfirmDelProdId(null);
                              toast.success('产品已删除');
                            }}
                            className="ws-btn border-rose-500 bg-rose-500 px-2 py-0.5 text-[10px] text-white"
                          >
                            确认
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelProdId(p.id)}
                            className="ws-muted rounded p-1 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="ws-muted mt-1.5 line-clamp-2 text-[11px]">{p.description}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {p.sellingPoints.slice(0, 3).map((sp) => (
                        <span
                          key={sp}
                          className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300"
                        >
                          {sp}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* AI Pitch Sandbox */}
          <div ref={pitchRef} className="ws-card flex flex-col overflow-hidden">
            <div className="ws-border flex items-center justify-between border-b px-4 py-3">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-indigo-500" />
                <h2 className="text-sm font-bold">AI 话术生成沙盒</h2>
              </div>
              <button
                type="button"
                disabled={pitching}
                onClick={() => void generatePitch()}
                className="ws-btn ws-btn-emerald py-1 text-xs"
              >
                {pitching ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
                生成话术
              </button>
            </div>
            <div className="space-y-3 p-4 text-xs">
              <div>
                <label className="ws-muted mb-1 block font-semibold">目标产品</label>
                <select
                  value={selectedProdId}
                  onChange={(e) => setSelectedProdId(e.target.value)}
                  className="ws-input text-xs"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.price})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="ws-muted mb-1 block font-semibold">客户画像摘要</label>
                <input
                  value={customerProfile}
                  onChange={(e) => setCustomerProfile(e.target.value)}
                  className="ws-input text-xs"
                />
              </div>
              <div>
                <label className="ws-muted mb-1 block font-semibold">客户咨询消息</label>
                <textarea
                  rows={2}
                  value={leadText}
                  onChange={(e) => setLeadText(e.target.value)}
                  className="ws-input text-xs"
                />
              </div>

              {pitchResult && (
                <div className="ws-card-2 space-y-2.5 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                      识别意图：{pitchResult.intentLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(pitchResult.bubbles.join('\n'));
                        toast.success('已复制生成的销售话术');
                      }}
                      className="ws-btn px-2 py-0.5 text-[10px]"
                    >
                      <Copy className="size-3" />
                      复制话术
                    </button>
                  </div>
                  {pitchResult.recalled && (
                    <div className="rounded-lg bg-violet-500/10 px-2.5 py-1.5 text-[11px] text-violet-700 dark:text-violet-300">
                      <strong>向量召回 ({pitchResult.recalled.similarity.toFixed(2)})：</strong>
                      {pitchResult.recalled.content}
                    </div>
                  )}
                  <div className="space-y-1.5">
                    {pitchResult.bubbles.map((b, i) => (
                      <div key={i} className="rounded-xl bg-emerald-600 px-3 py-2 text-xs leading-5 text-white">
                        {b}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Handoffs Queue + Scheduled Outreach Plans */}
        <section className="grid gap-4 xl:grid-cols-2">
          {/* Open Handoffs */}
          <div className="ws-card overflow-hidden">
            <div className="ws-border flex items-center justify-between border-b px-4 py-3">
              <div className="flex items-center gap-2">
                <Handshake className="size-4 text-rose-500" />
                <h2 className="text-sm font-bold">人工接入队列（{openHandoffsCount} 待处理）</h2>
              </div>
              <span className="ws-muted text-xs">回复将实时同步至 SCRM 会话</span>
            </div>
            <div className="divide-y divide-slate-100 p-4 dark:divide-white/5">
              {handoffs.map((h) => (
                <div key={h.id} className="space-y-2.5 py-3 first:pt-0 last:pb-0 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{h.customerName}</span>
                      <span className={cn('rounded-md border px-1.5 py-0.5 text-[10px] font-semibold', CHANNEL_META[h.channel].bg)}>
                        {CHANNEL_META[h.channel].label}
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[10px] font-bold',
                          h.status === 'open'
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
                        )}
                      >
                        {h.status === 'open' ? '待接入' : '已处理'}
                      </span>
                    </div>
                    <Link
                      to={`/app/scrm?c=${h.conversationId}`}
                      className="text-[11px] font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                    >
                      在 SCRM 中查看 →
                    </Link>
                  </div>
                  <div className="ws-card-2 p-2.5">
                    <div className="font-semibold text-amber-700 dark:text-amber-300">转接原因：{h.reason}</div>
                    <p className="ws-muted mt-1 leading-5">AI 上下文摘要：{h.summary}</p>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={handoffDrafts[h.id] ?? ''}
                      onChange={(e) => setHandoffDrafts((d) => ({ ...d, [h.id]: e.target.value }))}
                      placeholder="输入人工销售回复，将立即同步到 SCRM 对话…"
                      className="ws-input flex-1 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const txt = (handoffDrafts[h.id] ?? '').trim();
                        if (!txt) return;
                        replyHandoff(h.id, txt);
                        setHandoffDrafts((d) => ({ ...d, [h.id]: '' }));
                        toast.success('人工回复已发送并同步至 SCRM');
                      }}
                      className="ws-btn ws-btn-primary text-xs"
                    >
                      <Send className="size-3.5" />
                      发送回复
                    </button>
                  </div>
                </div>
              ))}
              {handoffs.length === 0 && (
                <div className="ws-muted py-10 text-center text-xs">当前没有待处理的人工接入会话</div>
              )}
            </div>
          </div>

          {/* Scheduled Outreach Plans */}
          <div className="ws-card overflow-hidden">
            <div className="ws-border flex items-center justify-between border-b px-4 py-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="size-4 text-amber-500" />
                <h2 className="text-sm font-bold">定时触达计划（{outreach.length}）</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  const sent = runDueOutreach();
                  toast.success(sent > 0 ? `已成功执行 ${sent} 条到期触达并写入 SCRM` : '当前暂无到期的启用触达计划');
                }}
                className="ws-btn ws-btn-emerald py-1 text-xs"
              >
                <Play className="size-3.5" />
                执行到期触达
              </button>
            </div>
            <div className="space-y-4 p-4 text-xs">
              <div className="ws-card-2 space-y-2.5 p-3">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={outreachName}
                    onChange={(e) => setOutreachName(e.target.value)}
                    placeholder="计划名称（如：早 8:30 推送）"
                    className="ws-input text-xs"
                  />
                  <select
                    value={outreachProdId}
                    onChange={(e) => setOutreachProdId(e.target.value)}
                    className="ws-input text-xs"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={outreachTargetType}
                    onChange={(e) => setOutreachTargetType(e.target.value as 'person' | 'group')}
                    className="ws-input text-xs"
                  >
                    <option value="person">个人客户</option>
                    <option value="group">客户群组</option>
                  </select>
                  <input
                    value={outreachTargetId}
                    onChange={(e) => setOutreachTargetId(e.target.value)}
                    placeholder="目标名称（如：林妈妈）"
                    className="ws-input text-xs"
                  />
                  <input
                    type="datetime-local"
                    value={outreachTime}
                    onChange={(e) => setOutreachTime(e.target.value)}
                    className="ws-input text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={outreachInterval}
                    onChange={(e) => setOutreachInterval(Number(e.target.value) || 0)}
                    placeholder="循环间隔（分钟，0=一次）"
                    className="ws-input text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  value={outreachTemplate}
                  onChange={(e) => setOutreachTemplate(e.target.value)}
                  className="ws-input text-xs"
                />
                <button type="button" onClick={handleCreateOutreach} className="ws-btn ws-btn-primary text-xs">
                  <CalendarClock className="size-3.5" />
                  创建触达计划
                </button>
              </div>

              <div className="max-h-[220px] space-y-2 overflow-y-auto">
                {outreach.map((o) => {
                  const due = o.enabled && new Date(o.scheduledAt).getTime() <= Date.now();
                  return (
                    <div key={o.id} className="ws-card-2 flex items-center justify-between gap-2 p-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-bold">
                          <span className="truncate">{o.name}</span>
                          {due && (
                            <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-700 dark:text-amber-300">
                              已到期
                            </span>
                          )}
                        </div>
                        <div className="ws-muted mt-0.5 text-[11px]">
                          {o.targetType === 'group' ? '群组' : '个人'} · {o.targetId} · 下次：{formatShortDateTime(o.scheduledAt)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleOutreachPlan(o.id)}
                        className={cn(
                          'rounded-full px-2.5 py-1 text-[10px] font-bold cursor-pointer',
                          o.enabled
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-slate-200 text-slate-500 dark:bg-white/10',
                        )}
                      >
                        {o.enabled ? '启用中' : '已停用'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>

      <QrCodeLoginModal open={qrOpen} onClose={() => setQrOpen(false)} initialPlatform={qrPlatform} />
    </div>
  );
}
