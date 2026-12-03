import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  Check,
  ImagePlus,
  Link2,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Sliders,
  Smile,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { CHANNEL_META, type ChannelType, type StickerItem } from '@/types';
import { useAppStore } from '@/store/AppStoreContext';
import {
  CUSTOM_STICKER_STYLES,
  createCustomStickerDataUrl,
  type CustomStickerStyle,
} from '@/data/stickerAssets';
import { humanize, polishText, splitBubbles } from '@/lib/aiEngine';
import { cn, formatDateTime } from '@/lib/utils';
import { QrCodeLoginModal } from '@/components/channels/QrCodeLoginModal';

type SubTab = 'accounts' | 'stickers' | 'persona';
const PLATFORMS: ChannelType[] = ['wecom', 'wechat', 'xiaohongshu', 'douyin', 'feishu'];
const EMO_COLORS = ['#10b981', '#f43f5e', '#f59e0b', '#6366f1', '#0ea5e9', '#a855f7', '#14b8a6'];

export default function ChannelsStickersPage() {
  const {
    accounts,
    emotions,
    stickers,
    sops,
    humanLike,
    onlineAccounts,
    toggleAccount,
    deleteAccount,
    updateAccountSop,
    addEmotionCategory,
    updateEmotionCategory,
    deleteEmotionCategory,
    addSticker,
    toggleSticker,
    deleteSticker,
    updateHumanLikeConfig,
  } = useAppStore();

  const [tab, setTab] = useState<SubTab>('accounts');
  const [qrOpen, setQrOpen] = useState(false);
  const [qrPlatform, setQrPlatform] = useState<ChannelType>('wecom');
  const [confirmDeleteAccId, setConfirmDeleteAccId] = useState<string | null>(null);

  // Stickers state
  const [selectedEmoId, setSelectedEmoId] = useState<string>(emotions[1]?.id ?? emotions[0]?.id ?? '');
  const [creatingEmo, setCreatingEmo] = useState(false);
  const [newEmoName, setNewEmoName] = useState('');
  const [newEmoDesc, setNewEmoDesc] = useState('');
  const [newEmoKeywords, setNewEmoKeywords] = useState('');
  const [newEmoColor, setNewEmoColor] = useState(EMO_COLORS[0]);
  const [newEmoProb, setNewEmoProb] = useState(70);
  const [confirmDelEmo, setConfirmDelEmo] = useState(false);

  // Sticker creation modes
  const [uploadTab, setUploadTab] = useState<'file' | 'url' | 'make'>('file');
  const [urlInput, setUrlInput] = useState('');
  const [urlLabel, setUrlLabel] = useState('');
  const [genCaption, setGenCaption] = useState('收到啦！');
  const [genStyle, setGenStyle] = useState<CustomStickerStyle>('sunny');
  const [previewSticker, setPreviewSticker] = useState<StickerItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Persona preview state
  const [sampleRaw, setSampleRaw] = useState(
    '您好，感谢您的咨询。我们的课程价格为 2680 元，支持 12 期分期。请问您还有其他问题吗？',
  );
  const [previewKey, setPreviewKey] = useState(0);

  const activeEmo = useMemo(
    () => emotions.find((e) => e.id === selectedEmoId) ?? emotions[0],
    [emotions, selectedEmoId],
  );

  const categoryStickers = useMemo(
    () => stickers.filter((s) => s.categoryId === activeEmo?.id),
    [stickers, activeEmo?.id],
  );

  const openQrFor = (p: ChannelType) => {
    setQrPlatform(p);
    setQrOpen(true);
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || !activeEmo) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) {
        toast.error(`「${file.name}」不是图片文件`);
        return;
      }
      if (file.size > 600 * 1024) {
        toast.error(`「${file.name}」超过 600KB，请压缩后上传以保证本地持久化`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const label = file.name.replace(/\.[^.]+$/, '').slice(0, 14) || '自定义表情';
        addSticker({
          categoryId: activeEmo.id,
          label,
          caption: label,
          imageUrl: String(reader.result),
          isCustom: true,
        });
        toast.success(`已上传表情包「${label}」到「${activeEmo.name}」`);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAddUrlSticker = () => {
    if (!activeEmo) return;
    const u = urlInput.trim();
    if (!u || (!u.startsWith('http') && !u.startsWith('data:image/'))) {
      toast.error('请输入有效的 http(s) 或 data:image/ 图片地址');
      return;
    }
    const label = urlLabel.trim() || '网络表情包';
    addSticker({
      categoryId: activeEmo.id,
      label,
      caption: label,
      imageUrl: u,
      isCustom: true,
    });
    setUrlInput('');
    setUrlLabel('');
    toast.success(`已添加表情包「${label}」`);
  };

  const handleGenerateSticker = () => {
    if (!activeEmo) return;
    const cap = genCaption.trim().slice(0, 10) || '你好呀';
    const url = createCustomStickerDataUrl(cap, genStyle);
    addSticker({
      categoryId: activeEmo.id,
      label: cap,
      caption: cap,
      imageUrl: url,
      isCustom: true,
    });
    toast.success(`已生成表情包「${cap}」并加入「${activeEmo.name}」`);
  };

  const handleCreateEmo = () => {
    const name = newEmoName.trim();
    if (!name) {
      toast.error('请输入情绪分类名称');
      return;
    }
    const created = addEmotionCategory({
      name,
      description: newEmoDesc.trim() || '自定义情绪触发场景',
      color: newEmoColor,
      sendProbability: newEmoProb,
      triggerKeywords: newEmoKeywords
        .split(/[,，、\s]+/)
        .map((x) => x.trim())
        .filter(Boolean),
    });
    setSelectedEmoId(created.id);
    setCreatingEmo(false);
    setNewEmoName('');
    setNewEmoDesc('');
    setNewEmoKeywords('');
    toast.success(`已新建情绪分类「${created.name}」`);
  };

  const previewBubbles = useMemo(() => {
    const polished = polishText(humanize(sampleRaw, humanLike.familiarity), humanLike.familiarity);
    return splitBubbles(polished, humanLike.splitMessages);
  }, [sampleRaw, humanLike.familiarity, humanLike.splitMessages]);

  const previewGreetSticker = useMemo(
    () => stickers.find((s) => s.categoryId === 'emo-greet' && s.enabled) ?? stickers[0],
    [stickers],
  );

  return (
    <div className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto max-w-[1440px] space-y-5 p-4 sm:p-6">
        {/* Top Banner + Sub-tabs */}
        <div className="ws-card flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-600 dark:text-rose-300">
              <Smile className="size-3.5" />
              <span>渠道聚合 × 情绪分类表情包 × 活人感引擎</span>
            </div>
            <h1 className="mt-2 text-xl font-bold sm:text-2xl">扫码接入账号 & 情绪表情包配置</h1>
            <p className="ws-muted mt-1 text-xs sm:text-sm">
              一键扫码托管 5 大私域渠道账号；按「情绪分类 → 图片」配置表情包，配置完成后实时在 SCRM 聊天与 Vibe SOP 工作流中生效。
            </p>
          </div>

          <div className="ws-border flex flex-wrap gap-1 rounded-2xl border bg-slate-100/80 p-1 dark:bg-white/5">
            {[
              { id: 'accounts' as const, label: `扫码接入账号 (${onlineAccounts})`, icon: QrCode },
              { id: 'stickers' as const, label: `情绪表情包 (${stickers.length})`, icon: Smile },
              { id: 'persona' as const, label: '活人感拟人引擎', icon: Sliders },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer',
                    tab === item.id
                      ? 'bg-slate-900 text-white shadow-xs dark:bg-emerald-500 dark:text-slate-950'
                      : 'ws-muted hover:text-slate-900 dark:hover:text-white',
                  )}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ==================== TAB 1: QR ACCOUNTS ==================== */}
        {tab === 'accounts' && (
          <div className="space-y-5">
            {/* Quick-connect platform cards */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {PLATFORMS.map((p) => {
                const m = CHANNEL_META[p];
                const cnt = accounts.filter((a) => a.platform === p && a.enabled).length;
                return (
                  <div key={p} className="ws-card flex flex-col justify-between p-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold text-white"
                          style={{ backgroundColor: m.color }}
                        >
                          {m.label}
                        </span>
                        <span className="ws-muted font-mono text-[11px]">{cnt} 在线</span>
                      </div>
                      <p className="ws-muted mt-2.5 text-xs leading-5">{m.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openQrFor(p)}
                      className="ws-btn mt-4 w-full justify-center text-xs hover:border-emerald-500"
                    >
                      <QrCode className="size-3.5 text-emerald-600" />
                      扫码接入
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Connected accounts grid */}
            <div className="ws-card overflow-hidden">
              <div className="ws-border flex items-center justify-between border-b px-5 py-3.5">
                <div>
                  <h2 className="text-sm font-bold">已接入渠道账号（{accounts.length}）</h2>
                  <p className="ws-muted text-xs">可为不同账号绑定专属行业的 Vibe SOP 工作流</p>
                </div>
                <button type="button" onClick={() => openQrFor('wecom')} className="ws-btn ws-btn-emerald text-xs">
                  <Plus className="size-3.5" />
                  新增扫码账号
                </button>
              </div>

              <div className="grid gap-4 p-5 md:grid-cols-2">
                {accounts.map((acc) => {
                  const m = CHANNEL_META[acc.platform];
                  return (
                    <div key={acc.id} className="ws-card-2 flex flex-col justify-between gap-4 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-sm font-bold text-white shadow-xs"
                            style={{ backgroundColor: acc.avatarColor }}
                          >
                            {m.short}
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold">{acc.name}</span>
                              <span className={cn('rounded-md border px-1.5 py-0.5 text-[10px] font-semibold', m.bg)}>
                                {m.label}
                              </span>
                            </div>
                            <div className="ws-muted mt-0.5 font-mono text-[11px]">
                              ID: {acc.accountId} · 人设：{acc.boundPersona}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold',
                              acc.enabled && acc.status === 'online'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : acc.enabled && acc.status === 'syncing'
                                ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                                : 'bg-slate-200 text-slate-500 dark:bg-white/10',
                            )}
                          >
                            <span
                              className={cn(
                                'size-1.5 rounded-full',
                                acc.enabled && acc.status === 'online' ? 'animate-pulse bg-emerald-500' : 'bg-current',
                              )}
                            />
                            {acc.enabled ? (acc.status === 'syncing' ? '同步中' : '在线') : '已停用'}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="ws-muted mb-1 block text-[11px]">绑定 Vibe SOP 工作流</label>
                          <select
                            value={acc.boundSopId}
                            onChange={(e) => {
                              updateAccountSop(acc.id, e.target.value);
                              toast.success(`已为「${acc.name}」切换 SOP 工作流`);
                            }}
                            className="ws-input py-1.5 text-xs"
                          >
                            {sops.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="ws-card flex flex-col justify-center px-3 py-1.5">
                            <span className="ws-muted text-[10px]">今日消息</span>
                            <span className="font-mono text-sm font-bold">{acc.todayMessages}</span>
                          </div>
                          <div className="ws-card flex flex-col justify-center px-3 py-1.5">
                            <span className="ws-muted text-[10px]">活跃会话</span>
                            <span className="font-mono text-sm font-bold">{acc.activeChats}</span>
                          </div>
                        </div>
                      </div>

                      <div className="ws-border flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs">
                        <span className="ws-muted text-[11px]">接入于 {formatDateTime(acc.connectedAt).slice(0, 16)}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleAccount(acc.id)}
                            className="ws-btn py-1 text-[11px]"
                          >
                            {acc.enabled ? '停用' : '启用'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openQrFor(acc.platform)}
                            className="ws-btn py-1 text-[11px]"
                          >
                            <RefreshCw className="size-3" />
                            重新扫码
                          </button>
                          {confirmDeleteAccId === acc.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                deleteAccount(acc.id);
                                setConfirmDeleteAccId(null);
                                toast.success('已移除账号');
                              }}
                              className="ws-btn border-rose-500 bg-rose-500 py-1 text-[11px] text-white"
                            >
                              确认移除
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAccId(acc.id)}
                              className="ws-btn py-1 text-[11px] text-rose-500 hover:border-rose-400"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {accounts.length === 0 && (
                  <div className="ws-muted col-span-2 py-12 text-center text-sm">
                    暂无已接入账号，请点击上方任意平台扫码接入。
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: EMOTION STICKERS (情绪分类 - 图片) ==================== */}
        {tab === 'stickers' && activeEmo && (
          <div className="grid gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
            {/* Left Emotion Categories */}
            <aside className="ws-card flex flex-col overflow-hidden">
              <div className="ws-border flex items-center justify-between border-b px-4 py-3">
                <span className="text-sm font-bold">情绪分类（{emotions.length}）</span>
                <button
                  type="button"
                  onClick={() => setCreatingEmo((v) => !v)}
                  className="ws-btn ws-btn-emerald px-2 py-1 text-[11px]"
                >
                  <Plus className="size-3.5" />
                  新建分类
                </button>
              </div>

              {creatingEmo && (
                <div className="ws-border space-y-2 border-b bg-emerald-50/40 p-3 dark:bg-emerald-500/5">
                  <input
                    value={newEmoName}
                    onChange={(e) => setNewEmoName(e.target.value)}
                    placeholder="分类名，如：惊喜福利 / 幽默吐槽"
                    className="ws-input py-1.5 text-xs"
                  />
                  <input
                    value={newEmoDesc}
                    onChange={(e) => setNewEmoDesc(e.target.value)}
                    placeholder="适用场景说明"
                    className="ws-input py-1.5 text-xs"
                  />
                  <input
                    value={newEmoKeywords}
                    onChange={(e) => setNewEmoKeywords(e.target.value)}
                    placeholder="触发关键词（逗号分隔）"
                    className="ws-input py-1.5 text-xs"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-1">
                      {EMO_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewEmoColor(c)}
                          style={{ backgroundColor: c }}
                          className={cn(
                            'size-5 rounded-full cursor-pointer',
                            newEmoColor === c && 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white',
                          )}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[11px]">概率 {newEmoProb}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={newEmoProb}
                    onChange={(e) => setNewEmoProb(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                  <div className="flex gap-1.5">
                    <button type="button" onClick={handleCreateEmo} className="ws-btn ws-btn-emerald flex-1 py-1 text-xs">
                      <Check className="size-3.5" />
                      创建
                    </button>
                    <button type="button" onClick={() => setCreatingEmo(false)} className="ws-btn py-1 text-xs">
                      取消
                    </button>
                  </div>
                </div>
              )}

              <div className="divide-y divide-slate-100 p-2 dark:divide-white/5">
                {emotions.map((emo) => {
                  const count = stickers.filter((s) => s.categoryId === emo.id).length;
                  const active = emo.id === activeEmo.id;
                  return (
                    <button
                      key={emo.id}
                      type="button"
                      onClick={() => {
                        setSelectedEmoId(emo.id);
                        setConfirmDelEmo(false);
                      }}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition cursor-pointer',
                        active
                          ? 'bg-slate-900 text-white dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'hover:bg-slate-100 dark:hover:bg-white/5',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: emo.color }} />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold">{emo.name}</div>
                          <div className={cn('text-[10px]', active ? 'opacity-75' : 'ws-muted')}>
                            触发概率 {emo.sendProbability}% · 冷却 {emo.cooldownRounds} 轮
                          </div>
                        </div>
                      </div>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                          active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
                        )}
                      >
                        {count} 张
                      </span>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Emotion Detail & Sticker Matrix */}
            <div className="space-y-4">
              {/* Emotion Trigger Rules Card */}
              <div className="ws-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="size-4 rounded-full" style={{ backgroundColor: activeEmo.color }} />
                    <div>
                      <h2 className="text-base font-bold">{activeEmo.name}</h2>
                      <p className="ws-muted text-xs">{activeEmo.description}</p>
                    </div>
                  </div>
                  {!activeEmo.builtIn && (
                    <div>
                      {confirmDelEmo ? (
                        <button
                          type="button"
                          onClick={() => {
                            deleteEmotionCategory(activeEmo.id);
                            setSelectedEmoId(emotions[0]?.id ?? '');
                            setConfirmDelEmo(false);
                            toast.success('已删除自定义情绪分类');
                          }}
                          className="ws-btn border-rose-500 bg-rose-500 text-xs text-white"
                        >
                          确认删除该分类
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelEmo(true)}
                          className="ws-btn text-xs text-rose-500"
                        >
                          <Trash2 className="size-3.5" />
                          删除分类
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  <div>
                    <label className="ws-muted mb-1 block text-xs font-medium">
                      触发关键词（逗号分隔，实时同步给 AI）
                    </label>
                    <input
                      value={activeEmo.triggerKeywords.join('，')}
                      onChange={(e) =>
                        updateEmotionCategory(activeEmo.id, {
                          triggerKeywords: e.target.value
                            .split(/[,，、\s]+/)
                            .map((x) => x.trim())
                            .filter(Boolean),
                        })
                      }
                      className="ws-input text-xs"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="ws-muted font-medium">触发发送概率</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {activeEmo.sendProbability}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={activeEmo.sendProbability}
                      onChange={(e) =>
                        updateEmotionCategory(activeEmo.id, { sendProbability: Number(e.target.value) })
                      }
                      className="mt-2 w-full accent-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="ws-muted mb-1 block text-xs font-medium">
                      防刷屏冷却（每 N 轮最多 1 张）
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={activeEmo.cooldownRounds}
                      onChange={(e) =>
                        updateEmotionCategory(activeEmo.id, {
                          cooldownRounds: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="ws-input text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Upload / URL / Generate Sticker Bar */}
              <div className="ws-card p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold">向「{activeEmo.name}」添加表情包图片</span>
                  <div className="flex gap-1 rounded-xl bg-slate-100 p-0.5 text-xs dark:bg-white/5">
                    {[
                      { id: 'file' as const, label: '本地上传图片', icon: Upload },
                      { id: 'make' as const, label: '一键生成表情包', icon: Wand2 },
                      { id: 'url' as const, label: '粘贴图片链接', icon: Link2 },
                    ].map((t) => {
                      const Icon = t.icon;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setUploadTab(t.id)}
                          className={cn(
                            'flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer',
                            uploadTab === t.id
                              ? 'bg-white text-slate-900 shadow-xs dark:bg-emerald-500 dark:text-slate-950'
                              : 'ws-muted',
                          )}
                        >
                          <Icon className="size-3.5" />
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {uploadTab === 'file' && (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFiles(e.dataTransfer.files);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition hover:border-emerald-500 hover:bg-emerald-50/30 dark:border-white/15 dark:bg-white/[0.02]"
                  >
                    <ImagePlus className="size-7 text-emerald-500" />
                    <p className="mt-2 text-xs font-semibold">点击选择或拖拽本地图片到此处（支持多选）</p>
                    <p className="ws-muted mt-1 text-[11px]">支持 PNG / JPG / GIF / WebP（单张 ≤ 600KB），上传后立即生效</p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/gif,image/webp"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        handleFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </div>
                )}

                {uploadTab === 'make' && (
                  <div className="grid items-center gap-4 sm:grid-cols-[120px_1fr]">
                    <div className="flex justify-center">
                      <img
                        src={createCustomStickerDataUrl(genCaption || '你好呀', genStyle)}
                        alt="预览"
                        className="size-28 rounded-2xl border border-slate-200 shadow-xs dark:border-white/10"
                      />
                    </div>
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <input
                          value={genCaption}
                          onChange={(e) => setGenCaption(e.target.value)}
                          maxLength={10}
                          placeholder="输入表情包配文（≤10字）"
                          className="ws-input flex-1 text-xs"
                        />
                        <button type="button" onClick={handleGenerateSticker} className="ws-btn ws-btn-emerald text-xs">
                          <Sparkles className="size-3.5" />
                          生成并加入
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {CUSTOM_STICKER_STYLES.map((st) => (
                          <button
                            key={st.key}
                            type="button"
                            onClick={() => setGenStyle(st.key)}
                            className={cn(
                              'rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer',
                              genStyle === st.key
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : 'ws-border ws-muted',
                            )}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {uploadTab === 'url' && (
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={urlLabel}
                      onChange={(e) => setUrlLabel(e.target.value)}
                      placeholder="表情名称（如：抱拳感谢）"
                      className="ws-input w-44 text-xs"
                    />
                    <input
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="粘贴图片链接 https://..."
                      className="ws-input flex-1 text-xs"
                    />
                    <button type="button" onClick={handleAddUrlSticker} className="ws-btn ws-btn-emerald text-xs">
                      添加图片
                    </button>
                  </div>
                )}
              </div>

              {/* Sticker Cards Grid */}
              <div className="ws-card p-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-bold">
                    当前分类图片列表（{categoryStickers.length} 张）
                  </span>
                  <span className="ws-muted text-xs">形式：{activeEmo.name} → 图片集合</span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                  {categoryStickers.map((stk) => (
                    <div
                      key={stk.id}
                      className={cn(
                        'ws-card-2 flex flex-col justify-between p-3 transition',
                        !stk.enabled && 'opacity-55',
                      )}
                    >
                      <div className="flex flex-col items-center">
                        <img
                          src={stk.imageUrl}
                          alt={stk.label}
                          className="size-32 rounded-xl object-contain"
                        />
                        <div className="mt-2 text-xs font-bold">{stk.label}</div>
                        <div className="ws-muted text-[11px]">
                          配文：“{stk.caption}” · 已发 {stk.usageCount} 次
                        </div>
                      </div>
                      <div className="ws-border mt-3 flex items-center justify-between gap-1 border-t pt-2.5">
                        <button
                          type="button"
                          onClick={() => setPreviewSticker(stk)}
                          className="ws-btn px-2 py-1 text-[10px]"
                        >
                          <Play className="size-3 text-emerald-500" />
                          发送预览
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => toggleSticker(stk.id)}
                            className={cn(
                              'rounded-lg px-2 py-1 text-[10px] font-bold cursor-pointer',
                              stk.enabled
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : 'bg-slate-200 text-slate-500 dark:bg-white/10',
                            )}
                          >
                            {stk.enabled ? '启用' : '停用'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteSticker(stk.id);
                              toast.success('已删除表情包');
                            }}
                            className="ws-muted rounded p-1 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {categoryStickers.length === 0 && (
                    <div className="ws-muted col-span-full rounded-xl border border-dashed py-10 text-center text-xs">
                      该情绪分类下还没有表情包图片，请在上方上传或一键生成。
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: HUMAN-LIKE ENGINE ==================== */}
        {tab === 'persona' && (
          <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="ws-card space-y-5 p-5">
              <div>
                <h2 className="text-base font-bold">活人感拟人引擎参数</h2>
                <p className="ws-muted mt-0.5 text-xs">以下设置直接控制 SCRM 中 AI 销售的拆句节奏与口语化程度</p>
              </div>

              <div className="space-y-4 text-xs">
                <div className="ws-card-2 flex items-center justify-between gap-3 p-3.5">
                  <div>
                    <div className="font-bold">分段拆句发送</div>
                    <p className="ws-muted mt-0.5 text-[11px]">将长回复自动拆成 2 条自然短消息发送，避免“小作文感”</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateHumanLikeConfig({ splitMessages: !humanLike.splitMessages })}
                    className={cn(
                      'rounded-full px-3 py-1 font-bold transition cursor-pointer',
                      humanLike.splitMessages ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600 dark:bg-white/10',
                    )}
                  >
                    {humanLike.splitMessages ? '已开启' : '已关闭'}
                  </button>
                </div>

                <div className="ws-card-2 space-y-2 p-3.5">
                  <div className="flex justify-between">
                    <span className="font-bold">口语化亲密度</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {humanLike.familiarity}%（{humanLike.familiarity >= 65 ? '亲切闺蜜/老友感' : '专业克制'}）
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={humanLike.familiarity}
                    onChange={(e) => updateHumanLikeConfig({ familiarity: Number(e.target.value) })}
                    className="w-full accent-emerald-500"
                  />
                </div>

                <div className="ws-card-2 grid gap-3 p-3.5 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="font-bold">最小打字延迟</span>
                      <span className="font-mono">{humanLike.typingDelayMin}ms</span>
                    </div>
                    <input
                      type="range"
                      min={300}
                      max={1500}
                      step={100}
                      value={humanLike.typingDelayMin}
                      onChange={(e) => updateHumanLikeConfig({ typingDelayMin: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="font-bold">最大打字延迟</span>
                      <span className="font-mono">{humanLike.typingDelayMax}ms</span>
                    </div>
                    <input
                      type="range"
                      min={1000}
                      max={3000}
                      step={100}
                      value={humanLike.typingDelayMax}
                      onChange={(e) => updateHumanLikeConfig({ typingDelayMax: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                </div>

                <div className="ws-card-2 space-y-2 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">夜间免打扰窗口</span>
                    <button
                      type="button"
                      onClick={() => updateHumanLikeConfig({ quietHoursEnabled: !humanLike.quietHoursEnabled })}
                      className={cn(
                        'rounded-full px-3 py-0.5 text-[11px] font-bold cursor-pointer',
                        humanLike.quietHoursEnabled ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600 dark:bg-white/10',
                      )}
                    >
                      {humanLike.quietHoursEnabled ? '开启' : '关闭'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="time"
                      value={humanLike.quietStart}
                      onChange={(e) => updateHumanLikeConfig({ quietStart: e.target.value })}
                      className="ws-input py-1 text-xs"
                    />
                    <input
                      type="time"
                      value={humanLike.quietEnd}
                      onChange={(e) => updateHumanLikeConfig({ quietEnd: e.target.value })}
                      className="ws-input py-1 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="ws-muted mb-1 block font-bold">全局 AI 销售人设描述</label>
                  <input
                    value={humanLike.persona}
                    onChange={(e) => updateHumanLikeConfig({ persona: e.target.value })}
                    className="ws-input text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Live Before vs After Human-like Comparison */}
            <div className="ws-card flex flex-col justify-between p-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold">活人感实时改写对比</h2>
                    <p className="ws-muted text-xs">输入一句机械 AI 话术，查看灵犀拟人化输出效果</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewKey((k) => k + 1)}
                    className="ws-btn text-xs"
                  >
                    <RefreshCw className="size-3.5" />
                    重放动画
                  </button>
                </div>

                <div>
                  <label className="ws-muted mb-1 block text-xs font-semibold">传统机械 AI 原文</label>
                  <textarea
                    rows={3}
                    value={sampleRaw}
                    onChange={(e) => setSampleRaw(e.target.value)}
                    className="ws-input text-xs"
                  />
                </div>

                <div className="rounded-2xl border border-slate-200 bg-[#f6f5ef] p-4 dark:border-white/10 dark:bg-[#0b0f1b]">
                  <div className="mb-3 flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <Bot className="size-4" />
                    灵犀活人感分段输出预览
                  </div>
                  <div key={previewKey} className="space-y-2.5">
                    {previewBubbles.map((b, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.45 }}
                        className="flex justify-end"
                      >
                        <div className="max-w-sm rounded-2xl rounded-tr-sm bg-gradient-to-br from-emerald-600 to-teal-600 px-3.5 py-2 text-xs leading-5 text-white">
                          {b}
                        </div>
                      </motion.div>
                    ))}
                    {previewGreetSticker && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: previewBubbles.length * 0.45 }}
                        className="flex justify-end"
                      >
                        <div className="ws-card inline-flex flex-col items-center p-2">
                          <img src={previewGreetSticker.imageUrl} alt={previewGreetSticker.label} className="size-24 rounded-xl" />
                          <span className="mt-1 text-[10px] font-semibold text-rose-500">情绪自动匹配表情包</span>
                        </div>
                      </motion.div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Sticker Test Send Preview Modal */}
      <AnimatePresence>
        {previewSticker && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewSticker(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.92, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="ws-card w-full max-w-sm p-5 shadow-2xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-bold">聊天发送效果预览</span>
                <button type="button" onClick={() => setPreviewSticker(null)} className="ws-muted p-1">
                  <X className="size-4" />
                </button>
              </div>
              <div className="space-y-3 rounded-2xl bg-[#f6f5ef] p-4 dark:bg-[#0b0f1b]">
                <div className="flex justify-end">
                  <div className="rounded-2xl rounded-tr-sm bg-emerald-600 px-3 py-2 text-xs text-white">
                    好的呀～那我先帮您记在小本本上啦！
                  </div>
                </div>
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.25 }}
                  className="flex justify-end"
                >
                  <div className="ws-card inline-flex flex-col items-center p-2">
                    <img src={previewSticker.imageUrl} alt={previewSticker.label} className="size-32 rounded-xl object-contain" />
                    <span className="mt-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-500">
                      情绪分类：{activeEmo?.name}
                    </span>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <QrCodeLoginModal open={qrOpen} onClose={() => setQrOpen(false)} initialPlatform={qrPlatform} />
    </div>
  );
}
