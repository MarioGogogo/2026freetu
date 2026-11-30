"use client";
import { SessionProvider, signOut, useSession } from "next-auth/react";
import Table from "@/components/Table";
import ThemeToggle from "@/components/ThemeToggle";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { ToastContainer, toast } from "react-toastify";
import Link from "next/link";

const PAGE_SIZE = 10;

// 审核过滤：key 与 /api/admin/list、/api/admin/log 的 filter 参数一致
const RATING_FILTERS = [
  { key: "all", label: "全部" },
  { key: "pending", label: "待审核" },
  { key: "approved", label: "已过审" },
  { key: "blocked", label: "已限制访问" },
];

const INITIAL_STATS = {
  totalImages: 0,
  totalViews: 0,
  pendingReview: 0,
  approved: 0,
  blocked: 0,
  todayViews: 0,
  yesterdayViews: 0,
  totalLogs: 0,
};

const formatNumber = (n) => Number(n || 0).toLocaleString("en-US");

// 分页数字列表：最多展示 7 个，超出时用省略号折叠
function getPageNumbers(current, totalPages) {
  if (totalPages <= 0) return [];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  if (start > 2) pages.push("…");
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < totalPages - 1) pages.push("…");
  pages.push(totalPages);
  return pages;
}

/* ---------- 图标 ---------- */
const Icon = ({ d, className = "w-4 h-4", filled = false }) =>
  filled ? (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d={d} />
    </svg>
  ) : (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={d} />
    </svg>
  );

const PATHS = {
  cloud:
    "M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM19 18H6c-2.21 0-4-1.79-4-4 0-2.05 1.53-3.76 3.56-3.97l1.07-.11.5-.95C8.08 7.14 9.94 6 12 6c2.62 0 4.88 1.86 5.39 4.43l.3 1.5 1.53.11c1.56.1 2.78 1.41 2.78 2.96 0 1.65-1.35 3-3 3z",
  search: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
  home: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  bell: "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9",
  logout:
    "M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1",
  grid: "M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z",
  doc: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  check: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
  lock: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z",
  refresh:
    "M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15",
  image:
    "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z",
  trending: "M13 7h8m0 0v8m0-8l-8 8-4-4-6 6",
  eye: "M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z",
  shield:
    "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
  info: "M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  chevronRight: "M9 5l7 7-7 7",
  chevronLeft: "M15 19l-7-7 7-7",
};

/* ---------- 统计卡片 ---------- */
function StatCard({ label, icon, iconClass, value, valueClass = "text-slate-900 dark:text-white", suffix, badge, footLeft, footRight, footRightClass = "text-slate-700 dark:text-slate-300" }) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-subtle hover:border-indigo-200 dark:hover:border-indigo-500/40 hover:shadow-card transition-all">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
        <span className={`p-1.5 rounded-lg ${iconClass}`}>
          <Icon d={icon} />
        </span>
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className={`text-2xl font-bold tracking-tight font-mono ${valueClass}`}>{value}</span>
        {badge}
        {suffix && <span className="text-xs text-slate-500 dark:text-slate-400 font-sans">{suffix}</span>}
      </div>
      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span>{footLeft}</span>
        <span className={`font-medium ${footRightClass}`}>{footRight}</span>
      </div>
    </div>
  );
}

/* ---------- 分段标签按钮 ---------- */
function TabButton({ active, onClick, icon, children, className = "" }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-all ${
        active
          ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-tab"
          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
      } ${className}`}
    >
      {icon && <Icon d={icon} className={`w-3.5 h-3.5 ${active ? "text-indigo-600 dark:text-indigo-400" : ""}`} />}
      <span>{children}</span>
    </button>
  );
}

function AdminDashboard() {
  const { data: session } = useSession();

  const [listData, setListData] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [inputPage, setInputPage] = useState("1");
  const [view, setView] = useState("list"); // 'list' | 'log'
  const [searchQuery, setSearchQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [ratingFilter, setRatingFilter] = useState("all"); // all | pending | approved | blocked
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(INITIAL_STATS);

  const globalSearchRef = useRef(null);

  /* ---------- 数据获取 ---------- */
  const getListdata = useCallback(async (page, activeView, queryText, filter) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/${activeView}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          page: page - 1,
          query: queryText,
          filter,
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errorText}`);
      }

      const res_data = await res.json();
      if (!res_data?.success) {
        toast.error(res_data.message || "加载数据失败");
        return;
      }
      const total = Number(res_data.total || 0);
      setListData(res_data.data || []);
      setTotalCount(total);
      setTotalPages(Math.ceil(total / PAGE_SIZE));
    } catch (error) {
      console.error("API Error:", error);
      toast.error(`请求失败: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  const getStats = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/stats", {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      const res_data = await res.json();
      if (res_data?.success && res_data.data) {
        setStats({ ...INITIAL_STATS, ...res_data.data });
      }
    } catch (error) {
      console.error("Stats Error:", error);
    }
  }, []);

  /* ---------- 分页 ---------- */
  const goToPage = useCallback((page) => {
    setCurrentPage(page);
    setInputPage(String(page));
  }, []);

  useEffect(() => {
    getListdata(currentPage, view, appliedQuery, ratingFilter);
  }, [currentPage, view, appliedQuery, ratingFilter, getListdata]);

  useEffect(() => {
    getStats();
  }, [getStats]);

  // 删除后若当前页已超出总页数，自动回退到最后一页
  useEffect(() => {
    if (!loading && totalCount > 0 && totalPages > 0 && currentPage > totalPages) {
      goToPage(totalPages);
    }
  }, [totalCount, totalPages, currentPage, loading, goToPage]);

  // Ctrl / Cmd + K 聚焦全局搜索
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const el = globalSearchRef.current;
        if (el) {
          el.focus();
          el.select();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  /* ---------- 交互处理 ---------- */
  const handleViewChange = (nextView) => {
    if (nextView === view) return;
    setView(nextView);
    goToPage(1);
  };

  const handleFilterChange = (nextFilter) => {
    if (nextFilter === ratingFilter) return;
    setRatingFilter(nextFilter);
    goToPage(1);
  };

  const applySearch = (raw) => {
    const trimmed = raw.trim();
    if (trimmed === appliedQuery) {
      getListdata(currentPage, view, trimmed, ratingFilter);
      return;
    }
    setSearchQuery(trimmed);
    setAppliedQuery(trimmed);
    goToPage(1);
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    applySearch(searchQuery);
  };

  const handleRefresh = () => {
    getListdata(currentPage, view, appliedQuery, ratingFilter);
    getStats();
  };

  const handleJumpPage = (event) => {
    event.preventDefault();
    const page = parseInt(inputPage, 10);
    if (!isNaN(page) && page >= 1 && page <= totalPages) {
      goToPage(page);
    } else {
      toast.error(totalPages > 0 ? `请输入 1 到 ${totalPages} 之间的页码` : "暂无可跳转的页码");
    }
  };

  // 「内容审核」Tab / 通知铃铛：切换到媒体列表并套用「待审核」过滤
  const goToPendingReview = () => {
    setView("list");
    setRatingFilter("pending");
    goToPage(1);
    if (stats.pendingReview === 0) toast.info("当前没有待审核的图片");
  };

  const handleHotlinkTab = () => {
    toast.info("防盗链规则需在 Cloudflare 控制台（WAF / Referer 校验）中配置");
  };

  /* ---------- 派生数据 ---------- */
  const filterCounts = useMemo(
    () => ({
      all: stats.totalImages,
      pending: stats.pendingReview,
      approved: stats.approved,
      blocked: stats.blocked,
    }),
    [stats]
  );

  const pageNumbers = useMemo(() => getPageNumbers(currentPage, totalPages), [currentPage, totalPages]);

  const rangeStart = totalCount === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, totalCount);

  // 今日访问相对昨日的涨跌幅；昨日为 0 时无法计算
  const trend = useMemo(() => {
    const t = Number(stats.todayViews || 0);
    const y = Number(stats.yesterdayViews || 0);
    if (y === 0) return null;
    return Math.round(((t - y) / y) * 1000) / 10;
  }, [stats]);

  const userName = session?.user?.name || "Admin";
  const initials = useMemo(() => (userName.trim().slice(0, 2) || "AD").toUpperCase(), [userName]);

  const hasActiveFilter = ratingFilter !== "all" || appliedQuery !== "";

  /* ---------- 渲染 ---------- */
  return (
    <div className="min-h-screen flex flex-col text-slate-800 dark:text-slate-100 antialiased selection:bg-indigo-500 selection:text-white bg-[#F8FAFC] dark:bg-slate-950">
      {/* ===== 顶部导航栏 ===== */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md transition-colors">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* 品牌与存储上下文 */}
          <div className="flex items-center gap-4 min-w-0">
            <Link href="/" className="flex items-center gap-3 group focus:outline-none">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-blue-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-transform duration-200 flex-shrink-0">
                <Icon d={PATHS.cloud} className="w-5 h-5" filled />
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-white tracking-tight text-base truncate">图床</span>
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-700/10 tracking-wider dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-400/20">
                    ADMIN
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-normal hidden sm:block">图片托管 · 访问日志 · 内容审核</p>
              </div>
            </Link>
            <div className="hidden md:block h-5 w-px bg-slate-200 dark:bg-slate-700" />
            <div
              className="hidden md:flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200/90 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-50/50 dark:bg-slate-800/50"
              title="当前上传通道"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>存储节点 · Telegraph / Telegram</span>
            </div>
          </div>

          {/* 中部全局搜索 */}
          <div className="hidden lg:flex items-center flex-1 max-w-md mx-6">
            <form onSubmit={handleSearchSubmit} className="relative w-full" role="search">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Icon d={PATHS.search} />
              </div>
              <input
                ref={globalSearchRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="按文件 URL、IP 或来源关键词全局搜索... (Ctrl + K)"
                type="text"
                className="w-full pl-9 pr-14 py-1.5 bg-slate-100/70 dark:bg-slate-800/70 border border-transparent rounded-lg text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
              />
              <kbd className="absolute right-2 top-1.5 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded shadow-sm pointer-events-none">
                ⌘K
              </kbd>
            </form>
          </div>

          {/* 右侧操作区 */}
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <Link
              href="/"
              title="返回用户前台"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Icon d={PATHS.home} className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span className="hidden sm:inline">返回主页</span>
            </Link>
            <ThemeToggle variant="ghost" />
            <button
              type="button"
              onClick={goToPendingReview}
              title="待审核提醒"
              aria-label={stats.pendingReview > 0 ? `${stats.pendingReview} 张图片待审核` : "暂无待审核图片"}
              className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Icon d={PATHS.bell} />
              {stats.pendingReview > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white dark:ring-slate-950" />
              )}
            </button>
            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full">
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 text-white flex items-center justify-center font-bold text-xs shadow-inner">
                  {initials}
                </div>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200 hidden sm:inline max-w-[96px] truncate" title={userName}>
                  {userName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/" })}
                title="退出管理账号"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300 transition-colors ml-1"
              >
                <Icon d={PATHS.logout} className="w-3.5 h-3.5" />
                <span className="hidden md:inline">登出</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ===== 主体内容 ===== */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6" data-purpose="main-dashboard-body">
        {/* 快捷统计概览 */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="快捷统计">
          <StatCard
            label="媒体库总文件数"
            icon={PATHS.image}
            iconClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300"
            value={formatNumber(stats.totalImages)}
            suffix="张媒体"
            footLeft={`已限制访问 ${formatNumber(stats.blocked)} 张`}
            footRight="服务正常"
            footRightClass="text-emerald-600 dark:text-emerald-400"
          />
          <StatCard
            label="今日访问请求"
            icon={PATHS.trending}
            iconClass="bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300"
            value={formatNumber(stats.todayViews)}
            suffix="次请求"
            badge={
              trend !== null && trend !== 0 ? (
                <span
                  className={`inline-flex items-center text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                    trend > 0
                      ? "text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-500/10"
                      : "text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-500/10"
                  }`}
                >
                  {trend > 0 ? "+" : ""}
                  {trend}%
                </span>
              ) : null
            }
            footLeft={`昨日 ${formatNumber(stats.yesterdayViews)} 次`}
            footRight="实时统计"
          />
          <StatCard
            label="累计访问请求量 (PV)"
            icon={PATHS.eye}
            iconClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300"
            value={formatNumber(stats.totalViews)}
            suffix="次请求"
            footLeft={`访问日志 ${formatNumber(stats.totalLogs)} 条`}
            footRight="持续记录中"
          />
          <StatCard
            label="安全合规与审核状态"
            icon={PATHS.shield}
            iconClass="bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300"
            value={formatNumber(stats.pendingReview)}
            valueClass="text-amber-600 dark:text-amber-400"
            suffix="张待人工核验"
            footLeft="审核 API 自动判定"
            footRight={`已屏蔽 ${formatNumber(stats.blocked)} 张`}
            footRightClass="text-rose-600 dark:text-rose-400"
          />
        </section>

        {/* 主控制台卡片 */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-card overflow-hidden">
          {/* 子标题栏：分段导航 + 主操作 */}
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <nav aria-label="Tabs" className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 border border-slate-300/40 dark:border-slate-700 text-xs font-medium max-w-full overflow-x-auto">
              <TabButton active={view === "list"} onClick={() => handleViewChange("list")} icon={PATHS.grid}>
                媒体列表
                <span className="ml-1 px-1.5 py-px rounded-full text-[10px] font-semibold bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300 font-mono">
                  {formatNumber(stats.totalImages)}
                </span>
              </TabButton>
              <TabButton active={view === "log"} onClick={() => handleViewChange("log")} icon={PATHS.doc}>
                访问日志
              </TabButton>
              <TabButton active={view === "list" && ratingFilter === "pending"} onClick={goToPendingReview} icon={PATHS.check}>
                内容审核
                {stats.pendingReview > 0 && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />}
              </TabButton>
              <TabButton onClick={handleHotlinkTab} icon={PATHS.lock} className="hidden lg:inline-flex">
                防盗链配置
              </TabButton>
            </nav>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={loading}
                title="刷新列表与统计数据"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-300 dark:hover:border-slate-600 shadow-sm transition-colors disabled:opacity-50"
              >
                <Icon d={PATHS.refresh} className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 ${loading ? "animate-spin" : ""}`} />
                <span>刷新</span>
              </button>
            </div>
          </div>

          {/* 过滤、搜索与批量操作工具栏 */}
          <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* 左侧：审核过滤徽章 */}
            <div className="flex items-center flex-wrap gap-2 text-xs">
              <span className="text-slate-400 font-medium text-[11px] mr-1">审核过滤:</span>
              {RATING_FILTERS.map((f) => {
                const activeFilter = ratingFilter === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => handleFilterChange(f.key)}
                    aria-pressed={activeFilter}
                    className={`px-2.5 py-1 rounded-md font-medium border transition-colors ${
                      activeFilter
                        ? "bg-indigo-50 text-indigo-700 border-indigo-200/60 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/30"
                        : "bg-slate-50 text-slate-600 hover:bg-slate-100 border-slate-200/80 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700 dark:border-slate-700"
                    }`}
                  >
                    {f.label} ({formatNumber(filterCounts[f.key])})
                  </button>
                );
              })}
            </div>

            {/* 右侧：搜索与刷新表格 */}
            <div className="flex items-center gap-2 w-full md:w-auto">
              <form onSubmit={handleSearchSubmit} className="relative flex-1 md:w-80" role="search">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Icon d={PATHS.search} />
                </div>
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="按文件 URL / IP / 来源关键词搜索..."
                  type="text"
                  className="w-full pl-9 pr-24 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 shadow-sm transition-all"
                />
                <button
                  type="submit"
                  className="absolute right-1 top-1 bottom-1 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-medium transition-colors"
                >
                  搜索
                </button>
              </form>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={loading}
                title="刷新表格数据"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 hover:bg-slate-50 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
              >
                <Icon d={PATHS.refresh} className={loading ? "animate-spin" : ""} />
              </button>
            </div>
          </div>

          {/* 数据表格 */}
          <Table
            data={listData}
            loading={loading}
            view={view}
            onDeleted={getStats}
            onRatingChanged={getStats}
          />

          {/* 分页页脚 */}
          <div className="px-4 sm:px-6 py-4 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4" data-purpose="pagination-bar">
            {/* 摘要 */}
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap justify-center">
              <span>
                共 <strong className="font-semibold text-slate-900 dark:text-white font-mono">{formatNumber(totalCount)}</strong> 条记录
              </span>
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span>
                显示第 <span className="font-mono">{formatNumber(rangeStart)}</span> 至{" "}
                <span className="font-mono">{formatNumber(rangeEnd)}</span> 条
              </span>
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span>每页 {PAGE_SIZE} 条</span>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setRatingFilter("all");
                    setSearchQuery("");
                    setAppliedQuery("");
                    goToPage(1);
                  }}
                  className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  清除筛选
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>

            {/* 导航控件 */}
            <div className="flex items-center gap-2 flex-wrap justify-center">
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage <= 1 || loading}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-300 dark:hover:border-slate-600 shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white dark:disabled:hover:bg-slate-800"
              >
                <Icon d={PATHS.chevronLeft} className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>上一页</span>
              </button>

              {/* 数字页码（移动端隐藏，改为显示当前页） */}
              <div className="hidden md:flex items-center gap-1 text-xs">
                {pageNumbers.map((p, idx) =>
                  p === "…" ? (
                    <span key={`ellipsis-${idx}`} className="w-8 h-8 flex items-center justify-center text-slate-400 dark:text-slate-500">
                      …
                    </span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      aria-current={p === currentPage ? "page" : undefined}
                      onClick={() => goToPage(p)}
                      disabled={loading}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono transition-colors ${
                        p === currentPage
                          ? "font-semibold bg-indigo-600 text-white shadow-sm"
                          : "font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}
              </div>
              <span className="md:hidden text-xs font-medium text-slate-600 dark:text-slate-300 px-1 tabular-nums">
                第 <strong className="text-slate-900 dark:text-white">{totalPages > 0 ? currentPage : 0}</strong> / {totalPages} 页
              </span>

              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage >= totalPages || loading}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-300 dark:hover:border-slate-600 shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white dark:disabled:hover:bg-slate-800"
              >
                <span>下一页</span>
                <Icon d={PATHS.chevronRight} className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              </button>

              <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />

              {/* 快速跳转 */}
              <form onSubmit={handleJumpPage} className="flex items-center gap-1.5">
                <span className="text-xs text-slate-500 dark:text-slate-400">跳转至</span>
                <input
                  type="number"
                  min={1}
                  max={Math.max(totalPages, 1)}
                  value={inputPage}
                  onChange={(e) => setInputPage(e.target.value)}
                  aria-label="跳转页码"
                  className="w-12 h-8 text-center text-xs font-mono font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  placeholder="页码"
                />
                <span className="text-xs text-slate-500 dark:text-slate-400">页</span>
                <button
                  type="submit"
                  disabled={totalPages === 0 || loading}
                  className="px-2.5 h-8 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-400/30 rounded-lg text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  确定
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* 安全提示条 */}
        <div
          className="rounded-xl border border-indigo-100 dark:border-indigo-500/20 bg-indigo-50/50 dark:bg-indigo-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300"
          data-purpose="storage-compliance-banner"
        >
          <div className="flex items-start sm:items-center gap-3">
            <span className="p-2 rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300 flex-shrink-0">
              <Icon d={PATHS.info} />
            </span>
            <div>
              <span className="font-semibold text-slate-900 dark:text-white">内容审核与访问限制 (Content Moderation) 已启用：</span>
              <span className="text-slate-500 dark:text-slate-400">
                rating = 3 的图片将被重定向至占位图且不进入边缘缓存，确保屏蔽持续生效；也可通过「限制访问」开关手动屏蔽任意文件。
              </span>
            </div>
          </div>
          <a
            className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-300 dark:hover:text-indigo-200 whitespace-nowrap self-end sm:self-center"
            href="https://github.com/x-dr/telegraph-Image"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>配置审核 API</span>
            <Icon d={PATHS.chevronRight} className="w-3.5 h-3.5" />
          </a>
        </div>
      </main>

      <ToastContainer position="top-center" autoClose={2500} />
    </div>
  );
}

// useSession 需要在 <SessionProvider> 内使用；仅在管理后台局部包裹，不影响其他页面
export default function Admin() {
  return (
    <SessionProvider>
      <AdminDashboard />
    </SessionProvider>
  );
}
