import type {
  ChannelType,
  ChatMessage,
  ConnectedAccount,
  CustomerConversation,
  CustomerTag,
  HumanLikeConfig,
  SalesHandoff,
  SalesOutreachPlan,
  SalesProduct,
  TagEvidence,
  VectorMemory,
  MemoryCategory,
  AiTraceMeta,
} from '@/types';
import { ago } from '@/lib/utils';
import { embed8 } from '@/lib/vector';
import { BUILT_IN_STICKERS } from './stickerAssets';

export const TAG_TONES = [
  'bg-amber-50 text-amber-700 border-amber-200',
  'bg-emerald-50 text-emerald-700 border-emerald-200',
  'bg-sky-50 text-sky-700 border-sky-200',
  'bg-violet-50 text-violet-700 border-violet-200',
  'bg-rose-50 text-rose-700 border-rose-200',
  'bg-teal-50 text-teal-700 border-teal-200',
  'bg-indigo-50 text-indigo-700 border-indigo-200',
];

export function toneFor(label: string): string {
  let h = 0;
  for (const c of label) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TAG_TONES[h % TAG_TONES.length];
}

const tag = (
  label: string,
  evidence?: Partial<TagEvidence> & { quote: string; reasoning: string },
  channel: ChannelType = 'wecom',
  source: 'ai' | 'manual' = 'ai',
): CustomerTag => ({
  label,
  tone: toneFor(label),
  source,
  evidence: evidence
    ? {
        quote: evidence.quote,
        reasoning: evidence.reasoning,
        confidence: evidence.confidence ?? 94,
        channel: evidence.channel ?? channel,
        timestamp: evidence.timestamp ?? ago(60),
        memorySnippet: evidence.memorySnippet,
      }
    : undefined,
});

export const seedAccounts: ConnectedAccount[] = [
  { id: 'acc-1', name: '小犀课程顾问-企微01', platform: 'wecom', avatarColor: '#2563eb', accountId: 'wwa7c2e91f', status: 'online', boundSopId: 'sop-course', boundPersona: '班主任型顾问', todayMessages: 214, activeChats: 38, connectedAt: ago(60 * 24 * 12), enabled: true },
  { id: 'acc-2', name: '灵犀私域顾问-微信', platform: 'wechat', avatarColor: '#16a34a', accountId: 'wxid_lx_sales08', status: 'online', boundSopId: 'sop-course', boundPersona: '亲切闺蜜型', todayMessages: 156, activeChats: 27, connectedAt: ago(60 * 24 * 8), enabled: true },
  { id: 'acc-3', name: '小犀种草官-小红书', platform: 'xiaohongshu', avatarColor: '#e11d48', accountId: 'xhs_95811723', status: 'online', boundSopId: 'sop-xhs', boundPersona: '种草闺蜜', todayMessages: 301, activeChats: 52, connectedAt: ago(60 * 24 * 5), enabled: true },
  { id: 'acc-4', name: '灵犀大客户-飞书', platform: 'feishu', avatarColor: '#0891b2', accountId: 'cli_a5f3d1e0', status: 'syncing', boundSopId: 'sop-b2b', boundPersona: '专业售前顾问', todayMessages: 47, activeChats: 9, connectedAt: ago(60 * 24 * 2), enabled: true },
];

/* -------------------------- vector memories -------------------------- */

let mseq = 0;
function mem(customerId: string, category: MemoryCategory, content: string, keywords: string[], daysAgo: number, recallCount = 0, pinned = false): VectorMemory {
  mseq++;
  return {
    id: `mem-${customerId}-${mseq}`,
    customerId,
    category,
    content,
    keywords,
    embeddingPreview: embed8(content),
    createdAt: ago(daysAgo * 24 * 60),
    recallCount,
    pinned,
    source: 'chat',
  };
}

export const seedMemories: VectorMemory[] = [
  // c1 林妈妈 (course, objection)
  mem('c1', '核心需求', '孩子今年初二，数学成绩薄弱，期中考只有 82 分，想在寒假前把函数和几何补上。', ['初二', '数学', '函数', '几何'], 14, 6, true),
  mem('c1', '预算线索', '预算在 3000 元以内，希望可以分期，之前问过 12 期免息。', ['预算', '3000', '分期'], 12, 4),
  mem('c1', '个人偏好', '更喜欢晚上 8 点以后上课，因为自己 7 点才下班；偏好女老师。', ['晚上8点', '女老师'], 11, 3),
  mem('c1', '异议记录', '14 天前说过“太贵了，要和老公商量”，需要强调试听和退费保障。', ['太贵', '老公', '商量'], 14, 5),
  // c2 陈同学 (xhs, high intent)
  mem('c2', '个人偏好', '干皮，冬天容易起皮，不喜欢厚重粉底，偏好养肤型底妆。', ['干皮', '起皮', '粉底'], 9, 5, true),
  mem('c2', '预算线索', '学生党，单品预算 200 元以内，会等活动日再入手。', ['学生党', '200元', '活动日'], 9, 3),
  mem('c2', '生活细节', '在读大三，下周要面试实习，希望妆容自然显气色。', ['大三', '面试', '气色'], 5, 2),
  // c3 王总 (b2b, handoff)
  mem('c3', '核心需求', '公司 120 人销售团队，客户分散在微信、企微、飞书，想统一接入并做自动跟进。', ['120人', '企微', '飞书', '统一接入'], 20, 7, true),
  mem('c3', '异议记录', '现在用的是某竞品 CRM，抱怨 AI 回复机械、记不住客户，续费在 3 个月后。', ['竞品', '机械', '记不住', '续费'], 18, 6),
  mem('c3', '预算线索', '年度预算 20-30 万，需要走合同和对公付款。', ['预算', '30万', '合同', '对公'], 10, 4),
  mem('c3', '个人偏好', '沟通偏好简洁要点，不喜欢长段文字；决策人是 CEO 本人。', ['简洁', '决策人', 'CEO'], 10, 2),
  // c4 Tina (wechat, nurturing)
  mem('c4', '核心需求', '想给 6 岁女儿报英语启蒙课，希望外教，但不想孩子压力太大。', ['6岁', '英语启蒙', '外教'], 6, 3),
  mem('c4', '生活细节', '周末要带孩子去上钢琴课，只有周六下午和周日上午有空。', ['周末', '钢琴', '周六下午'], 6, 2),
  mem('c4', '个人偏好', '喜欢发表情包聊天，回复很口语化，不喜欢太正式的销售话术。', ['表情包', '口语化'], 4, 2),
  // c5 周先生 (douyin new)
  mem('c5', '核心需求', '看了抖音视频来咨询，想了解 AI 销售能不能自动回复私信。', ['抖音', 'AI销售', '私信'], 1, 0),
  // c6 赵女士 (won)
  mem('c6', '核心需求', '给儿子报了高一物理冲刺班，目标是期末进年级前 100。', ['高一', '物理', '冲刺'], 30, 5, true),
  mem('c6', '生活细节', '儿子喜欢篮球，周三晚上要打球，不要排周三晚课。', ['篮球', '周三晚'], 28, 3),
  mem('c6', '预算线索', '已付款 2680 元，对服务满意，愿意推荐给同事。', ['2680', '满意', '推荐'], 25, 2),
  mem('c6', '个人偏好', '喜欢收到学习周报，格式要简洁，配一两个表情就好。', ['周报', '简洁'], 20, 1),
];

/* -------------------------- conversations -------------------------- */

const stk = (id: string) => BUILT_IN_STICKERS.find((s) => s.id === id)!;

let mid = 0;
function msg(sender: ChatMessage['sender'], content: string, minsAgo: number, extra: Partial<ChatMessage> = {}): ChatMessage {
  mid++;
  return { id: `m-${mid}`, sender, type: 'text', content, timestamp: ago(minsAgo), ...extra };
}
function sticker(sender: ChatMessage['sender'], stickerId: string, emotion: string, minsAgo: number): ChatMessage {
  const s = stk(stickerId);
  mid++;
  return { id: `m-${mid}`, sender, type: 'sticker', content: s.caption, stickerUrl: s.imageUrl, stickerLabel: s.label, stickerEmotion: emotion, timestamp: ago(minsAgo) };
}
function trace(t: Partial<AiTraceMeta> & Pick<AiTraceMeta, 'sopName'>): AiTraceMeta {
  return { recalledMemories: [], latencyMs: 640, matchedNodes: [], humanLikeStrategy: '', ...t };
}

const COURSE_SOP = '线上课程早间触达与拒单挽留 SOP';

export const seedConversations: CustomerConversation[] = [
  {
    id: 'c1', name: '林妈妈', avatarText: '林', avatarGradient: 'linear-gradient(135deg,#f59e0b,#f43f5e)',
    channel: 'wecom', accountId: 'acc-1', accountName: '小犀课程顾问-企微01', unreadCount: 2, aiManaged: true, activeSopId: 'sop-course',
    tags: [
      tag('价格敏感', { quote: '太贵了，我要和我老公商量一下，先不报了吧', reasoning: '检测到强价格抗拒词「太贵了」，结合 14 天前历史记忆“预算≤3000元、问过12期免息”，判定为高价格敏感客户。', confidence: 96, timestamp: ago(30), memorySnippet: '预算在 3000 元以内，希望可以分期，之前问过 12 期免息。' }, 'wecom'),
      tag('初二家长', { quote: '孩子今年初二，数学期中考只有 82 分，函数和几何比较吃力', reasoning: '从首次建档对话中提取到明确学段信息“初二”及家长角色。', confidence: 98, timestamp: ago(60 * 24 * 14), memorySnippet: '孩子今年初二，数学成绩薄弱，期中考只有 82 分。' }, 'wecom'),
      tag('晚8点活跃', { quote: '我 7 点才下班，平时晚上 8 点以后才方便听课和回消息', reasoning: '基于用户陈述及近 14 天消息时间戳聚类，晚上 19:30–21:30 回复率最高。', confidence: 91, timestamp: ago(60 * 24 * 11), memorySnippet: '更喜欢晚上 8 点以后上课，因为自己 7 点才下班。' }, 'wecom'),
      tag('数学薄弱', { quote: '想在寒假前把函数和几何补上，期中才考了 82 分', reasoning: '识别到核心学科痛点「数学」「函数」「几何」与提分诉求。', confidence: 95, timestamp: ago(60 * 24 * 14) }, 'wecom'),
    ],
    portrait: {
      intentScore: 62, stage: 'objection', sentiment: 'hesitant', industry: 'K12 在线辅导', role: '初二学生家长', budget: '≤ 3000 元（可分期）',
      painPoints: ['孩子数学 82 分', '担心价格', '需与老公商量'], bestContactWindow: '工作日 19:30 – 21:30', commStyle: '客气、需要被认可，不喜欢被催',
      estimatedValue: '¥2,680', radarMetrics: { intent: 62, trust: 58, urgency: 45, budgetFit: 48, engagement: 80 },
      nextBestAction: '先发体验券 + 免费试听，再约老公一起看试听回放。', lastAnalyzedAt: ago(30),
    },
    messages: [
      msg('ai', '早安～林妈妈，上次您提到孩子初二数学函数这块比较吃力，今天给您带来一个 3 分钟的函数图像小技巧～', 60 * 26, { aiTrace: trace({ sopName: COURSE_SOP, matchedNodes: ['早 8:30 问候推送', '召回孩子年级/薄弱科目'], humanLikeStrategy: '问候中带入孩子年级 + 薄弱科目', recalledMemories: [{ memoryId: 'mem-c1-1', content: '孩子今年初二，数学成绩薄弱…', similarity: 0.93, category: '核心需求' }] }) }),
      msg('customer', '谢谢～看了，挺有用的。那你们一对一一个月多少钱呀？', 60 * 25),
      msg('ai', '一对一目前是 2680 元一个月，每周 2 次课，还可以 12 期免息分期，平摊下来每个月不到 230 哦～', 60 * 25 - 1, { aiTrace: trace({ sopName: COURSE_SOP, matchedNodes: ['意图识别', 'AI 活人感回复'], humanLikeStrategy: '先认可价值再讲分期，不主动降价', recalledMemories: [{ memoryId: 'mem-c1-2', content: '预算在 3000 元以内，希望可以分期…', similarity: 0.9, category: '预算线索' }] }) }),
      msg('customer', '太贵了，我要和我老公商量一下，先不报了吧', 30),
      msg('ai', '理解的呀，选课确实要慎重～', 29, { aiTrace: trace({ sopName: COURSE_SOP, matchedNodes: ['意图识别', '意图分流', '三轮固定挽留话术', '委屈卖萌挽留表情'], humanLikeStrategy: '第 1 轮挽留：共情 + 询问犹豫点；分 2 条短消息发送', emotionTriggered: '委屈卖萌挽留', newTagsAdded: ['价格敏感'], recalledMemories: [{ memoryId: 'mem-c1-4', content: '14 天前说过“太贵了，要和老公商量”…', similarity: 0.96, category: '异议记录' }] }) }),
      msg('ai', '能告诉我具体是哪方面让您犹豫吗？如果是价格，我可以帮您申请一节免费试听，让孩子先体验再决定～', 29),
      sticker('ai', 'stk-retain-1', '委屈卖萌挽留', 28),
      msg('customer', '嗯…主要是怕孩子坚持不下来', 12),
    ],
    updatedAt: ago(12),
  },
  {
    id: 'c2', name: '陈同学', avatarText: '陈', avatarGradient: 'linear-gradient(135deg,#ec4899,#8b5cf6)',
    channel: 'xiaohongshu', accountId: 'acc-3', accountName: '小犀种草官-小红书', unreadCount: 1, aiManaged: true, activeSopId: 'sop-xhs',
    tags: [
      tag('干皮', { quote: '姐妹求链接！那个养肤粉底液适合干皮吗😭', reasoning: '用户在小红书私信首句直接询问干皮适配性，且 9 天前记录显示冬天易起皮。', confidence: 99, timestamp: ago(120), memorySnippet: '干皮，冬天容易起皮，不喜欢厚重粉底，偏好养肤型底妆。' }, 'xiaohongshu'),
      tag('学生党', { quote: '那价格呢？我是学生党，下周要面试想要自然一点的妆容', reasoning: '用户明确自称「学生党」，结合单品预算 ≤ 200 元特征完成人群分层。', confidence: 97, timestamp: ago(100), memorySnippet: '学生党，单品预算 200 元以内，会等活动日再入手。' }, 'xiaohongshu'),
      tag('高意向询单', { quote: '被种草了！怎么买呀？', reasoning: '出现明确购买转化信号「被种草了」「怎么买」，建议立即合规发送福利官名片。', confidence: 96, timestamp: ago(8) }, 'xiaohongshu'),
      tag('面试在即', { quote: '下周要面试实习，想要自然一点的妆容', reasoning: '提取到明确时间节点「下周面试」，具备强紧迫度成交触发点。', confidence: 92, timestamp: ago(100), memorySnippet: '在读大三，下周要面试实习，希望妆容自然显气色。' }, 'xiaohongshu'),
    ],
    portrait: {
      intentScore: 86, stage: 'high_intent', sentiment: 'positive', industry: '美妆护肤', role: '大三学生', budget: '单品 ≤ 200 元',
      painPoints: ['冬天起皮', '粉底卡粉', '面试想显气色'], bestContactWindow: '晚间 21:00 – 23:30', commStyle: '活泼、爱用语气词和表情',
      estimatedValue: '¥398', radarMetrics: { intent: 86, trust: 78, urgency: 82, budgetFit: 72, engagement: 90 },
      nextBestAction: '合规发送福利官名片，推荐 2 件套并提示活动日满减。', lastAnalyzedAt: ago(8),
    },
    messages: [
      msg('customer', '姐妹求链接！那个养肤粉底液适合干皮吗😭', 120),
      sticker('ai', 'stk-greet-1', '破冰打招呼', 119),
      msg('ai', '哈喽呀～你是干皮对吧？我记得你之前说冬天容易起皮，这款是养肤型的，上脸不卡粉～', 119, { aiTrace: trace({ sopName: '垂直小红书私域引流转化 SOP', matchedNodes: ['召回肤质 / 预算偏好', '平台合规过滤', '闺蜜式种草回复'], humanLikeStrategy: '召回肤质记忆，闺蜜式口吻，过滤站外导流词', emotionTriggered: '破冰打招呼', recalledMemories: [{ memoryId: 'mem-c2-5', content: '干皮，冬天容易起皮，不喜欢厚重粉底…', similarity: 0.95, category: '个人偏好' }] }) }),
      msg('customer', '那价格呢？我是学生党，下周要面试想要自然一点的妆容', 100),
      msg('ai', '学生价 169，活动日还能再减～面试的话薄薄一层就很显气色啦', 99, { aiTrace: trace({ sopName: '垂直小红书私域引流转化 SOP', matchedNodes: ['闺蜜式种草回复'], humanLikeStrategy: '结合预算 + 面试场景推荐', recalledMemories: [{ memoryId: 'mem-c2-6', content: '学生党，单品预算 200 元以内…', similarity: 0.91, category: '预算线索' }] }) }),
      msg('customer', '被种草了！怎么买呀？', 8),
    ],
    updatedAt: ago(8),
  },
  {
    id: 'c3', name: '王总（星河科技）', avatarText: '王', avatarGradient: 'linear-gradient(135deg,#0ea5e9,#6366f1)',
    channel: 'feishu', accountId: 'acc-4', accountName: '灵犀大客户-飞书', unreadCount: 3, aiManaged: false, activeSopId: 'sop-b2b',
    tags: [
      tag('企业客户', { quote: '我们有 120 人销售团队，客户分散在微信、企微和飞书', reasoning: '命中多渠道企业团队协同诉求，归类为 B2B 中大型企业线索。', confidence: 98, timestamp: ago(60 * 24 * 2), memorySnippet: '公司 120 人销售团队，客户分散在微信、企微、飞书。' }, 'feishu'),
      tag('120人团队', { quote: '我们有 120 人销售团队', reasoning: '实体抽取团队席位规模为 120 人，预估年框客单价 20–30 万。', confidence: 99, timestamp: ago(60 * 24 * 2) }, 'feishu'),
      tag('竞品用户', { quote: '我们现在用的竞品最大的问题就是 AI 回复很机械，客户上周聊的内容它第二天就忘了', reasoning: '明确识别竞品痛点（机械感、无长期记忆），可直击差异化卖点转化。', confidence: 97, timestamp: ago(60 * 3), memorySnippet: '现在用的是某竞品 CRM，抱怨 AI 回复机械、记不住客户。' }, 'feishu'),
      tag('要求转人工', { quote: '好的，那给我一份报价和合同模板吧，预算大概 30 万以内', reasoning: '命中 B2B SOP 转人工红线「报价 / 合同」，已自动转交销售主管。', confidence: 99, timestamp: ago(6) }, 'feishu'),
      tag('预算明确', { quote: '预算大概 30 万以内', reasoning: '客户主动披露年度预算上限 30 万，BANT 预算项已验证通过。', confidence: 96, timestamp: ago(6), memorySnippet: '年度预算 20-30 万，需要走合同和对公付款。' }, 'feishu'),
    ],
    portrait: {
      intentScore: 93, stage: 'handoff', sentiment: 'positive', industry: '企业软件 / 销售团队', role: 'CEO / 决策人', budget: '20 – 30 万 / 年',
      painPoints: ['现有 CRM 回复机械', '记不住客户', '多渠道分散'], bestContactWindow: '工作日 10:00 – 11:30', commStyle: '简洁、结构化要点、重结果',
      estimatedValue: '¥250,000', radarMetrics: { intent: 93, trust: 74, urgency: 70, budgetFit: 88, engagement: 76 },
      nextBestAction: '销售主管 30 分钟内电话回访，带上竞品对比与合同模板。', lastAnalyzedAt: ago(5),
    },
    messages: [
      msg('customer', '你们的 AI 销售能同时接入微信、企微和飞书吗？我们有 120 人销售团队。', 60 * 24 * 2),
      sticker('ai', 'stk-think-1', '认真专业思考', 60 * 24 * 2 - 1),
      msg('ai', '可以的，三个渠道统一扫码接入，消息聚合到同一个 SCRM 收件箱，并且客户的长期记忆在渠道间是互通的。', 60 * 24 * 2 - 1, { aiTrace: trace({ sopName: 'B2B SaaS 企业大客户售前 SOP', matchedNodes: ['召回行业 / 竞品 / 席位', 'BANT 资格判断', '结构化要点 + 产品册'], humanLikeStrategy: '结构化要点 + 认真专业表情', emotionTriggered: '认真专业思考', recalledMemories: [{ memoryId: 'mem-c3-8', content: '公司 120 人销售团队…', similarity: 0.94, category: '核心需求' }] }) }),
      msg('customer', '我们现在用的竞品最大的问题就是 AI 回复很机械，客户上周聊的内容它第二天就忘了。', 60 * 3),
      msg('ai', '这正是我们的向量长期记忆在解决的问题——关键信息会写入向量库，下次聊天自动召回，客户会感觉“被记住了”。', 60 * 3 - 1, { aiTrace: trace({ sopName: 'B2B SaaS 企业大客户售前 SOP', matchedNodes: ['BANT 资格判断', '结构化要点 + 产品册'], humanLikeStrategy: '直击痛点，用要点回答', recalledMemories: [{ memoryId: 'mem-c3-9', content: '现在用的是某竞品 CRM，抱怨 AI 回复机械…', similarity: 0.97, category: '异议记录' }] }) }),
      msg('customer', '好的，那给我一份报价和合同模板吧，预算大概 30 万以内。', 6),
      msg('system', '检测到「报价 / 合同」意图，已按 SOP 转人工并生成上下文摘要。', 5, { aiTrace: trace({ sopName: 'B2B SaaS 企业大客户售前 SOP', matchedNodes: ['报价 / 合同 / 定制？', '转销售主管'], humanLikeStrategy: '命中转人工规则，AI 不自行报价' }) }),
    ],
    updatedAt: ago(5),
  },
  {
    id: 'c4', name: 'Tina 妈咪', avatarText: 'T', avatarGradient: 'linear-gradient(135deg,#22c55e,#14b8a6)',
    channel: 'wechat', accountId: 'acc-2', accountName: '灵犀私域顾问-微信', unreadCount: 0, aiManaged: true, activeSopId: 'sop-course',
    tags: [
      tag('英语启蒙', { quote: '你好呀～想给我女儿报个英语启蒙🥰', reasoning: '首轮对话明确提及「英语启蒙」课程品类与 6 岁学龄前画像。', confidence: 98, timestamp: ago(60 * 6), memorySnippet: '想给 6 岁女儿报英语启蒙课，希望外教，但不想孩子压力太大。' }, 'wechat'),
      tag('爱用表情包', { quote: '6 岁，周末才有空，周六下午或周日上午😂', reasoning: '客户每轮消息均带有轻松表情符号，提高活人感表情包触发权重可明显提升亲密度。', confidence: 93, timestamp: ago(60 * 5), memorySnippet: '喜欢发表情包聊天，回复很口语化。' }, 'wechat'),
      tag('周末有空', { quote: '周末才有空，周六下午或周日上午😂', reasoning: '提取明确可排课时段：周六下午、周日上午。', confidence: 96, timestamp: ago(60 * 5), memorySnippet: '周末要带孩子去上钢琴课，只有周六下午和周日上午有空。' }, 'wechat'),
    ],
    portrait: {
      intentScore: 55, stage: 'nurturing', sentiment: 'positive', industry: '少儿英语', role: '6 岁女儿家长', budget: '未明确',
      painPoints: ['不想孩子压力大', '只有周末有空'], bestContactWindow: '周末 10:00 – 12:00', commStyle: '口语化、爱发表情包',
      estimatedValue: '¥1,980', radarMetrics: { intent: 55, trust: 64, urgency: 38, budgetFit: 60, engagement: 85 },
      nextBestAction: '推荐周六下午的外教趣味体验课，并配 1 个轻松表情。', lastAnalyzedAt: ago(60),
    },
    messages: [
      msg('customer', '你好呀～想给我女儿报个英语启蒙🥰', 60 * 6),
      sticker('ai', 'stk-greet-2', '破冰打招呼', 60 * 6 - 1),
      msg('ai', '你好呀～我们有外教趣味小班，不会给孩子压力的～请问宝贝今年几岁呀？', 60 * 6 - 1, { aiTrace: trace({ sopName: COURSE_SOP, matchedNodes: ['意图识别', 'AI 活人感回复', '轻松表情'], humanLikeStrategy: '首次破冰 + 反问年龄', emotionTriggered: '破冰打招呼' }) }),
      msg('customer', '6 岁，周末才有空，周六下午或周日上午😂', 60 * 5),
      msg('ai', '周六下午刚好有外教趣味体验课，要不要先给宝贝留个位置试试？', 60 * 5 - 1, { aiTrace: trace({ sopName: COURSE_SOP, matchedNodes: ['召回长期记忆', 'AI 活人感回复'], humanLikeStrategy: '结合空闲时段推荐', recalledMemories: [{ memoryId: 'mem-c4-13', content: '周末要带孩子去上钢琴课，只有周六下午和周日上午有空。', similarity: 0.92, category: '生活细节' }] }) }),
    ],
    updatedAt: ago(60 * 5),
  },
  {
    id: 'c5', name: '周先生', avatarText: '周', avatarGradient: 'linear-gradient(135deg,#475569,#0f172a)',
    channel: 'douyin', accountId: 'acc-3', accountName: '小犀种草官-小红书', unreadCount: 1, aiManaged: true, activeSopId: 'sop-b2b',
    tags: [
      tag('抖音来源', { quote: '看了你们的抖音视频，想问下 AI 销售能自动回私信吗？', reasoning: '识别进线渠道为抖音短视频私信，归因至抖音获客漏斗。', confidence: 99, timestamp: ago(2) }, 'douyin'),
      tag('新线索', { quote: '看了你们的抖音视频，想问下 AI 销售能自动回私信吗？', reasoning: '首次咨询仅 1 轮对话，尚未披露预算与决策角色，归类为低意向新线索。', confidence: 90, timestamp: ago(2) }, 'douyin'),
    ],
    portrait: {
      intentScore: 28, stage: 'new', sentiment: 'neutral', industry: '待识别', role: '待识别', budget: '未知',
      painPoints: ['想了解 AI 销售能否自动回复私信'], bestContactWindow: '待观察', commStyle: '待观察',
      estimatedValue: '—', radarMetrics: { intent: 28, trust: 30, urgency: 25, budgetFit: 30, engagement: 40 },
      nextBestAction: '先破冰，问清行业、团队规模和现用工具。', lastAnalyzedAt: ago(2),
    },
    messages: [msg('customer', '看了你们的抖音视频，想问下 AI 销售能自动回私信吗？', 2)],
    updatedAt: ago(2),
  },
  {
    id: 'c6', name: '赵女士', avatarText: '赵', avatarGradient: 'linear-gradient(135deg,#a855f7,#6366f1)',
    channel: 'wecom', accountId: 'acc-1', accountName: '小犀课程顾问-企微01', unreadCount: 0, aiManaged: true, activeSopId: 'sop-course',
    tags: [
      tag('已成交', { quote: '好的，我付款了，麻烦老师安排吧', reasoning: '识别明确付款确认语句「我付款了」，状态自动流转为已成交。', confidence: 99, timestamp: ago(60 * 24 * 3), memorySnippet: '已付款 2680 元，对服务满意，愿意推荐给同事。' }, 'wecom'),
      tag('高一物理', { quote: '给儿子报高一物理冲刺班，期末想进年级前 100', reasoning: '提取学段与学科目标：高一物理冲刺。', confidence: 98, timestamp: ago(60 * 24 * 30), memorySnippet: '给儿子报了高一物理冲刺班，目标是期末进年级前 100。' }, 'wecom'),
      tag('愿意转介绍', { quote: '哇你居然记得！太贴心了，就这么排😄', reasoning: '客户高度认可长期记忆带来的贴心体验，历史档案记录有转介绍同事意愿。', confidence: 92, timestamp: ago(60 * 24 * 3 - 5) }, 'wecom'),
      tag('周三晚不排课', { quote: '儿子周三晚上固定要打篮球，不要排周三晚课', reasoning: '提取排课强禁忌规则，已在成交排课回复中成功召回避开。', confidence: 99, timestamp: ago(60 * 24 * 28), memorySnippet: '儿子喜欢篮球，周三晚上要打球，不要排周三晚课。' }, 'wecom'),
    ],
    portrait: {
      intentScore: 98, stage: 'won', sentiment: 'positive', industry: 'K12 在线辅导', role: '高一学生家长', budget: '已付 ¥2,680',
      painPoints: ['期末想进年级前 100'], bestContactWindow: '周日 20:00', commStyle: '简洁、喜欢周报',
      estimatedValue: '¥2,680（复购潜力高）', radarMetrics: { intent: 98, trust: 92, urgency: 55, budgetFit: 90, engagement: 70 },
      nextBestAction: '发送本周学习周报，并邀请转介绍同事领取 100 元券。', lastAnalyzedAt: ago(60 * 12),
    },
    messages: [
      msg('customer', '好的，我付款了，麻烦老师安排吧', 60 * 24 * 3),
      sticker('ai', 'stk-happy-1', '开心赞同成交', 60 * 24 * 3 - 1),
      msg('ai', '收到！欢迎加入～我记得周三晚上孩子要打篮球，物理课我给您排周二和周五晚，可以吗？', 60 * 24 * 3 - 1, { aiTrace: trace({ sopName: COURSE_SOP, matchedNodes: ['召回长期记忆', 'AI 活人感回复', '专业 / 问候表情'], humanLikeStrategy: '成交后主动避开记忆里的禁排时段', emotionTriggered: '开心赞同成交', recalledMemories: [{ memoryId: 'mem-c6-17', content: '儿子喜欢篮球，周三晚上要打球，不要排周三晚课。', similarity: 0.95, category: '生活细节' }] }) }),
      msg('customer', '哇你居然记得！太贴心了，就这么排😄', 60 * 24 * 3 - 5),
    ],
    updatedAt: ago(60 * 24 * 3),
  },
  {
    id: 'c7', name: '刘同学', avatarText: '刘', avatarGradient: 'linear-gradient(135deg,#64748b,#94a3b8)',
    channel: 'xiaohongshu', accountId: 'acc-3', accountName: '小犀种草官-小红书', unreadCount: 0, aiManaged: true, activeSopId: 'sop-xhs',
    tags: [
      tag('学生党', { quote: '我还在读大一，先随便看看，暂时不买哈', reasoning: '客户自称大一学生，当前处于纯浏览阶段，暂无即刻购买预算。', confidence: 95, timestamp: ago(60 * 18) }, 'xiaohongshu'),
      tag('价格敏感', { quote: '超过 100 块对我来说有点贵，等双十一再说吧', reasoning: '提及单品心理价位低于 100 元并推迟至大促节点，标记为价格敏感 + 低意向培育线索。', confidence: 94, timestamp: ago(60 * 17) }, 'xiaohongshu'),
      tag('暂缓购买', { quote: '先随便看看，暂时不买哈', reasoning: '明确表达暂无采购计划，建议转入低频内容种草，避免过度打扰。', confidence: 96, timestamp: ago(60 * 18) }, 'xiaohongshu'),
    ],
    portrait: {
      intentScore: 22, stage: 'new', sentiment: 'neutral', industry: '美妆护肤', role: '大一学生', budget: '≤ 100 元',
      painPoints: ['预算极低', '仅在大促节点下单'], bestContactWindow: '周末晚间', commStyle: '简短、佛系',
      estimatedValue: '¥89', radarMetrics: { intent: 22, trust: 35, urgency: 15, budgetFit: 25, engagement: 30 },
      nextBestAction: '纳入大促低频唤醒池，平价替代种草，不高频催单。', lastAnalyzedAt: ago(60 * 17),
    },
    messages: [
      msg('customer', '我还在读大一，先随便看看，暂时不买哈', 60 * 18),
      msg('ai', '完全没关系呀～平时有什么护肤小问题都可以来聊，不买也当交个朋友啦✨', 60 * 18 - 1),
      msg('customer', '超过 100 块对我来说有点贵，等双十一再说吧', 60 * 17),
    ],
    updatedAt: ago(60 * 17),
  },
];

/* -------------------------- products / outreach / handoff -------------------------- */

export const seedProducts: SalesProduct[] = [
  { id: 'p1', name: '灵犀 AI 销售 · 旗舰版', category: 'AI 销售 SaaS', price: '¥19,800 / 年起', link: 'https://lingxi-sales.example.com/pro', description: '向量长期记忆 + 情绪表情包 + Vibe SOP，多渠道 SCRM 聚合的 AI 销售员。', sellingPoints: ['向量长期记忆，客户说过的话不会忘', 'Vibe SOP：上传文档自动生成工作流', '情绪表情包，更有活人感', '五大渠道扫码接入'], painPoints: ['AI 回复机械', '记不住客户', '各行业 SOP 不同难落地'], objections: ['担心效果', '担心合规'], audience: ['教育培训', '美妆电商', 'B2B SaaS'], enabled: true },
  { id: 'p2', name: '在线课程顾问 Agent', category: '行业方案', price: '¥6,800 / 年', link: 'https://lingxi-sales.example.com/course', description: '专为 K12 / 成人课程设计：早间触达、拒单挽留、试听预约。', sellingPoints: ['早 8:30 定时触达', '三轮固定挽留话术', '自动给家长打标签'], painPoints: ['拒单后无人跟进', '线索分散'], objections: ['价格敏感'], audience: ['在线教育'], enabled: true },
  { id: 'p3', name: '小红书私域转化包', category: '行业方案', price: '¥3,980 / 年', link: 'https://lingxi-sales.example.com/xhs', description: '合规避敏话术 + 闺蜜式种草 + 软转私域福利官。', sellingPoints: ['站外导流词自动改写', '肤质/预算自动入记忆', '开心赞同成交表情'], painPoints: ['私信被限流', '转化率低'], objections: ['担心被封号'], audience: ['美妆', '母婴', '穿搭'], enabled: true },
];

export const seedOutreach: SalesOutreachPlan[] = [
  { id: 'o1', name: '早 8:30 学习小贴士', productId: 'p2', targetType: 'group', targetId: '意向家长社群', segment: '初中家长', messageTemplate: '早安～给你推荐一个适合当前需求的方案：{product_name}。核心卖点：{selling_points}。详情：{link}', scheduledAt: new Date(Date.now() + 3600 * 1000 * 11).toISOString(), intervalMinutes: 1440, enabled: true, lastSentAt: ago(60 * 13) },
  { id: 'o2', name: '拒单客户次日回访', productId: 'p2', targetType: 'person', targetId: '林妈妈', segment: '拒单挽留', messageTemplate: '昨天聊到的试听课，我帮您留了个周末的时段～{link}', scheduledAt: new Date(Date.now() - 3600 * 1000).toISOString(), intervalMinutes: 0, enabled: true, lastSentAt: null },
  { id: 'o3', name: '小红书福利群邀请', productId: 'p3', targetType: 'person', targetId: '陈同学', segment: '高意向', messageTemplate: '给你推荐 {product_name}：{selling_points}，福利官名片已发～', scheduledAt: new Date(Date.now() + 3600 * 1000 * 2).toISOString(), intervalMinutes: 0, enabled: false, lastSentAt: null },
];

export const seedHandoffs: SalesHandoff[] = [
  { id: 'h1', conversationId: 'c3', customerName: '王总（星河科技）', channel: 'feishu', reason: '询问报价与合同模板', summary: '120 人销售团队，竞品 CRM 回复机械且记不住客户；预算 ≤ 30 万/年；决策人为 CEO，需走合同对公付款。', status: 'open', createdAt: ago(5), replies: [] },
];

export const seedHumanLike: HumanLikeConfig = {
  splitMessages: true,
  typingDelayMin: 600,
  typingDelayMax: 1800,
  familiarity: 70,
  quietHoursEnabled: true,
  quietStart: '22:30',
  quietEnd: '07:30',
  emojiInText: true,
  persona: '亲切、真诚、有一点小幽默的真人销售顾问',
};
