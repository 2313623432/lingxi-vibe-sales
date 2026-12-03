import type { Node, Edge } from '@xyflow/react';

export type ChannelType = 'wecom' | 'wechat' | 'xiaohongshu' | 'douyin' | 'feishu';

export const CHANNEL_META: Record<ChannelType, { label: string; short: string; color: string; bg: string; desc: string }> = {
  wecom: { label: '企业微信', short: '企微', color: '#2563eb', bg: 'bg-blue-50 text-blue-700 border-blue-200', desc: '对外获客、售前咨询、转人工' },
  wechat: { label: '个人微信', short: '微信', color: '#16a34a', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', desc: '私域运营、社群、朋友圈触达' },
  xiaohongshu: { label: '小红书私信', short: '小红书', color: '#e11d48', bg: 'bg-rose-50 text-rose-700 border-rose-200', desc: '笔记评论/私信引流，合规软转化' },
  douyin: { label: '抖音私信', short: '抖音', color: '#0f172a', bg: 'bg-slate-100 text-slate-800 border-slate-300', desc: '短视频评论线索、私信自动接待' },
  feishu: { label: '飞书', short: '飞书', color: '#0891b2', bg: 'bg-cyan-50 text-cyan-700 border-cyan-200', desc: 'B2B 大客户协同、群聊机器人' },
};

export interface ConnectedAccount {
  id: string;
  name: string;
  platform: ChannelType;
  avatarColor: string;
  accountId: string;
  status: 'online' | 'offline' | 'syncing';
  boundSopId: string;
  boundPersona: string;
  todayMessages: number;
  activeChats: number;
  connectedAt: string;
  enabled: boolean;
}

export interface EmotionCategory {
  id: string;
  name: string;
  englishKey: string;
  description: string;
  color: string;
  triggerKeywords: string[];
  triggerIntents: string[];
  sendProbability: number; // 0-100
  cooldownRounds: number;
  builtIn?: boolean;
}

export interface StickerItem {
  id: string;
  categoryId: string;
  label: string;
  caption: string;
  imageUrl: string;
  enabled: boolean;
  usageCount: number;
  isCustom?: boolean;
}

export type MemoryCategory = '核心需求' | '预算线索' | '个人偏好' | '异议记录' | '生活细节';
export const MEMORY_CATEGORIES: MemoryCategory[] = ['核心需求', '预算线索', '个人偏好', '异议记录', '生活细节'];

export interface VectorMemory {
  id: string;
  customerId: string;
  category: MemoryCategory;
  content: string;
  keywords: string[];
  embeddingPreview: number[];
  createdAt: string;
  recallCount: number;
  pinned?: boolean;
  source?: 'chat' | 'manual' | 'auto';
}

export interface RecalledMemory {
  memoryId: string;
  content: string;
  similarity: number;
  category: string;
}

export interface AiTraceMeta {
  recalledMemories: RecalledMemory[];
  latencyMs: number;
  sopName: string;
  matchedNodes: string[];
  humanLikeStrategy: string;
  emotionTriggered?: string;
  newMemoryExtracted?: string;
  newTagsAdded?: string[];
}

export interface ChatMessage {
  id: string;
  sender: 'customer' | 'ai' | 'human' | 'system';
  type: 'text' | 'sticker' | 'card';
  content: string;
  stickerUrl?: string;
  stickerLabel?: string;
  stickerEmotion?: string;
  timestamp: string;
  aiTrace?: AiTraceMeta;
}

export type SalesStage = 'new' | 'nurturing' | 'objection' | 'high_intent' | 'handoff' | 'won';
export type Sentiment = 'positive' | 'neutral' | 'hesitant' | 'resistant';

export const STAGE_META: Record<SalesStage, { label: string; cls: string }> = {
  new: { label: '新线索', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  nurturing: { label: '培育中', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  objection: { label: '异议处理', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  high_intent: { label: '高意向', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  handoff: { label: '转人工', cls: 'bg-red-50 text-red-700 border-red-200' },
  won: { label: '已成交', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
};

export const SENTIMENT_META: Record<Sentiment, { label: string; cls: string }> = {
  positive: { label: '积极', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  neutral: { label: '中性', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  hesitant: { label: '犹豫', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  resistant: { label: '抗拒', cls: 'bg-red-50 text-red-700 border-red-200' },
};

export interface RadarMetrics {
  intent: number;
  trust: number;
  urgency: number;
  budgetFit: number;
  engagement: number;
}

export interface CustomerPortrait {
  intentScore: number;
  stage: SalesStage;
  sentiment: Sentiment;
  industry: string;
  role: string;
  budget: string;
  painPoints: string[];
  bestContactWindow: string;
  commStyle: string;
  estimatedValue: string;
  radarMetrics: RadarMetrics;
  nextBestAction: string;
  lastAnalyzedAt: string;
}

export interface TagEvidence {
  quote: string;
  reasoning: string;
  confidence: number; // 0-100
  channel: ChannelType;
  timestamp: string;
  messageId?: string;
  memorySnippet?: string;
}

export interface CustomerTag {
  label: string;
  tone: string; // tailwind classes
  source: 'ai' | 'manual';
  evidence?: TagEvidence;
}

export interface CustomerConversation {
  id: string;
  name: string;
  avatarText: string;
  avatarGradient: string; // css gradient
  channel: ChannelType;
  accountId: string;
  accountName: string;
  unreadCount: number;
  aiManaged: boolean;
  activeSopId: string;
  tags: CustomerTag[];
  portrait: CustomerPortrait;
  messages: ChatMessage[];
  updatedAt: string;
}

export type SopNodeType =
  | 'start'
  | 'schedule'
  | 'vector_recall'
  | 'intent'
  | 'condition'
  | 'llm'
  | 'retention'
  | 'sticker'
  | 'memory_write'
  | 'followup'
  | 'handoff'
  | 'end';

export interface SopNodeData extends Record<string, unknown> {
  type: SopNodeType;
  title: string;
  description?: string;
  config: Record<string, any>;
  runState?: 'idle' | 'running' | 'done' | 'skipped';
  runMs?: number;
}

export type SopFlowNode = Node<SopNodeData, 'sop'>;
export type SopFlowEdge = Edge;

export interface SopClarificationQuestion {
  id: string;
  topic: string;
  quoteFromDoc: string;
  question: string;
  options: string[];
  multiSelect?: boolean;
  answer?: string;
  customInput?: string;
}

export type SopIndustry = 'online_course' | 'xiaohongshu' | 'b2b_saas' | 'custom';

export interface VibeSopWorkflow {
  id: string;
  name: string;
  industry: SopIndustry;
  industryLabel: string;
  description: string;
  rawDocument: string;
  clarifications: SopClarificationQuestion[];
  nodes: SopFlowNode[];
  edges: SopFlowEdge[];
  isActiveDefault?: boolean;
  updatedAt: string;
  runsCount: number;
}

export interface SalesProduct {
  id: string;
  name: string;
  category: string;
  price: string;
  link: string;
  description: string;
  sellingPoints: string[];
  painPoints: string[];
  objections: string[];
  audience: string[];
  enabled: boolean;
}

export interface SalesOutreachPlan {
  id: string;
  name: string;
  productId: string;
  targetType: 'person' | 'group';
  targetId: string;
  segment: string;
  messageTemplate: string;
  scheduledAt: string;
  intervalMinutes: number;
  enabled: boolean;
  lastSentAt?: string | null;
}

export interface SalesHandoff {
  id: string;
  conversationId: string;
  customerName: string;
  channel: ChannelType;
  reason: string;
  summary: string;
  status: 'open' | 'handled' | 'closed';
  createdAt: string;
  replies: { text: string; at: string; by: string }[];
}

export interface HumanLikeConfig {
  splitMessages: boolean;
  typingDelayMin: number; // ms
  typingDelayMax: number; // ms
  familiarity: number; // 0-100 口语化亲密度
  quietHoursEnabled: boolean;
  quietStart: string;
  quietEnd: string;
  emojiInText: boolean;
  persona: string;
}

export type TypingStage = 'recalling' | 'sop_matching' | 'sticker' | 'composing' | null;
