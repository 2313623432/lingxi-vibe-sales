import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookmarkCheck,
  Check,
  FileText,
  MessageCircle,
  MessageSquareQuote,
  QrCode,
  Smile,
  Sparkles,
  Tag,
  Workflow,
  X,
} from 'lucide-react';
import { BUILT_IN_STICKERS } from '@/data/stickerAssets';
import { CHANNEL_META, type ChannelType } from '@/types';
import { cn } from '@/lib/utils';

/* ------------------------------------------------------------------ */
/*  Hero: Side-by-side real WeChat phone comparison                    */
/* ------------------------------------------------------------------ */

interface PhoneScene {
  id: string;
  tab: string;
  contact: string;
  channel: string;
  customerMsg: string;
  // Traditional stiff AI
  dumbReply: string;
  dumbVerdict: string;
  // LingXi human-like AI
  memoryNote: { when: string; text: string };
  tagNote: { tag: string; from: string };
  smartBubbles: string[];
  stickerId: string;
  stickerNote: string;
}

const PHONE_SCENES: PhoneScene[] = [
  {
    id: 'price',
    tab: '卖课嫌贵想走',
    contact: '林妈妈（初二家长）',
    channel: '企业微信',
    customerMsg: '2680 有点贵了，我还是再跟老公商量商量吧，先不报了',
    dumbReply:
      '您好！感谢您的咨询。我们的课程由名师授课，原价 2680 元，性价比很高，建议您尽快报名以免错过优惠。请问您孩子目前读几年级呢？',
    dumbVerdict: '客户内心：又是群发机器人，刚说过初二还重问一遍，懒得理了。',
    memoryNote: { when: '14 天前记住的话', text: '孩子初二数学 82 分，预算 3000 以内，问过 12 期免息' },
    tagNote: { tag: '#价格敏感', from: '来自原话：「2680 有点贵了」' },
    smartBubbles: [
      '理解的呀，给孩子选课肯定得跟家里人商量妥当～',
      '我记得您之前提过孩子初二数学想补函数，而且可以 12 期免息，一个月不到 230。我先帮您申请一节免费试听 + 50 元券，先让孩子听听喜不喜欢？',
    ],
    stickerId: 'stk-retain-1',
    stickerNote: '自动触发「委屈挽留」表情包',
  },
  {
    id: 'basketball',
    tab: '隔 28 天还记得打篮球',
    contact: '赵女士（高一家长）',
    channel: '个人微信',
    customerMsg: '老师，我付完款了，这周帮我排一下物理冲刺课吧',
    dumbReply:
      '您好，已收到您的付款。系统默认为您安排在每周三、周五晚上 19:30 上课，请准时参加。如需调课请联系教务。',
    dumbVerdict: '客户内心：之前明明说过周三晚上孩子打篮球，完全没记在心上。',
    memoryNote: { when: '28 天前随口提过', text: '儿子特别喜欢打篮球，周三晚上固定去球场，不能排课' },
    tagNote: { tag: '#周三晚不排课', from: '来自原话：「周三晚上要打球」' },
    smartBubbles: [
      '收到啦！欢迎加入～',
      '我记得弟弟周三晚上固定要打篮球，肯定帮您避开周三哈！物理课给您排在周二和周五晚上 19:30，您看顺不顺？',
    ],
    stickerId: 'stk-happy-1',
    stickerNote: '自动触发「开心成交」表情包',
  },
  {
    id: 'xhs',
    tab: '小红书私信防封引流',
    contact: '陈同学（大三干皮）',
    channel: '小红书私信',
    customerMsg: '姐妹求链接！冬天干皮卡粉严重，下周面试想买自然点的粉底',
    dumbReply:
      '亲你好，请加我微信号 vx138xxxx8888 购买，我们家粉底液全场 169 元包邮，欢迎下单！',
    dumbVerdict: '结果：私信含“微信号/vx”，直接被小红书限流警告。',
    memoryNote: { when: '9 天前互动记住', text: '干皮冬天易起皮，学生党单品预算 200 元以内' },
    tagNote: { tag: '#学生党', from: '来自原话：「预算 200 以内，下周面试」' },
    smartBubbles: [
      '哈喽姐妹～我记得你是干皮还偏学生党预算对吧！',
      '这款养肤底妆活动价 169，上脸巨服帖不卡粉～我把专属福利官名片发你，去那领个隐藏券更划算哈',
    ],
    stickerId: 'stk-greet-1',
    stickerNote: '合规避敏 + 「破冰打招呼」表情包',
  },
];

/* ------------------------------------------------------------------ */
/*  Tag provenance interactive showcase                                */
/* ------------------------------------------------------------------ */

const TAG_PROVENANCE_DEMO = [
  {
    tag: '价格敏感',
    tier: '中意向 · 62 分',
    customer: '林妈妈',
    quote: '“太贵了，我要和我老公商量一下，先不报了吧”',
    why: '抓到「太贵了」+ 14 天前问过「12 期免息」，自动贴上价格敏感标签，下次跟进优先给分期和试听券。',
  },
  {
    tag: '学生党',
    tier: '高意向 · 86 分',
    customer: '陈同学',
    quote: '“那价格呢？我是学生党，下周要面试想要自然一点的妆容”',
    why: '客户自称学生党且单品预算 ≤ 200 元，自动归类到平价高转化客群，不推高价礼盒。',
  },
  {
    tag: '周三晚不排课',
    tier: '已成交 · 98 分',
    customer: '赵女士',
    quote: '“儿子周三晚上固定要打篮球，不要排周三晚课”',
    why: '把生活细节直接写进长期记忆，隔了一个月排课时主动避开，复购和转介绍率飙升。',
  },
];

/* ------------------------------------------------------------------ */
/*  Emotion sticker real-moment gallery                                */
/* ------------------------------------------------------------------ */

const STICKER_MOMENTS = [
  {
    id: 'retain',
    moment: '客户嫌贵说“再看看”',
    emotion: '委屈卖萌挽留',
    reply: '别走嘛～我帮您申请个 50 元体验券先试试看？',
    stickerId: 'stk-retain-1',
  },
  {
    id: 'greet',
    moment: '早上 8:30 破冰问候',
    emotion: '破冰打招呼',
    reply: '早呀林妈妈～今天给您整理了初二函数小技巧！',
    stickerId: 'stk-greet-1',
  },
  {
    id: 'happy',
    moment: '客户下单付款成功',
    emotion: '开心赞同成交',
    reply: '太棒啦！这就帮您把老师和时段锁死～',
    stickerId: 'stk-happy-1',
  },
  {
    id: 'think',
    moment: '客户问专业对比方案',
    emotion: '认真专业思考',
    reply: '收到，我按您 120 人团队的规模整理份对比表哈',
    stickerId: 'stk-think-1',
  },
];

/* ------------------------------------------------------------------ */
/*  Vibe SOP vertical industry examples                                */
/* ------------------------------------------------------------------ */

const VIBE_INDUSTRIES = [
  {
    id: 'course',
    name: '卖线上课程',
    docSnippet: '每天早上定时发问候；家长说太贵或再考虑时，分几轮挽留，适当发个表情包…',
    aiAsk: '你写“早上定时发”，具体定在几点呀？拒绝后固定挽留几轮、发不发体验券？',
    userAns: '每天 08:30 发！拒绝后固定挽留 3 轮，第 2 轮送 50 元券 + 委屈表情包。',
    flow: ['08:30 定时触发', '回忆孩子年级', '嫌贵？→ 3轮挽留', '委屈表情包', '自动打标存档'],
  },
  {
    id: 'xhs',
    name: '做垂直小红书',
    docSnippet: '评论区有人求链接就私信，注意别写微信两字免得被封，像闺蜜一样种草…',
    aiAsk: '明白！那客户问怎么买时，用“福利官名片”代替微信号可以吗？需要记住哪些肤质？',
    userAns: '可以！帮我记住干皮/油皮和预算，问怎么买就发福利官卡片。',
    flow: ['评论/私信触发', '回忆肤质预算', '自动避敏防封', '发福利官名片', '开心表情包'],
  },
  {
    id: 'b2b',
    name: '做 B2B 大客户',
    docSnippet: '企微飞书来咨询先摸底预算和人数，只要问到正式报价单或合同就立刻转人…',
    aiAsk: '收到！转人工的时候，要不要把聊出来的团队人数、竞品痛点自动整理成摘要？',
    userAns: '必须整理！还要自动把高意向客户标出来方便主管回访。',
    flow: ['企微/飞书进线', '回忆竞品痛点', 'BANT 资格评估', '问报价→秒转主管', '附带记忆摘要'],
  },
];

export default function LandingPage() {
  const navigate = useNavigate();

  const [sceneIdx, setSceneIdx] = useState(0);
  const [compareMode, setCompareMode] = useState<'smart' | 'dumb'>('smart');
  const [activeTagIdx, setActiveTagIdx] = useState(0);
  const [activeMomentIdx, setActiveMomentIdx] = useState(0);
  const [activeIndIdx, setActiveIndIdx] = useState(0);

  const scene = PHONE_SCENES[sceneIdx];
  const sceneSticker = BUILT_IN_STICKERS.find((s) => s.id === scene.stickerId) ?? BUILT_IN_STICKERS[0];
  const activeTagDemo = TAG_PROVENANCE_DEMO[activeTagIdx];
  const activeMoment = STICKER_MOMENTS[activeMomentIdx];
  const momentSticker = BUILT_IN_STICKERS.find((s) => s.id === activeMoment.stickerId) ?? BUILT_IN_STICKERS[0];
  const activeInd = VIBE_INDUSTRIES[activeIndIdx];

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#faf9f5] text-[#18181b] selection:bg-emerald-200 selection:text-emerald-950">
      {/* ==================== CLEAN EDITORIAL NAVBAR ==================== */}
      <header className="sticky top-0 z-40 border-b border-[#e8e6de] bg-[#faf9f5]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl border-2 border-[#18181b] bg-white text-xs font-black tracking-tight text-[#18181b]">
              灵犀
            </span>
            <div className="leading-tight">
              <div className="text-sm font-extrabold tracking-tight">灵犀 AI 销售</div>
              <div className="text-[11px] text-stone-500">像真人一样记事、聊天的销售助手</div>
            </div>
          </div>

          <nav className="hidden items-center gap-7 text-xs font-semibold text-stone-600 md:flex">
            <button type="button" onClick={() => scrollTo('memory')} className="hover:text-[#18181b] cursor-pointer">
              不会忘事的记忆
            </button>
            <button type="button" onClick={() => scrollTo('stickers')} className="hover:text-[#18181b] cursor-pointer">
              会发表情包
            </button>
            <button type="button" onClick={() => scrollTo('vibe-sop')} className="hover:text-[#18181b] cursor-pointer">
              文档变流程
            </button>
            <button type="button" onClick={() => scrollTo('channels')} className="hover:text-[#18181b] cursor-pointer">
              扫码接入
            </button>
          </nav>

          <button
            type="button"
            onClick={() => navigate('/app/scrm')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#18181b] px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 cursor-pointer"
          >
            <span>进入工作台</span>
            <ArrowRight className="size-3.5" />
          </button>
        </div>
      </header>

      <main>
        {/* ==================== HERO: REAL PHONE COMPARISON ==================== */}
        <section className="mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 lg:pt-16">
          <div className="grid items-center gap-12 lg:grid-cols-[1.02fr_0.98fr]">
            {/* Left Copy */}
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#e2dfd5] bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 shadow-2xs">
                <span className="size-2 rounded-full bg-emerald-500" />
                <span>告别一听就像机器人的 AI 客服</span>
              </div>

              <h1 className="mt-6 text-4xl font-black leading-[1.15] tracking-tight text-[#141413] sm:text-5xl lg:text-[54px]">
                把金牌销售的脑子，
                <span className="block text-emerald-700">装进你的微信里。</span>
              </h1>

              <p className="mt-5 max-w-lg text-base leading-7 text-stone-600">
                普通 AI 聊两句就露馅：刚说过的话转头就忘，嫌贵只会复读官方话术。
                <strong className="font-bold text-[#18181b]"> 灵犀不一样</strong>——它能记牢客户半个月前随口提过的小事，嫌贵时先发个委屈表情包再给台阶，还能直接把你现有的销售文档变成自动干活的流程。
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/app/scrm')}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#18181b] px-7 py-4 text-sm font-bold text-white shadow-lg shadow-stone-900/15 transition hover:-translate-y-0.5 hover:bg-emerald-700 cursor-pointer"
                >
                  <span>立即进入工作台体验</span>
                  <ArrowRight className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/app/vibe-sop')}
                  className="inline-flex items-center gap-2 rounded-2xl border border-[#dedbd0] bg-white px-6 py-4 text-sm font-bold text-[#18181b] transition hover:border-stone-400 cursor-pointer"
                >
                  <Workflow className="size-4 text-emerald-700" />
                  <span>试试把 SOP 文档变流程图</span>
                </button>
              </div>

              {/* Grounded real-world highlights */}
              <div className="mt-9 grid grid-cols-3 gap-4 border-t border-[#e8e6de] pt-6">
                <div>
                  <div className="text-lg font-extrabold text-[#18181b]">记得住事</div>
                  <div className="mt-0.5 text-xs text-stone-500">关键记忆进向量库，隔月照样叫得准</div>
                </div>
                <div>
                  <div className="text-lg font-extrabold text-[#18181b]">像活人聊</div>
                  <div className="mt-0.5 text-xs text-stone-500">分句短聊 + 情绪表情包，客户不反感</div>
                </div>
                <div>
                  <div className="text-lg font-extrabold text-[#18181b]">懂你行业</div>
                  <div className="mt-0.5 text-xs text-stone-500">传文档追问清楚，自动生成专属 SOP</div>
                </div>
              </div>
            </div>

            {/* Right: Tactile Real WeChat Phone Comparison */}
            <div className="relative">
              {/* Scene selector pills */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {PHONE_SCENES.map((sc, idx) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        setSceneIdx(idx);
                        setCompareMode('smart');
                      }}
                      className={cn(
                        'rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer',
                        idx === sceneIdx
                          ? 'bg-[#18181b] text-white'
                          : 'border border-[#e2dfd5] bg-white text-stone-600 hover:border-stone-400',
                      )}
                    >
                      {sc.tab}
                    </button>
                  ))}
                </div>
              </div>

              {/* Phone Shell */}
              <div className="relative rounded-[28px] border border-[#dfdcd2] bg-white p-4 shadow-[0_24px_70px_-24px_rgba(24,24,27,0.16)] sm:p-5">
                {/* Compare Toggle inside Phone Top */}
                <div className="mb-4 flex items-center justify-between gap-2 border-b border-stone-100 pb-3">
                  <div>
                    <div className="text-sm font-bold text-[#18181b]">{scene.contact}</div>
                    <div className="text-[11px] text-stone-400">{scene.channel} · 真实对话效果对比</div>
                  </div>
                  <div className="flex rounded-xl bg-stone-100 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setCompareMode('dumb')}
                      className={cn(
                        'rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer',
                        compareMode === 'dumb' ? 'bg-white text-rose-600 shadow-2xs' : 'text-stone-500',
                      )}
                    >
                      普通 AI
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareMode('smart')}
                      className={cn(
                        'rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer',
                        compareMode === 'smart' ? 'bg-emerald-600 text-white shadow-2xs' : 'text-stone-500',
                      )}
                    >
                      灵犀 AI
                    </button>
                  </div>
                </div>

                {/* Chat Canvas (authentic WeChat light gray surface) */}
                <div className="min-h-[340px] space-y-3 rounded-2xl bg-[#f3f2ed] p-3.5">
                  {/* Customer Bubble */}
                  <div className="flex items-start gap-2">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-xs font-bold text-white">
                      {scene.contact.slice(0, 1)}
                    </span>
                    <div className="max-w-[82%] rounded-2xl rounded-tl-xs bg-white px-3.5 py-2.5 text-xs leading-5 text-stone-800 shadow-2xs">
                      {scene.customerMsg}
                    </div>
                  </div>

                  <AnimatePresence mode="wait">
                    {compareMode === 'dumb' ? (
                      <motion.div
                        key={`dumb-${scene.id}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="space-y-3"
                      >
                        <div className="flex items-start justify-end gap-2">
                          <div className="max-w-[84%] rounded-2xl rounded-tr-xs bg-stone-200 px-3.5 py-2.5 text-xs leading-5 text-stone-700">
                            {scene.dumbReply}
                          </div>
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-stone-400 text-[11px] font-bold text-white">
                            机
                          </span>
                        </div>
                        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                          <X className="size-4 shrink-0" />
                          <span>{scene.dumbVerdict}</span>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key={`smart-${scene.id}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="space-y-2.5"
                      >
                        {/* Concrete Memory Recall Sticky Note */}
                        <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-[11px]">
                          <div className="flex items-center justify-between font-bold text-amber-800">
                            <span className="flex items-center gap-1">
                              <BookmarkCheck className="size-3.5" />
                              翻出记忆：{scene.memoryNote.when}
                            </span>
                            <span className="rounded-full bg-white px-2 py-0.2 text-[10px] text-emerald-700">
                              {scene.tagNote.tag}
                            </span>
                          </div>
                          <p className="mt-0.5 text-stone-700">{scene.memoryNote.text}</p>
                        </div>

                        {/* Split natural bubbles (WeChat green!) */}
                        {scene.smartBubbles.map((b, i) => (
                          <div key={i} className="flex items-start justify-end gap-2">
                            <div className="max-w-[82%] rounded-2xl rounded-tr-xs bg-[#95ec69] px-3.5 py-2 text-xs leading-5 text-[#141413] shadow-2xs">
                              {b}
                            </div>
                            {i === 0 ? (
                              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#18181b] text-[11px] font-bold text-white">
                                犀
                              </span>
                            ) : (
                              <span className="size-8 shrink-0" />
                            )}
                          </div>
                        ))}

                        {/* Real Emotion Sticker */}
                        <div className="flex items-end justify-end gap-2 pr-10">
                          <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-stone-500 shadow-2xs">
                            {scene.stickerNote}
                          </span>
                          <div className="rounded-2xl bg-white p-1.5 shadow-xs">
                            <img src={sceneSticker.imageUrl} alt={sceneSticker.label} className="size-20 rounded-xl" />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Bottom subtle provenance strip */}
                <div className="mt-3 flex items-center justify-between text-[11px] text-stone-500">
                  <span className="flex items-center gap-1">
                    <Tag className="size-3 text-emerald-600" />
                    自动打标 <strong className="text-stone-800">{scene.tagNote.tag}</strong> · {scene.tagNote.from}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCompareMode((m) => (m === 'smart' ? 'dumb' : 'smart'))}
                    className="font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    切到{compareMode === 'smart' ? '普通 AI' : '灵犀 AI'}看看区别 →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== FEATURE 1: LONG-TERM MEMORY & TAG PROVENANCE ==================== */}
        <section id="memory" className="border-t border-[#e8e6de] bg-white py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <div className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                01 · 长期记忆 & 客户档案
              </div>
              <h2 className="mt-2 text-3xl font-black tracking-tight text-[#141413] sm:text-4xl">
                客户随口提过的小事，隔一个月它照样记得清清楚楚
              </h2>
              <p className="mt-3 text-sm leading-6 text-stone-600">
                聊过的每一句关键信息（预算、孩子年级、忌口、空档时间）都会自动存进长期记忆库，需要的时候自动调出来用；还会自动整理出高/低意向客户档案，<strong>每个标签点开都能看到是从哪句原话分析出来的</strong>。
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              {/* Left: Day 1 -> Day 28 Story Timeline */}
              <div className="rounded-3xl border border-[#e6e3da] bg-[#faf9f5] p-6">
                <div className="mb-4 text-xs font-bold text-stone-500">真实场景还原：为什么客户会觉得“你特别上心”</div>
                <div className="space-y-4">
                  {[
                    {
                      day: '第 1 天',
                      title: '客户随口提了一句',
                      body: '赵女士在微信里说：“我家儿子周三晚上固定要打篮球，平时就周二周五晚上有点空。”',
                      badge: '自动记入长期记忆',
                      tone: 'bg-amber-100 text-amber-800',
                    },
                    {
                      day: '第 14 天',
                      title: '自动归档 & 打标签',
                      body: '系统自动把她归类为「高意向客户」，贴上 #高一物理、#周三晚不排课，不用销售手动填表。',
                      badge: '进入客户线索档案',
                      tone: 'bg-sky-100 text-sky-800',
                    },
                    {
                      day: '第 28 天',
                      title: '成交排课时主动避开',
                      body: '灵犀主动回复：“我记得弟弟周三晚要打篮球，物理课给您排周二周五晚好不？”——客户秒回：“哇你居然记得！太贴心了！”',
                      badge: '熟人感直接拉满',
                      tone: 'bg-emerald-100 text-emerald-800',
                    },
                  ].map((item) => (
                    <div key={item.day} className="flex gap-4 rounded-2xl border border-[#e8e5dc] bg-white p-4">
                      <div className="shrink-0">
                        <span className="inline-block rounded-lg bg-[#18181b] px-2.5 py-1 font-mono text-xs font-bold text-white">
                          {item.day}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#18181b]">{item.title}</span>
                          <span className={cn('rounded-full px-2.5 py-0.5 text-[10px] font-bold', item.tone)}>
                            {item.badge}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-5 text-stone-600">{item.body}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Interactive Tag Provenance Card */}
              <div className="flex flex-col justify-between rounded-3xl border border-[#e6e3da] bg-white p-6 shadow-xs">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#18181b]">客户标签不是瞎猜的，点一下看来源</span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      可追溯原话
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-stone-500">试试点下面几个标签，看 AI 是怎么判断出来的：</p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {TAG_PROVENANCE_DEMO.map((t, idx) => (
                      <button
                        key={t.tag}
                        type="button"
                        onClick={() => setActiveTagIdx(idx)}
                        className={cn(
                          'rounded-full border px-3.5 py-1.5 text-xs font-bold transition cursor-pointer',
                          idx === activeTagIdx
                            ? 'border-[#18181b] bg-[#18181b] text-white'
                            : 'border-[#e2dfd5] bg-[#faf9f5] text-stone-700 hover:border-stone-400',
                        )}
                      >
                        #{t.tag}
                      </button>
                    ))}
                  </div>

                  <div className="mt-5 space-y-3 rounded-2xl border border-[#ece9e0] bg-[#faf9f5] p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#18181b]">
                        客户：{activeTagDemo.customer}
                      </span>
                      <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
                        {activeTagDemo.tier}
                      </span>
                    </div>
                    <div className="rounded-xl border-l-3 border-amber-500 bg-white p-3">
                      <div className="flex items-center gap-1 text-[10px] font-bold text-amber-700">
                        <MessageSquareQuote className="size-3" />
                        客户原话证据
                      </div>
                      <p className="mt-1 text-xs font-semibold leading-5 text-[#18181b]">
                        {activeTagDemo.quote}
                      </p>
                    </div>
                    <p className="text-xs leading-5 text-stone-600">
                      <strong className="text-stone-800">分析依据：</strong>
                      {activeTagDemo.why}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/app/leads')}
                  className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#dedbd0] bg-[#faf9f5] py-2.5 text-xs font-bold text-[#18181b] transition hover:border-[#18181b] cursor-pointer"
                >
                  <span>打开客户线索档案，按高/低意向筛选</span>
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== FEATURE 2: EMOTION STICKERS ==================== */}
        <section id="stickers" className="border-t border-[#e8e6de] bg-[#faf9f5] py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-center gap-10 lg:grid-cols-[0.92fr_1.08fr]">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-orange-600">
                  02 · 情绪表情包 & 活人感
                </div>
                <h2 className="mt-2 text-3xl font-black tracking-tight text-[#141413] sm:text-4xl">
                  会看脸色发表情包，才像微信里聊得来的老朋友
                </h2>
                <p className="mt-3 text-sm leading-6 text-stone-600">
                  真人销售从来不会一口气发 300 字长文。灵犀会自动拆成一两句短消息，还支持你按<strong>「情绪分类 → 上传图片」</strong>配好表情包——客户嫌贵就卖个萌，下单了就撒个花，气氛一下就软下来了。
                </p>

                <div className="mt-6 space-y-2">
                  {STICKER_MOMENTS.map((m, idx) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setActiveMomentIdx(idx)}
                      className={cn(
                        'flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition cursor-pointer',
                        idx === activeMomentIdx
                          ? 'border-[#18181b] bg-white shadow-xs'
                          : 'border-transparent bg-transparent hover:bg-white/70',
                      )}
                    >
                      <div>
                        <div className="text-sm font-bold text-[#18181b]">{m.moment}</div>
                        <div className="text-xs text-stone-500">自动匹配情绪：{m.emotion}</div>
                      </div>
                      <Smile className={cn('size-4', idx === activeMomentIdx ? 'text-orange-500' : 'text-stone-400')} />
                    </button>
                  ))}
                </div>
              </div>

              {/* Interactive Live Moment Bubble Card */}
              <div className="rounded-3xl border border-[#e6e3da] bg-white p-6 shadow-xs">
                <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3 text-xs">
                  <span className="font-bold text-[#18181b]">场景：{activeMoment.moment}</span>
                  <span className="rounded-full bg-orange-50 px-2.5 py-0.5 font-semibold text-orange-700">
                    情绪分类：{activeMoment.emotion}
                  </span>
                </div>
                <div className="rounded-2xl bg-[#f3f2ed] p-5">
                  <div className="flex flex-col items-end gap-3">
                    <div className="max-w-sm rounded-2xl rounded-tr-xs bg-[#95ec69] px-4 py-2.5 text-sm text-[#141413] shadow-2xs">
                      {activeMoment.reply}
                    </div>
                    <motion.div
                      key={activeMoment.id}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex flex-col items-center rounded-2xl bg-white p-3 shadow-sm"
                    >
                      <img src={momentSticker.imageUrl} alt={momentSticker.label} className="size-36 rounded-xl" />
                      <span className="mt-2 text-xs font-bold text-stone-700">
                        {momentSticker.label} · “{momentSticker.caption}”
                      </span>
                    </motion.div>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-stone-500">
                  <span>支持直接上传自己手机里的表情包，也能调发送概率防刷屏</span>
                  <button
                    type="button"
                    onClick={() => navigate('/app/channels')}
                    className="font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    去配表情包 →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== FEATURE 3: VIBE SOP ==================== */}
        <section id="vibe-sop" className="border-t border-[#e8e6de] bg-white py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl">
                <div className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                  03 · 核心创新 Vibe SOP
                </div>
                <h2 className="mt-2 text-3xl font-black tracking-tight text-[#141413] sm:text-4xl">
                  不同行业打法不一样？把你的 SOP 文档传上来，直接变成流程图
                </h2>
                <p className="mt-3 text-sm leading-6 text-stone-600">
                  不用找程序员画复杂的 Dify 节点。把你平时培训新人的销售文档丢进来，小犀会像同事一样把模糊的地方一个个问清楚，然后自动生成可编辑、可保存、还能<strong>指定绑定到哪个微信号 / 小红书号</strong>的工作流。
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/app/vibe-sop')}
                className="inline-flex items-center gap-2 self-start rounded-2xl bg-[#18181b] px-5 py-3 text-xs font-bold text-white transition hover:bg-emerald-700 cursor-pointer md:self-auto"
              >
                <span>马上传文档试试</span>
                <ArrowRight className="size-4" />
              </button>
            </div>

            {/* Industry Switcher */}
            <div className="mt-8 flex flex-wrap gap-2">
              {VIBE_INDUSTRIES.map((ind, idx) => (
                <button
                  key={ind.id}
                  type="button"
                  onClick={() => setActiveIndIdx(idx)}
                  className={cn(
                    'rounded-full border px-4 py-2 text-xs font-bold transition cursor-pointer',
                    idx === activeIndIdx
                      ? 'border-[#18181b] bg-[#18181b] text-white'
                      : 'border-[#e2dfd5] bg-[#faf9f5] text-stone-600 hover:border-stone-400',
                  )}
                >
                  {ind.name}
                </button>
              ))}
            </div>

            {/* Concrete 3-Step Visual Journey */}
            <div className="mt-5 grid gap-4 lg:grid-cols-3">
              {/* Step 1: Doc */}
              <div className="rounded-3xl border border-[#e6e3da] bg-[#faf9f5] p-5">
                <div className="flex items-center gap-2 text-xs font-bold text-stone-500">
                  <FileText className="size-4 text-emerald-700" />
                  第 1 步 · 上传你的原文档
                </div>
                <div className="mt-3 rounded-2xl border border-[#e8e5dc] bg-white p-4 text-xs leading-6 text-stone-700">
                  <div className="mb-1.5 font-bold text-[#18181b]">《{activeInd.name}销售手册.docx》</div>
                  <p className="rounded bg-amber-50 px-2 py-1 text-stone-700">{activeInd.docSnippet}</p>
                </div>
              </div>

              {/* Step 2: Chat Clarification */}
              <div className="rounded-3xl border border-[#e6e3da] bg-[#faf9f5] p-5">
                <div className="flex items-center gap-2 text-xs font-bold text-stone-500">
                  <MessageCircle className="size-4 text-orange-600" />
                  第 2 步 · 对话框里逐步追问清楚
                </div>
                <div className="mt-3 space-y-2.5 text-xs">
                  <div className="rounded-2xl rounded-tl-xs border border-[#e8e5dc] bg-white p-3 leading-5 text-stone-800">
                    <span className="font-bold text-emerald-700">小犀：</span>
                    {activeInd.aiAsk}
                  </div>
                  <div className="ml-6 rounded-2xl rounded-tr-xs bg-[#18181b] p-3 leading-5 text-white">
                    {activeInd.userAns}
                  </div>
                </div>
              </div>

              {/* Step 3: Generated Workflow + Account Binding */}
              <div className="rounded-3xl border border-[#e6e3da] bg-[#faf9f5] p-5">
                <div className="flex items-center gap-2 text-xs font-bold text-stone-500">
                  <Workflow className="size-4 text-emerald-700" />
                  第 3 步 · 自动生成并绑定账号
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#e8e5dc] bg-white p-4">
                  {activeInd.flow.map((node, i) => (
                    <div key={node} className="flex items-center gap-1.5">
                      <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900">
                        {node}
                      </span>
                      {i < activeInd.flow.length - 1 && <span className="text-xs text-stone-400">→</span>}
                    </div>
                  ))}
                  <div className="mt-3 flex w-full items-center gap-1.5 border-t border-stone-100 pt-2.5 text-[11px] text-stone-500">
                    <Check className="size-3.5 text-emerald-600" />
                    可保存复用，自由勾选绑定给任意微信号 / 小红书号
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== CHANNELS + CLEAN CHARCOAL FINAL CTA ==================== */}
        <section id="channels" className="border-t border-[#e8e6de] bg-[#faf9f5] py-16">
          <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
            <div className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-[#e6e3da] bg-white p-6 md:flex-row md:items-center">
              <div className="flex items-center gap-3.5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <QrCode className="size-5" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-[#18181b]">不用折腾接口，手机扫一下就能接进来</h3>
                  <p className="mt-0.5 text-xs text-stone-500">企微、微信、小红书、抖音、飞书消息聚在一个收件箱里，换号不丢客户记忆</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {(['wecom', 'wechat', 'xiaohongshu', 'douyin', 'feishu'] as ChannelType[]).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => navigate('/app/channels')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#e6e3da] bg-[#faf9f5] px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-stone-400 cursor-pointer"
                  >
                    <span className="size-2 rounded-full" style={{ backgroundColor: CHANNEL_META[ch].color }} />
                    {CHANNEL_META[ch].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Restrained High-Craft Charcoal CTA Banner */}
            <div className="rounded-[32px] bg-[#18181b] px-6 py-14 text-center text-white sm:px-12">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-emerald-300">
                <Sparkles className="size-3.5" />
                <span>纯前端全功能演示 · 点进去直接随便玩</span>
              </div>
              <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
                来亲自聊两句，看看它到底像不像真人销售
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-stone-300">
                里面已经准备好了真实客户对话、高/低意向线索档案、表情包库和 3 套行业 SOP，你点进去就能直接模拟客户嫌贵、传文档生成流程图。
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/app/scrm')}
                  className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-8 py-4 text-sm font-extrabold text-[#041f14] transition hover:bg-emerald-400 cursor-pointer"
                >
                  <span>进入灵犀工作台</span>
                  <ArrowRight className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/app/leads')}
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-6 py-4 text-sm font-bold text-white transition hover:bg-white/15 cursor-pointer"
                >
                  <span>查看客户线索档案</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e8e6de] bg-[#faf9f5] py-6 text-center text-xs text-stone-500">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-6 sm:flex-row">
          <span className="font-semibold text-stone-700">灵犀 AI 销售 · LingXi Vibe Sales</span>
          <span>长期记忆 · 情绪表情包 · 客户线索档案 · Vibe SOP</span>
        </div>
      </footer>
    </div>
  );
}
