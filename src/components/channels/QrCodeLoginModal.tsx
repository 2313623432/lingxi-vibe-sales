import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Loader2,
  QrCode,
  RotateCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { CHANNEL_META, type ChannelType } from '@/types';
import { useAppStore } from '@/store/AppStoreContext';
import { cn } from '@/lib/utils';

export interface QrCodeLoginModalProps {
  open: boolean;
  onClose: () => void;
  initialPlatform?: ChannelType;
}

type FlowStep = 'config' | 'waiting' | 'scanned' | 'syncing' | 'expired' | 'success';

const PLATFORMS: ChannelType[] = ['wecom', 'wechat', 'xiaohongshu', 'douyin', 'feishu'];

export function QrCodeLoginModal({ open, onClose, initialPlatform }: QrCodeLoginModalProps) {
  const { sops, activeSop, addConnectedAccount } = useAppStore();

  const [platform, setPlatform] = useState<ChannelType>(initialPlatform ?? 'wecom');
  const [alias, setAlias] = useState('');
  const [sopId, setSopId] = useState(activeSop?.id ?? sops[0]?.id ?? '');
  const [persona, setPersona] = useState('亲切、有活人感的真人销售顾问');
  const [step, setStep] = useState<FlowStep>('config');
  const [qrUrl, setQrUrl] = useState('');
  const [countdown, setCountdown] = useState(120);
  const [syncProgress, setSyncProgress] = useState(0);
  const [syncLabel, setSyncLabel] = useState('正在校验设备令牌…');
  const [createdName, setCreatedName] = useState('');

  const addedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    if (!open) {
      clearTimers();
      return;
    }
    const p = initialPlatform ?? 'wecom';
    setPlatform(p);
    setAlias(`小犀顾问-${CHANNEL_META[p].short}0${Math.floor(Math.random() * 8) + 2}`);
    setSopId(activeSop?.id ?? sops[0]?.id ?? '');
    setStep('config');
    setQrUrl('');
    setCountdown(120);
    setSyncProgress(0);
    addedRef.current = false;
  }, [open, initialPlatform, activeSop?.id, sops]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Countdown while waiting for scan
  useEffect(() => {
    if (!open || step !== 'waiting') return;
    const id = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setStep('expired');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, step]);

  const generateQr = async (targetPlatform: ChannelType) => {
    clearTimers();
    const token = Math.random().toString(36).slice(2, 12);
    const payload = `lingxi://connect?platform=${targetPlatform}&token=${token}&ts=${Date.now()}`;
    try {
      const url = await QRCode.toDataURL(payload, {
        width: 240,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      setQrUrl(url);
      setCountdown(120);
      setStep('waiting');
    } catch {
      toast.error('二维码生成失败，请重试');
    }
  };

  const runSyncAndFinish = () => {
    clearTimers();
    setStep('syncing');
    setSyncProgress(18);
    setSyncLabel('正在校验手机端授权令牌…');

    const t1 = window.setTimeout(() => {
      setSyncProgress(52);
      setSyncLabel(`正在同步 ${CHANNEL_META[platform].label} 联系人列表 (128 / 240)…`);
    }, 650);
    const t2 = window.setTimeout(() => {
      setSyncProgress(84);
      setSyncLabel('正在导入近期聊天并初始化向量长期记忆…');
    }, 1400);
    const t3 = window.setTimeout(() => {
      setSyncProgress(100);
      if (!addedRef.current) {
        addedRef.current = true;
        const finalName = alias.trim() || `小犀顾问-${CHANNEL_META[platform].short}`;
        addConnectedAccount({
          name: finalName,
          platform,
          boundSopId: sopId || sops[0]?.id,
          boundPersona: persona.trim() || '真人感销售顾问',
        });
        setCreatedName(finalName);
        toast.success(`已成功接入「${finalName}」`, {
          description: `${CHANNEL_META[platform].label} 渠道已上线并同步至 SCRM 收件箱`,
        });
      }
      setStep('success');
    }, 2200);
    timersRef.current.push(t1, t2, t3);
  };

  const simulateOneClickFlow = () => {
    clearTimers();
    setStep('scanned');
    const t = window.setTimeout(() => runSyncAndFinish(), 950);
    timersRef.current.push(t);
  };

  const formatCountdown = (s: number) => {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m > 0 ? `${m}分${String(r).padStart(2, '0')}秒` : `${r}秒`;
  };

  if (!open) return null;

  const meta = CHANNEL_META[platform];
  const timeline = [
    { key: 'waiting', label: '等待扫码' },
    { key: 'scanned', label: '手机确认' },
    { key: 'syncing', label: '同步数据' },
    { key: 'success', label: '接入成功' },
  ];
  const activeIdx =
    step === 'waiting' || step === 'expired'
      ? 0
      : step === 'scanned'
      ? 1
      : step === 'syncing'
      ? 2
      : step === 'success'
      ? 3
      : -1;

  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          className="ws-card relative w-full max-w-lg overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <div className="ws-border flex items-center justify-between border-b px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span
                className="flex size-9 items-center justify-center rounded-xl text-white shadow-sm"
                style={{ backgroundColor: meta.color }}
              >
                <QrCode className="size-4.5" />
              </span>
              <div>
                <h3 className="text-base font-semibold">扫码接入渠道账号</h3>
                <p className="ws-muted text-xs">无需繁琐 API 配置，扫码即刻聚合进灵犀 SCRM</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ws-muted rounded-lg p-1.5 transition hover:bg-slate-100 dark:hover:bg-white/10"
              aria-label="关闭"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="p-5">
            {step === 'config' ? (
              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide ws-muted">
                    1. 选择接入平台
                  </label>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {PLATFORMS.map((p) => {
                      const m = CHANNEL_META[p];
                      const active = platform === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            setPlatform(p);
                            setAlias(`小犀顾问-${m.short}0${Math.floor(Math.random() * 8) + 2}`);
                          }}
                          className={cn(
                            'flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-semibold transition',
                            active
                              ? 'border-emerald-500 bg-emerald-50/70 text-emerald-700 ring-2 ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'ws-border hover:border-slate-400',
                          )}
                        >
                          <span
                            className="size-3 rounded-full"
                            style={{ backgroundColor: m.color }}
                          />
                          <span>{m.short}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="ws-muted mt-1.5 text-xs">{meta.desc}</p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium ws-muted">账号备注名</label>
                    <input
                      className="ws-input"
                      value={alias}
                      onChange={(e) => setAlias(e.target.value)}
                      placeholder="例如：小犀课程顾问-企微02"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium ws-muted">绑定 Vibe SOP 工作流</label>
                    <select
                      className="ws-input"
                      value={sopId}
                      onChange={(e) => setSopId(e.target.value)}
                    >
                      {sops.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium ws-muted">AI 活人感人设</label>
                  <input
                    className="ws-input"
                    value={persona}
                    onChange={(e) => setPersona(e.target.value)}
                    placeholder="如：班主任型顾问 / 闺蜜种草官 / 专业售前"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button type="button" className="ws-btn" onClick={onClose}>
                    取消
                  </button>
                  <button
                    type="button"
                    className="ws-btn ws-btn-emerald"
                    onClick={() => void generateQr(platform)}
                  >
                    <QrCode className="size-4" />
                    生成接入二维码
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Progress timeline */}
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100/80 p-1.5 dark:bg-white/5">
                  {timeline.map((t, i) => {
                    const done = i < activeIdx || step === 'success';
                    const curr = i === activeIdx && step !== 'success';
                    return (
                      <div
                        key={t.key}
                        className={cn(
                          'flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition',
                          done && 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
                          curr && 'bg-white text-slate-900 shadow-xs dark:bg-white/15 dark:text-white',
                          !done && !curr && 'ws-muted',
                        )}
                      >
                        <span>{i + 1}.</span>
                        <span>{t.label}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Waiting / Expired QR */}
                {(step === 'waiting' || step === 'expired') && (
                  <div className="flex flex-col items-center gap-3 py-2">
                    <p className="text-sm font-medium">
                      请使用 <span style={{ color: meta.color }} className="font-bold">{meta.label}</span> 扫一扫授权接入
                    </p>
                    <div className="relative rounded-2xl border-2 border-slate-200 bg-white p-3 shadow-sm dark:border-white/15">
                      {/* Corner brackets */}
                      <span className="pointer-events-none absolute left-1.5 top-1.5 size-4 rounded-tl-lg border-l-2 border-t-2 border-emerald-500" />
                      <span className="pointer-events-none absolute right-1.5 top-1.5 size-4 rounded-tr-lg border-r-2 border-t-2 border-emerald-500" />
                      <span className="pointer-events-none absolute bottom-1.5 left-1.5 size-4 rounded-bl-lg border-b-2 border-l-2 border-emerald-500" />
                      <span className="pointer-events-none absolute bottom-1.5 right-1.5 size-4 rounded-br-lg border-b-2 border-r-2 border-emerald-500" />
                      {qrUrl && (
                        <img
                          src={qrUrl}
                          alt="接入二维码"
                          className={cn('size-52 rounded-lg', step === 'expired' && 'opacity-30 blur-[2px]')}
                        />
                      )}
                      {step === 'waiting' && (
                        <motion.div
                          animate={{ y: [0, 196, 0] }}
                          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                          className="pointer-events-none absolute inset-x-4 top-4 h-0.5 rounded-full bg-gradient-to-r from-transparent via-emerald-500 to-transparent shadow-[0_0_10px_#10b981]"
                        />
                      )}
                      {step === 'expired' && (
                        <button
                          type="button"
                          onClick={() => void generateQr(platform)}
                          className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl bg-white/70 text-slate-800 backdrop-blur-[1px]"
                        >
                          <RotateCw className="size-8 text-emerald-600" />
                          <span className="text-xs font-semibold">二维码已过期，点击刷新</span>
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs ws-muted">
                      <ShieldCheck className="size-3.5 text-emerald-500" />
                      {step === 'waiting'
                        ? `等待扫码 · 剩余有效时间 ${formatCountdown(countdown)}`
                        : '二维码已超时失效'}
                    </div>

                    {/* Interactive Demo Controls */}
                    <div className="ws-card-2 mt-1 w-full p-3">
                      <div className="mb-2 flex items-center justify-between text-[11px] ws-muted">
                        <span className="flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                          <Sparkles className="size-3.5" />
                          前端演示交互控制
                        </span>
                        <span>点击下方模拟手机扫码确认</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="ws-btn flex-1"
                          onClick={() => setStep('scanned')}
                        >
                          <Smartphone className="size-3.5" />
                          模拟手机扫码
                        </button>
                        <button
                          type="button"
                          className="ws-btn ws-btn-emerald flex-1"
                          onClick={simulateOneClickFlow}
                        >
                          <Sparkles className="size-3.5" />
                          一键演示扫码接入全流程
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Scanned awaiting phone confirm */}
                {step === 'scanned' && (
                  <div className="flex flex-col items-center gap-3 py-6 text-center">
                    <div className="flex size-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <Smartphone className="size-8 animate-bounce" />
                    </div>
                    <h4 className="text-base font-semibold">手机已扫描，请在手机端点击确认授权</h4>
                    <p className="ws-muted max-w-xs text-xs">
                      确认后将自动建立安全长连接，把 {meta.label} 消息聚合至灵犀 SCRM。
                    </p>
                    <button
                      type="button"
                      className="ws-btn ws-btn-emerald mt-2"
                      onClick={runSyncAndFinish}
                    >
                      <CheckCircle2 className="size-4" />
                      模拟手机点击「确认授权」
                    </button>
                  </div>
                )}

                {/* Syncing */}
                {step === 'syncing' && (
                  <div className="flex flex-col items-center gap-3 py-6 text-center">
                    <Loader2 className="size-10 animate-spin text-emerald-500" />
                    <h4 className="text-base font-semibold">正在建立渠道通道并同步历史记忆</h4>
                    <p className="ws-muted text-xs">{syncLabel}</p>
                    <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-indigo-500"
                        animate={{ width: `${syncProgress}%` }}
                        transition={{ duration: 0.4 }}
                      />
                    </div>
                    <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {syncProgress}%
                    </span>
                  </div>
                )}

                {/* Success */}
                {step === 'success' && (
                  <div className="flex flex-col items-center gap-3 py-5 text-center">
                    <div className="flex size-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
                      <CheckCircle2 className="size-8" />
                    </div>
                    <h4 className="text-lg font-bold">扫码接入成功！</h4>
                    <div className="ws-card-2 w-full max-w-sm p-3 text-left text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm">{createdName}</span>
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          在线运行中
                        </span>
                      </div>
                      <p className="ws-muted mt-1">
                        平台：{meta.label} · 绑定 SOP：{sops.find((s) => s.id === sopId)?.name ?? '默认 SOP'}
                      </p>
                    </div>
                    <button type="button" className="ws-btn ws-btn-primary mt-1 px-6" onClick={onClose}>
                      完成并查看账号
                    </button>
                  </div>
                )}

                {step !== 'success' && step !== 'syncing' && (
                  <div className="flex justify-between pt-1">
                    <button type="button" className="ws-btn" onClick={() => setStep('config')}>
                      返回修改配置
                    </button>
                    <button type="button" className="ws-btn" onClick={onClose}>
                      取消
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
}
