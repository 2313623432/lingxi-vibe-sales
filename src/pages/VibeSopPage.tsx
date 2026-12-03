import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Edit3,
  FileText,
  FileUp,
  Link2,
  Loader2,
  Plus,
  Rocket,
  Save,
  Send,
  Sparkles,
  Star,
  Trash2,
  Workflow,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  CHANNEL_META,
  type SopClarificationQuestion,
  type SopFlowEdge,
  type SopFlowNode,
  type SopIndustry,
  type VibeSopWorkflow,
} from '@/types';
import {
  analyzeCustomSopDocument,
  compileSopToWorkflow,
  SAMPLE_DOCS,
  type DocSegment,
} from '@/data/sopTemplates';
import { useAppStore } from '@/store/AppStoreContext';
import { cn, formatShortDateTime, sleep } from '@/lib/utils';
import { DifyWorkflowCanvas } from '@/components/workflow/DifyWorkflowCanvas';

type WizardStage = 'upload' | 'clarify' | 'canvas';

const ANALYZE_STEPS = [
  '通读你的 SOP 文档，拆解业务流程…',
  '提取定时触达、挽留话术和渠道规则…',
  '找出容易卡壳的模糊表述（如“适当 / 几轮 / 视情况”）…',
  '准备好了！马上在对话框里一个个跟你确认…',
];

const COMPILE_STEPS = [
  '把你的触发条件和向量记忆召回节点摆好…',
  '连上意图识别与 IF/ELSE 多路分支…',
  '挂上固定挽留话术和对应的情绪表情包…',
  '搞定！Dify 级可视化工作流已生成',
];

const AI_ACK_LINES = [
  '好嘞，记下了！这块已经帮你锁死规则。接着对下一个细节 👇',
  '明白～这样跑起来就不会乱套了。再跟你确认一个地方 👇',
  '收到！这个细节特别关键，已经写进流程里。下一个问题 👇',
  '妥了！马上就齐活了，最后再确认一件事 👇',
  '完美！所有容易卡壳的地方咱们都对清楚了 🎉',
];

export default function VibeSopPage() {
  const {
    sops,
    activeSop,
    accounts,
    saveSopWorkflow,
    updateSopWorkflow,
    setDefaultSop,
    deleteSopWorkflow,
    bindSopToAccounts,
  } = useAppStore();

  const [selectedSopId, setSelectedSopId] = useState<string>(activeSop?.id ?? sops[0]?.id ?? '');
  const [stage, setStage] = useState<WizardStage>('upload');

  const [docName, setDocName] = useState<string>(SAMPLE_DOCS.online_course.name);
  const [rawDoc, setRawDoc] = useState<string>(SAMPLE_DOCS.online_course.doc);
  const [industry, setIndustry] = useState<SopIndustry>('online_course');
  const [analyzingIdx, setAnalyzingIdx] = useState<number>(-1);
  const fileRef = useRef<HTMLInputElement>(null);

  // Stage 2: Progressive Chat Clarification
  const [segments, setSegments] = useState<DocSegment[]>([]);
  const [questions, setQuestions] = useState<SopClarificationQuestion[]>([]);
  const [baseClarity, setBaseClarity] = useState<number>(56);
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [aiThinking, setAiThinking] = useState<boolean>(false);
  const [multiDraft, setMultiDraft] = useState<string[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [compilingIdx, setCompilingIdx] = useState<number>(-1);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Stage 3: Save & Account Binding
  const [docDrawerOpen, setDocDrawerOpen] = useState(false);
  const [bindModalOpen, setBindModalOpen] = useState(false);
  const [selectedBindAccIds, setSelectedBindAccIds] = useState<string[]>([]);
  const [editingTitle, setEditingTitle] = useState('');
  const [dirty, setDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string>('');
  const latestGraphRef = useRef<{ nodes: SopFlowNode[]; edges: SopFlowEdge[] } | null>(null);

  const currentWorkflow = useMemo(
    () => sops.find((s) => s.id === selectedSopId) ?? sops[0],
    [sops, selectedSopId],
  );

  useEffect(() => {
    if (currentWorkflow) {
      setEditingTitle(currentWorkflow.name);
      latestGraphRef.current = { nodes: currentWorkflow.nodes, edges: currentWorkflow.edges };
      setDirty(false);
      setLastSavedAt(currentWorkflow.updatedAt);
    }
  }, [currentWorkflow?.id]);

  const boundAccounts = useMemo(
    () => accounts.filter((a) => a.boundSopId === currentWorkflow?.id),
    [accounts, currentWorkflow?.id],
  );

  const answeredCount = useMemo(
    () => questions.filter((q) => Boolean(q.answer?.trim() || q.customInput?.trim())).length,
    [questions],
  );

  const liveClarity = useMemo(() => {
    if (!questions.length) return baseClarity;
    const gain = Math.round(((100 - baseClarity) * answeredCount) / questions.length);
    return Math.min(100, baseClarity + gain);
  }, [baseClarity, answeredCount, questions.length]);

  const activeQuestion = questions[currentStepIdx] ?? null;

  useEffect(() => {
    if (stage === 'clarify') {
      chatScrollRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [stage, currentStepIdx, aiThinking, answeredCount]);

  const loadSample = (key: Exclude<SopIndustry, 'custom'>) => {
    const s = SAMPLE_DOCS[key];
    setDocName(s.name);
    setRawDoc(s.doc);
    setIndustry(key);
    toast.success(`已载入「${s.label}」范例文档`);
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const baseName = file.name.replace(/\.[^.]+$/, '');
    if (ext === 'md' || ext === 'txt') {
      const reader = new FileReader();
      reader.onload = () => {
        setDocName(`${baseName} SOP`);
        setRawDoc(String(reader.result ?? ''));
        toast.success(`已读取文件「${file.name}」`);
      };
      reader.readAsText(file);
    } else if (ext === 'docx' || ext === 'pdf') {
      setDocName(`${baseName} SOP`);
      setRawDoc(
        `# ${baseName} 销售 SOP\n\n## 一、日常触达\n1. 每天早上定时给意向客户发一条问候，别像群发广告。\n\n## 二、拒绝后怎么挽留\n1. 客户说太贵或再考虑时，分几轮挽留，适当发个卖萌表情包缓和下。\n\n## 三、记录和转人工\n1. 把预算和痛点记进客户档案；客户要报价单或合同时直接转人工。`,
      );
      toast.info(`已提取「${file.name}」内容框架，可直接修改后开始解析`);
    } else {
      toast.error('请上传 .md / .txt / .docx / .pdf 格式的文档');
    }
  };

  const startAnalyze = async () => {
    if (!rawDoc.trim()) {
      toast.error('先上传一份文档或者点上面的行业范例试试吧');
      return;
    }
    for (let i = 0; i < ANALYZE_STEPS.length; i++) {
      setAnalyzingIdx(i);
      await sleep(420);
    }
    const res = analyzeCustomSopDocument(docName, rawDoc);
    setIndustry(res.industry);
    setSegments(res.segments);
    setQuestions(res.questions);
    setBaseClarity(res.clarity);
    setCurrentStepIdx(0);
    setMultiDraft([]);
    setChatInput('');
    setAnalyzingIdx(-1);
    setStage('clarify');
    setAiThinking(true);
    await sleep(450);
    setAiThinking(false);
  };

  const submitAnswerForCurrent = async (answerText: string) => {
    const q = questions[currentStepIdx];
    const clean = answerText.trim();
    if (!q || !clean || aiThinking) return;

    setQuestions((prev) =>
      prev.map((item, i) => (i === currentStepIdx ? { ...item, answer: clean, customInput: '' } : item)),
    );
    setChatInput('');
    setMultiDraft([]);

    setAiThinking(true);
    await sleep(520);
    setAiThinking(false);
    setCurrentStepIdx((idx) => Math.min(questions.length, idx + 1));
  };

  const jumpBackToEdit = (idx: number) => {
    setCurrentStepIdx(idx);
    const q = questions[idx];
    if (q?.multiSelect && q.answer) {
      setMultiDraft(q.answer.split('、').filter(Boolean));
    } else {
      setMultiDraft([]);
    }
  };

  const handleCompileWorkflow = async () => {
    for (let i = 0; i < COMPILE_STEPS.length; i++) {
      setCompilingIdx(i);
      await sleep(400);
    }
    const compiled = compileSopToWorkflow(docName.trim() || '我的专属销售 SOP', industry, rawDoc, questions);
    saveSopWorkflow(compiled);
    setSelectedSopId(compiled.id);
    setEditingTitle(compiled.name);
    latestGraphRef.current = { nodes: compiled.nodes, edges: compiled.edges };
    setDirty(false);
    setLastSavedAt(compiled.updatedAt);
    setCompilingIdx(-1);
    setStage('canvas');
    toast.success('SOP 已自动生成并保存！', {
      description: `共生成 ${compiled.nodes.length} 个节点，你可以继续微调或马上绑定账号`,
    });
  };

  const handleCanvasChange = useCallback(
    (nodes: SopFlowNode[], edges: SopFlowEdge[]) => {
      latestGraphRef.current = { nodes, edges };
      setDirty(true);
      if (currentWorkflow) {
        updateSopWorkflow(currentWorkflow.id, { nodes, edges });
      }
    },
    [currentWorkflow, updateSopWorkflow],
  );

  const handleExplicitSave = () => {
    if (!currentWorkflow) return;
    const name = editingTitle.trim() || currentWorkflow.name;
    const graph = latestGraphRef.current ?? { nodes: currentWorkflow.nodes, edges: currentWorkflow.edges };
    updateSopWorkflow(currentWorkflow.id, {
      name,
      nodes: graph.nodes,
      edges: graph.edges,
    });
    const now = new Date().toISOString();
    setLastSavedAt(now);
    setDirty(false);
    toast.success(`已保存 SOP「${name}」`, {
      description: '已同步到所有绑定该 SOP 的渠道账号与 SCRM 会话',
    });
  };

  const openBindModal = () => {
    if (!currentWorkflow) return;
    setSelectedBindAccIds(accounts.filter((a) => a.boundSopId === currentWorkflow.id).map((a) => a.id));
    setBindModalOpen(true);
  };

  const saveAccountBindings = () => {
    if (!currentWorkflow) return;
    bindSopToAccounts(currentWorkflow.id, selectedBindAccIds);
    setBindModalOpen(false);
    toast.success(`绑定已更新：当前 SOP 已生效于 ${selectedBindAccIds.length} 个渠道账号`);
  };

  const openSavedWorkflow = (wf: VibeSopWorkflow) => {
    setSelectedSopId(wf.id);
    setStage('canvas');
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      {/* ==================== TOP STUDIO HEADER ==================== */}
      <header className="ws-border flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-white px-4 py-2.5 dark:bg-[#101422]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Workflow className="size-4 text-emerald-600" />
            <select
              value={currentWorkflow?.id ?? ''}
              onChange={(e) => {
                const found = sops.find((s) => s.id === e.target.value);
                if (found) openSavedWorkflow(found);
              }}
              className="ws-input max-w-[230px] py-1 text-xs font-semibold"
            >
              {sops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.isActiveDefault ? '★ ' : ''}
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              setDocName('新行业销售 SOP');
              setRawDoc('');
              setStage('upload');
            }}
            className="ws-btn py-1 text-xs"
          >
            <Plus className="size-3.5 text-emerald-600" />
            新建 SOP
          </button>
        </div>

        {/* 3-Step Visual Stepper */}
        <div className="hidden items-center gap-1.5 xl:flex">
          {[
            { id: 'upload' as const, num: 1, label: '上传 SOP 文档' },
            { id: 'clarify' as const, num: 2, label: 'AI 逐步追问' },
            { id: 'canvas' as const, num: 3, label: '工作流画布与绑定' },
          ].map((s, idx) => {
            const active = stage === s.id;
            const clickable = s.id === 'upload' || s.id === 'canvas' || questions.length > 0;
            return (
              <div key={s.id} className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => clickable && setStage(s.id)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-45',
                    active
                      ? 'bg-slate-900 text-white dark:bg-emerald-500 dark:text-slate-950'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300',
                  )}
                >
                  <span className="font-mono text-[10px]">{s.num}</span>
                  <span>{s.label}</span>
                </button>
                {idx < 2 && <span className="ws-muted text-xs">→</span>}
              </div>
            );
          })}
        </div>

        {/* Right Actions: Explicit Save SOP + Bind Accounts + Default */}
        <div className="flex flex-wrap items-center gap-1.5">
          {stage === 'canvas' && currentWorkflow && (
            <>
              <input
                value={editingTitle}
                onChange={(e) => {
                  setEditingTitle(e.target.value);
                  setDirty(true);
                }}
                title="修改 SOP 名称"
                className="ws-input hidden w-44 py-1 text-xs font-semibold 2xl:block"
              />
              <button
                type="button"
                onClick={handleExplicitSave}
                className={cn(
                  'ws-btn py-1 text-xs',
                  dirty ? 'ws-btn-primary' : 'border-emerald-300 text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-300',
                )}
              >
                <Save className="size-3.5" />
                <span>{dirty ? '保存 SOP *' : '保存 SOP'}</span>
              </button>
              <button
                type="button"
                onClick={openBindModal}
                className="ws-btn ws-btn-emerald py-1 text-xs"
              >
                <Link2 className="size-3.5" />
                <span>绑定账号 ({boundAccounts.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setDocDrawerOpen((o) => !o)}
                className="ws-btn py-1 text-xs"
              >
                <FileText className="size-3.5" />
                原文
              </button>
              {currentWorkflow.isActiveDefault ? (
                <span className="hidden items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 sm:inline-flex dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <Star className="size-3 fill-current" />
                  默认
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDefaultSop(currentWorkflow.id);
                    toast.success(`已将「${currentWorkflow.name}」设为默认 SOP`);
                  }}
                  className="ws-btn hidden py-1 text-xs sm:inline-flex"
                >
                  <Rocket className="size-3.5 text-emerald-600" />
                  设为默认
                </button>
              )}
              {sops.length > 1 && (
                <button
                  type="button"
                  title="删除当前 SOP"
                  onClick={() => {
                    deleteSopWorkflow(currentWorkflow.id);
                    toast.success('已删除该 SOP');
                  }}
                  className="ws-btn py-1 text-xs text-rose-500"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </>
          )}
        </div>
      </header>

      {/* ==================== STAGE 1: UPLOAD SOP DOC ==================== */}
      {stage === 'upload' && (
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-5xl space-y-5">
            <div className="ws-card p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    <Sparkles className="size-3.5" />
                    Vibe SOP · 把销售文档变成自动跑的流程
                  </span>
                  <h1 className="mt-2.5 text-xl font-extrabold sm:text-2xl">
                    第一步：把你平时用的销售 SOP 扔进来
                  </h1>
                  <p className="ws-muted mt-1 text-xs sm:text-sm">
                    每个行业打法都不一样——卖课要早上发消息、嫌贵要挽留；做小红书要注意别被封号。你把文档传上来，不清楚的地方我一步步问你，问完直接生成流程图。
                  </p>
                </div>
                {currentWorkflow && (
                  <button
                    type="button"
                    onClick={() => setStage('canvas')}
                    className="ws-btn text-xs"
                  >
                    直接看已保存的流程图 ({sops.length}) →
                  </button>
                )}
              </div>

              {/* 3 Industry Sample Cards */}
              <div className="mt-5">
                <div className="ws-muted mb-2 text-xs font-bold">手头没文档？点一下直接载入行业范例：</div>
                <div className="grid gap-3 md:grid-cols-3">
                  {(['online_course', 'xiaohongshu', 'b2b_saas'] as const).map((k) => {
                    const s = SAMPLE_DOCS[k];
                    const active = industry === k && rawDoc === s.doc;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => loadSample(k)}
                        className={cn(
                          'ws-card-2 flex flex-col items-start p-4 text-left transition cursor-pointer',
                          active ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'hover:border-slate-400',
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{s.icon}</span>
                          <span className="text-sm font-bold">{s.label}</span>
                        </div>
                        <p className="ws-muted mt-1.5 text-xs leading-5">{s.blurb}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* File Upload + Editor */}
              <div className="mt-5 grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
                <div className="space-y-3">
                  <div>
                    <label className="ws-muted mb-1 block text-xs font-bold">给这套 SOP 起个名字</label>
                    <input
                      value={docName}
                      onChange={(e) => setDocName(e.target.value)}
                      placeholder="比如：线上数学课早安+挽留 SOP"
                      className="ws-input text-xs"
                    />
                  </div>
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFileUpload(e.dataTransfer.files[0]);
                    }}
                    onClick={() => fileRef.current?.click()}
                    className="flex min-h-[210px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition hover:border-emerald-500 hover:bg-emerald-50/30 dark:border-white/15 dark:bg-white/[0.02]"
                  >
                    <FileUp className="size-9 text-emerald-600" />
                    <p className="mt-3 text-sm font-bold">把文档拖到这里，或者点我选文件</p>
                    <p className="ws-muted mt-1 text-xs">支持 .md / .txt（直接读全文）以及 .docx / .pdf</p>
                    <input
                      ref={fileRef}
                      type="file"
                      accept=".md,.txt,.docx,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        handleFileUpload(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-col">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <label className="ws-muted font-bold">SOP 正文（可以直接粘贴修改）</label>
                    <span className="ws-muted font-mono text-[11px]">{rawDoc.length} 字</span>
                  </div>
                  <textarea
                    rows={12}
                    value={rawDoc}
                    onChange={(e) => setRawDoc(e.target.value)}
                    placeholder="把你们平时发给销售的话术文档粘进来就行，哪怕写得很口语也没关系…"
                    className="ws-input flex-1 font-mono text-xs leading-6"
                  />
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  disabled={analyzingIdx >= 0 || !rawDoc.trim()}
                  onClick={() => void startAnalyze()}
                  className="ws-btn ws-btn-emerald px-6 py-2.5 text-sm"
                >
                  <Sparkles className="size-4" />
                  <span>读完文档，开始 AI 对话追问</span>
                  <ArrowRight className="size-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== STAGE 2: PROGRESSIVE CHAT CLARIFICATION ==================== */}
      {stage === 'clarify' && (
        <div className="grid min-h-0 flex-1 overflow-hidden lg:grid-cols-[0.82fr_1.18fr]">
          {/* Left: Annotated SOP Document synced with active question */}
          <aside className="ws-border hidden min-h-0 flex-col border-r bg-white lg:flex dark:bg-[#0e121f]">
            <div className="ws-border flex items-center justify-between border-b px-4 py-3">
              <div>
                <h2 className="text-sm font-bold">SOP 原文对照</h2>
                <p className="ws-muted text-[11px]">黄色标出了写得比较模糊、需要跟你确认的地方</p>
              </div>
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                {segments.filter((s) => s.kind === 'ambiguous').length} 处模糊
              </span>
            </div>
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-4 font-mono text-xs leading-6">
              {segments.map((seg, idx) => {
                const isQuotedNow =
                  activeQuestion?.quoteFromDoc &&
                  activeQuestion.quoteFromDoc.length > 4 &&
                  seg.text.includes(activeQuestion.quoteFromDoc.slice(0, 10));
                return (
                  <div
                    key={idx}
                    className={cn(
                      'rounded-lg px-2 py-0.5 transition',
                      seg.kind === 'matched' && 'bg-emerald-50/70 text-emerald-950 dark:bg-emerald-500/10 dark:text-emerald-100',
                      seg.kind === 'ambiguous' && 'border border-amber-300/70 bg-amber-50/80 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-100',
                      isQuotedNow && 'ring-2 ring-emerald-500 bg-emerald-50 dark:bg-emerald-500/20',
                    )}
                  >
                    <span>{seg.text || '\u00A0'}</span>
                    {seg.label && (
                      <span
                        className={cn(
                          'ml-2 inline-block rounded-full px-2 py-0.2 font-sans text-[10px] font-bold',
                          seg.kind === 'matched'
                            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/25 text-amber-800 dark:text-amber-200',
                        )}
                      >
                        {seg.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Right: True Chat Dialog with Progressive 1-by-1 Disclosure */}
          <section className="flex min-h-0 flex-col overflow-hidden bg-[#f6f5ef] dark:bg-[#090c15]">
            <div className="ws-border flex items-center justify-between gap-4 border-b bg-white px-5 py-3 dark:bg-[#101422]">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <Bot className="size-4" />
                </span>
                <div>
                  <div className="text-xs font-bold">小犀 · SOP 架构助手</div>
                  <div className="ws-muted text-[11px]">
                    逐条确认模糊细节（已完成 {answeredCount} / {questions.length}）
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-32 sm:w-44">
                  <div className="mb-1 flex justify-between text-[10px]">
                    <span className="ws-muted">流程清晰度</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {liveClarity}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <motion.div
                      className="h-full rounded-full bg-emerald-500"
                      animate={{ width: `${liveClarity}%` }}
                      transition={{ duration: 0.35 }}
                    />
                  </div>
                </div>
                <button type="button" onClick={() => setStage('upload')} className="ws-btn py-1 text-xs">
                  改文档
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
              {/* Opening greeting bubble */}
              <div className="flex items-start gap-2.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-xs font-bold text-white">
                  犀
                </div>
                <div className="ws-card max-w-xl rounded-tl-sm p-3.5 text-sm leading-6">
                  刚把你的《<strong>{docName}</strong>》通读了一遍，大框架挺顺的！但有 <strong>{questions.length} 个细节</strong>真跑起来容易卡壳，我一个个跟你对清楚，你直接点下面选项或者打字告诉我哈～
                </div>
              </div>

              {/* Progressive Q&A history up to currentStepIdx */}
              {questions.slice(0, Math.min(currentStepIdx + 1, questions.length)).map((q, idx) => {
                const isPast = idx < currentStepIdx;
                const isCurrent = idx === currentStepIdx;
                return (
                  <div key={q.id} className="space-y-3">
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-start gap-2.5"
                    >
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-xs font-bold text-white">
                        犀
                      </div>
                      <div className="ws-card max-w-xl rounded-tl-sm p-4 text-sm">
                        <div className="mb-1.5 flex items-center gap-2 text-[11px]">
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                            第 {idx + 1} 问 · {q.topic}
                          </span>
                          {q.multiSelect && <span className="ws-muted">可多选</span>}
                        </div>

                        {q.quoteFromDoc && (
                          <div className="ws-muted mb-2 rounded-lg border-l-2 border-amber-400 bg-amber-50/60 px-2.5 py-1.5 text-xs dark:bg-amber-500/10">
                            你文档里写的是：{q.quoteFromDoc}
                          </div>
                        )}

                        <p className="font-semibold leading-6">{q.question}</p>

                        {isCurrent && !aiThinking && (
                          <div className="mt-3 space-y-2.5">
                            <div className="flex flex-wrap gap-2">
                              {q.options.map((opt) => {
                                const picked = q.multiSelect ? multiDraft.includes(opt) : false;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => {
                                      if (q.multiSelect) {
                                        setMultiDraft((prev) =>
                                          prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt],
                                        );
                                      } else {
                                        void submitAnswerForCurrent(opt);
                                      }
                                    }}
                                    className={cn(
                                      'inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer',
                                      picked
                                        ? 'border-emerald-600 bg-emerald-600 text-white'
                                        : 'ws-border bg-slate-50 hover:border-emerald-500 hover:bg-emerald-50/60 dark:bg-white/5',
                                    )}
                                  >
                                    {picked && <Check className="size-3" />}
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                            {q.multiSelect && (
                              <button
                                type="button"
                                disabled={multiDraft.length === 0}
                                onClick={() => void submitAnswerForCurrent(multiDraft.join('、'))}
                                className="ws-btn ws-btn-emerald text-xs"
                              >
                                <Check className="size-3.5" />
                                确认已选 ({multiDraft.length} 项) 并继续
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </motion.div>

                    {isPast && q.answer && (
                      <>
                        <motion.div
                          initial={{ opacity: 0, x: 12 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="flex items-end justify-end gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => jumpBackToEdit(idx)}
                            title="点我修改这一条回答"
                            className="ws-muted inline-flex items-center gap-0.5 text-[11px] hover:text-emerald-600 cursor-pointer"
                          >
                            <Edit3 className="size-3" />
                            修改
                          </button>
                          <div className="max-w-md rounded-2xl rounded-tr-sm bg-slate-900 px-3.5 py-2.5 text-sm text-white dark:bg-emerald-600">
                            {q.answer}
                          </div>
                        </motion.div>

                        <motion.div
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="flex items-start gap-2.5"
                        >
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-xs font-bold text-white">
                            犀
                          </div>
                          <div className="ws-card rounded-tl-sm px-3.5 py-2 text-xs text-slate-600 dark:text-slate-300">
                            {AI_ACK_LINES[idx] ?? '收到！继续下一条 👇'}
                          </div>
                        </motion.div>
                      </>
                    )}
                  </div>
                );
              })}

              {aiThinking && (
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-xs font-bold text-white">
                    犀
                  </div>
                  <div className="ws-card inline-flex items-center gap-2 px-3.5 py-2 text-xs ws-muted">
                    <Loader2 className="size-3.5 animate-spin text-emerald-500" />
                    正在整理下一个问题…
                  </div>
                </div>
              )}

              {currentStepIdx >= questions.length && questions.length > 0 && !aiThinking && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start gap-2.5"
                >
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-xs font-bold text-white">
                    犀
                  </div>
                  <div className="ws-card max-w-xl border-emerald-400/70 p-5 shadow-md">
                    <div className="flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="size-4.5" />
                      全部细节对完啦！准备生成专属工作流
                    </div>
                    <div className="mt-3 space-y-1.5 text-xs">
                      {questions.map((q) => (
                        <div key={q.id} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 px-3 py-1.5 dark:bg-white/5">
                          <span className="ws-muted shrink-0 font-semibold">{q.topic}</span>
                          <span className="text-right font-bold">{q.answer}</span>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={compilingIdx >= 0}
                      onClick={() => void handleCompileWorkflow()}
                      className="ws-btn ws-btn-emerald mt-4 w-full justify-center py-2.5 text-sm font-bold"
                    >
                      <Sparkles className="size-4" />
                      确认无误，马上生成可视化工作流 →
                    </button>
                  </div>
                </motion.div>
              )}

              <div ref={chatScrollRef} />
            </div>

            <div className="ws-border border-t bg-white px-5 py-3 dark:bg-[#101422]">
              {currentStepIdx < questions.length ? (
                <form
                  className="flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitAnswerForCurrent(chatInput);
                  }}
                >
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    disabled={aiThinking}
                    placeholder={`直接打字回答「${activeQuestion?.topic ?? '当前问题'}」，或者点上面的快捷选项…`}
                    className="ws-input flex-1 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || aiThinking}
                    className="ws-btn ws-btn-emerald px-4 py-2 text-xs"
                  >
                    <Send className="size-3.5" />
                    发送
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCompileWorkflow()}
                    className="ws-btn py-2 text-xs"
                  >
                    跳过剩余直接生成
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between text-xs">
                  <span className="ws-muted">所有问题都已确认完毕，你可以点击上方修改任一条或直接生成工作流</span>
                  <button
                    type="button"
                    onClick={() => void handleCompileWorkflow()}
                    className="ws-btn ws-btn-emerald text-xs"
                  >
                    <Sparkles className="size-3.5" />
                    生成工作流
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ==================== STAGE 3: DIFY WORKFLOW CANVAS ==================== */}
      {stage === 'canvas' && currentWorkflow && (
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="ws-border flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-slate-50/80 px-4 py-1.5 text-[11px] dark:bg-[#0c101c]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="ws-muted font-semibold">已绑定渠道账号：</span>
              {boundAccounts.length > 0 ? (
                boundAccounts.map((acc) => (
                  <span
                    key={acc.id}
                    className={cn('rounded-md border px-2 py-0.5 text-[10px] font-semibold', CHANNEL_META[acc.platform].bg)}
                  >
                    {acc.name}
                  </span>
                ))
              ) : (
                <span className="text-amber-600 dark:text-amber-400">暂未绑定账号（点右上角「绑定账号」分配给具体微信号/小红书号）</span>
              )}
            </div>
            <span className="ws-muted font-mono text-[10px]">
              {dirty ? '有未保存修改' : `最近保存：${formatShortDateTime(lastSavedAt)}`}
            </span>
          </div>

          <div className="relative min-h-0 flex-1 overflow-hidden">
            <DifyWorkflowCanvas workflow={currentWorkflow} onChange={handleCanvasChange} />

            <AnimatePresence>
              {docDrawerOpen && (
                <motion.div
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ type: 'spring', damping: 28, stiffness: 280 }}
                  className="ws-card ws-border absolute bottom-0 right-0 top-0 z-40 flex w-full max-w-md flex-col rounded-none border-l shadow-2xl"
                >
                  <div className="ws-border flex items-center justify-between border-b px-4 py-3">
                    <span className="text-sm font-bold">原始 SOP 文档 · {currentWorkflow.name}</span>
                    <button type="button" onClick={() => setDocDrawerOpen(false)} className="ws-muted p-1">
                      <X className="size-4" />
                    </button>
                  </div>
                  <pre className="min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap p-4 font-mono text-xs leading-6">
                    {currentWorkflow.rawDocument}
                  </pre>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* ==================== ACCOUNT BINDING MODAL ==================== */}
      {bindModalOpen &&
        currentWorkflow &&
        createPortal(
          <div
            onClick={() => setBindModalOpen(false)}
            className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="ws-card w-full max-w-lg overflow-hidden shadow-2xl"
            >
              <div className="ws-border flex items-center justify-between border-b px-5 py-4">
                <div>
                  <h3 className="text-base font-bold">选择要绑定此 SOP 的渠道账号</h3>
                  <p className="ws-muted mt-0.5 text-xs">
                    当前 SOP：<strong>{currentWorkflow.name}</strong>
                  </p>
                </div>
                <button type="button" onClick={() => setBindModalOpen(false)} className="ws-muted p-1">
                  <X className="size-4" />
                </button>
              </div>
              <div className="max-h-[360px] space-y-2 overflow-y-auto p-5">
                {accounts.map((acc) => {
                  const checked = selectedBindAccIds.includes(acc.id);
                  const currentSopName = sops.find((s) => s.id === acc.boundSopId)?.name ?? '未绑定';
                  const m = CHANNEL_META[acc.platform];
                  return (
                    <label
                      key={acc.id}
                      className={cn(
                        'ws-card-2 flex cursor-pointer items-center justify-between gap-3 p-3 transition',
                        checked && 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-500/10',
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedBindAccIds((prev) =>
                              prev.includes(acc.id) ? prev.filter((id) => id !== acc.id) : [...prev, acc.id],
                            )
                          }
                          className="size-4 accent-emerald-600"
                        />
                        <div>
                          <div className="flex items-center gap-2 text-xs font-bold">
                            <span>{acc.name}</span>
                            <span className={cn('rounded border px-1.5 py-0.5 text-[10px]', m.bg)}>{m.label}</span>
                          </div>
                          <div className="ws-muted mt-0.5 text-[11px]">
                            当前运行：{currentSopName}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                        {checked ? '将绑定此 SOP' : ''}
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="ws-border flex items-center justify-end gap-2 border-t px-5 py-3.5">
                <button type="button" onClick={() => setBindModalOpen(false)} className="ws-btn text-xs">
                  取消
                </button>
                <button type="button" onClick={saveAccountBindings} className="ws-btn ws-btn-emerald text-xs">
                  <Check className="size-3.5" />
                  确认绑定 ({selectedBindAccIds.length} 个账号)
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* ==================== ANALYZING / COMPILING OVERLAY ==================== */}
      <AnimatePresence>
        {(analyzingIdx >= 0 || compilingIdx >= 0) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          >
            <div className="ws-card w-full max-w-md p-6 shadow-2xl">
              <div className="flex items-center gap-3">
                <Loader2 className="size-6 animate-spin text-emerald-600" />
                <div>
                  <h3 className="text-base font-bold">
                    {analyzingIdx >= 0 ? '小犀正在通读你的 SOP 文档…' : '正在帮你组装 Dify 级工作流…'}
                  </h3>
                  <p className="ws-muted text-xs">不用懂代码，几秒钟搞定</p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                {(analyzingIdx >= 0 ? ANALYZE_STEPS : COMPILE_STEPS).map((stepText, idx) => {
                  const curr = analyzingIdx >= 0 ? analyzingIdx : compilingIdx;
                  const done = idx < curr;
                  const active = idx === curr;
                  return (
                    <div
                      key={stepText}
                      className={cn(
                        'flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition',
                        done && 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                        active && 'bg-slate-900 font-bold text-white dark:bg-emerald-600',
                        !done && !active && 'ws-muted opacity-50',
                      )}
                    >
                      {done ? (
                        <CheckCircle2 className="size-4 text-emerald-500" />
                      ) : active ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <span className="size-4 rounded-full border border-current" />
                      )}
                      <span>{stepText}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
