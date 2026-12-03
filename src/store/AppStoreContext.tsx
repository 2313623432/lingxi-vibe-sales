import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import type {
  AiTraceMeta,
  ChannelType,
  ChatMessage,
  ConnectedAccount,
  CustomerConversation,
  EmotionCategory,
  HumanLikeConfig,
  MemoryCategory,
  SalesHandoff,
  SalesOutreachPlan,
  SalesProduct,
  StickerItem,
  TypingStage,
  VectorMemory,
  VibeSopWorkflow,
} from '@/types';
import { CHANNEL_META } from '@/types';
import { BUILT_IN_EMOTIONS, BUILT_IN_STICKERS } from '@/data/stickerAssets';
import { buildTemplateWorkflows, getSopRuntime } from '@/data/sopTemplates';
import {
  seedAccounts, seedConversations, seedHandoffs, seedHumanLike, seedMemories, seedOutreach, seedProducts, toneFor,
} from '@/data/mockSeed';
import { embed8, recall } from '@/lib/vector';
import { sleep, uid, nowIso } from '@/lib/utils';
import {
  analyzePortrait, classifyIntent, composeReply, extractMemory, extractTags, lastCustomerObjectionCount, pickSticker, INTENT_LABEL,
} from '@/lib/aiEngine';

const STORAGE_KEY = 'lingxi_vibe_sales_v2';

export type Theme = 'light' | 'dark';

interface PersistedState {
  theme: Theme;
  accounts: ConnectedAccount[];
  emotions: EmotionCategory[];
  stickers: StickerItem[];
  memories: VectorMemory[];
  conversations: CustomerConversation[];
  sops: VibeSopWorkflow[];
  products: SalesProduct[];
  outreach: SalesOutreachPlan[];
  handoffs: SalesHandoff[];
  humanLike: HumanLikeConfig;
}

function initialState(): PersistedState {
  return {
    theme: 'light',
    accounts: seedAccounts,
    emotions: BUILT_IN_EMOTIONS,
    stickers: BUILT_IN_STICKERS,
    memories: seedMemories,
    conversations: seedConversations,
    sops: buildTemplateWorkflows(),
    products: seedProducts,
    outreach: seedOutreach,
    handoffs: seedHandoffs,
    humanLike: seedHumanLike,
  };
}

function load(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed && parsed.conversations && parsed.sops && parsed.stickers) return { ...initialState(), ...parsed };
    }
  } catch {
    /* ignore */
  }
  return initialState();
}

export interface AppStore extends PersistedState {
  typing: Record<string, TypingStage>;
  activeSop: VibeSopWorkflow | undefined;
  totalUnread: number;
  onlineAccounts: number;
  setTheme: (t: Theme) => void;
  // scrm
  sendHumanMessage: (convId: string, text: string, sticker?: StickerItem) => void;
  simulateCustomerMessage: (convId: string, text: string) => Promise<void>;
  reanalyzeCustomer: (convId: string) => Promise<{ tags: number; memories: number }>;
  addManualMemory: (customerId: string, category: MemoryCategory, content: string) => void;
  togglePinMemory: (id: string) => void;
  deleteMemory: (id: string) => void;
  addCustomerTag: (convId: string, label: string) => void;
  removeCustomerTag: (convId: string, label: string) => void;
  toggleAiManaged: (convId: string) => void;
  setConversationSop: (convId: string, sopId: string) => void;
  markRead: (convId: string) => void;
  spawnIncomingLead: () => string;
  // channels
  addConnectedAccount: (a: Partial<ConnectedAccount> & { name: string; platform: ChannelType }) => ConnectedAccount;
  toggleAccount: (id: string) => void;
  deleteAccount: (id: string) => void;
  updateAccountSop: (id: string, sopId: string) => void;
  bindSopToAccounts: (sopId: string, accountIds: string[]) => void;
  // emotions
  addEmotionCategory: (c: Partial<EmotionCategory> & { name: string }) => EmotionCategory;
  updateEmotionCategory: (id: string, patch: Partial<EmotionCategory>) => void;
  deleteEmotionCategory: (id: string) => void;
  addSticker: (s: Omit<StickerItem, 'id' | 'usageCount' | 'enabled'> & { enabled?: boolean }) => void;
  toggleSticker: (id: string) => void;
  deleteSticker: (id: string) => void;
  updateHumanLikeConfig: (patch: Partial<HumanLikeConfig>) => void;
  // sop
  saveSopWorkflow: (w: VibeSopWorkflow) => void;
  updateSopWorkflow: (id: string, patch: Partial<VibeSopWorkflow>) => void;
  setDefaultSop: (id: string) => void;
  deleteSopWorkflow: (id: string) => void;
  incrementSopRuns: (id: string) => void;
  // sales
  saveProduct: (p: Omit<SalesProduct, 'id'> & { id?: string }) => void;
  deleteProduct: (id: string) => void;
  createOutreachPlan: (p: Omit<SalesOutreachPlan, 'id'>) => void;
  toggleOutreachPlan: (id: string) => void;
  runDueOutreach: () => number;
  replyHandoff: (handoffId: string, text: string) => void;
  resetDemoData: () => void;
}

const Ctx = createContext<AppStore | null>(null);

export function useAppStore(): AppStore {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppStore must be inside AppStoreProvider');
  return v;
}

const LEAD_POOL: { name: string; channel: ChannelType; text: string; grad: string }[] = [
  { name: '孙女士', channel: 'wecom', text: '你好，我想给孩子找个数学老师，初三的，你们有试听吗？', grad: 'linear-gradient(135deg,#f97316,#ef4444)' },
  { name: '小鹿', channel: 'xiaohongshu', text: '姐妹这个面霜油皮能用吗？求链接～', grad: 'linear-gradient(135deg,#ec4899,#f43f5e)' },
  { name: '李经理', channel: 'feishu', text: '请问你们的 AI 销售支持私有化部署吗？我们是 80 人的团队', grad: 'linear-gradient(135deg,#06b6d4,#3b82f6)' },
  { name: 'Mia', channel: 'wechat', text: '哈喽～在吗？想了解一下你们的课程价格', grad: 'linear-gradient(135deg,#10b981,#84cc16)' },
  { name: '阿杰', channel: 'douyin', text: '看到你们视频了，AI 能自动回复私信不？多少钱？', grad: 'linear-gradient(135deg,#334155,#0f172a)' },
];

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(load);
  const [typing, setTyping] = useState<Record<string, TypingStage>>({});
  const ref = useRef<PersistedState>(state);
  ref.current = state;

  const commit = useCallback((fn: (s: PersistedState) => PersistedState) => {
    const next = fn(ref.current);
    ref.current = next;
    setState(next);
  }, []);

  // persistence
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        toast.error('本地存储空间不足，部分数据未持久化（请减少上传的大图）');
      }
    }, 250);
    return () => clearTimeout(t);
  }, [state]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
  }, [state.theme]);

  const setTypingStage = (id: string, s: TypingStage) => setTyping((t) => ({ ...t, [id]: s }));

  const updateConv = (s: PersistedState, id: string, fn: (c: CustomerConversation) => CustomerConversation): PersistedState => ({
    ...s,
    conversations: s.conversations.map((c) => (c.id === id ? fn(c) : c)),
  });

  const activeSop = useMemo(() => state.sops.find((s) => s.isActiveDefault) ?? state.sops[0], [state.sops]);

  /* ------------------------------ AI pipeline ------------------------------ */

  const runAiPipeline = useCallback(async (convId: string, text: string) => {
    const t0 = performance.now();
    const conv0 = ref.current.conversations.find((c) => c.id === convId);
    if (!conv0) return;
    const sop = ref.current.sops.find((s) => s.id === conv0.activeSopId) ?? ref.current.sops[0];
    const rt = getSopRuntime(sop);
    const cfg = ref.current.humanLike;

    setTypingStage(convId, 'recalling');
    await sleep(650);

    // 1) vector recall
    const custMem = ref.current.memories.filter((m) => m.customerId === convId);
    const hits = recall(text, custMem, rt.recallTopK, rt.recallThreshold);
    if (hits.length) {
      const ids = new Set(hits.map((h) => h.memory.id));
      commit((s) => ({ ...s, memories: s.memories.map((m) => (ids.has(m.id) ? { ...m, recallCount: m.recallCount + 1 } : m)) }));
    }

    setTypingStage(convId, 'sop_matching');
    await sleep(600);

    // 2) intent + compose
    const intent = classifyIntent(text);
    const convNow = ref.current.conversations.find((c) => c.id === convId)!;
    const out = composeReply({
      intent, text, conv: convNow, hits, sop, rt, cfg, products: ref.current.products,
      objectionCount: lastCustomerObjectionCount(convNow.messages),
    });

    setTypingStage(convId, 'sticker');
    await sleep(420);
    const stk = pickSticker(out.emotionId, ref.current.emotions, ref.current.stickers, convNow, out.strong);

    // 3) memory extraction
    const extracted = extractMemory(text);
    const newMemory: VectorMemory | null =
      extracted && !ref.current.memories.some((m) => m.customerId === convId && m.content === extracted.content)
        ? { id: uid('mem'), customerId: convId, category: extracted.category, content: extracted.content, keywords: extracted.keywords, embeddingPreview: embed8(extracted.content), createdAt: nowIso(), recallCount: 0, source: 'auto' }
        : null;
    const newTags = extractTags(text, convNow.tags, { channel: convNow.channel, timestamp: nowIso() });

    setTypingStage(convId, 'composing');
    const typingMs = cfg.typingDelayMin + Math.random() * Math.max(0, cfg.typingDelayMax - cfg.typingDelayMin);
    await sleep(Math.min(2400, typingMs));

    const latency = Math.round(performance.now() - t0 - 2000 + 60 + Math.random() * 40);
    const trace: AiTraceMeta = {
      recalledMemories: hits.map((h) => ({ memoryId: h.memory.id, content: h.memory.content, similarity: h.similarity, category: h.memory.category })),
      latencyMs: Math.max(80, latency),
      sopName: sop?.name ?? '默认 SOP',
      matchedNodes: out.matchedNodes,
      humanLikeStrategy: `[${INTENT_LABEL[intent]}] ${out.strategy}`,
      emotionTriggered: stk?.emotion.name,
      newMemoryExtracted: newMemory ? `[${newMemory.category}] ${newMemory.content}` : undefined,
      newTagsAdded: newTags.map((t) => t.label),
    };

    const mkMsg = (p: Partial<ChatMessage>): ChatMessage => ({ id: uid('m'), sender: 'ai', type: 'text', content: '', timestamp: nowIso(), ...p });
    const aiMsgs: ChatMessage[] = out.bubbles.map((b, i) => mkMsg({ content: b, aiTrace: i === 0 ? trace : undefined }));
    if (out.card) aiMsgs.push(mkMsg({ type: 'card', content: out.card }));
    if (stk) aiMsgs.push(mkMsg({ type: 'sticker', content: stk.sticker.caption, stickerUrl: stk.sticker.imageUrl, stickerLabel: stk.sticker.label, stickerEmotion: stk.emotion.name }));
    const sysMsgs: ChatMessage[] = out.handoff ? [mkMsg({ sender: 'system', content: `检测到「${INTENT_LABEL[intent]}」，已按 SOP 转人工（${rt.handoffTarget}）并生成上下文摘要。` })] : [];

    commit((s) => {
      let n = updateConv(s, convId, (c) => {
        const withMsgs = { ...c, messages: [...c.messages, ...aiMsgs, ...sysMsgs], updatedAt: nowIso(), tags: [...c.tags, ...newTags] };
        const portrait = analyzePortrait(withMsgs);
        if (out.handoff) portrait.stage = 'handoff';
        return { ...withMsgs, portrait, aiManaged: out.handoff ? false : c.aiManaged };
      });
      if (stk) n = { ...n, stickers: n.stickers.map((x) => (x.id === stk.sticker.id ? { ...x, usageCount: x.usageCount + 1 } : x)) };
      if (newMemory) n = { ...n, memories: [newMemory, ...n.memories] };
      if (out.handoff) {
        const c = n.conversations.find((x) => x.id === convId)!;
        const h: SalesHandoff = { id: uid('h'), conversationId: convId, customerName: c.name, channel: c.channel, reason: out.handoff.reason, summary: out.handoff.summary, status: 'open', createdAt: nowIso(), replies: [] };
        n = { ...n, handoffs: [h, ...n.handoffs] };
      }
      return n;
    });
    setTypingStage(convId, null);
    if (newMemory) toast.success('已自动写入向量记忆', { description: `[${newMemory.category}] ${newMemory.content.slice(0, 40)}` });
    if (out.handoff) toast.warning('客户已转人工', { description: `${convNow.name} · ${INTENT_LABEL[intent]}` });
  }, [commit]);

  /* ------------------------------ store API ------------------------------ */

  const api: AppStore = useMemo(() => {
    const A: AppStore = {
      ...state,
      typing,
      activeSop,
      totalUnread: state.conversations.reduce((a, c) => a + c.unreadCount, 0),
      onlineAccounts: state.accounts.filter((a) => a.enabled && a.status !== 'offline').length,
      setTheme: (theme) => commit((s) => ({ ...s, theme })),

      sendHumanMessage: (convId, text, sticker) => {
        const base = nowIso();
        const msgs: ChatMessage[] = [];
        if (text.trim()) msgs.push({ id: uid('m'), sender: 'human', type: 'text', content: text.trim(), timestamp: base });
        if (sticker) {
          const emo = ref.current.emotions.find((e) => e.id === sticker.categoryId);
          msgs.push({ id: uid('m'), sender: 'human', type: 'sticker', content: sticker.caption, stickerUrl: sticker.imageUrl, stickerLabel: sticker.label, stickerEmotion: emo?.name, timestamp: base });
        }
        if (!msgs.length) return;
        commit((s) => {
          let n = updateConv(s, convId, (c) => ({ ...c, messages: [...c.messages, ...msgs], aiManaged: false, updatedAt: base, unreadCount: 0 }));
          n = { ...n, handoffs: n.handoffs.map((h) => (h.conversationId === convId && h.status === 'open' ? { ...h, status: 'handled' as const } : h)) };
          if (sticker) n = { ...n, stickers: n.stickers.map((x) => (x.id === sticker.id ? { ...x, usageCount: x.usageCount + 1 } : x)) };
          return n;
        });
      },

      simulateCustomerMessage: async (convId, text) => {
        const t = text.trim();
        if (!t) return;
        const conv = ref.current.conversations.find((c) => c.id === convId);
        if (!conv) return;
        const m: ChatMessage = { id: uid('m'), sender: 'customer', type: 'text', content: t, timestamp: nowIso() };
        commit((s) => updateConv(s, convId, (c) => ({ ...c, messages: [...c.messages, m], updatedAt: m.timestamp, unreadCount: 0 })));
        if (conv.aiManaged) await runAiPipeline(convId, t);
        else commit((s) => updateConv(s, convId, (c) => ({ ...c, unreadCount: c.unreadCount + 1 })));
      },

      reanalyzeCustomer: async (convId) => {
        await sleep(1100);
        const conv = ref.current.conversations.find((c) => c.id === convId);
        if (!conv) return { tags: 0, memories: 0 };
        let tagsAdded: CustomerConversation['tags'] = [];
        const memAdd: VectorMemory[] = [];
        for (const m of conv.messages.filter((x) => x.sender === 'customer')) {
          const ts = extractTags(m.content, [...conv.tags, ...tagsAdded], { channel: conv.channel, timestamp: m.timestamp, messageId: m.id });
          tagsAdded = [...tagsAdded, ...ts];
          const ex = extractMemory(m.content);
          if (ex) {
            const exists = [...ref.current.memories, ...memAdd].some((x) => x.customerId === convId && x.content === ex.content);
            if (!exists) memAdd.push({ id: uid('mem'), customerId: convId, category: ex.category, content: ex.content, keywords: ex.keywords, embeddingPreview: embed8(ex.content), createdAt: nowIso(), recallCount: 0, source: 'auto' });
          }
        }
        commit((s) => {
          let n = updateConv(s, convId, (c) => {
            const withTags = { ...c, tags: [...c.tags, ...tagsAdded] };
            return { ...withTags, portrait: analyzePortrait(withTags, true) };
          });
          if (memAdd.length) n = { ...n, memories: [...memAdd, ...n.memories] };
          return n;
        });
        return { tags: tagsAdded.length, memories: memAdd.length };
      },

      addManualMemory: (customerId, category, content) => {
        const c = content.trim();
        if (!c) return;
        commit((s) => ({ ...s, memories: [{ id: uid('mem'), customerId, category, content: c, keywords: [], embeddingPreview: embed8(c), createdAt: nowIso(), recallCount: 0, source: 'manual' }, ...s.memories] }));
        toast.success('已写入向量库', { description: c.slice(0, 40) });
      },
      togglePinMemory: (id) => commit((s) => ({ ...s, memories: s.memories.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m)) })),
      deleteMemory: (id) => commit((s) => ({ ...s, memories: s.memories.filter((m) => m.id !== id) })),

      addCustomerTag: (convId, label) => {
        const l = label.trim().replace(/^#/, '');
        if (!l) return;
        commit((s) => updateConv(s, convId, (c) => (c.tags.some((t) => t.label === l) ? c : { ...c, tags: [...c.tags, { label: l, tone: toneFor(l), source: 'manual' }] })));
      },
      removeCustomerTag: (convId, label) => commit((s) => updateConv(s, convId, (c) => ({ ...c, tags: c.tags.filter((t) => t.label !== label) }))),
      toggleAiManaged: (convId) => commit((s) => updateConv(s, convId, (c) => ({ ...c, aiManaged: !c.aiManaged }))),
      setConversationSop: (convId, sopId) => commit((s) => updateConv(s, convId, (c) => ({ ...c, activeSopId: sopId }))),
      markRead: (convId) => commit((s) => updateConv(s, convId, (c) => (c.unreadCount ? { ...c, unreadCount: 0 } : c))),

      spawnIncomingLead: () => {
        const pool = LEAD_POOL[Math.floor(Math.random() * LEAD_POOL.length)];
        const acc = ref.current.accounts.find((a) => a.platform === pool.channel && a.enabled) ?? ref.current.accounts.find((a) => a.enabled) ?? ref.current.accounts[0];
        const id = uid('c');
        const conv: CustomerConversation = {
          id, name: pool.name, avatarText: pool.name.slice(0, 1), avatarGradient: pool.grad, channel: pool.channel, accountId: acc?.id ?? '', accountName: acc?.name ?? '未绑定账号',
          unreadCount: 1, aiManaged: true, activeSopId: acc?.boundSopId ?? ref.current.sops[0]?.id ?? '', tags: [{ label: '新线索', tone: toneFor('新线索'), source: 'ai' }],
          portrait: { intentScore: 25, stage: 'new', sentiment: 'neutral', industry: '待识别', role: '待识别', budget: '未知', painPoints: [], bestContactWindow: '待观察', commStyle: '待观察', estimatedValue: '—', radarMetrics: { intent: 25, trust: 28, urgency: 25, budgetFit: 30, engagement: 35 }, nextBestAction: '先破冰，问清需求与预算。', lastAnalyzedAt: nowIso() },
          messages: [{ id: uid('m'), sender: 'customer', type: 'text', content: pool.text, timestamp: nowIso() }],
          updatedAt: nowIso(),
        };
        commit((s) => ({ ...s, conversations: [conv, ...s.conversations] }));
        void runAiPipeline(id, pool.text);
        return id;
      },

      addConnectedAccount: (a) => {
        const acc: ConnectedAccount = {
          id: uid('acc'), name: a.name, platform: a.platform, avatarColor: CHANNEL_META[a.platform].color, accountId: a.accountId ?? `${a.platform}_${Math.random().toString(16).slice(2, 10)}`,
          status: 'online', boundSopId: a.boundSopId ?? ref.current.sops.find((s) => s.isActiveDefault)?.id ?? ref.current.sops[0]?.id ?? '', boundPersona: a.boundPersona ?? '亲切真诚的销售顾问',
          todayMessages: 0, activeChats: 0, connectedAt: nowIso(), enabled: true,
        };
        commit((s) => ({ ...s, accounts: [acc, ...s.accounts] }));
        return acc;
      },
      toggleAccount: (id) => commit((s) => ({ ...s, accounts: s.accounts.map((a) => (a.id === id ? { ...a, enabled: !a.enabled, status: !a.enabled ? 'online' : 'offline' } : a)) })),
      deleteAccount: (id) => commit((s) => ({ ...s, accounts: s.accounts.filter((a) => a.id !== id) })),
      updateAccountSop: (id, sopId) =>
        commit((s) => ({
          ...s,
          accounts: s.accounts.map((a) => (a.id === id ? { ...a, boundSopId: sopId } : a)),
          conversations: s.conversations.map((c) => (c.accountId === id ? { ...c, activeSopId: sopId } : c)),
        })),
      bindSopToAccounts: (sopId, accountIds) =>
        commit((s) => {
          const targetSet = new Set(accountIds);
          const fallbackSopId = s.sops.find((x) => x.id !== sopId && x.isActiveDefault)?.id ?? s.sops.find((x) => x.id !== sopId)?.id ?? sopId;
          const nextAccounts = s.accounts.map((a) => {
            if (targetSet.has(a.id)) return { ...a, boundSopId: sopId };
            if (a.boundSopId === sopId && !targetSet.has(a.id)) return { ...a, boundSopId: fallbackSopId };
            return a;
          });
          const accMap = new Map(nextAccounts.map((a) => [a.id, a.boundSopId]));
          return {
            ...s,
            accounts: nextAccounts,
            conversations: s.conversations.map((c) => {
              const bound = accMap.get(c.accountId);
              return bound ? { ...c, activeSopId: bound } : c;
            }),
          };
        }),

      addEmotionCategory: (c) => {
        const cat: EmotionCategory = {
          id: uid('emo'), name: c.name, englishKey: c.englishKey ?? 'custom', description: c.description ?? '自定义情绪分类', color: c.color ?? '#14b8a6',
          triggerKeywords: c.triggerKeywords ?? [], triggerIntents: c.triggerIntents ?? [], sendProbability: c.sendProbability ?? 60, cooldownRounds: c.cooldownRounds ?? 3,
        };
        commit((s) => ({ ...s, emotions: [...s.emotions, cat] }));
        return cat;
      },
      updateEmotionCategory: (id, patch) => commit((s) => ({ ...s, emotions: s.emotions.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),
      deleteEmotionCategory: (id) => commit((s) => ({ ...s, emotions: s.emotions.filter((e) => e.id !== id), stickers: s.stickers.filter((x) => x.categoryId !== id) })),
      addSticker: (st) => commit((s) => ({ ...s, stickers: [...s.stickers, { ...st, id: uid('stk'), usageCount: 0, enabled: st.enabled ?? true }] })),
      toggleSticker: (id) => commit((s) => ({ ...s, stickers: s.stickers.map((x) => (x.id === id ? { ...x, enabled: !x.enabled } : x)) })),
      deleteSticker: (id) => commit((s) => ({ ...s, stickers: s.stickers.filter((x) => x.id !== id) })),
      updateHumanLikeConfig: (patch) => commit((s) => ({ ...s, humanLike: { ...s.humanLike, ...patch } })),

      saveSopWorkflow: (w) =>
        commit((s) => {
          const exists = s.sops.some((x) => x.id === w.id);
          const sops = exists ? s.sops.map((x) => (x.id === w.id ? { ...w, updatedAt: nowIso(), isActiveDefault: x.isActiveDefault } : x)) : [...s.sops, { ...w, updatedAt: nowIso() }];
          return { ...s, sops };
        }),
      updateSopWorkflow: (id, patch) => commit((s) => ({ ...s, sops: s.sops.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: nowIso() } : x)) })),
      setDefaultSop: (id) => commit((s) => ({ ...s, sops: s.sops.map((x) => ({ ...x, isActiveDefault: x.id === id })) })),
      deleteSopWorkflow: (id) =>
        commit((s) => {
          if (s.sops.length <= 1) return s;
          const rest = s.sops.filter((x) => x.id !== id);
          if (!rest.some((x) => x.isActiveDefault)) rest[0] = { ...rest[0], isActiveDefault: true };
          const fallback = rest.find((x) => x.isActiveDefault)!.id;
          return { ...s, sops: rest, conversations: s.conversations.map((c) => (c.activeSopId === id ? { ...c, activeSopId: fallback } : c)), accounts: s.accounts.map((a) => (a.boundSopId === id ? { ...a, boundSopId: fallback } : a)) };
        }),
      incrementSopRuns: (id) => commit((s) => ({ ...s, sops: s.sops.map((x) => (x.id === id ? { ...x, runsCount: x.runsCount + 1 } : x)) })),

      saveProduct: (p) =>
        commit((s) => {
          if (p.id && s.products.some((x) => x.id === p.id)) return { ...s, products: s.products.map((x) => (x.id === p.id ? ({ ...p, id: p.id! } as SalesProduct) : x)) };
          return { ...s, products: [...s.products, { ...p, id: uid('p') }] };
        }),
      deleteProduct: (id) => commit((s) => ({ ...s, products: s.products.filter((x) => x.id !== id) })),
      createOutreachPlan: (p) => commit((s) => ({ ...s, outreach: [{ ...p, id: uid('o') }, ...s.outreach] })),
      toggleOutreachPlan: (id) => commit((s) => ({ ...s, outreach: s.outreach.map((o) => (o.id === id ? { ...o, enabled: !o.enabled } : o)) })),
      runDueOutreach: () => {
        const now = Date.now();
        let sent = 0;
        commit((s) => {
          let n = s;
          const outreach = s.outreach.map((o) => {
            if (!o.enabled || new Date(o.scheduledAt).getTime() > now) return o;
            sent++;
            const prod = s.products.find((p) => p.id === o.productId);
            const text = o.messageTemplate
              .replace('{product_name}', prod?.name ?? '').replace('{selling_points}', (prod?.sellingPoints ?? []).slice(0, 2).join('、')).replace('{link}', prod?.link ?? '');
            const target = n.conversations.find((c) => c.name.startsWith(o.targetId));
            if (target) n = updateConv(n, target.id, (c) => ({ ...c, messages: [...c.messages, { id: uid('m'), sender: 'ai', type: 'text', content: text, timestamp: nowIso() }], updatedAt: nowIso() }));
            return { ...o, lastSentAt: nowIso(), scheduledAt: o.intervalMinutes > 0 ? new Date(now + o.intervalMinutes * 60000).toISOString() : o.scheduledAt, enabled: o.intervalMinutes > 0 ? o.enabled : false };
          });
          return { ...n, outreach };
        });
        return sent;
      },
      replyHandoff: (handoffId, text) => {
        const h = ref.current.handoffs.find((x) => x.id === handoffId);
        if (!h || !text.trim()) return;
        commit((s) => {
          let n: PersistedState = { ...s, handoffs: s.handoffs.map((x) => (x.id === handoffId ? { ...x, status: 'handled', replies: [...x.replies, { text: text.trim(), at: nowIso(), by: 'sales-admin' }] } : x)) };
          n = updateConv(n, h.conversationId, (c) => ({ ...c, aiManaged: false, messages: [...c.messages, { id: uid('m'), sender: 'human', type: 'text', content: text.trim(), timestamp: nowIso() }], updatedAt: nowIso() }));
          return n;
        });
      },
      resetDemoData: () => {
        try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
        const fresh = initialState();
        fresh.theme = ref.current.theme;
        ref.current = fresh;
        setState(fresh);
        setTyping({});
        toast.success('已重置为初始演示数据');
      },
    };
    return A;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, typing, activeSop, commit, runAiPipeline]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
