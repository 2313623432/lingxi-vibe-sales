import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BadgeDollarSign,
  BrainCircuit,
  MessageSquareText,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  RotateCcw,
  SmilePlus,
  Sparkles,
  Sun,
  Users,
  Workflow,
  ArrowUpRight,
} from 'lucide-react';
import { useAppStore } from '@/store/AppStoreContext';
import { QrCodeLoginModal } from '@/components/channels/QrCodeLoginModal';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  {
    to: '/app/scrm',
    label: 'SCRM 消息聚合',
    short: 'SCRM',
    icon: MessageSquareText,
    color: 'text-emerald-600 dark:text-emerald-400',
    badgeType: 'unread' as const,
  },
  {
    to: '/app/leads',
    label: '客户线索档案',
    short: '线索',
    icon: Users,
    color: 'text-sky-600 dark:text-sky-400',
    badgeType: 'leads' as const,
  },
  {
    to: '/app/vibe-sop',
    label: 'Vibe SOP 工作流',
    short: 'SOP',
    icon: Workflow,
    color: 'text-indigo-600 dark:text-indigo-400',
    badgeType: 'ai' as const,
  },
  {
    to: '/app/channels',
    label: '扫码接入与表情包',
    short: '渠道',
    icon: SmilePlus,
    color: 'text-rose-600 dark:text-rose-400',
    badgeType: 'accounts' as const,
  },
  {
    to: '/app/sales',
    label: '销售总览与产品库',
    short: '总览',
    icon: BadgeDollarSign,
    color: 'text-amber-600 dark:text-amber-400',
    badgeType: 'none' as const,
  },
];

export default function WorkspaceLayout() {
  const { theme, setTheme, totalUnread, onlineAccounts, activeSop, memories, conversations, resetDemoData } = useAppStore();
  const [collapsed, setCollapsed] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const location = useLocation();

  const currentNav = NAV_ITEMS.find((n) => location.pathname.startsWith(n.to)) ?? NAV_ITEMS[0];

  return (
    <div className="ws-root flex h-screen w-screen overflow-hidden">
      {/* Collapsible Sidebar */}
      <aside
        className={cn(
          'ws-border flex h-full shrink-0 flex-col border-r bg-white transition-[width] duration-200 dark:bg-[#0d101b]',
          collapsed ? 'w-[68px]' : 'w-[248px]',
        )}
      >
        {/* Brand Header */}
        <div className="ws-border flex h-14 items-center gap-2.5 border-b px-3.5">
          <Link
            to="/"
            title="返回产品介绍页"
            className="flex min-w-0 items-center gap-2.5 transition opacity-95 hover:opacity-100"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border-2 border-slate-950 bg-white text-[11px] font-black tracking-tight text-slate-950 shadow-xs dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-300">
              灵犀
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-sm font-bold leading-tight">灵犀 AI 销售</div>
                <div className="ws-muted truncate font-mono text-[10px] tracking-wider">
                  LINGXI VIBE OS v2.5
                </div>
              </div>
            )}
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          <div>
            {!collapsed && (
              <div className="ws-muted mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider">
                核心工作台
              </div>
            )}
            <div className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-sm font-medium transition',
                        isActive
                          ? 'bg-slate-900 text-white shadow-xs dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-500/30'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white',
                        collapsed && 'justify-center px-0',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={cn(
                            'size-4.5 shrink-0',
                            isActive ? 'text-emerald-400 dark:text-emerald-300' : item.color,
                          )}
                        />
                        {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                        {!collapsed && item.badgeType === 'unread' && totalUnread > 0 && (
                          <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                            {totalUnread}
                          </span>
                        )}
                        {!collapsed && item.badgeType === 'leads' && (
                          <span className="rounded-full bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                            {conversations.length}
                          </span>
                        )}
                        {!collapsed && item.badgeType === 'ai' && (
                          <span className="rounded-md bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-500 dark:text-indigo-300">
                            Dify
                          </span>
                        )}
                        {!collapsed && item.badgeType === 'accounts' && (
                          <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            {onlineAccounts} 在线
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>

          <div>
            {!collapsed && (
              <div className="ws-muted mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider">
                快捷入口
              </div>
            )}
            <Link
              to="/"
              title={collapsed ? '返回炫酷介绍页' : undefined}
              className={cn(
                'flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white',
                collapsed && 'justify-center px-0',
              )}
            >
              <Sparkles className="size-4 shrink-0 text-emerald-500" />
              {!collapsed && (
                <>
                  <span className="flex-1 truncate">返回炫酷介绍页</span>
                  <ArrowUpRight className="size-3.5 opacity-60" />
                </>
              )}
            </Link>
          </div>
        </nav>

        {/* Bottom Vector DB Status + Controls */}
        <div className="ws-border space-y-2 border-t p-2.5">
          {!collapsed && (
            <div className="ws-card-2 p-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                </span>
                <BrainCircuit className="size-3.5 text-emerald-500" />
                <span>向量记忆库在线</span>
              </div>
              <div className="ws-muted mt-1 flex items-center justify-between font-mono text-[10px]">
                <span>bge-m3-sales</span>
                <span>{memories.length} 条记忆向量</span>
              </div>
            </div>
          )}

          <div className={cn('flex items-center gap-1.5', collapsed && 'flex-col')}>
            <button
              type="button"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              title={theme === 'light' ? '切换深色模式' : '切换浅色模式'}
              className="ws-btn flex-1 justify-center px-2 py-1.5 text-xs"
            >
              {theme === 'light' ? <Moon className="size-3.5" /> : <Sun className="size-3.5 text-amber-400" />}
              {!collapsed && <span>{theme === 'light' ? '深色' : '浅色'}</span>}
            </button>
            <button
              type="button"
              onClick={resetDemoData}
              title="重置模拟数据"
              className="ws-btn flex-1 justify-center px-2 py-1.5 text-xs"
            >
              <RotateCcw className="size-3.5" />
              {!collapsed && <span>重置</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Breadcrumb Header */}
        <header className="ws-border flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-white/90 px-4 backdrop-blur-md dark:bg-[#0f1320]/90">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="ws-muted rounded-lg p-1.5 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white"
              title={collapsed ? '展开侧边栏' : '收起侧边栏'}
            >
              {collapsed ? <PanelLeftOpen className="size-4.5" /> : <PanelLeftClose className="size-4.5" />}
            </button>
            <div className="h-4 w-px bg-slate-200 dark:bg-white/10" />
            <div className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="ws-muted hidden sm:inline">灵犀工作台</span>
              <span className="ws-muted hidden sm:inline">/</span>
              <span className="truncate font-semibold">{currentNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeSop && (
              <Link
                to="/app/vibe-sop"
                className="hidden items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 lg:inline-flex dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
              >
                <Workflow className="size-3.5" />
                <span className="max-w-[200px] truncate">生效 SOP：{activeSop.name}</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="ws-btn ws-btn-emerald text-xs"
            >
              <QrCode className="size-3.5" />
              <span className="hidden sm:inline">扫码接入账号</span>
            </button>
            <Link to="/" className="ws-btn hidden text-xs md:inline-flex">
              <Sparkles className="size-3.5 text-emerald-500" />
              介绍页
            </Link>
          </div>
        </header>

        {/* Active Page */}
        <main className="min-h-0 min-w-0 flex-1 overflow-hidden">
          <Outlet />
        </main>
      </div>

      <QrCodeLoginModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
}
