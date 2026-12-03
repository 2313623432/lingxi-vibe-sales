import type { EmotionCategory, StickerItem } from '@/types';

export type Mascot = 'shiba' | 'cat' | 'cloud';
export type Expression = 'wave' | 'cry' | 'cheer' | 'think' | 'sorry' | 'wink' | 'love' | 'coffee';

export interface StickerSvgOptions {
  bgStart: string;
  bgEnd: string;
  mascot: Mascot;
  expression: Expression;
  caption: string;
  badge?: string;
  accent?: string;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function ears(mascot: Mascot, fur: string, inner: string): string {
  if (mascot === 'shiba')
    return `<path d="M62 70 L58 22 L98 52 Z" fill="${fur}" stroke="#3b2a1a" stroke-width="3" stroke-linejoin="round"/><path d="M178 70 L182 22 L142 52 Z" fill="${fur}" stroke="#3b2a1a" stroke-width="3" stroke-linejoin="round"/><path d="M68 62 L66 36 L86 52 Z" fill="${inner}"/><path d="M172 62 L174 36 L154 52 Z" fill="${inner}"/>`;
  if (mascot === 'cat')
    return `<path d="M64 74 L52 26 L102 54 Z" fill="${fur}" stroke="#3b2a1a" stroke-width="3" stroke-linejoin="round"/><path d="M176 74 L188 26 L138 54 Z" fill="${fur}" stroke="#3b2a1a" stroke-width="3" stroke-linejoin="round"/><path d="M66 62 L60 38 L86 54 Z" fill="${inner}"/><path d="M174 62 L180 38 L154 54 Z" fill="${inner}"/>`;
  return `<circle cx="70" cy="62" r="20" fill="${fur}" stroke="#3b2a1a" stroke-width="3"/><circle cx="170" cy="62" r="20" fill="${fur}" stroke="#3b2a1a" stroke-width="3"/><circle cx="120" cy="42" r="24" fill="${fur}" stroke="#3b2a1a" stroke-width="3"/>`;
}

function face(expr: Expression, mascot: Mascot, accent: string): { eyes: string; mouth: string; extras: string } {
  const ink = '#2b1d12';
  const blush = '<ellipse cx="82" cy="122" rx="10" ry="6" fill="#fb7185" opacity="0.45"/><ellipse cx="158" cy="122" rx="10" ry="6" fill="#fb7185" opacity="0.45"/>';
  switch (expr) {
    case 'wave':
      return {
        eyes: `<ellipse cx="97" cy="106" rx="7" ry="9" fill="${ink}"/><ellipse cx="143" cy="106" rx="7" ry="9" fill="${ink}"/><circle cx="99" cy="102" r="2.6" fill="#fff"/><circle cx="145" cy="102" r="2.6" fill="#fff"/>`,
        mouth: `<path d="M104 128 Q120 148 136 128 Q120 136 104 128 Z" fill="#7f1d1d" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><path d="M112 134 Q120 142 128 134 Q120 138 112 134Z" fill="#fb7185"/>`,
        extras: `${blush}<g transform="rotate(-20 196 150)"><ellipse cx="200" cy="150" rx="16" ry="20" fill="#fde7c7" stroke="#3b2a1a" stroke-width="3"/><path d="M194 136 v-12 M202 134 v-14 M209 138 v-10" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round"/></g>`,
      };
    case 'cry':
      return {
        eyes: `<path d="M88 104 Q97 112 106 104" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M134 104 Q143 112 152 104" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M96 112 Q90 138 94 150 Q100 140 96 112Z" fill="#7dd3fc" stroke="#0284c7" stroke-width="2"/><path d="M144 112 Q150 138 146 150 Q140 140 144 112Z" fill="#7dd3fc" stroke="#0284c7" stroke-width="2"/>`,
        mouth: `<path d="M106 140 Q120 126 134 140" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
        extras: `${blush}<path d="M60 140 q-10 16 0 24 q10 -8 0 -24z" fill="#7dd3fc" opacity="0.8"/>`,
      };
    case 'cheer':
      return {
        eyes: `<path d="M97 96 l3 8 8 1 -6 5 2 8 -7 -4 -7 4 2 -8 -6 -5 8 -1z" fill="#facc15" stroke="${ink}" stroke-width="2"/><path d="M143 96 l3 8 8 1 -6 5 2 8 -7 -4 -7 4 2 -8 -6 -5 8 -1z" fill="#facc15" stroke="${ink}" stroke-width="2"/>`,
        mouth: `<path d="M100 128 Q120 156 140 128 Z" fill="#7f1d1d" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><path d="M108 140 Q120 152 132 140 Q120 134 108 140Z" fill="#fb7185"/>`,
        extras: `${blush}<circle cx="34" cy="48" r="5" fill="#f472b6"/><rect x="198" y="40" width="9" height="9" fill="#38bdf8" transform="rotate(25 202 44)"/><circle cx="214" cy="92" r="5" fill="#facc15"/><rect x="28" y="96" width="9" height="9" fill="#a78bfa" transform="rotate(-20 32 100)"/><path d="M206 66 l4 -8 4 8 8 4 -8 4 -4 8 -4 -8 -8 -4z" fill="#fde047"/>`,
      };
    case 'think':
      return {
        eyes: `<circle cx="97" cy="106" r="7" fill="${ink}"/><circle cx="143" cy="106" r="7" fill="${ink}"/><circle cx="99" cy="103" r="2.4" fill="#fff"/><circle cx="145" cy="103" r="2.4" fill="#fff"/><circle cx="97" cy="106" r="17" fill="none" stroke="${accent}" stroke-width="4"/><circle cx="143" cy="106" r="17" fill="none" stroke="${accent}" stroke-width="4"/><path d="M114 106 h12" stroke="${accent}" stroke-width="4"/>`,
        mouth: `<path d="M110 136 Q120 140 130 134" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
        extras: `<circle cx="196" cy="62" r="5" fill="#fff" stroke="#94a3b8" stroke-width="2"/><circle cx="210" cy="44" r="8" fill="#fff" stroke="#94a3b8" stroke-width="2"/><ellipse cx="222" cy="22" rx="14" ry="10" fill="#fff" stroke="#94a3b8" stroke-width="2"/><text x="222" y="27" text-anchor="middle" font-size="14" font-weight="900" fill="${accent}">?</text>`,
      };
    case 'sorry':
      return {
        eyes: `<path d="M86 108 Q97 98 108 108" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M132 108 Q143 98 154 108" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M84 96 L108 90 M156 96 L132 90" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`,
        mouth: `<path d="M108 140 Q120 130 132 140" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
        extras: `${blush}<path d="M170 70 q-8 14 0 20 q8 -6 0 -20z" fill="#7dd3fc" stroke="#0284c7" stroke-width="2"/><path d="M182 84 q-6 10 0 14 q6 -4 0 -14z" fill="#7dd3fc" stroke="#0284c7" stroke-width="2"/>`,
      };
    case 'wink':
      return {
        eyes: `<path d="M86 106 Q97 96 108 106" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="143" cy="106" rx="7" ry="9" fill="${ink}"/><circle cx="145" cy="102" r="2.6" fill="#fff"/>`,
        mouth: `<path d="M104 128 Q120 142 136 128" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M118 134 q4 18 12 14 q-2 -8 -2 -16z" fill="#fb7185" stroke="${ink}" stroke-width="2.5"/>`,
        extras: `${blush}<path d="M190 70 l5 -10 5 10 10 5 -10 5 -5 10 -5 -10 -10 -5z" fill="#fde047" stroke="#ca8a04" stroke-width="1.5"/>`,
      };
    case 'love':
      return {
        eyes: `<path d="M97 112 c-12 -8 -12 -20 0 -20 c3 0 6 2 7 5 c1 -3 4 -5 7 -5 c12 0 12 12 0 20 l-7 6z" fill="#f43f5e" stroke="${ink}" stroke-width="2" transform="translate(-4,0)"/><path d="M143 112 c-12 -8 -12 -20 0 -20 c3 0 6 2 7 5 c1 -3 4 -5 7 -5 c12 0 12 12 0 20 l-7 6z" fill="#f43f5e" stroke="${ink}" stroke-width="2" transform="translate(-4,0)"/>`,
        mouth: `<path d="M106 130 Q120 146 134 130" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
        extras: `${blush}<path d="M200 60 c-8 -6 -8 -14 0 -14 c2 0 4 1 5 3 c1 -2 3 -3 5 -3 c8 0 8 8 0 14 l-5 4z" fill="#fb7185"/><path d="M32 70 c-6 -5 -6 -11 0 -11 c2 0 3 1 4 2 c1 -1 2 -2 4 -2 c6 0 6 6 0 11 l-4 3z" fill="#f472b6"/>`,
      };
    case 'coffee':
    default:
      return {
        eyes: `<path d="M86 108 h22 M132 108 h22" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`,
        mouth: `<path d="M110 136 Q120 142 130 136" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
        extras: `<g transform="translate(176 138)"><rect x="0" y="6" width="34" height="30" rx="6" fill="#fff" stroke="#3b2a1a" stroke-width="3"/><path d="M34 14 q12 2 8 14 q-4 6 -8 4" fill="none" stroke="#3b2a1a" stroke-width="3"/><path d="M8 -2 q-4 -8 2 -12 M18 -2 q-4 -8 2 -12 M28 -2 q-4 -8 2 -12" stroke="#94a3b8" stroke-width="3" fill="none" stroke-linecap="round"/></g>`,
      };
  }
}

export function makeIllustratedStickerSvg(o: StickerSvgOptions): string {
  const accent = o.accent ?? '#10b981';
  const fur = o.mascot === 'shiba' ? '#f6b86b' : o.mascot === 'cat' ? '#e8e2d6' : '#ffffff';
  const inner = o.mascot === 'shiba' ? '#fde3bd' : o.mascot === 'cat' ? '#f9b4c3' : '#e0f2fe';
  const f = face(o.expression, o.mascot, accent);
  const muzzle = o.mascot === 'cloud' ? '' : `<ellipse cx="120" cy="128" rx="30" ry="22" fill="#fff4e0" opacity="0.9"/>`;
  const nose = `<ellipse cx="120" cy="118" rx="6" ry="4.5" fill="#2b1d12"/>`;
  const whisk = o.mascot === 'cat' ? `<path d="M60 118 h-22 M60 128 l-20 6 M180 118 h22 M180 128 l20 6" stroke="#3b2a1a" stroke-width="2.5" stroke-linecap="round"/>` : '';
  const badge = o.badge
    ? `<g transform="translate(14 14)"><rect width="${22 + o.badge.length * 13}" height="26" rx="13" fill="${accent}"/><text x="${(22 + o.badge.length * 13) / 2}" y="18" text-anchor="middle" font-size="13" font-weight="800" fill="#fff" font-family="PingFang SC,Microsoft YaHei,sans-serif">${esc(o.badge)}</text></g>`
    : '';
  const cap = esc(o.caption);
  const capSize = o.caption.length > 7 ? 24 : o.caption.length > 5 ? 28 : 34;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 260" width="240" height="260">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${o.bgStart}"/><stop offset="1" stop-color="${o.bgEnd}"/></linearGradient>
<filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000" flood-opacity="0.18"/></filter></defs>
<rect width="240" height="260" rx="28" fill="url(#bg)"/>
<circle cx="205" cy="30" r="46" fill="#fff" opacity="0.12"/><circle cx="20" cy="190" r="52" fill="#fff" opacity="0.10"/>
${badge}
<g filter="url(#sh)">
${ears(o.mascot, fur, inner)}
<circle cx="120" cy="108" r="64" fill="${fur}" stroke="#3b2a1a" stroke-width="3.5"/>
${muzzle}${nose}${f.eyes}${f.mouth}${whisk}${f.extras}
</g>
<text x="120" y="228" text-anchor="middle" font-size="${capSize}" font-weight="900" font-family="PingFang SC,HarmonyOS Sans SC,Microsoft YaHei,sans-serif" fill="#fff" stroke="#1f2937" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${cap}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export type CustomStickerStyle = 'sunny' | 'rose' | 'ocean' | 'grape' | 'mint' | 'ink';

const STYLE_MAP: Record<CustomStickerStyle, { s: string; e: string; accent: string; mascot: Mascot; expr: Expression }> = {
  sunny: { s: '#fde68a', e: '#fb923c', accent: '#f59e0b', mascot: 'shiba', expr: 'cheer' },
  rose: { s: '#fecdd3', e: '#fb7185', accent: '#e11d48', mascot: 'cat', expr: 'love' },
  ocean: { s: '#bae6fd', e: '#38bdf8', accent: '#0284c7', mascot: 'cloud', expr: 'wave' },
  grape: { s: '#ddd6fe', e: '#a78bfa', accent: '#7c3aed', mascot: 'cat', expr: 'wink' },
  mint: { s: '#bbf7d0', e: '#34d399', accent: '#059669', mascot: 'shiba', expr: 'wave' },
  ink: { s: '#cbd5e1', e: '#64748b', accent: '#0f172a', mascot: 'cloud', expr: 'think' },
};

export const CUSTOM_STICKER_STYLES: { key: CustomStickerStyle; label: string }[] = [
  { key: 'sunny', label: '暖阳橘' },
  { key: 'rose', label: '玫瑰粉' },
  { key: 'ocean', label: '海盐蓝' },
  { key: 'grape', label: '葡萄紫' },
  { key: 'mint', label: '薄荷绿' },
  { key: 'ink', label: '墨影灰' },
];

export function createCustomStickerDataUrl(caption: string, style: CustomStickerStyle = 'sunny'): string {
  const m = STYLE_MAP[style];
  return makeIllustratedStickerSvg({ bgStart: m.s, bgEnd: m.e, mascot: m.mascot, expression: m.expr, caption: caption.slice(0, 10) || '你好呀', accent: m.accent, badge: '自定义' });
}

/* ------------------------------------------------------------------ */
/*  Built-in emotion categories & stickers                             */
/* ------------------------------------------------------------------ */

export const BUILT_IN_EMOTIONS: EmotionCategory[] = [
  {
    id: 'emo-greet', name: '破冰打招呼', englishKey: 'greeting', color: '#10b981',
    description: '首次接触、早间问候、唤醒沉默客户时使用，建立轻松氛围。',
    triggerKeywords: ['你好', '在吗', '早上好', '早安', '哈喽', '咨询', '请问'], triggerIntents: ['first_contact', 'morning_push'],
    sendProbability: 60, cooldownRounds: 3, builtIn: true,
  },
  {
    id: 'emo-retain', name: '委屈卖萌挽留', englishKey: 'retention', color: '#f43f5e',
    description: '客户嫌贵、说再看看、想离开时，用委屈卖萌软化拒绝并触发挽留话术。',
    triggerKeywords: ['太贵', '贵', '算了', '再看看', '不买', '考虑', '没时间', '不需要', '便宜点'], triggerIntents: ['objection', 'price_resist', 'churn_risk'],
    sendProbability: 85, cooldownRounds: 2, builtIn: true,
  },
  {
    id: 'emo-happy', name: '开心赞同成交', englishKey: 'celebrate', color: '#f59e0b',
    description: '客户确认购买、预约成功、表达认可时，用庆祝表情强化成交氛围。',
    triggerKeywords: ['好的', '可以', '买', '下单', '付款', '成交', '预约', '就这个', '谢谢', '太好了'], triggerIntents: ['purchase', 'confirm', 'booking'],
    sendProbability: 80, cooldownRounds: 2, builtIn: true,
  },
  {
    id: 'emo-think', name: '认真专业思考', englishKey: 'thinking', color: '#6366f1',
    description: '客户问专业问题、对比方案、询问细节时，展示认真、专业的态度。',
    triggerKeywords: ['怎么', '区别', '对比', '功能', '接入', '方案', '效果', '为什么', '报价', '合同'], triggerIntents: ['product_question', 'comparison', 'quote'],
    sendProbability: 45, cooldownRounds: 3, builtIn: true,
  },
  {
    id: 'emo-sorry', name: '真诚道歉安抚', englishKey: 'apology', color: '#0ea5e9',
    description: '出现投诉、延迟回复、服务不满时，真诚道歉并安抚情绪。',
    triggerKeywords: ['投诉', '不满', '太慢', '失望', '退款', '生气', '骗', '垃圾'], triggerIntents: ['complaint', 'refund'],
    sendProbability: 90, cooldownRounds: 1, builtIn: true,
  },
  {
    id: 'emo-playful', name: '轻松调皮唤醒', englishKey: 'playful', color: '#a855f7',
    description: '客户长时间未回复、聊天气氛偏冷时，用调皮表情重新激活对话。',
    triggerKeywords: ['在不在', '还在吗', '嗯', '哦', '哈哈', '好吧'], triggerIntents: ['silent_wakeup', 'smalltalk'],
    sendProbability: 50, cooldownRounds: 4, builtIn: true,
  },
];

type S = { id: string; cat: string; label: string; caption: string; o: StickerSvgOptions };

const seeds: S[] = [
  { id: 'stk-greet-1', cat: 'emo-greet', label: '挥手问好', caption: '早呀～', o: { bgStart: '#a7f3d0', bgEnd: '#34d399', mascot: 'shiba', expression: 'wave', caption: '早呀～', badge: '问候', accent: '#059669' } },
  { id: 'stk-greet-2', cat: 'emo-greet', label: '云朵你好', caption: '你好呀', o: { bgStart: '#bae6fd', bgEnd: '#60a5fa', mascot: 'cloud', expression: 'wave', caption: '你好呀', badge: '破冰', accent: '#2563eb' } },
  { id: 'stk-greet-3', cat: 'emo-greet', label: '咖啡早安', caption: '喝杯咖啡', o: { bgStart: '#fde68a', bgEnd: '#f59e0b', mascot: 'cat', expression: 'coffee', caption: '喝杯咖啡', badge: '早安', accent: '#b45309' } },
  { id: 'stk-retain-1', cat: 'emo-retain', label: '委屈落泪', caption: '别走嘛', o: { bgStart: '#fecdd3', bgEnd: '#fb7185', mascot: 'shiba', expression: 'cry', caption: '别走嘛', badge: '挽留', accent: '#e11d48' } },
  { id: 'stk-retain-2', cat: 'emo-retain', label: '可怜兮兮', caption: '再想想嘛', o: { bgStart: '#fbcfe8', bgEnd: '#f472b6', mascot: 'cat', expression: 'cry', caption: '再想想嘛', badge: '卖萌', accent: '#db2777' } },
  { id: 'stk-retain-3', cat: 'emo-retain', label: '拜托啦', caption: '拜托啦', o: { bgStart: '#fed7aa', bgEnd: '#fb923c', mascot: 'cloud', expression: 'sorry', caption: '拜托啦', badge: '求留', accent: '#ea580c' } },
  { id: 'stk-happy-1', cat: 'emo-happy', label: '撒花庆祝', caption: '太棒啦！', o: { bgStart: '#fde68a', bgEnd: '#fb923c', mascot: 'shiba', expression: 'cheer', caption: '太棒啦！', badge: '成交', accent: '#f59e0b' } },
  { id: 'stk-happy-2', cat: 'emo-happy', label: '比心', caption: '爱你哟', o: { bgStart: '#fecdd3', bgEnd: '#f9a8d4', mascot: 'cat', expression: 'love', caption: '爱你哟', badge: '感谢', accent: '#e11d48' } },
  { id: 'stk-happy-3', cat: 'emo-happy', label: '开心收下', caption: '就这个！', o: { bgStart: '#bbf7d0', bgEnd: '#4ade80', mascot: 'cloud', expression: 'cheer', caption: '就这个！', badge: '下单', accent: '#16a34a' } },
  { id: 'stk-think-1', cat: 'emo-think', label: '戴眼镜思考', caption: '我来看看', o: { bgStart: '#c7d2fe', bgEnd: '#818cf8', mascot: 'cat', expression: 'think', caption: '我来看看', badge: '专业', accent: '#4f46e5' } },
  { id: 'stk-think-2', cat: 'emo-think', label: '认真对比', caption: '认真分析', o: { bgStart: '#a5f3fc', bgEnd: '#22d3ee', mascot: 'shiba', expression: 'think', caption: '认真分析', badge: '方案', accent: '#0891b2' } },
  { id: 'stk-think-3', cat: 'emo-think', label: '稍等', caption: '稍等哦', o: { bgStart: '#e9d5ff', bgEnd: '#a78bfa', mascot: 'cloud', expression: 'coffee', caption: '稍等哦', badge: '查询', accent: '#7c3aed' } },
  { id: 'stk-sorry-1', cat: 'emo-sorry', label: '鞠躬道歉', caption: '对不起', o: { bgStart: '#bae6fd', bgEnd: '#38bdf8', mascot: 'shiba', expression: 'sorry', caption: '对不起', badge: '歉意', accent: '#0284c7' } },
  { id: 'stk-sorry-2', cat: 'emo-sorry', label: '汗颜', caption: '马上处理', o: { bgStart: '#cbd5e1', bgEnd: '#94a3b8', mascot: 'cat', expression: 'sorry', caption: '马上处理', badge: '补救', accent: '#475569' } },
  { id: 'stk-sorry-3', cat: 'emo-sorry', label: '含泪认错', caption: '我的错', o: { bgStart: '#e0f2fe', bgEnd: '#7dd3fc', mascot: 'cloud', expression: 'cry', caption: '我的错', badge: '安抚', accent: '#0369a1' } },
  { id: 'stk-play-1', cat: 'emo-playful', label: '眨眼吐舌', caption: '嘿嘿～', o: { bgStart: '#ddd6fe', bgEnd: '#a78bfa', mascot: 'cat', expression: 'wink', caption: '嘿嘿～', badge: '调皮', accent: '#7c3aed' } },
  { id: 'stk-play-2', cat: 'emo-playful', label: '在不在呀', caption: '在不在呀', o: { bgStart: '#fbcfe8', bgEnd: '#c084fc', mascot: 'shiba', expression: 'wink', caption: '在不在呀', badge: '唤醒', accent: '#a21caf' } },
  { id: 'stk-play-3', cat: 'emo-playful', label: '云朵卖萌', caption: '戳戳你', o: { bgStart: '#a5f3fc', bgEnd: '#818cf8', mascot: 'cloud', expression: 'wink', caption: '戳戳你', badge: '互动', accent: '#4338ca' } },
];

export const BUILT_IN_STICKERS: StickerItem[] = seeds.map((s, i) => ({
  id: s.id,
  categoryId: s.cat,
  label: s.label,
  caption: s.caption,
  imageUrl: makeIllustratedStickerSvg(s.o),
  enabled: true,
  usageCount: [12, 7, 4, 31, 18, 9, 22, 15, 8, 6, 5, 3, 2, 4, 1, 9, 5, 2][i] ?? 0,
}));
