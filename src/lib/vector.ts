import type { VectorMemory } from '@/types';

const STOP = new Set('的了呢吗吧啊呀哦嗯是我你他她它在有和也就都而及与着或一个这那们之以为'.split(''));

const CONCEPTS: Record<string, string[]> = {
  price: ['贵', '价格', '便宜', '预算', '钱', '费用', '多少钱', '优惠', '报价', '分期', '折扣', '降价', '划算', '性价比'],
  time: ['没时间', '忙', '加班', '时间', '周末', '晚上', '早上', '上课', '时段', '工作日', '空'],
  child: ['孩子', '娃', '儿子', '女儿', '初二', '初三', '高一', '小学', '年级', '家长', '宝宝'],
  subject: ['数学', '英语', '物理', '语文', '科目', '薄弱', '成绩', '提分', '作业'],
  think: ['考虑', '再看看', '犹豫', '想想', '算了', '不买', '先不', '商量', '比较'],
  buy: ['买', '下单', '付款', '报名', '购买', '成交', '预约', '试听', '就这个'],
  skin: ['干皮', '油皮', '敏感', '肤质', '过敏', '痘', '保湿', '学生党', '粉底', '面霜', '精华'],
  b2b: ['企业', '席位', '团队', '部署', '私有化', '合同', '竞品', '采购', '客服', '销售', '接入', '企微', '飞书', '对接'],
  channel: ['微信', '企微', '小红书', '抖音', '飞书', '渠道', '网站'],
};

const TOKEN2CONCEPT = new Map<string, string>();
for (const [c, words] of Object.entries(CONCEPTS)) for (const w of words) TOKEN2CONCEPT.set(w, c);

export function tokenize(text: string): string[] {
  const t = text.toLowerCase();
  const tokens: string[] = [];
  const latin = t.match(/[a-z0-9]+/g);
  if (latin) tokens.push(...latin);
  const cjk = t.replace(/[a-z0-9\s\p{P}]/gu, '');
  const chars = Array.from(cjk).filter((c) => !STOP.has(c));
  for (let i = 0; i < chars.length; i++) {
    tokens.push(chars[i]);
    if (i + 1 < chars.length) tokens.push(chars[i] + chars[i + 1]);
    if (i + 2 < chars.length) tokens.push(chars[i] + chars[i + 1] + chars[i + 2]);
  }
  // concept expansion
  const concepts = new Set<string>();
  for (const [w, c] of TOKEN2CONCEPT) if (t.includes(w)) concepts.add(c);
  for (const c of concepts) {
    tokens.push(`#${c}`, `#${c}`, `#${c}`);
  }
  return tokens;
}

function tf(tokens: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const t of tokens) m.set(t, (m.get(t) ?? 0) + 1);
  return m;
}

export function rawCosine(a: string, b: string): number {
  const ta = tf(tokenize(a));
  const tb = tf(tokenize(b));
  let dot = 0, na = 0, nb = 0;
  for (const [k, v] of ta) {
    na += v * v;
    const w = tb.get(k);
    if (w) dot += v * w;
  }
  for (const v of tb.values()) nb += v * v;
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/** Display similarity in the 0.xx range, shaped to look like a dense-embedding cosine. */
export function similarity(query: string, memory: string): number {
  const c = rawCosine(query, memory);
  if (c <= 0.001) return 0.18 + (hash(query + memory) % 100) / 1000;
  return Math.min(0.97, 0.6 + c * 0.9);
}

export function sharedKeywords(query: string, memory: string): string[] {
  const qa = new Set(tokenize(query).filter((x) => !x.startsWith('#') && x.length >= 2));
  const out: string[] = [];
  for (const t of tokenize(memory)) {
    if (!t.startsWith('#') && t.length >= 2 && qa.has(t) && !out.includes(t)) out.push(t);
  }
  const qc = Array.from(TOKEN2CONCEPT).filter(([w]) => query.includes(w)).map(([w]) => w);
  const mc = Array.from(TOKEN2CONCEPT).filter(([w]) => memory.includes(w));
  for (const [w, c] of mc) if (qc.some((q) => TOKEN2CONCEPT.get(q) === c) && !out.includes(w)) out.push(w);
  return out.slice(0, 5);
}

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/** 8 pseudo-embedding values in [0.12,1] for the vector fingerprint sparkline. */
export function embed8(text: string): number[] {
  const bins = new Array(8).fill(0);
  for (const t of tokenize(text)) bins[hash(t) % 8] += 1;
  const max = Math.max(...bins, 1);
  return bins.map((b, i) => Math.max(0.12, Math.min(1, (b / max) * 0.8 + ((hash(text + i) % 20) / 100))));
}

export interface RecallHit {
  memory: VectorMemory;
  similarity: number;
  keywords: string[];
}

export function recall(query: string, memories: VectorMemory[], topK = 3, threshold = 0.72): RecallHit[] {
  return memories
    .map((m) => ({ memory: m, similarity: similarity(query, m.content + ' ' + m.keywords.join(' ')), keywords: sharedKeywords(query, m.content + ' ' + m.keywords.join(' ')) }))
    .filter((h) => h.similarity >= threshold)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK);
}

export function rankAll(query: string, memories: VectorMemory[]): RecallHit[] {
  return memories
    .map((m) => ({ memory: m, similarity: similarity(query, m.content + ' ' + m.keywords.join(' ')), keywords: sharedKeywords(query, m.content + ' ' + m.keywords.join(' ')) }))
    .sort((a, b) => b.similarity - a.similarity);
}
