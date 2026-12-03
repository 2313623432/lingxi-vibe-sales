import type {
  ChannelType,
  ChatMessage,
  CustomerConversation,
  CustomerPortrait,
  CustomerTag,
  EmotionCategory,
  HumanLikeConfig,
  MemoryCategory,
  SalesProduct,
  SalesStage,
  Sentiment,
  StickerItem,
  VibeSopWorkflow,
} from '@/types';
import type { SopRuntime } from '@/data/sopTemplates';
import type { RecallHit } from '@/lib/vector';
import { toneFor } from '@/data/mockSeed';

export type Intent =
  | 'handoff' | 'objection' | 'complaint' | 'purchase' | 'price' | 'question'
  | 'greeting' | 'memory_probe' | 'ack' | 'general';

export const INTENT_LABEL: Record<Intent, string> = {
  handoff: '转人工 / 报价合同', objection: '拒绝 / 异议', complaint: '投诉不满', purchase: '购买意向', price: '价格咨询',
  question: '产品咨询', greeting: '问候破冰', memory_probe: '记忆考察', ack: '确认 / 感谢', general: '普通对话',
};

export function classifyIntent(text: string): Intent {
  const t = text.trim();
  if (/转人工|找人工|真人|人工客服|报价单|合同|私有化|定制开发|退费|退款|发票|对公/.test(t)) return 'handoff';
  if (/投诉|不满|太慢|失望|骗子|垃圾|生气|差评/.test(t)) return 'complaint';
  if (/太贵|贵了|太高|算了|再看看|不买|不报|不要了|没时间|没空|考虑一下|犹豫|商量|不需要|便宜点|先不|坚持不下来|怕.*不/.test(t)) return 'objection';
  if (/还记得|记得我|记得吗|上次|之前说|之前聊|我之前/.test(t)) return 'memory_probe';
  if (/怎么买|买|下单|付款|报名|链接|就这个|预约|试听|成交|被种草|加微|福利/.test(t)) return 'purchase';
  if (/多少钱|价格|费用|怎么收费|收费|多少一|几块|优惠|分期/.test(t)) return 'price';
  if (/怎么|能不能|可以|区别|功能|接入|对比|有没有|是否|支持|效果|适合|吗[？?]?$/.test(t)) return 'question';
  if (/^(你好|您好|在吗|哈喽|hi|hello|早上好|早安|晚上好|嗨)/i.test(t)) return 'greeting';
  if (/^(谢谢|好的|嗯|哦|行|ok|好吧|收到|明白)/i.test(t)) return 'ack';
  return 'general';
}

export const INTENT_EMOTION: Record<Intent, string> = {
  handoff: 'emo-think', objection: 'emo-retain', complaint: 'emo-sorry', purchase: 'emo-happy', price: 'emo-think',
  question: 'emo-think', greeting: 'emo-greet', memory_probe: 'emo-happy', ack: 'emo-playful', general: 'emo-greet',
};

/* ---------------------- memory extraction & tags ---------------------- */

export function extractMemory(text: string): { category: MemoryCategory; content: string; keywords: string[] } | null {
  const t = text.trim();
  if (t.length < 6) return null;
  const clip = t.length > 54 ? t.slice(0, 54) + '…' : t;
  const kw = (re: RegExp) => Array.from(new Set((t.match(re) ?? []).slice(0, 4)));
  if (/\d+(\.\d+)?\s*(万|元|块|k|K|千)/.test(t) || /预算|分期|多少钱/.test(t))
    return { category: '预算线索', content: `客户提到预算 / 价格：「${clip}」`, keywords: kw(/\d+(\.\d+)?\s*(万|元|块|k|K|千)|预算|分期/g) };
  if (/太贵|贵了|算了|再看看|不买|不报|没时间|考虑|犹豫|商量|不需要|便宜点|先不|坚持不下来/.test(t))
    return { category: '异议记录', content: `客户表达顾虑：「${clip}」`, keywords: kw(/太贵|贵了|算了|再看看|不报|没时间|考虑|犹豫|商量|坚持不下来/g) };
  if (/周[一二三四五六日天末]|晚上|早上|下午|\d+点|工作日|周末/.test(t))
    return { category: '个人偏好', content: `时间 / 沟通偏好：「${clip}」`, keywords: kw(/周[一二三四五六日天末]|晚上|早上|下午|\d+点|工作日|周末/g) };
  if (/孩子|儿子|女儿|宝宝|老公|老婆|年级|初[一二三]|高[一二三]|小学|\d+\s*岁|公司|团队|\d+\s*人/.test(t))
    return { category: '核心需求', content: `客户背景 / 需求：「${clip}」`, keywords: kw(/孩子|儿子|女儿|宝宝|老公|老婆|年级|初[一二三]|高[一二三]|小学|\d+\s*岁|公司|团队|\d+\s*人/g) };
  if (/想了解|想买|想问|需要|想要|有没有|能不能|适合/.test(t))
    return { category: '核心需求', content: `客户诉求：「${clip}」`, keywords: kw(/想了解|想买|想问|需要|想要|有没有|能不能|适合/g) };
  return null;
}

const TAG_RULES: [RegExp, string, string][] = [
  [/太贵|贵了|便宜点|优惠|折扣/, '价格敏感', '检测到价格抗拒或议价信号，表明客户对单价与性价比高度关注。'],
  [/商量|老公|老婆|家里人/, '需要商量', '客户提及需与家人共同决策，属于多决策人场景，需提供可转发的试听/方案资料。'],
  [/没时间|太忙|没空|加班/, '时间紧张', '客户表达时间受限顾虑，推进时应强调轻量体验与灵活排期。'],
  [/报价|合同|发票|对公/, '要求报价', '客户主动索取正式报价单或合同流程，具备明确采购推进信号。'],
  [/转人工|找人工|真人/, '要求转人工', '客户明确表达由人工顾问对接的诉求，已触发高优先级人工介入。'],
  [/怎么买|下单|付款|报名|链接|就这个|被种草/, '高意向询单', '客户主动询问购买方式或表达强烈种草意向，处于临门一脚转化阶段。'],
  [/早上|早间|早安/, '早间活跃', '客户在早间时段互动积极，适合配置早间定时触达策略。'],
  [/晚上|晚间|8点|八点/, '晚间活跃', '客户倾向在晚间下班后沟通，建议把主动跟进安排在晚间黄金时段。'],
  [/干皮|油皮|敏感肌|混合皮/, '肤质已识别', '对话中明确提及肤质特征，可作为垂类精准种草的核心依据。'],
  [/投诉|不满|失望|差评/, '情绪风险', '检测到明显负面情绪或不满表达，需优先道歉安抚并及时人工介入。'],
  [/抖音/, '抖音来源', '客户由抖音短视频/直播间私信触达进线。'],
  [/小红书/, '小红书来源', '客户由小红书笔记评论或私信引流进线。'],
  [/试听/, '关注试听', '客户关注免费试听体验，可通过先体验后决策降低心理门槛。'],
  [/分期/, '关注分期', '客户对分期免息方案有明显兴趣，可有效缓解一次性付费压力。'],
  [/竞品|现在用的|在用/, '竞品用户', '客户当前正在使用同类竞品，可围绕对方痛点（机械回复、失忆）展开对比转化。'],
  [/团队|\d+\s*人/, '团队规模已知', '对话中披露了团队人数规模，便于评估企业级套餐客单价。'],
  [/坚持不下来/, '担心坚持', '客户担心后续无法坚持或效果落空，需强化督学服务与阶段反馈保障。'],
  [/学生党|大[一二三四]|大学生/, '学生党', '客户明确自称学生群体，偏好高性价比与活动日优惠。'],
];

export function extractTags(
  text: string,
  existing: CustomerTag[],
  meta?: { channel?: ChannelType; timestamp?: string; messageId?: string },
): CustomerTag[] {
  const out: CustomerTag[] = [];
  const quote = text.trim().slice(0, 80);
  for (const [re, label, reasoning] of TAG_RULES) {
    if (re.test(text) && !existing.some((t) => t.label === label) && !out.some((t) => t.label === label)) {
      out.push({
        label,
        tone: toneFor(label),
        source: 'ai',
        evidence: {
          quote,
          reasoning,
          confidence: 88 + (label.length % 10),
          channel: meta?.channel ?? 'wecom',
          timestamp: meta?.timestamp ?? new Date().toISOString(),
          messageId: meta?.messageId,
        },
      });
    }
  }
  return out;
}

/* ---------------------- portrait analysis ---------------------- */

const clamp = (n: number, a = 0, b = 100) => Math.max(a, Math.min(b, Math.round(n)));

const DELTA: Record<Intent, number> = { handoff: 14, objection: -9, complaint: -14, purchase: 20, price: 8, question: 5, greeting: 2, memory_probe: 6, ack: 2, general: 1 };

const NEXT_ACTION: Record<SalesStage, string> = {
  new: '先破冰，问清行业、需求与预算，并写入向量记忆。',
  nurturing: '继续培育：结合记忆推荐方案，并约一次试听 / 演示。',
  objection: '先共情，再发体验券 + 免费试听，必要时约决策人一起看。',
  high_intent: '合规发送福利官名片 / 付款链接，限时福利推进成交。',
  handoff: '销售主管 30 分钟内回访，带上上下文摘要与合同模板。',
  won: '发送服务周报，邀请转介绍并推荐复购方案。',
};

export function analyzePortrait(conv: CustomerConversation, fromScratch = false): CustomerPortrait {
  const custMsgs = conv.messages.filter((m) => m.sender === 'customer');
  const prev = conv.portrait;
  let score = fromScratch ? 30 : prev.intentScore;
  let objections = 0, purchases = 0, handoffs = 0, prices = 0, positives = 0;
  const list = fromScratch ? custMsgs : custMsgs.slice(-1);
  for (const m of custMsgs) {
    const i = classifyIntent(m.content);
    if (i === 'objection') objections++;
    if (i === 'purchase') purchases++;
    if (i === 'handoff') handoffs++;
    if (i === 'price') prices++;
    if (i === 'purchase' || i === 'ack' || /谢谢|太好|喜欢|贴心/.test(m.content)) positives++;
  }
  for (const m of list) score += DELTA[classifyIntent(m.content)];
  if (prev.stage === 'won') score = Math.max(score, 95);
  score = clamp(score, 5, 99);

  const lastIntent = custMsgs.length ? classifyIntent(custMsgs[custMsgs.length - 1].content) : 'general';
  let stage: SalesStage = prev.stage;
  if (prev.stage !== 'won') {
    if (handoffs > 0 && (lastIntent === 'handoff' || prev.stage === 'handoff')) stage = 'handoff';
    else if (lastIntent === 'objection') stage = 'objection';
    else if (score >= 72) stage = 'high_intent';
    else if (custMsgs.length <= 1) stage = 'new';
    else stage = 'nurturing';
  }
  let sentiment: Sentiment = 'neutral';
  if (lastIntent === 'objection') sentiment = objections >= 3 ? 'resistant' : 'hesitant';
  else if (lastIntent === 'complaint') sentiment = 'resistant';
  else if (positives > 0 || score >= 70) sentiment = 'positive';

  const radar = {
    intent: score,
    trust: clamp(40 + custMsgs.length * 6 + positives * 8 - objections * 4),
    urgency: clamp(25 + purchases * 22 + handoffs * 12 + (/今天|今晚|马上|尽快|下周/.test(custMsgs.map((m) => m.content).join('')) ? 18 : 0)),
    budgetFit: clamp(70 - objections * 10 + (prices ? 4 : 0) + (conv.messages.some((m) => /预算|\d+\s*(万|元)/.test(m.content)) ? 10 : 0)),
    engagement: clamp(30 + custMsgs.length * 9),
  };
  return {
    ...prev,
    intentScore: score,
    stage,
    sentiment,
    radarMetrics: radar,
    nextBestAction: NEXT_ACTION[stage],
    lastAnalyzedAt: new Date().toISOString(),
  };
}

/* ---------------------- sticker choice ---------------------- */

export function pickSticker(
  emotionId: string,
  emotions: EmotionCategory[],
  stickers: StickerItem[],
  conv: CustomerConversation,
  strong: boolean,
): { sticker: StickerItem; emotion: EmotionCategory } | null {
  const emotion = emotions.find((e) => e.id === emotionId);
  if (!emotion) return null;
  const pool = stickers.filter((s) => s.categoryId === emotionId && s.enabled);
  if (!pool.length) return null;
  if (!strong) {
    const recent = conv.messages.filter((m) => m.sender === 'ai').slice(-Math.max(1, emotion.cooldownRounds));
    if (recent.some((m) => m.type === 'sticker' && m.stickerEmotion === emotion.name)) return null;
    if (Math.random() * 100 > emotion.sendProbability) return null;
  }
  const sorted = [...pool].sort((a, b) => a.usageCount - b.usageCount);
  const candidates = sorted.slice(0, Math.min(2, sorted.length));
  return { sticker: candidates[Math.floor(Math.random() * candidates.length)], emotion };
}

/* ---------------------- reply composition ---------------------- */

export interface ComposeInput {
  intent: Intent;
  text: string;
  conv: CustomerConversation;
  hits: RecallHit[];
  sop?: VibeSopWorkflow;
  rt: SopRuntime;
  cfg: HumanLikeConfig;
  products: SalesProduct[];
  objectionCount: number;
}

export interface ComposeOutput {
  bubbles: string[];
  card?: string;
  emotionId: string;
  strategy: string;
  matchedNodes: string[];
  handoff?: { reason: string; summary: string };
  strong: boolean;
}

function snip(content: string): string {
  const c = content.replace(/^[^：:]*[：:]/, '').replace(/[「」]/g, '').trim();
  const first = c.split(/[，。；;,]/)[0];
  return first.length > 26 ? first.slice(0, 26) + '…' : first;
}

function productFor(industry: string | undefined, products: SalesProduct[]): SalesProduct | undefined {
  const en = products.filter((p) => p.enabled);
  const id = industry === 'online_course' ? 'p2' : industry === 'xiaohongshu' ? 'p3' : industry === 'b2b_saas' ? 'p1' : '';
  return en.find((p) => p.id === id) ?? en[0];
}

export function splitBubbles(text: string, enabled: boolean): string[] {
  if (!enabled || text.length < 28) return [text];
  const idx: number[] = [];
  for (let i = 8; i < text.length - 6; i++) if ('～。！？，~'.includes(text[i])) idx.push(i);
  if (!idx.length) return [text];
  const mid = text.length / 2;
  const cut = idx.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a));
  const a = text.slice(0, cut + 1).trim();
  const b = text.slice(cut + 1).trim();
  return b ? [a, b] : [a];
}

export function humanize(text: string, familiarity: number): string {
  let t = text.trim();
  if (familiarity >= 60) {
    t = t.replace(/您好，?/g, '').replace(/请问/g, '想问下').replace(/非常/g, '特别');
    if (/[。]$/.test(t)) t = t.replace(/。$/, '～');
  }
  return t;
}

export function polishText(text: string, familiarity = 70): string {
  let t = text.trim();
  if (!t) return t;
  t = t
    .replace(/您好[，,！!]?/g, '哈喽～')
    .replace(/感谢您的(咨询|关注|支持)/g, '谢谢你来找我呀')
    .replace(/请问您/g, '想问下你')
    .replace(/如有(任何)?疑问[，,]?(请)?随时(联系|咨询)我们?/g, '有啥想问的随时找我哈')
    .replace(/我们将为您/g, '我来帮你')
    .replace(/为您/g, '帮你')
    .replace(/。$/g, '～');
  if (familiarity >= 60 && !/[～~！!？?]$/.test(t)) t += '～';
  return t;
}

export function composeReply(i: ComposeInput): ComposeOutput {
  const { intent, conv, hits, rt, cfg, objectionCount } = i;
  const industry = i.sop?.industry;
  const top = hits[0];
  const T = rt.matchedNodeTitles;
  const callName = conv.name.replace(/（.*）/, '');
  const prod = productFor(industry, i.products);
  const split = (s: string) => splitBubbles(humanize(s, cfg.familiarity), cfg.splitMessages);
  const recallNode = T['vector_recall'] ?? '召回长期记忆';
  const baseNodes = [recallNode, T['intent'] ?? '意图识别'];

  switch (intent) {
    case 'objection': {
      if (rt.hasRetention) {
        if (objectionCount > rt.retentionAttempts) {
          return {
            bubbles: ['好的好的，完全理解～不打扰您啦', '有任何想法随时找我，我明早再给您发个小贴士～'],
            emotionId: rt.retentionEmotionId, strong: true,
            strategy: `已挽留 ${rt.retentionAttempts} 轮，礼貌收尾并保留明早跟进`, matchedNodes: [...baseNodes, T['condition'] ?? '意图分流', T['retention'] ?? '挽留话术', '礼貌收尾'],
          };
        }
        const idx = Math.max(0, Math.min(objectionCount, rt.retentionScripts.length) - 1);
        const script = rt.retentionScripts[idx];
        const objMem = hits.find((h) => ['异议记录', '预算线索'].includes(h.memory.category)) ?? top;
        const lead = idx === 0
          ? objMem ? `我记得${snip(objMem.memory.content)}～所以我特别理解您的顾虑呀` : '理解的呀～'
          : '嗯嗯，我懂～';
        return {
          bubbles: cfg.splitMessages ? [lead, script] : [`${lead} ${script}`],
          emotionId: rt.retentionEmotionId, strong: true,
          strategy: `第 ${idx + 1}/${rt.retentionAttempts} 轮固定挽留话术${objMem ? ' + 召回历史异议个性化开场' : ''}；分句发送并配委屈卖萌表情`,
          matchedNodes: [...baseNodes, T['condition'] ?? '意图分流', T['retention'] ?? '挽留话术', T['sticker'] ?? '发送表情包'],
        };
      }
      return {
        bubbles: split(`没事的呀，不着急～我把${prod?.name ?? '方案'}的核心要点整理给你，等你想了解的时候再看就好～`),
        emotionId: 'emo-playful', strong: false,
        strategy: '该 SOP 无挽留节点，软处理：不施压、留钩子', matchedNodes: [...baseNodes, T['llm'] ?? 'AI 回复'],
      };
    }
    case 'handoff': {
      if (rt.hasHandoff) {
        const summaryParts = hits.slice(0, 3).map((h) => snip(h.memory.content));
        return {
          bubbles: split(`收到～这个我帮您对接${rt.handoffTarget}，他会带着我们刚才的聊天记录联系您，不用重复说明哦～`),
          emotionId: 'emo-think', strong: true,
          strategy: `命中转人工规则「${rt.handoffRule.slice(0, 20)}」，AI 不自行报价，附带摘要交接`,
          matchedNodes: [...baseNodes, T['condition'] ?? '意图分流', T['handoff'] ?? '转人工'],
          handoff: { reason: `客户消息：「${i.text.slice(0, 30)}」`, summary: summaryParts.length ? `召回记忆：${summaryParts.join('；')}` : `客户意向分 ${conv.portrait.intentScore}，请尽快回访。` },
        };
      }
      return {
        bubbles: split(`这块我先帮您梳理基础方案，具体报价需要结合您的需求，我们先聊聊使用场景好吗？`),
        emotionId: 'emo-think', strong: false, strategy: '该 SOP 未配置转人工节点，引导补充需求', matchedNodes: [...baseNodes, T['llm'] ?? 'AI 回复'],
      };
    }
    case 'complaint':
      return {
        bubbles: ['真的很抱歉让您有不好的体验～', '我先帮您记录下来并优先处理，您方便说下具体情况吗？'],
        emotionId: 'emo-sorry', strong: true,
        strategy: '情绪安抚优先：先道歉再收集信息，必要时转人工', matchedNodes: [...baseNodes, T['llm'] ?? 'AI 回复', T['sticker'] ?? '发送表情包'],
        handoff: rt.hasHandoff ? { reason: '客户表达投诉 / 不满', summary: `客户意向分 ${conv.portrait.intentScore}，情绪风险，需人工安抚。` } : undefined,
      };
    case 'purchase': {
      if (industry === 'xiaohongshu') {
        return {
          bubbles: ['被种草啦～太开心了😆', '我们有专属福利群，我给你发福利官名片，领券更划算～'],
          card: '福利官名片 · 小犀种草官（领专属券）',
          emotionId: 'emo-happy', strong: true,
          strategy: '合规软转私域：不出现站外导流词，用「福利官名片」卡片承接',
          matchedNodes: [...baseNodes, T['condition'] ?? '是否表达购买意向', '软转私域话术', T['sticker'] ?? '开心赞同表情'],
        };
      }
      if (industry === 'b2b_saas') {
        return {
          bubbles: split('太好了～我先把方案要点和试用入口发您，同时帮您对接销售主管安排一次演示～'),
          emotionId: 'emo-happy', strong: true, strategy: '高意向 B2B：确认意向 + 同步转人工演示',
          matchedNodes: [...baseNodes, T['llm'] ?? 'AI 回复'],
          handoff: rt.hasHandoff ? { reason: '客户表达明确购买 / 试用意向', summary: top ? `召回：${snip(top.memory.content)}` : '高意向客户，请安排演示。' } : undefined,
        };
      }
      return {
        bubbles: ['太好啦！我马上帮您锁定名额～', top ? `而且我记得${snip(top.memory.content)}，会按这个来给孩子排课，稍后把付款方式一起发您哦` : '稍后把试听链接和付款方式一起发您哦～'],
        emotionId: 'emo-happy', strong: true, strategy: '成交确认：庆祝表情 + 带入记忆做个性化排期',
        matchedNodes: [...baseNodes, T['llm'] ?? 'AI 回复', T['sticker'] ?? '发送表情包'],
      };
    }
    case 'price': {
      const budget = hits.find((h) => h.memory.category === '预算线索');
      const priceLine = prod ? `${prod.name} 目前是 ${prod.price}` : '具体价格我帮您查一下';
      const tail = budget ? `我记得您之前提过${snip(budget.memory.content)}，这个价位${/分期/.test(budget.memory.content) ? '也支持分期' : '我可以帮您看看更合适的套餐'}～` : '您大概的预算区间是多少呀？我帮您匹配最合适的～';
      return {
        bubbles: split(`${priceLine}。${tail}`),
        emotionId: 'emo-think', strong: false,
        strategy: `价格咨询：先认可价值再报价，${budget ? '召回预算记忆个性化回应' : '反问预算'}`, matchedNodes: [...baseNodes, T['llm'] ?? 'AI 回复'],
      };
    }
    case 'memory_probe': {
      if (top) {
        return {
          bubbles: [`当然记得呀～`, `${top.memory.createdAt ? '' : ''}您之前跟我说过：${snip(top.memory.content)}，我都有记在小本本上～`],
          emotionId: 'emo-happy', strong: true,
          strategy: `向量召回命中 ${hits.length} 条记忆（Top1 相似度 ${top.similarity.toFixed(2)}）→ 让客户感觉“被记住”`, matchedNodes: [...baseNodes, T['llm'] ?? 'AI 回复'],
        };
      }
      return { bubbles: split('我这边暂时还没有您更早的记录呢，您愿意再跟我说说吗？我这次一定记牢～'), emotionId: 'emo-playful', strong: false, strategy: '未召回到相关记忆，坦诚并邀请补充', matchedNodes: [...baseNodes] };
    }
    case 'greeting': {
      const hello = top ? `又见面啦～我记得${snip(top.memory.content)}，最近怎么样呀？` : `你好呀${callName}～我是小犀，有什么可以帮你的吗？`;
      return {
        bubbles: split(hello), emotionId: 'emo-greet', strong: false,
        strategy: top ? '老客户问候：带入长期记忆营造“熟人感”' : '新客户破冰：轻松问候 + 开放式提问', matchedNodes: [...baseNodes, T['llm'] ?? 'AI 回复'],
      };
    }
    case 'question': {
      const pts = prod?.sellingPoints.slice(0, 2).join('，') ?? '';
      const mem = top ? `结合您之前说的${snip(top.memory.content)}，` : '';
      return {
        bubbles: split(`${mem}${prod ? `${prod.name}的核心是：${pts}。` : ''}要不要我给您发个简单的对比表，或者约个 10 分钟演示？`),
        emotionId: 'emo-think', strong: false,
        strategy: `产品咨询：结构化要点${top ? ' + 记忆个性化' : ''}，结尾给下一步选择`, matchedNodes: [...baseNodes, T['llm'] ?? 'AI 回复'],
      };
    }
    case 'ack':
      return { bubbles: split('好嘞～那我先记下啦，有需要随时叫我哦'), emotionId: 'emo-playful', strong: false, strategy: '轻量确认，保持节奏不过度推销', matchedNodes: [...baseNodes, T['llm'] ?? 'AI 回复'] };
    default: {
      const q = top ? `我记得${snip(top.memory.content)}，您现在是想进一步了解这块吗？` : '我先了解下您的情况，您主要想解决什么问题呀？';
      return { bubbles: split(q), emotionId: 'emo-greet', strong: false, strategy: top ? '召回相关记忆后追问，推进需求澄清' : '开放式追问，收集需求写入记忆', matchedNodes: [...baseNodes, T['llm'] ?? 'AI 回复'] };
    }
  }
}

export function lastCustomerObjectionCount(messages: ChatMessage[]): number {
  return messages.filter((m) => m.sender === 'customer' && classifyIntent(m.content) === 'objection').length;
}
