import type {
  SopClarificationQuestion,
  SopFlowEdge,
  SopFlowNode,
  SopIndustry,
  SopNodeType,
  VibeSopWorkflow,
} from '@/types';
import { BUILT_IN_EMOTIONS } from './stickerAssets';

/* ------------------------------------------------------------------ */
/*  Node meta (shared by canvas, inspector, engine)                    */
/* ------------------------------------------------------------------ */

export const NODE_META: Record<SopNodeType, { label: string; group: string; color: string; desc: string }> = {
  start: { label: '触发入口', group: '入口', color: '#0ea5e9', desc: '客户消息 / 定时 / 评论私信触发流程' },
  schedule: { label: '定时触达', group: '入口', color: '#f59e0b', desc: '按固定时间主动给客户发消息（如早 8:30）' },
  vector_recall: { label: '向量记忆召回', group: '记忆', color: '#8b5cf6', desc: '从向量数据库召回客户长期记忆' },
  intent: { label: '意图识别', group: 'AI', color: '#6366f1', desc: '识别咨询 / 拒绝 / 询价 / 转人工等意图' },
  condition: { label: '条件分支 IF/ELSE', group: '控制', color: '#64748b', desc: '按意图或客户状态分流' },
  llm: { label: 'AI 回复 (LLM)', group: 'AI', color: '#10b981', desc: '结合记忆与知识生成活人感回复' },
  retention: { label: '挽留话术', group: '销售', color: '#f43f5e', desc: '客户拒绝后的固定多轮挽留话术' },
  sticker: { label: '发送表情包', group: '素材', color: '#ec4899', desc: '按情绪分类选择并发送表情包' },
  memory_write: { label: '写入记忆 & 打标签', group: '记忆', color: '#14b8a6', desc: '抽取关键记忆写入向量库并自动标签' },
  followup: { label: '定时跟进', group: '销售', color: '#f97316', desc: '创建后续跟进触达计划' },
  handoff: { label: '转人工', group: '客服', color: '#ef4444', desc: '携带上下文摘要交接给人工销售' },
  end: { label: '结束', group: '出口', color: '#22c55e', desc: '记录结果并结束流程' },
};

export const NODE_TYPE_ORDER: SopNodeType[] = [
  'start', 'schedule', 'vector_recall', 'intent', 'condition', 'llm',
  'retention', 'sticker', 'memory_write', 'followup', 'handoff', 'end',
];

export function defaultNodeConfig(type: SopNodeType): Record<string, any> {
  switch (type) {
    case 'start': return { trigger: 'message', channel: '全部渠道' };
    case 'schedule': return { cron: '08:30', repeat: 'daily', message: '早安～今天也要加油哦！' };
    case 'vector_recall': return { topK: 3, threshold: 0.72, fields: ['核心需求', '个人偏好', '异议记录'] };
    case 'intent': return { intents: ['咨询产品', '询价', '拒绝/异议', '购买意向', '转人工'], threshold: 0.72 };
    case 'condition': return { branches: [{ id: 'if', label: '命中条件', expr: 'intent == "拒绝/异议"' }, { id: 'else', label: '其他情况', expr: 'else' }] };
    case 'llm': return { model: 'qwen-plus', temperature: 0.7, rolePrompt: '你是一位亲切、真诚的销售顾问。结合 {{memory}} 回答 {{user_message}}，语气口语化，不要编造价格。' };
    case 'retention': return { attempts: 3, scripts: ['先别急着走嘛～能告诉我是哪方面让你犹豫吗？', '我帮你申请了一个体验名额，先试试再决定好不好？', '最后一次麻烦你啦，这个福利今晚就截止了～'], coupon: '50 元体验券' };
    case 'sticker': return { emotionId: 'emo-retain', probability: 85 };
    case 'memory_write': return { fields: ['核心需求', '预算线索', '异议记录'], autoTag: true, tags: ['价格敏感'] };
    case 'followup': return { delay: '次日 09:00', message: '昨天聊到的方案我又帮你整理了一下～' };
    case 'handoff': return { target: '销售主管', rule: '客户要求报价 / 合同 / 定制', attachSummary: true };
    case 'end': return { closeConversation: false };
  }
}

/* ------------------------------------------------------------------ */
/*  Builders                                                           */
/* ------------------------------------------------------------------ */

let _seq = 0;
function mkNode(
  id: string, type: SopNodeType, x: number, y: number,
  title?: string, description?: string, config?: Record<string, any>,
): SopFlowNode {
  _seq++;
  return {
    id,
    type: 'sop',
    position: { x, y },
    data: {
      type,
      title: title ?? NODE_META[type].label,
      description: description ?? NODE_META[type].desc,
      config: { ...defaultNodeConfig(type), ...(config ?? {}) },
    },
  } as SopFlowNode;
}

function mkEdge(source: string, target: string, sourceHandle?: string, label?: string): SopFlowEdge {
  return {
    id: `e-${source}${sourceHandle ? '-' + sourceHandle : ''}-${target}`,
    source,
    target,
    sourceHandle: sourceHandle ?? null,
    label,
    type: 'smoothstep',
    markerEnd: { type: 'arrowclosed' as any, width: 18, height: 18 },
    style: { strokeWidth: 1.8 },
  } as SopFlowEdge;
}

export function createNode(type: SopNodeType, x: number, y: number): SopFlowNode {
  const id = `${type}-${Math.random().toString(36).slice(2, 7)}`;
  return mkNode(id, type, x, y);
}
export { mkEdge as createEdge };

/* ------------------------------------------------------------------ */
/*  Sample SOP documents                                               */
/* ------------------------------------------------------------------ */

export const SAMPLE_DOCS: Record<Exclude<SopIndustry, 'custom'>, { name: string; icon: string; label: string; blurb: string; doc: string }> = {
  online_course: {
    name: '线上课程早间触达与拒单挽留 SOP',
    icon: '📚',
    label: '线上课程',
    blurb: '早间定时触达 + 拒绝后固定挽留话术',
    doc: `# 线上课程销售 SOP（K12 在线辅导）

## 一、每日触达
1. 每天早上 8:30 给意向学员家长发送一条问候 + 今日学习小贴士，语气像班主任，不要像群发广告。
2. 发送前先回忆这位家长的孩子年级、薄弱科目、上课时间偏好，必须在问候里带上其中至少一项。

## 二、客户回复处理
1. 家长询问课程内容、师资、试听时间：结合知识库回答，尽量简短，适当发送专业类表情。
2. 家长提到价格：先认可价值，再介绍分期方案，不要主动降价。

## 三、拒绝后的挽留（重点）
1. 当家长说“太贵了”“没时间”“再看看”“先不报了”等拒绝表达时，不能直接结束对话。
2. 固定挽留话术共分几轮，视情况而定：
   - 第一轮：共情 + 询问犹豫点，“理解的，选课确实要慎重～能告诉我是哪方面让您犹豫吗？”
   - 第二轮：赠送 50 元体验券 + 免费试听一节，“我帮您申请了一节免费试听，先听听孩子喜不喜欢。”
   - 第三轮：限时福利，“今晚 24 点前报名额外赠送错题本，不着急的话我明早再跟您说～”
3. 挽留时配合卖萌类表情，适当软化气氛。

## 四、记录与跟进
1. 每次沟通结束后，把孩子年级、预算顾虑、拒绝原因记录到客户档案。
2. 拒绝过的客户，隔天上午适当再跟进一次。
3. 家长要求报价单、合同、退费时，转人工老师处理。`,
  },
  xiaohongshu: {
    name: '垂直小红书私域引流转化 SOP',
    icon: '📕',
    label: '垂直小红书',
    blurb: '合规避敏 + 种草互动 + 软转私域',
    doc: `# 小红书美妆垂类引流 SOP

## 一、触发场景
1. 用户在笔记评论区留言“求链接”“怎么买”“适合干皮吗”，或者私信咨询。
2. 小红书对站外导流敏感，严禁在私信中直接出现“微信”“vx”“加我”等字眼，需要用合规的方式表达。

## 二、接待流程
1. 先回忆该用户之前提到过的肤质、预算、偏好的产品风格。
2. 首次互动先用轻松的破冰表情 + 一句真诚的夸赞，像闺蜜聊天，不要硬推销。
3. 种草阶段：根据肤质推荐 1 款产品，说明 2 个具体卖点，适当加入使用小技巧。

## 三、软转化
1. 用户表达购买意向后，用“我们有专属福利群/福利官”等合规话术引导，发送私域名片卡片。
2. 视情况在合适时机再引导，避免被平台判定为营销。

## 四、沉淀
1. 把肤质、预算、过敏史写入客户档案，并打上“干皮”“学生党”等标签。
2. 用户说出“被种草了”“就这个”时，发送开心赞同类表情。`,
  },
  b2b_saas: {
    name: 'B2B SaaS 企业大客户售前 SOP',
    icon: '🏢',
    label: 'B2B SaaS',
    blurb: 'BANT 资格判断 + 报价合同转人工',
    doc: `# B2B SaaS 售前 SOP

## 一、线索进入
1. 企业微信 / 飞书收到企业客户咨询（官网表单、公众号菜单、客户群）。
2. 先回忆该客户的行业、人数规模、现用竞品及痛点。

## 二、资格判断（BANT）
1. 预算 Budget：客户是否提到预算区间、采购周期。
2. 决策人 Authority：对方是否是决策人，是否需要拉上老板。
3. 需求 Need：核心场景是客服、销售还是运营。
4. 时间 Timeline：计划多久上线。

## 三、回复策略
1. 咨询功能和对比：给出结构化要点，附产品介绍册，用认真专业的表情。
2. 客户询问报价、合同、定制开发、私有化部署：必须立即转人工销售主管，并附带上下文摘要，不要自行报价。
3. 客户沉默超过 3 天，尽量找个合适的时机发起跟进。

## 四、记录
1. 将席位数、预算、竞品、决策链写入客户档案并打标签。
2. 高意向客户（预算明确 + 决策人）提醒销售主管。`,
  },
};

/* ------------------------------------------------------------------ */
/*  Pre-wired workflows                                                */
/* ------------------------------------------------------------------ */

function buildOnlineCourse(): { nodes: SopFlowNode[]; edges: SopFlowEdge[] } {
  const nodes = [
    mkNode('n-start', 'start', 0, 200, '早间定时触发', '每天 08:30 对意向家长触发', { trigger: 'schedule', channel: '企微 / 微信' }),
    mkNode('n-sched', 'schedule', 320, 200, '早 8:30 问候推送', '像班主任一样发问候 + 学习小贴士', { cron: '08:30', repeat: 'daily', message: '早安～{{家长称呼}}，{{孩子年级}}今天的学习小贴士来啦～' }),
    mkNode('n-recall', 'vector_recall', 640, 200, '召回孩子年级/薄弱科目', '向量检索长期记忆', { topK: 3, threshold: 0.72, fields: ['核心需求', '个人偏好'] }),
    mkNode('n-intent', 'intent', 960, 200, '识别家长回复意图', '咨询 / 拒绝 / 询价 / 转人工', { intents: ['咨询课程', '询价', '拒绝/异议', '预约试听', '转人工'] }),
    mkNode('n-cond', 'condition', 1280, 200, '是否拒绝 / 要转人工？', '按意图分流', {
      branches: [
        { id: 'if', label: '拒绝 / 异议', expr: 'intent in ["拒绝/异议"]' },
        { id: 'elif', label: '要报价 / 合同', expr: 'intent == "转人工"' },
        { id: 'else', label: '正常咨询', expr: 'else' },
      ],
    }),
    mkNode('n-retain', 'retention', 1640, 20, '三轮固定挽留话术', '共情 → 体验券 → 限时福利', {
      attempts: 3,
      coupon: '50 元体验券',
      scripts: [
        '理解的，选课确实要慎重～能告诉我是哪方面让您犹豫吗？',
        '我帮您申请了一节免费试听 + 50 元体验券，先听听孩子喜不喜欢～',
        '今晚 24 点前报名额外赠送错题本，不着急的话我明早再跟您说哈～',
      ],
    }),
    mkNode('n-stk-r', 'sticker', 1980, 20, '委屈卖萌挽留表情', '软化拒绝气氛', { emotionId: 'emo-retain', probability: 85 }),
    mkNode('n-handoff', 'handoff', 1640, 220, '转人工老师', '报价单 / 合同 / 退费', { target: '班主任老师', rule: '家长要求报价单、合同、退费', attachSummary: true }),
    mkNode('n-llm', 'llm', 1640, 420, '课程顾问 AI 回复', '结合记忆回答课程咨询', {
      rolePrompt: '你是 K12 在线辅导的班主任型顾问。先带上 {{memory}} 中孩子年级与薄弱科目，再回答 {{user_message}}。语气亲切口语化，价格问题先认可价值再介绍分期，不主动降价。',
    }),
    mkNode('n-stk-g', 'sticker', 1980, 420, '专业 / 问候表情', '提升亲和力', { emotionId: 'emo-think', probability: 45 }),
    mkNode('n-mem', 'memory_write', 2320, 200, '写入记忆 & 自动标签', '年级 / 预算顾虑 / 拒绝原因', { fields: ['核心需求', '预算线索', '异议记录'], autoTag: true, tags: ['价格敏感', '早间活跃'] }),
    mkNode('n-follow', 'followup', 2660, 200, '次日上午再跟进', '拒绝过的客户隔天再触达', { delay: '次日 09:30', message: '昨天聊到的试听课，我帮您留了个周末的时段～' }),
    mkNode('n-end', 'end', 3000, 200),
  ];
  const edges = [
    mkEdge('n-start', 'n-sched'), mkEdge('n-sched', 'n-recall'), mkEdge('n-recall', 'n-intent'), mkEdge('n-intent', 'n-cond'),
    mkEdge('n-cond', 'n-retain', 'if', '拒绝/异议'), mkEdge('n-cond', 'n-handoff', 'elif', '要报价'), mkEdge('n-cond', 'n-llm', 'else', '正常咨询'),
    mkEdge('n-retain', 'n-stk-r'), mkEdge('n-stk-r', 'n-mem'), mkEdge('n-handoff', 'n-end'),
    mkEdge('n-llm', 'n-stk-g'), mkEdge('n-stk-g', 'n-mem'), mkEdge('n-mem', 'n-follow'), mkEdge('n-follow', 'n-end'),
  ];
  return { nodes, edges };
}

function buildXhs(): { nodes: SopFlowNode[]; edges: SopFlowEdge[] } {
  const nodes = [
    mkNode('n-start', 'start', 0, 180, '评论 / 私信触发', '求链接、怎么买、适合干皮吗', { trigger: 'comment', channel: '小红书' }),
    mkNode('n-recall', 'vector_recall', 320, 180, '召回肤质 / 预算偏好', '回忆用户之前提到的偏好', { topK: 3, threshold: 0.7, fields: ['个人偏好', '预算线索'] }),
    mkNode('n-comp', 'llm', 640, 180, '平台合规过滤', '屏蔽“微信/vx/加我”等敏感词，改写成合规表达', { rolePrompt: '检查 {{reply}}，将“微信/vx/加我/二维码”等站外导流词替换为“福利官/专属福利群”等合规表达。' }),
    mkNode('n-intent', 'intent', 960, 180, '识别购买意向', '种草 / 询价 / 购买', { intents: ['咨询', '求链接', '购买意向', '种草认可'] }),
    mkNode('n-cond', 'condition', 1280, 180, '是否表达购买意向？', '决定软转化时机', {
      branches: [
        { id: 'if', label: '有购买意向', expr: 'intent in ["购买意向","求链接"]' },
        { id: 'else', label: '继续种草', expr: 'else' },
      ],
    }),
    mkNode('n-soft', 'llm', 1640, 20, '软转私域话术', '福利官名片卡片，避免敏感词', { rolePrompt: '用“我们有专属福利群，可以发你福利官名片”等合规说法，引导用户领取福利，不出现站外导流词。' }),
    mkNode('n-stk-h', 'sticker', 1980, 20, '开心赞同表情', '强化成交氛围', { emotionId: 'emo-happy', probability: 80 }),
    mkNode('n-seed', 'llm', 1640, 340, '闺蜜式种草回复', '1 款产品 + 2 个卖点 + 小技巧', { rolePrompt: '像闺蜜聊天：结合 {{memory}} 的肤质推荐 1 款产品，讲 2 个具体卖点，加一个使用小技巧，不硬推销。' }),
    mkNode('n-stk-g', 'sticker', 1980, 340, '破冰打招呼表情', '轻松氛围', { emotionId: 'emo-greet', probability: 60 }),
    mkNode('n-mem', 'memory_write', 2320, 180, '写入肤质/预算 & 打标签', '干皮 / 学生党 / 过敏史', { fields: ['个人偏好', '预算线索', '生活细节'], autoTag: true, tags: ['干皮', '学生党'] }),
    mkNode('n-end', 'end', 2660, 180),
  ];
  const edges = [
    mkEdge('n-start', 'n-recall'), mkEdge('n-recall', 'n-comp'), mkEdge('n-comp', 'n-intent'), mkEdge('n-intent', 'n-cond'),
    mkEdge('n-cond', 'n-soft', 'if', '有购买意向'), mkEdge('n-cond', 'n-seed', 'else', '继续种草'),
    mkEdge('n-soft', 'n-stk-h'), mkEdge('n-stk-h', 'n-mem'), mkEdge('n-seed', 'n-stk-g'), mkEdge('n-stk-g', 'n-mem'), mkEdge('n-mem', 'n-end'),
  ];
  return { nodes, edges };
}

function buildB2b(): { nodes: SopFlowNode[]; edges: SopFlowEdge[] } {
  const nodes = [
    mkNode('n-start', 'start', 0, 180, '企微 / 飞书咨询进入', '官网表单、公众号菜单、客户群', { trigger: 'message', channel: '企微 / 飞书' }),
    mkNode('n-recall', 'vector_recall', 320, 180, '召回行业 / 竞品 / 席位', '向量检索企业画像', { topK: 4, threshold: 0.7, fields: ['核心需求', '预算线索', '异议记录'] }),
    mkNode('n-bant', 'llm', 640, 180, 'BANT 资格判断', '预算 / 决策人 / 需求 / 时间', { rolePrompt: '根据 {{memory}} 与 {{user_message}} 判断 BANT 四要素，输出结构化 JSON 与高意向评分。' }),
    mkNode('n-cond', 'condition', 960, 180, '报价 / 合同 / 定制？', '命中则立即转人工', {
      branches: [
        { id: 'if', label: '报价 / 合同 / 定制', expr: 'intent in ["报价","合同","定制","私有化"]' },
        { id: 'else', label: '功能咨询', expr: 'else' },
      ],
    }),
    mkNode('n-handoff', 'handoff', 1320, 20, '转销售主管', '附带上下文摘要，AI 不自行报价', { target: '销售主管', rule: '客户询问报价 / 合同 / 定制 / 私有化部署', attachSummary: true }),
    mkNode('n-deck', 'llm', 1320, 340, '结构化要点 + 产品册', '功能对比要点与产品介绍册', { rolePrompt: '用结构化要点回答 {{user_message}}，附产品介绍册链接，语气专业克制，不编造价格。' }),
    mkNode('n-stk', 'sticker', 1660, 340, '认真专业表情', '展示专业态度', { emotionId: 'emo-think', probability: 55 }),
    mkNode('n-mem', 'memory_write', 2000, 340, '写入席位 / 预算 / 竞品', '并标记高意向', { fields: ['核心需求', '预算线索', '异议记录'], autoTag: true, tags: ['企业客户', '高意向'] }),
    mkNode('n-follow', 'followup', 2340, 340, '3 天未回复跟进', '沉默客户再触达', { delay: '3 天后 10:00', message: '上次聊到的方案，我整理了一版对比给您参考～' }),
    mkNode('n-end', 'end', 2680, 180),
  ];
  const edges = [
    mkEdge('n-start', 'n-recall'), mkEdge('n-recall', 'n-bant'), mkEdge('n-bant', 'n-cond'),
    mkEdge('n-cond', 'n-handoff', 'if', '报价/合同'), mkEdge('n-cond', 'n-deck', 'else', '功能咨询'),
    mkEdge('n-handoff', 'n-end'), mkEdge('n-deck', 'n-stk'), mkEdge('n-stk', 'n-mem'), mkEdge('n-mem', 'n-follow'), mkEdge('n-follow', 'n-end'),
  ];
  return { nodes, edges };
}

export function buildTemplateWorkflows(): VibeSopWorkflow[] {
  const now = new Date().toISOString();
  const defs: [Exclude<SopIndustry, 'custom'>, string, () => { nodes: SopFlowNode[]; edges: SopFlowEdge[] }, string, number][] = [
    ['online_course', 'sop-course', buildOnlineCourse, '早 8:30 定时触达，家长拒绝后进入三轮固定挽留话术，并配合委屈卖萌表情。', 128],
    ['xiaohongshu', 'sop-xhs', buildXhs, '合规过滤站外导流词，闺蜜式种草，购买意向出现后软转私域福利官。', 86],
    ['b2b_saas', 'sop-b2b', buildB2b, 'BANT 资格判断；报价、合同、定制类问题立即转人工并附带上下文摘要。', 41],
  ];
  return defs.map(([ind, id, build, desc, runs], i) => {
    const sample = SAMPLE_DOCS[ind];
    const { nodes, edges } = build();
    return {
      id,
      name: sample.name,
      industry: ind,
      industryLabel: sample.label,
      description: desc,
      rawDocument: sample.doc,
      clarifications: [],
      nodes,
      edges,
      isActiveDefault: i === 0,
      updatedAt: now,
      runsCount: runs,
    };
  });
}

/* ------------------------------------------------------------------ */
/*  Document analysis → highlights + clarification questions           */
/* ------------------------------------------------------------------ */

export interface DocSegment {
  text: string;
  kind: 'plain' | 'matched' | 'ambiguous';
  label?: string;
}

const MATCH_RULES: { re: RegExp; label: string }[] = [
  { re: /(早上|早间|每天|定时|每日|\d{1,2}[:：]\d{2})/, label: '定时触达' },
  { re: /(拒绝|太贵|没时间|再看看|不买|挽留|先不)/, label: '拒绝挽留' },
  { re: /(小红书|私信|评论区|引流|种草)/, label: '平台引流' },
  { re: /(表情|卖萌|赞同|道歉)/, label: '表情包' },
  { re: /(记录|档案|记忆|回忆|画像|标签)/, label: '记忆 / 标签' },
  { re: /(转人工|报价|合同|退费|定制)/, label: '转人工' },
];

const AMBIGUOUS_RE = /(适当|尽量|视情况|看情况|酌情|合适的时候|合适的时机|合适的方式|一般|可能|差不多|几轮|若干|不要太|尽快)/;

export function analyzeSopDocument(rawText: string): DocSegment[] {
  const lines = rawText.split(/\r?\n/);
  return lines.map((line) => {
    if (!line.trim()) return { text: line, kind: 'plain' as const };
    if (/^#/.test(line.trim())) return { text: line, kind: 'plain' as const };
    if (AMBIGUOUS_RE.test(line)) {
      const m = line.match(AMBIGUOUS_RE)!;
      return { text: line, kind: 'ambiguous' as const, label: `模糊：「${m[0]}」` };
    }
    for (const r of MATCH_RULES) {
      if (r.re.test(line)) return { text: line, kind: 'matched' as const, label: r.label };
    }
    return { text: line, kind: 'plain' as const };
  });
}

function findQuote(raw: string, re: RegExp, fallback: string): string {
  const line = raw.split(/\r?\n/).find((l) => re.test(l));
  return line ? line.replace(/^[\s\d.、\-*#]+/, '').trim().slice(0, 70) : fallback;
}

export function detectIndustry(raw: string): SopIndustry {
  if (/小红书|笔记|种草/.test(raw)) return 'xiaohongshu';
  if (/BANT|企业客户|SaaS|私有化|席位/.test(raw)) return 'b2b_saas';
  if (/课程|试听|家长|学员|辅导/.test(raw)) return 'online_course';
  return 'custom';
}

export function analyzeCustomSopDocument(fileName: string, rawText: string): {
  industry: SopIndustry;
  segments: DocSegment[];
  questions: SopClarificationQuestion[];
  clarity: number;
} {
  const industry = detectIndustry(rawText);
  const segments = analyzeSopDocument(rawText);
  const hasTime = /(早上|早间|每天|定时|每日|\d{1,2}[:：]\d{2})/.test(rawText);
  const hasReject = /(拒绝|太贵|没时间|再看看|挽留)/.test(rawText);
  const hasHandoff = /(转人工|报价|合同|退费|定制)/.test(rawText);
  const hasSticker = /表情|卖萌|赞同/.test(rawText);

  const qs: SopClarificationQuestion[] = [];

  qs.push({
    id: 'q-time',
    topic: '触达时间',
    quoteFromDoc: hasTime ? findQuote(rawText, /(早上|早间|每天|定时|每日|\d{1,2}[:：]\d{2})/, '') : '（文档未明确主动触达时间）',
    question: hasTime
      ? '文档提到了定时触达，请确认具体的发送时间和频率？'
      : '这份 SOP 里没有写主动触达。需要定时给客户发消息吗？',
    options: ['每天 08:30', '每天 09:00', '每天 20:00', '不需要定时触达'],
  });

  qs.push({
    id: 'q-retention',
    topic: '挽留轮数',
    quoteFromDoc: hasReject ? findQuote(rawText, /(几轮|挽留|拒绝|太贵)/, '') : '（文档未写客户拒绝后的处理）',
    question: hasReject
      ? '文档里写“挽留共分几轮，视情况而定”——请确认客户拒绝后固定挽留几轮？'
      : '客户明确拒绝后，需要怎样处理？',
    options: ['1 轮（共情即止）', '2 轮（共情 + 优惠）', '3 轮（共情 + 优惠 + 限时福利）', '不挽留，礼貌结束'],
  });

  qs.push({
    id: 'q-sticker',
    topic: '表情包情绪',
    quoteFromDoc: hasSticker ? findQuote(rawText, /表情|卖萌|赞同/, '') : '（文档未指定表情包使用）',
    question: '挽留 / 成交时，希望发送哪一类情绪表情包？',
    options: BUILT_IN_EMOTIONS.map((e) => e.name),
  });

  qs.push({
    id: 'q-handoff',
    topic: '转人工规则',
    quoteFromDoc: hasHandoff ? findQuote(rawText, /(转人工|报价|合同|退费|定制)/, '') : '（文档未写转人工条件）',
    question: '出现哪些情况时，AI 应立即转人工接管？',
    options: ['报价 / 合同 / 退费 / 定制', '客户明确要求人工', '连续 2 次拒绝仍不松口', '不转人工，全程 AI'],
  });

  qs.push({
    id: 'q-memory',
    topic: '向量记忆字段',
    quoteFromDoc: findQuote(rawText, /(记录|档案|记忆|回忆|画像)/, '（文档未说明需要沉淀的记忆）'),
    question: '需要写入向量数据库做长期记忆的信息有哪些？（可多选）',
    options: ['核心需求', '预算线索', '个人偏好', '异议记录', '生活细节'],
    multiSelect: true,
  });

  const base = 38;
  const clarity = Math.min(100, base + (hasTime ? 12 : 0) + (hasReject ? 14 : 0) + (hasHandoff ? 12 : 0) + (hasSticker ? 8 : 0));
  return { industry, segments, questions: qs, clarity };
}

/* ------------------------------------------------------------------ */
/*  Compile doc + answers → workflow DAG                               */
/* ------------------------------------------------------------------ */

function ans(qs: SopClarificationQuestion[], id: string): string {
  const q = qs.find((x) => x.id === id);
  if (!q) return '';
  const custom = q.customInput?.trim();
  return [q.answer, custom].filter(Boolean).join('；');
}

function extractScripts(raw: string): string[] {
  const out: string[] = [];
  const re = /[“"「]([^”"」]{8,80})[”"」]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) out.push(m[1]);
  return out.filter((s) => /[～？。！哈呢吧嘛]/.test(s)).slice(0, 5);
}

export function compileSopToWorkflow(
  name: string,
  industry: SopIndustry,
  rawText: string,
  questions: SopClarificationQuestion[],
): VibeSopWorkflow {
  const time = ans(questions, 'q-time');
  const retention = ans(questions, 'q-retention');
  const stickerAns = ans(questions, 'q-sticker');
  const handoffAns = ans(questions, 'q-handoff');
  const memoryAns = ans(questions, 'q-memory');

  const timeMatch = time.match(/(\d{1,2})[:：](\d{2})/);
  const cronTime = timeMatch ? `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}` : '08:30';
  const useSchedule = !!time && !/不需要/.test(time);

  const attempts = /不挽留/.test(retention) ? 0 : /3\s*轮/.test(retention) ? 3 : /2\s*轮/.test(retention) ? 2 : /1\s*轮/.test(retention) ? 1 : 3;

  const emo = BUILT_IN_EMOTIONS.find((e) => stickerAns.includes(e.name)) ?? BUILT_IN_EMOTIONS[1];
  const useHandoff = !!handoffAns && !/不转人工/.test(handoffAns);
  const memFields = memoryAns
    ? ['核心需求', '预算线索', '个人偏好', '异议记录', '生活细节'].filter((f) => memoryAns.includes(f))
    : ['核心需求', '预算线索', '异议记录'];

  const docScripts = extractScripts(rawText);
  const defaultScripts = defaultNodeConfig('retention').scripts as string[];
  const scripts = (docScripts.length >= attempts ? docScripts : [...docScripts, ...defaultScripts]).slice(0, Math.max(attempts, 1));

  const industryLabel =
    industry === 'online_course' ? '线上课程' : industry === 'xiaohongshu' ? '垂直小红书' : industry === 'b2b_saas' ? 'B2B SaaS' : '自定义行业';

  const X = 330;
  let x = 0;
  const nodes: SopFlowNode[] = [];
  const edges: SopFlowEdge[] = [];
  const link = (a: string, b: string, h?: string, l?: string) => edges.push(mkEdge(a, b, h, l));

  nodes.push(mkNode('n-start', 'start', x, 220, useSchedule ? '定时触发' : '客户消息触发', useSchedule ? `每天 ${cronTime} 触发` : '客户发来消息时触发', { trigger: useSchedule ? 'schedule' : 'message', channel: '全部渠道' }));
  let prev = 'n-start';
  x += X;
  if (useSchedule) {
    nodes.push(mkNode('n-sched', 'schedule', x, 220, `${cronTime} 主动触达`, '按 SOP 在固定时间发出问候', { cron: cronTime, repeat: /每天|每日|早上|早间/.test(time + rawText) ? 'daily' : 'once', message: '早安～想起你之前提到的需求，给你带来一点小建议～' }));
    link(prev, 'n-sched');
    prev = 'n-sched';
    x += X;
  }
  nodes.push(mkNode('n-recall', 'vector_recall', x, 220, '召回长期记忆', `召回字段：${memFields.join(' / ')}`, { topK: 3, threshold: 0.72, fields: memFields }));
  link(prev, 'n-recall');
  x += X;
  nodes.push(mkNode('n-intent', 'intent', x, 220, '意图识别', '咨询 / 拒绝 / 转人工 …', { intents: ['咨询', '询价', '拒绝/异议', '购买意向', ...(useHandoff ? ['转人工'] : [])] }));
  link('n-recall', 'n-intent');
  x += X;

  const branches: { id: string; label: string; expr: string }[] = [];
  if (attempts > 0) branches.push({ id: 'if', label: '拒绝 / 异议', expr: 'intent == "拒绝/异议"' });
  if (useHandoff) branches.push({ id: 'elif', label: '转人工条件', expr: `intent == "转人工"  # ${handoffAns.slice(0, 24)}` });
  branches.push({ id: 'else', label: '正常咨询', expr: 'else' });
  nodes.push(mkNode('n-cond', 'condition', x, 220, '意图分流', 'IF / ELIF / ELSE', { branches }));
  link('n-intent', 'n-cond');
  x += X;

  const rows: Record<string, number> = { if: 20, elif: 220, else: 420 };
  const joinX = x + X * 2;
  nodes.push(mkNode('n-mem', 'memory_write', joinX, 220, '写入记忆 & 自动标签', `写入：${memFields.join(' / ')}`, { fields: memFields, autoTag: true, tags: [] }));
  nodes.push(mkNode('n-follow', 'followup', joinX + X, 220, '跟进计划', '为未成交客户创建后续触达', { delay: '次日 09:30', message: '昨天聊到的内容，我又帮你整理了一下～' }));
  nodes.push(mkNode('n-end', 'end', joinX + X * 2, 220));
  link('n-mem', 'n-follow');
  link('n-follow', 'n-end');

  if (attempts > 0) {
    nodes.push(mkNode('n-retain', 'retention', x, rows.if, `${attempts} 轮固定挽留话术`, '客户拒绝后的挽留', { attempts, scripts, coupon: '50 元体验券' }));
    nodes.push(mkNode('n-stk-r', 'sticker', x + X, rows.if, `${emo.name}表情`, '配合挽留话术', { emotionId: emo.id, probability: emo.sendProbability }));
    link('n-cond', 'n-retain', 'if', '拒绝/异议');
    link('n-retain', 'n-stk-r');
    link('n-stk-r', 'n-mem');
  }
  if (useHandoff) {
    nodes.push(mkNode('n-handoff', 'handoff', x, rows.elif, '转人工接管', handoffAns, { target: '销售主管', rule: handoffAns, attachSummary: true }));
    link('n-cond', 'n-handoff', 'elif', '转人工');
    link('n-handoff', 'n-end');
  }
  nodes.push(mkNode('n-llm', 'llm', x, rows.else, 'AI 活人感回复', '结合记忆生成口语化回复', { rolePrompt: `你是${industryLabel}领域的真人感销售顾问。先结合 {{memory}} 再回答 {{user_message}}，语气口语化，不编造价格，按 SOP 推进。` }));
  nodes.push(mkNode('n-stk-g', 'sticker', x + X, rows.else, '轻松表情', '提升亲和力', { emotionId: 'emo-greet', probability: 55 }));
  link('n-cond', 'n-llm', 'else', '正常咨询');
  link('n-llm', 'n-stk-g');
  link('n-stk-g', 'n-mem');

  return {
    id: `sop-${Math.random().toString(36).slice(2, 8)}`,
    name,
    industry,
    industryLabel,
    description: `由 SOP 文档自动编译：${useSchedule ? `每天 ${cronTime} 触达；` : ''}${attempts ? `${attempts} 轮挽留；` : ''}${useHandoff ? '含转人工；' : ''}写入记忆 ${memFields.length} 类。`,
    rawDocument: rawText,
    clarifications: questions,
    nodes,
    edges,
    updatedAt: new Date().toISOString(),
    runsCount: 0,
  };
}

/* ------------------------------------------------------------------ */
/*  Runtime config extraction (used by AI engine)                      */
/* ------------------------------------------------------------------ */

export interface SopRuntime {
  retentionScripts: string[];
  retentionAttempts: number;
  retentionEmotionId: string;
  generalEmotionId: string;
  llmPrompt: string;
  hasHandoff: boolean;
  handoffRule: string;
  handoffTarget: string;
  memoryFields: string[];
  recallTopK: number;
  recallThreshold: number;
  hasRetention: boolean;
  followupMessage: string;
  matchedNodeTitles: Record<string, string>;
}

export function getSopRuntime(wf: VibeSopWorkflow | undefined): SopRuntime {
  const r: SopRuntime = {
    retentionScripts: defaultNodeConfig('retention').scripts,
    retentionAttempts: 3,
    retentionEmotionId: 'emo-retain',
    generalEmotionId: 'emo-greet',
    llmPrompt: defaultNodeConfig('llm').rolePrompt,
    hasHandoff: true,
    handoffRule: '报价 / 合同 / 定制',
    handoffTarget: '销售主管',
    memoryFields: ['核心需求', '预算线索', '异议记录'],
    recallTopK: 3,
    recallThreshold: 0.72,
    hasRetention: true,
    followupMessage: '',
    matchedNodeTitles: {},
  };
  if (!wf) return r;
  r.hasHandoff = false;
  r.hasRetention = false;
  const retentionIdx = wf.nodes.find((n) => n.data.type === 'retention');
  for (const n of wf.nodes) {
    const c = n.data.config;
    r.matchedNodeTitles[n.data.type] = n.data.title;
    switch (n.data.type) {
      case 'retention':
        r.hasRetention = true;
        r.retentionScripts = (c.scripts as string[])?.length ? c.scripts : r.retentionScripts;
        r.retentionAttempts = Number(c.attempts) || r.retentionScripts.length;
        break;
      case 'sticker': {
        // Sticker connected downstream of retention → retention emotion; others → general
        const downOfRetention = retentionIdx && wf.edges.some((e) => e.source === retentionIdx.id && e.target === n.id);
        if (downOfRetention) r.retentionEmotionId = c.emotionId;
        else if (!r.matchedNodeTitles['__general_set']) {
          r.generalEmotionId = c.emotionId;
          r.matchedNodeTitles['__general_set'] = '1';
        }
        break;
      }
      case 'llm':
        if (!r.matchedNodeTitles['__llm_set']) {
          r.llmPrompt = c.rolePrompt ?? r.llmPrompt;
          r.matchedNodeTitles['__llm_set'] = '1';
        }
        break;
      case 'handoff':
        r.hasHandoff = true;
        r.handoffRule = c.rule ?? r.handoffRule;
        r.handoffTarget = c.target ?? r.handoffTarget;
        break;
      case 'memory_write':
        r.memoryFields = (c.fields as string[])?.length ? c.fields : r.memoryFields;
        break;
      case 'vector_recall':
        r.recallTopK = Number(c.topK) || 3;
        r.recallThreshold = Number(c.threshold) || 0.72;
        break;
      case 'followup':
        r.followupMessage = c.message ?? '';
        break;
    }
  }
  return r;
}
