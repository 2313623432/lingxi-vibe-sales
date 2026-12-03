import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
} from '@xyflow/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Download,
  LayoutGrid,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  MEMORY_CATEGORIES,
  type SopFlowEdge,
  type SopFlowNode,
  type SopNodeType,
  type VibeSopWorkflow,
} from '@/types';
import { createNode, NODE_META, NODE_TYPE_ORDER } from '@/data/sopTemplates';
import { useAppStore } from '@/store/AppStoreContext';
import { classifyIntent, INTENT_LABEL } from '@/lib/aiEngine';
import { cn, sleep } from '@/lib/utils';
import { WorkflowCustomNode } from './WorkflowCustomNode';

const nodeTypes = { sop: WorkflowCustomNode };

interface DifyWorkflowCanvasProps {
  workflow: VibeSopWorkflow;
  onChange: (nodes: SopFlowNode[], edges: SopFlowEdge[]) => void;
}

interface RunLogEntry {
  nodeId: string;
  title: string;
  type: SopNodeType;
  ms: number;
  output: Record<string, unknown>;
  stickerUrl?: string;
}

const RUN_PRESETS = [
  '太贵了，我再考虑考虑先不买了',
  '早 8:30 定时触发早安问候',
  '被种草了！怎么加微购买呀？',
  '给我报价单和合同模板，转人工吧',
];

const LLM_VARS = ['{{user_message}}', '{{memory}}', '{{customer_name}}', '{{product_name}}'];

function CanvasInner({ workflow, onChange }: DifyWorkflowCanvasProps) {
  const { emotions, stickers, incrementSopRuns } = useAppStore();
  const { fitView, screenToFlowPosition } = useReactFlow();

  const [nodes, setNodes, onNodesChange] = useNodesState<SopFlowNode>(workflow.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<SopFlowEdge>(workflow.edges);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(workflow.nodes[0]?.id ?? '');
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [runOpen, setRunOpen] = useState(false);
  const [testInput, setTestInput] = useState(RUN_PRESETS[0]);
  const [running, setRunning] = useState(false);
  const [runLogs, setRunLogs] = useState<RunLogEntry[]>([]);
  const [finalResult, setFinalResult] = useState<{ bubbles: string[]; stickerUrl?: string; stickerLabel?: string } | null>(null);
  const [newIntentText, setNewIntentText] = useState('');
  const [newTagText, setNewTagText] = useState('');

  const cancelRunRef = useRef(0);
  const persistTimerRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  runningRef.current = running;

  // Debounced persistence back to parent (strip transient runState/runMs)
  useEffect(() => {
    if (runningRef.current) return;
    if (persistTimerRef.current) window.clearTimeout(persistTimerRef.current);
    persistTimerRef.current = window.setTimeout(() => {
      const cleanNodes = nodes.map((n) => ({
        ...n,
        data: {
          type: n.data.type,
          title: n.data.title,
          description: n.data.description,
          config: n.data.config,
        },
      }));
      const cleanEdges = edges.map((e) => ({
        ...e,
        className: undefined,
      }));
      onChange(cleanNodes, cleanEdges);
    }, 350);
    return () => {
      if (persistTimerRef.current) window.clearTimeout(persistTimerRef.current);
    };
  }, [nodes, edges, onChange]);

  useEffect(() => {
    const id = window.setTimeout(() => fitView({ padding: 0.16, duration: 350 }), 120);
    return () => {
      window.clearTimeout(id);
      cancelRunRef.current++;
    };
  }, [fitView]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            type: 'smoothstep',
            markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
            style: { strokeWidth: 1.8 },
          },
          eds,
        ),
      );
    },
    [setEdges],
  );

  const addNodeAtCenter = (type: SopNodeType) => {
    const pos = screenToFlowPosition({
      x: window.innerWidth * 0.52 + (Math.random() - 0.5) * 90,
      y: window.innerHeight * 0.48 + (Math.random() - 0.5) * 90,
    });
    const created = createNode(type, Math.round(pos.x), Math.round(pos.y));
    setNodes((nds) => [...nds, created]);
    setSelectedNodeId(created.id);
    toast.success(`已添加「${NODE_META[type].label}」节点`);
  };

  const updateSelectedNode = (patch: Partial<SopFlowNode['data']>) => {
    if (!selectedNodeId) return;
    setNodes((nds) =>
      nds.map((n) => (n.id === selectedNodeId ? { ...n, data: { ...n.data, ...patch } } : n)),
    );
  };

  const updateSelectedConfig = (configPatch: Record<string, unknown>) => {
    if (!selectedNodeId) return;
    setNodes((nds) =>
      nds.map((n) =>
        n.id === selectedNodeId
          ? { ...n, data: { ...n.data, config: { ...n.data.config, ...configPatch } } }
          : n,
      ),
    );
  };

  const deleteSelectedNode = () => {
    if (!selectedNode) return;
    if (selectedNode.data.type === 'start') {
      toast.warning('入口触发节点通常作为流程起点，请谨慎删除');
    }
    setNodes((nds) => nds.filter((n) => n.id !== selectedNode.id));
    setEdges((eds) => eds.filter((e) => e.source !== selectedNode.id && e.target !== selectedNode.id));
    setSelectedNodeId('');
    toast.success('已删除节点');
  };

  const autoLayout = () => {
    const start = nodes.find((n) => n.data.type === 'start') ?? nodes[0];
    if (!start) return;
    const depth = new Map<string, number>([[start.id, 0]]);
    const queue = [start.id];
    while (queue.length) {
      const curr = queue.shift()!;
      const d = depth.get(curr) ?? 0;
      for (const e of edges.filter((x) => x.source === curr)) {
        if (!depth.has(e.target)) {
          depth.set(e.target, d + 1);
          queue.push(e.target);
        }
      }
    }
    const maxD = Math.max(0, ...depth.values());
    nodes.forEach((n) => {
      if (!depth.has(n.id)) depth.set(n.id, maxD + 1);
    });
    const layers = new Map<number, string[]>();
    nodes.forEach((n) => {
      const l = depth.get(n.id) ?? 0;
      layers.set(l, [...(layers.get(l) ?? []), n.id]);
    });
    setNodes((nds) =>
      nds.map((n) => {
        const l = depth.get(n.id) ?? 0;
        const arr = layers.get(l) ?? [n.id];
        const idx = arr.indexOf(n.id);
        const y = 200 + (idx - (arr.length - 1) / 2) * 190;
        return { ...n, position: { x: l * 330, y: Math.round(y) } };
      }),
    );
    window.setTimeout(() => fitView({ padding: 0.16, duration: 400 }), 40);
    toast.success('已完成自动分层排版');
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ ...workflow, nodes, edges }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${workflow.name}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('已导出工作流 JSON');
  };

  const resetRunVisuals = () => {
    cancelRunRef.current++;
    setRunning(false);
    setRunLogs([]);
    setFinalResult(null);
    setNodes((nds) => nds.map((n) => ({ ...n, data: { ...n.data, runState: 'idle', runMs: undefined } })));
    setEdges((eds) => eds.map((e) => ({ ...e, className: undefined })));
  };

  const runSimulation = async () => {
    const token = ++cancelRunRef.current;
    setRunning(true);
    setRunLogs([]);
    setFinalResult(null);
    setNodes((nds) => nds.map((n) => ({ ...n, data: { ...n.data, runState: 'idle', runMs: undefined } })));
    setEdges((eds) => eds.map((e) => ({ ...e, className: undefined })));

    const startNode = nodes.find((n) => n.data.type === 'start') ?? nodes[0];
    if (!startNode) {
      setRunning(false);
      return;
    }

    const intent = classifyIntent(testInput);
    const visited = new Set<string>();
    const activeEdgeIds = new Set<string>();
    const outBubbles: string[] = [];
    let outStickerUrl: string | undefined;
    let outStickerLabel: string | undefined;

    let current: SopFlowNode | undefined = startNode;
    let safety = 0;

    while (current && safety < 24) {
      if (cancelRunRef.current !== token) return;
      safety++;
      const node: SopFlowNode = current;
      visited.add(node.id);

      setNodes((nds) =>
        nds.map((n) => (n.id === node.id ? { ...n, data: { ...n.data, runState: 'running' } } : n)),
      );
      await sleep(480);
      if (cancelRunRef.current !== token) return;

      const ms = Math.round(28 + Math.random() * 88);
      const cfg = node.data.config ?? {};
      let simOut: Record<string, unknown> = { status: 'ok' };
      let logSticker: string | undefined;

      switch (node.data.type) {
        case 'start':
          simOut = { trigger: cfg.trigger ?? 'message', input: testInput };
          break;
        case 'schedule':
          simOut = { cron: cfg.cron ?? '08:30', pushed: cfg.message ?? '早安问候已触发' };
          if (testInput.includes('定时') || testInput.includes('8:30')) {
            outBubbles.push(String(cfg.message ?? '早安～记得今天的学习小贴士哦！'));
          }
          break;
        case 'vector_recall':
          simOut = {
            topK: cfg.topK ?? 3,
            hits: [
              { category: '核心需求', similarity: 0.95, text: '初二数学薄弱 / 偏好晚上8点沟通' },
              { category: '预算线索', similarity: 0.89, text: '预算 3000 以内，关注分期与试听' },
            ],
          };
          break;
        case 'intent':
          simOut = { intent: INTENT_LABEL[intent], confidence: 0.94 };
          break;
        case 'condition':
          simOut = { evaluatedIntent: INTENT_LABEL[intent] };
          break;
        case 'retention': {
          const scripts = Array.isArray(cfg.scripts) && cfg.scripts.length ? cfg.scripts : ['理解您的顾虑，先免费试听再决定～'];
          simOut = { round: 1, coupon: cfg.coupon ?? '50元体验券', reply: scripts[0] };
          outBubbles.push('理解的呀～我记得您之前也提过预算和孩子基础的顾虑');
          outBubbles.push(String(scripts[0]));
          break;
        }
        case 'llm': {
          const text =
            intent === 'purchase'
              ? '太棒啦～我马上把专属福利名片和优惠链接发给你，记得领券更划算哦✨'
              : '收到啦！结合您之前提到的偏好，我为您整理了最合适的方案要点，先看看合适不？';
          simOut = { model: cfg.model ?? 'qwen-plus', reply: text };
          if (outBubbles.length === 0) outBubbles.push(text);
          break;
        }
        case 'sticker': {
          const emo = emotions.find((e) => e.id === cfg.emotionId);
          const stk = stickers.find((s) => s.categoryId === cfg.emotionId && s.enabled) ?? stickers[0];
          simOut = { emotion: emo?.name ?? '表情包', sticker: stk?.label ?? '', probability: `${cfg.probability ?? 80}%` };
          if (stk) {
            logSticker = stk.imageUrl;
            outStickerUrl = stk.imageUrl;
            outStickerLabel = `${emo?.name ?? ''} · ${stk.caption}`;
          }
          break;
        }
        case 'memory_write':
          simOut = { savedFields: cfg.fields ?? ['核心需求'], autoTags: ['#价格敏感', '#活跃线索'] };
          break;
        case 'followup':
          simOut = { scheduled: cfg.delay ?? '次日 09:30', message: cfg.message ?? '' };
          break;
        case 'handoff':
          simOut = { assignedTo: cfg.target ?? '销售主管', summaryAttached: true };
          outBubbles.push(`已为您对接${cfg.target ?? '销售主管'}，完整聊天记录与向量记忆摘要已同步交接～`);
          break;
        case 'end':
          simOut = { finished: true };
          break;
      }

      setNodes((nds) =>
        nds.map((n) => (n.id === node.id ? { ...n, data: { ...n.data, runState: 'done', runMs: ms } } : n)),
      );
      setRunLogs((prev) => [
        ...prev,
        { nodeId: node.id, title: node.data.title, type: node.data.type, ms, output: simOut, stickerUrl: logSticker },
      ]);

      // Determine next edge
      const outgoing: SopFlowEdge[] = edges.filter((e) => e.source === node.id);
      let nextEdge: SopFlowEdge | undefined;

      if (node.data.type === 'condition' && outgoing.length > 0) {
        const branches: { id: string; label: string; expr: string }[] = Array.isArray(cfg.branches)
          ? cfg.branches
          : [];
        let chosenHandle = 'else';
        if (intent === 'objection') {
          chosenHandle = branches.find((b) => /拒绝|异议/.test(b.label + b.expr))?.id ?? branches[0]?.id ?? 'if';
        } else if (intent === 'handoff') {
          chosenHandle = branches.find((b) => /转人工|报价|合同/.test(b.label + b.expr))?.id ?? 'elif';
        } else if (intent === 'purchase') {
          chosenHandle = branches.find((b) => /购买|意向/.test(b.label + b.expr))?.id ?? 'else';
        }
        nextEdge = outgoing.find((e: SopFlowEdge) => e.sourceHandle === chosenHandle) ?? outgoing[outgoing.length - 1];
      } else {
        nextEdge = outgoing[0];
      }

      if (nextEdge && !visited.has(nextEdge.target)) {
        activeEdgeIds.add(nextEdge.id);
        setEdges((eds) =>
          eds.map((e) => (activeEdgeIds.has(e.id) ? { ...e, className: 'sop-active' } : e)),
        );
        current = nodes.find((n) => n.id === nextEdge!.target);
      } else {
        current = undefined;
      }
    }

    if (cancelRunRef.current !== token) return;
    setNodes((nds) =>
      nds.map((n) => (visited.has(n.id) ? n : { ...n, data: { ...n.data, runState: 'skipped' } })),
    );
    setFinalResult({
      bubbles: outBubbles.length ? outBubbles : ['流程已执行完成～'],
      stickerUrl: outStickerUrl,
      stickerLabel: outStickerLabel,
    });
    incrementSopRuns(workflow.id);
    setRunning(false);
    toast.success('Vibe SOP 工作流试运行完成');
  };

  // Group palette nodes
  const groupedPalette = useMemo(() => {
    const map = new Map<string, SopNodeType[]>();
    for (const t of NODE_TYPE_ORDER) {
      const g = NODE_META[t].group;
      map.set(g, [...(map.get(g) ?? []), t]);
    }
    return Array.from(map.entries());
  }, []);

  return (
    <div className="relative flex h-full min-h-0 w-full overflow-hidden">
      {/* Left Collapsible Node Palette (Dify style) */}
      <aside
        className={cn(
          'ws-border z-10 flex h-full shrink-0 flex-col border-r bg-white transition-[width] duration-200 dark:bg-[#0e121f]',
          paletteOpen ? 'w-[220px]' : 'w-0 overflow-hidden border-r-0',
        )}
      >
        <div className="ws-border flex items-center justify-between border-b px-3 py-2.5">
          <span className="text-xs font-bold">节点组件库</span>
          <button
            type="button"
            onClick={() => setPaletteOpen(false)}
            className="ws-muted rounded p-1 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <PanelLeftClose className="size-3.5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-2.5">
          {groupedPalette.map(([group, types]) => (
            <div key={group}>
              <div className="ws-muted mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wider">{group}</div>
              <div className="space-y-1">
                {types.map((t) => {
                  const m = NODE_META[t];
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => addNodeAtCenter(t)}
                      className="ws-card-2 flex w-full items-center gap-2 px-2.5 py-2 text-left text-xs font-medium transition hover:border-emerald-500 cursor-pointer"
                    >
                      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: m.color }} />
                      <span className="flex-1 truncate">{m.label}</span>
                      <Plus className="ws-muted size-3" />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* Center Infinite ReactFlow Canvas */}
      <div className="relative h-full min-h-0 flex-1 bg-[#f8f8f5] dark:bg-[#080b14]">
        {/* Top Floating Dify Toolbar */}
        <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            {!paletteOpen && (
              <button type="button" onClick={() => setPaletteOpen(true)} className="ws-btn text-xs shadow-sm">
                <PanelLeftOpen className="size-3.5" />
                节点库
              </button>
            )}
            <button type="button" onClick={autoLayout} className="ws-btn text-xs shadow-sm">
              <LayoutGrid className="size-3.5 text-indigo-500" />
              自动排版
            </button>
            <button type="button" onClick={exportJson} className="ws-btn text-xs shadow-sm">
              <Download className="size-3.5" />
              导出 JSON
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            {runLogs.length > 0 && (
              <button type="button" onClick={resetRunVisuals} className="ws-btn text-xs shadow-sm">
                <RotateCcw className="size-3.5" />
                清除高亮
              </button>
            )}
            <button
              type="button"
              onClick={() => setRunOpen((o) => !o)}
              className="ws-btn ws-btn-emerald text-xs shadow-md"
            >
              <Play className="size-3.5" />
              ✨ 试运行模拟
            </button>
          </div>
        </div>

        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={(_, n) => setSelectedNodeId(n.id)}
          onPaneClick={() => setSelectedNodeId('')}
          deleteKeyCode={['Delete', 'Backspace']}
          fitView
          minZoom={0.25}
          maxZoom={1.6}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="#94a3b8" className="opacity-45" />
          <Controls showInteractive={false} />
          <MiniMap
            pannable
            zoomable
            nodeColor={(n) => NODE_META[(n.data as SopFlowNode['data']).type]?.color ?? '#64748b'}
          />
        </ReactFlow>

        {/* Floating Dify-style Run Drawer */}
        <AnimatePresence>
          {runOpen && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="ws-card absolute bottom-4 right-4 z-30 flex max-h-[75%] w-[410px] max-w-[calc(100%-2rem)] flex-col overflow-hidden shadow-2xl"
            >
              <div className="ws-border flex items-center justify-between border-b px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Sparkles className="size-4 text-emerald-500" />
                  <span>工作流实时试运行</span>
                </div>
                <button type="button" onClick={() => setRunOpen(false)} className="ws-muted p-1 hover:text-slate-900">
                  <X className="size-4" />
                </button>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 text-xs">
                <div>
                  <label className="ws-muted mb-1 block font-semibold">选择预设或输入模拟客户消息</label>
                  <div className="mb-2 flex flex-wrap gap-1">
                    {RUN_PRESETS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setTestInput(p)}
                        className={cn(
                          'rounded-full border px-2 py-0.5 text-[10px] transition cursor-pointer',
                          testInput === p
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                            : 'ws-border ws-muted hover:border-slate-400',
                        )}
                      >
                        {p.slice(0, 12)}…
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={testInput}
                    onChange={(e) => setTestInput(e.target.value)}
                    className="ws-input text-xs"
                  />
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      disabled={running || !testInput.trim()}
                      onClick={() => void runSimulation()}
                      className="ws-btn ws-btn-emerald flex-1 justify-center text-xs"
                    >
                      {running ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
                      {running ? '节点执行中…' : '开始试运行'}
                    </button>
                    <button type="button" onClick={resetRunVisuals} className="ws-btn text-xs">
                      重置
                    </button>
                  </div>
                </div>

                {/* Final Customer-Facing Preview */}
                {finalResult && (
                  <div className="rounded-2xl border border-emerald-300/70 bg-emerald-50/70 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                    <div className="mb-2 flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="size-3.5" />
                      最终活人感输出预览
                    </div>
                    <div className="space-y-1.5">
                      {finalResult.bubbles.map((b, i) => (
                        <div key={i} className="rounded-xl bg-white px-3 py-2 text-xs shadow-xs dark:bg-[#141928]">
                          {b}
                        </div>
                      ))}
                      {finalResult.stickerUrl && (
                        <div className="inline-flex items-center gap-2 rounded-xl bg-white p-2 shadow-xs dark:bg-[#141928]">
                          <img src={finalResult.stickerUrl} alt="表情包" className="size-16 rounded-lg" />
                          <span className="text-[11px] font-semibold text-rose-500">{finalResult.stickerLabel}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Execution Trace Logs */}
                {runLogs.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="ws-muted font-semibold">节点执行轨迹（{runLogs.length} 步）</div>
                    {runLogs.map((log, idx) => (
                      <details key={`${log.nodeId}-${idx}`} className="ws-card-2 p-2">
                        <summary className="flex cursor-pointer items-center justify-between gap-2 font-semibold">
                          <span className="flex items-center gap-1.5 truncate">
                            <span
                              className="size-2 rounded-full"
                              style={{ backgroundColor: NODE_META[log.type].color }}
                            />
                            {idx + 1}. {log.title}
                          </span>
                          <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                            {log.ms}ms
                          </span>
                        </summary>
                        <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-2 font-mono text-[10px] text-emerald-300">
                          {JSON.stringify(log.output, null, 2)}
                        </pre>
                      </details>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right Property Inspector */}
      <aside className="ws-border hidden h-full w-[320px] shrink-0 flex-col border-l bg-white lg:flex dark:bg-[#0e121f]">
        <div className="ws-border flex items-center justify-between border-b px-4 py-3">
          <span className="text-xs font-bold">
            {selectedNode ? `节点属性 · ${NODE_META[selectedNode.data.type].label}` : '工作流属性面板'}
          </span>
          {selectedNode && (
            <button
              type="button"
              onClick={deleteSelectedNode}
              title="删除此节点"
              className="ws-muted rounded p-1 hover:text-rose-500 cursor-pointer"
            >
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-xs">
          {selectedNode ? (
            <>
              <div className="space-y-2.5">
                <div>
                  <label className="ws-muted mb-1 block font-semibold">节点名称</label>
                  <input
                    value={selectedNode.data.title}
                    onChange={(e) => updateSelectedNode({ title: e.target.value })}
                    className="ws-input text-xs"
                  />
                </div>
                <div>
                  <label className="ws-muted mb-1 block font-semibold">说明</label>
                  <input
                    value={selectedNode.data.description ?? ''}
                    onChange={(e) => updateSelectedNode({ description: e.target.value })}
                    className="ws-input text-xs"
                  />
                </div>
              </div>

              <div className="ws-border border-t pt-3 space-y-3">
                {/* Schedule config */}
                {selectedNode.data.type === 'schedule' && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="ws-muted mb-1 block font-semibold">触发时间</label>
                        <input
                          type="time"
                          value={selectedNode.data.config.cron ?? '08:30'}
                          onChange={(e) => updateSelectedConfig({ cron: e.target.value })}
                          className="ws-input text-xs"
                        />
                      </div>
                      <div>
                        <label className="ws-muted mb-1 block font-semibold">重复频率</label>
                        <select
                          value={selectedNode.data.config.repeat ?? 'daily'}
                          onChange={(e) => updateSelectedConfig({ repeat: e.target.value })}
                          className="ws-input text-xs"
                        >
                          <option value="daily">每天</option>
                          <option value="weekly">每周</option>
                          <option value="once">单次</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="ws-muted mb-1 block font-semibold">定时推送模板</label>
                      <textarea
                        rows={3}
                        value={selectedNode.data.config.message ?? ''}
                        onChange={(e) => updateSelectedConfig({ message: e.target.value })}
                        className="ws-input text-xs"
                      />
                    </div>
                  </>
                )}

                {/* Vector recall config */}
                {selectedNode.data.type === 'vector_recall' && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="ws-muted mb-1 block font-semibold">召回 TopK</label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={selectedNode.data.config.topK ?? 3}
                          onChange={(e) => updateSelectedConfig({ topK: Number(e.target.value) || 3 })}
                          className="ws-input text-xs"
                        />
                      </div>
                      <div>
                        <label className="ws-muted mb-1 block font-semibold">
                          相似度阈值 ({selectedNode.data.config.threshold ?? 0.72})
                        </label>
                        <input
                          type="range"
                          min={0.5}
                          max={0.95}
                          step={0.01}
                          value={selectedNode.data.config.threshold ?? 0.72}
                          onChange={(e) => updateSelectedConfig({ threshold: Number(e.target.value) })}
                          className="mt-2 w-full accent-violet-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="ws-muted mb-1.5 block font-semibold">优先召回记忆维度</label>
                      <div className="flex flex-wrap gap-1.5">
                        {MEMORY_CATEGORIES.map((cat) => {
                          const list: string[] = Array.isArray(selectedNode.data.config.fields)
                            ? selectedNode.data.config.fields
                            : [];
                          const active = list.includes(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() =>
                                updateSelectedConfig({
                                  fields: active ? list.filter((x) => x !== cat) : [...list, cat],
                                })
                              }
                              className={cn(
                                'rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer',
                                active
                                  ? 'border-violet-500 bg-violet-50 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300'
                                  : 'ws-border ws-muted',
                              )}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                {/* Intent config */}
                {selectedNode.data.type === 'intent' && (
                  <div className="space-y-2">
                    <label className="ws-muted block font-semibold">识别意图列表</label>
                    <div className="flex flex-wrap gap-1">
                      {(selectedNode.data.config.intents ?? []).map((it: string) => (
                        <span
                          key={it}
                          className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300"
                        >
                          {it}
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedConfig({
                                intents: (selectedNode.data.config.intents as string[]).filter((x) => x !== it),
                              })
                            }
                          >
                            <X className="size-2.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        value={newIntentText}
                        onChange={(e) => setNewIntentText(e.target.value)}
                        placeholder="新增意图…"
                        className="ws-input py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newIntentText.trim()) return;
                          updateSelectedConfig({
                            intents: [...(selectedNode.data.config.intents ?? []), newIntentText.trim()],
                          });
                          setNewIntentText('');
                        }}
                        className="ws-btn px-2 py-1 text-xs"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Condition branches */}
                {selectedNode.data.type === 'condition' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="ws-muted font-semibold">条件分支（对应右侧连线端口）</label>
                      <button
                        type="button"
                        onClick={() => {
                          const list = Array.isArray(selectedNode.data.config.branches)
                            ? selectedNode.data.config.branches
                            : [];
                          const nextId = `elif${list.length}`;
                          updateSelectedConfig({
                            branches: [...list, { id: nextId, label: '新分支', expr: 'intent == ""' }],
                          });
                        }}
                        className="ws-btn px-2 py-0.5 text-[10px]"
                      >
                        <Plus className="size-3" />
                        分支
                      </button>
                    </div>
                    {(selectedNode.data.config.branches ?? []).map(
                      (b: { id: string; label: string; expr: string }, idx: number) => (
                        <div key={b.id} className="ws-card-2 space-y-1.5 p-2">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] font-bold uppercase text-indigo-500">{b.id}</span>
                            {b.id !== 'if' && b.id !== 'else' && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = (selectedNode.data.config.branches as typeof b[]).filter(
                                    (x) => x.id !== b.id,
                                  );
                                  updateSelectedConfig({ branches: next });
                                  setEdges((eds) =>
                                    eds.filter((e) => !(e.source === selectedNode.id && e.sourceHandle === b.id)),
                                  );
                                }}
                                className="ws-muted hover:text-rose-500"
                              >
                                <X className="size-3" />
                              </button>
                            )}
                          </div>
                          <input
                            value={b.label}
                            onChange={(e) => {
                              const next = [...selectedNode.data.config.branches];
                              next[idx] = { ...b, label: e.target.value };
                              updateSelectedConfig({ branches: next });
                            }}
                            placeholder="分支显示名"
                            className="ws-input py-1 text-xs"
                          />
                          <input
                            value={b.expr}
                            onChange={(e) => {
                              const next = [...selectedNode.data.config.branches];
                              next[idx] = { ...b, expr: e.target.value };
                              updateSelectedConfig({ branches: next });
                            }}
                            placeholder="条件表达式"
                            className="ws-input py-1 font-mono text-[11px]"
                          />
                        </div>
                      ),
                    )}
                  </div>
                )}

                {/* LLM config */}
                {selectedNode.data.type === 'llm' && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="ws-muted mb-1 block font-semibold">模型</label>
                        <select
                          value={selectedNode.data.config.model ?? 'qwen-plus'}
                          onChange={(e) => updateSelectedConfig({ model: e.target.value })}
                          className="ws-input text-xs"
                        >
                          {['qwen-plus', 'qwen-max', 'gpt-4.1-mini', 'deepseek-chat'].map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="ws-muted mb-1 block font-semibold">
                          温度 ({selectedNode.data.config.temperature ?? 0.7})
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={1.2}
                          step={0.1}
                          value={selectedNode.data.config.temperature ?? 0.7}
                          onChange={(e) => updateSelectedConfig({ temperature: Number(e.target.value) })}
                          className="mt-2 w-full accent-emerald-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="ws-muted mb-1 block font-semibold">角色指令 Prompt</label>
                      <textarea
                        rows={5}
                        value={selectedNode.data.config.rolePrompt ?? ''}
                        onChange={(e) => updateSelectedConfig({ rolePrompt: e.target.value })}
                        className="ws-input text-xs leading-5"
                      />
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {LLM_VARS.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() =>
                              updateSelectedConfig({
                                rolePrompt: `${selectedNode.data.config.rolePrompt ?? ''} ${v}`,
                              })
                            }
                            className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 hover:bg-emerald-500/20 cursor-pointer dark:text-emerald-300"
                          >
                            +{v}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* Retention config */}
                {selectedNode.data.type === 'retention' && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="ws-muted mb-1 block font-semibold">固定挽留轮数</label>
                        <input
                          type="number"
                          min={1}
                          max={5}
                          value={selectedNode.data.config.attempts ?? 3}
                          onChange={(e) => updateSelectedConfig({ attempts: Number(e.target.value) || 1 })}
                          className="ws-input text-xs"
                        />
                      </div>
                      <div>
                        <label className="ws-muted mb-1 block font-semibold">附带福利 / 券</label>
                        <input
                          value={selectedNode.data.config.coupon ?? ''}
                          onChange={(e) => updateSelectedConfig({ coupon: e.target.value })}
                          className="ws-input text-xs"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="ws-muted block font-semibold">分轮固定挽留话术</label>
                      {(selectedNode.data.config.scripts ?? []).map((sc: string, idx: number) => (
                        <div key={idx} className="space-y-1">
                          <div className="ws-muted text-[10px] font-bold">第 {idx + 1} 轮挽留</div>
                          <textarea
                            rows={2}
                            value={sc}
                            onChange={(e) => {
                              const next = [...selectedNode.data.config.scripts];
                              next[idx] = e.target.value;
                              updateSelectedConfig({ scripts: next });
                            }}
                            className="ws-input text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {/* Sticker config synced live with Module 2! */}
                {selectedNode.data.type === 'sticker' && (
                  <>
                    <div>
                      <label className="ws-muted mb-1 block font-semibold">绑定情绪分类（实时同步表情包库）</label>
                      <select
                        value={selectedNode.data.config.emotionId ?? emotions[0]?.id ?? ''}
                        onChange={(e) => updateSelectedConfig({ emotionId: e.target.value })}
                        className="ws-input text-xs"
                      >
                        {emotions.map((emo) => (
                          <option key={emo.id} value={emo.id}>
                            {emo.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between">
                        <span className="ws-muted font-semibold">发送概率</span>
                        <span className="font-mono font-bold text-pink-600">
                          {selectedNode.data.config.probability ?? 80}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={selectedNode.data.config.probability ?? 80}
                        onChange={(e) => updateSelectedConfig({ probability: Number(e.target.value) })}
                        className="w-full accent-pink-500"
                      />
                    </div>
                    <div>
                      <div className="ws-muted mb-1.5 text-[11px] font-semibold">该情绪可用表情包预览</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {stickers
                          .filter((s) => s.categoryId === selectedNode.data.config.emotionId && s.enabled)
                          .slice(0, 6)
                          .map((s) => (
                            <img
                              key={s.id}
                              src={s.imageUrl}
                              alt={s.label}
                              className="size-16 rounded-lg border border-slate-200 object-contain p-1 dark:border-white/10"
                            />
                          ))}
                      </div>
                    </div>
                  </>
                )}

                {/* Memory write config */}
                {selectedNode.data.type === 'memory_write' && (
                  <>
                    <div>
                      <label className="ws-muted mb-1.5 block font-semibold">写入向量记忆字段</label>
                      <div className="flex flex-wrap gap-1.5">
                        {MEMORY_CATEGORIES.map((cat) => {
                          const list: string[] = Array.isArray(selectedNode.data.config.fields)
                            ? selectedNode.data.config.fields
                            : [];
                          const active = list.includes(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() =>
                                updateSelectedConfig({
                                  fields: active ? list.filter((x) => x !== cat) : [...list, cat],
                                })
                              }
                              className={cn(
                                'rounded-lg border px-2 py-1 text-[11px] font-medium cursor-pointer',
                                active
                                  ? 'border-teal-500 bg-teal-50 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300'
                                  : 'ws-border ws-muted',
                              )}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="ws-muted block font-semibold">自动追加标签</label>
                      <div className="flex flex-wrap gap-1">
                        {(selectedNode.data.config.tags ?? []).map((t: string) => (
                          <span
                            key={t}
                            className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:text-teal-300"
                          >
                            #{t}
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedConfig({
                                  tags: (selectedNode.data.config.tags as string[]).filter((x) => x !== t),
                                })
                              }
                            >
                              <X className="size-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          value={newTagText}
                          onChange={(e) => setNewTagText(e.target.value)}
                          placeholder="新增自动标签…"
                          className="ws-input py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newTagText.trim()) return;
                            updateSelectedConfig({
                              tags: [...(selectedNode.data.config.tags ?? []), newTagText.trim()],
                            });
                            setNewTagText('');
                          }}
                          className="ws-btn px-2 py-1 text-xs"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {/* Handoff config */}
                {selectedNode.data.type === 'handoff' && (
                  <>
                    <div>
                      <label className="ws-muted mb-1 block font-semibold">交接对象</label>
                      <input
                        value={selectedNode.data.config.target ?? '销售主管'}
                        onChange={(e) => updateSelectedConfig({ target: e.target.value })}
                        className="ws-input text-xs"
                      />
                    </div>
                    <div>
                      <label className="ws-muted mb-1 block font-semibold">触发规则</label>
                      <textarea
                        rows={2}
                        value={selectedNode.data.config.rule ?? ''}
                        onChange={(e) => updateSelectedConfig({ rule: e.target.value })}
                        className="ws-input text-xs"
                      />
                    </div>
                  </>
                )}

                {/* Followup config */}
                {selectedNode.data.type === 'followup' && (
                  <>
                    <div>
                      <label className="ws-muted mb-1 block font-semibold">跟进时机</label>
                      <input
                        value={selectedNode.data.config.delay ?? '次日 09:00'}
                        onChange={(e) => updateSelectedConfig({ delay: e.target.value })}
                        className="ws-input text-xs"
                      />
                    </div>
                    <div>
                      <label className="ws-muted mb-1 block font-semibold">跟进话术</label>
                      <textarea
                        rows={3}
                        value={selectedNode.data.config.message ?? ''}
                        onChange={(e) => updateSelectedConfig({ message: e.target.value })}
                        className="ws-input text-xs"
                      />
                    </div>
                  </>
                )}

                {/* Start / End */}
                {selectedNode.data.type === 'start' && (
                  <div>
                    <label className="ws-muted mb-1 block font-semibold">适用渠道</label>
                    <input
                      value={selectedNode.data.config.channel ?? '全部渠道'}
                      onChange={(e) => updateSelectedConfig({ channel: e.target.value })}
                      className="ws-input text-xs"
                    />
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="ws-card-2 p-3.5">
                <div className="font-bold">{workflow.name}</div>
                <p className="ws-muted mt-1 leading-5">{workflow.description}</p>
                <div className="ws-muted mt-3 flex items-center justify-between font-mono text-[11px]">
                  <span>节点数：{nodes.length}</span>
                  <span>连线数：{edges.length}</span>
                </div>
              </div>
              <p className="ws-muted text-center text-xs">
                点击画布上任意节点查看和编辑配置，或点击右上角「✨ 试运行模拟」动态观看节点执行路径。
              </p>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

export function DifyWorkflowCanvas(props: DifyWorkflowCanvasProps) {
  return (
    <ReactFlowProvider>
      <CanvasInner key={props.workflow.id} {...props} />
    </ReactFlowProvider>
  );
}
