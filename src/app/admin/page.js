"use client";
import { signOut } from "next-auth/react";
import Table from "@/components/Table";
import ThemeToggle from "@/components/ThemeToggle";
import { useState, useEffect, useCallback } from "react";
import { ToastContainer, toast } from "react-toastify";
import Link from "next/link";

export default function Admin() {
  const [listData, setListData] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTotal, setSearchTotal] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [inputPage, setInputPage] = useState("1");
  const [view, setView] = useState("list"); // 'list' | 'log'
  const [searchQuery, setSearchQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const getListdata = useCallback(async (page, activeView, queryText) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/${activeView}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          page: page - 1,
          query: queryText,
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errorText}`);
      }

      const res_data = await res.json();
      if (!res_data?.success) {
        toast.error(res_data.message || "加载数据失败");
      } else {
        const total = Number(res_data.total || 0);
        setListData(res_data.data || []);
        setTotalCount(total);
        setSearchTotal(Math.ceil(total / 10));
      }
    } catch (error) {
      console.error("API Error:", error);
      toast.error(`请求失败: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    getListdata(currentPage, view, appliedQuery);
  }, [currentPage, view, appliedQuery, getListdata]);

  const handleNextPage = () => {
    const nextPage = currentPage + 1;
    if (nextPage > searchTotal) {
      toast.info("当前已为最后一页");
      return;
    }
    setCurrentPage(nextPage);
    setInputPage(String(nextPage));
  };

  const handlePrevPage = () => {
    const prevPage = currentPage - 1;
    if (prevPage >= 1) {
      setCurrentPage(prevPage);
      setInputPage(String(prevPage));
    }
  };

  const handleJumpPage = (e) => {
    if (e) e.preventDefault();
    const page = parseInt(inputPage, 10);
    if (!isNaN(page) && page >= 1 && page <= searchTotal) {
      setCurrentPage(page);
    } else {
      toast.error(
        searchTotal > 0 ? `请输入 1 到 ${searchTotal} 之间的页码` : "暂无可跳转的页码"
      );
    }
  };

  const handleViewChange = (nextView) => {
    if (nextView === view) return;
    setView(nextView);
    setCurrentPage(1);
    setInputPage("1");
  };

  const handleSearch = (event) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    setCurrentPage(1);
    setInputPage("1");
    if (trimmed === appliedQuery) {
      getListdata(1, view, trimmed);
    } else {
      setAppliedQuery(trimmed);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    setCurrentPage(1);
    setInputPage("1");
    setAppliedQuery("");
  };

  const handleRefresh = () => {
    getListdata(currentPage, view, appliedQuery);
  };

  const displayTotalPages = Math.max(searchTotal, 1);

  return (
    <div className="relative min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 antialiased selection:bg-blue-500/20 selection:text-blue-600 overflow-x-hidden">
      {/* 动态背景光晕（与主页视觉统一） */}
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
        <div className="absolute -top-[20%] left-1/2 -translate-x-1/2 w-[720px] h-[520px] bg-gradient-to-tr from-sky-200/50 via-indigo-100/40 to-pink-200/35 dark:from-blue-900/20 dark:via-purple-900/15 dark:to-slate-900/0 rounded-full blur-3xl opacity-80" />
        <div className="absolute top-[45%] -left-[10%] w-[500px] h-[450px] bg-gradient-to-r from-emerald-100/40 via-teal-100/30 to-blue-100/20 dark:from-emerald-950/20 dark:to-transparent rounded-full blur-3xl opacity-70" />
        <div className="absolute bottom-0 -right-[10%] w-[540px] h-[540px] bg-gradient-to-l from-violet-200/30 via-indigo-100/20 to-transparent dark:from-indigo-950/25 dark:to-transparent rounded-full blur-3xl opacity-70" />
      </div>

      {/* 顶部毛玻璃导航栏 */}
      <header className="sticky top-0 z-40 ios-backdrop-blur bg-white/65 dark:bg-slate-900/65 border-b border-black/[0.04] dark:border-white/[0.08] transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* 左侧品牌 */}
          <Link href="/" className="flex items-center gap-3 group min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-md shadow-blue-500/25 text-white ring-2 ring-white/60 dark:ring-white/20 flex-shrink-0 transition-transform duration-300 group-hover:scale-105">
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z" />
              </svg>
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>图床</span>
                <span className="text-[10px] tracking-wide uppercase px-1.5 py-0.5 rounded-full bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 font-semibold border border-indigo-500/20">
                  Admin
                </span>
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 -mt-0.5 hidden sm:block">
                媒体管理 · 内容审核 · 访问日志
              </p>
            </div>
          </Link>

          {/* 右侧操作区 */}
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-200/70 dark:bg-slate-800/80 hover:bg-slate-300/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              <span className="hidden xs:inline sm:inline">返回主页</span>
            </Link>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/" })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-rose-500/10 hover:bg-rose-500 text-rose-600 dark:text-rose-400 hover:text-white border border-rose-500/20 text-xs font-semibold transition active:scale-95"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>登出</span>
            </button>
          </div>
        </div>
      </header>

      {/* 主内容区域 */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-28">
        {/* 控制与搜索工具栏 */}
        <section
          aria-label="视图切换与搜索"
          className="mb-5 ios-card-glass rounded-2xl p-4 sm:p-5 shadow-ios-card"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* 左侧：视图分段控制器 + 记录统计 */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <div
                role="tablist"
                aria-label="数据视图"
                className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 border border-black/[0.04] dark:border-white/[0.06]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "list"}
                  onClick={() => handleViewChange("list")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs transition ${
                    view === "list"
                      ? "font-semibold bg-white dark:bg-slate-700 text-apple-blue dark:text-white shadow-sm"
                      : "font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span>媒体列表</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "log"}
                  onClick={() => handleViewChange("log")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs transition ${
                    view === "log"
                      ? "font-semibold bg-white dark:bg-slate-700 text-apple-blue dark:text-white shadow-sm"
                      : "font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                  <span>访问日志</span>
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  共 <strong className="text-slate-800 dark:text-slate-100 font-semibold">{totalCount}</strong> 条记录
                </span>
                <span>·</span>
                <span>
                  第 <strong className="text-apple-blue dark:text-blue-400 font-semibold">{searchTotal > 0 ? currentPage : 0}</strong> / {searchTotal} 页
                </span>
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={loading}
                  title="刷新当前列表"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-apple-blue hover:bg-slate-200/60 dark:hover:bg-slate-800 transition disabled:opacity-50"
                >
                  <svg
                    className={`w-3.5 h-3.5 ${loading ? "animate-spin text-apple-blue" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
              </div>
            </div>

            {/* 右侧：搜索表单（移动端同样可见） */}
            <form onSubmit={handleSearch} className="flex items-center gap-2 w-full lg:w-auto">
              <div className="relative flex-1 lg:w-64">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="按文件 URL 关键词搜索..."
                  className="w-full rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm bg-white/80 dark:bg-slate-900/70 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200/80 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-apple-blue/40 focus:border-apple-blue transition"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="清空搜索"
                    onClick={handleClearSearch}
                    className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-apple-blue hover:bg-apple-blueHover text-white text-xs sm:text-sm font-semibold shadow-sm shadow-blue-500/25 transition active:scale-95 whitespace-nowrap"
              >
                搜索
              </button>
            </form>
          </div>
        </section>

        {/* 数据表格 */}
        <Table
          data={listData}
          loading={loading}
          onDeleted={() => setTotalCount((c) => Math.max(0, c - 1))}
        />
      </main>

      {/* 底部悬浮毛玻璃分页 Dock */}
      <div className="fixed inset-x-0 bottom-4 z-40 px-4 pointer-events-none flex justify-center">
        <nav
          aria-label="分页导航"
          className="pointer-events-auto ios-backdrop-blur bg-white/80 dark:bg-slate-900/80 border border-white/60 dark:border-white/10 shadow-dock rounded-2xl px-3 sm:px-4 py-2 flex flex-wrap items-center justify-center gap-2 sm:gap-3"
        >
          <button
            type="button"
            onClick={handlePrevPage}
            disabled={currentPage <= 1 || loading}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 hover:bg-apple-blue hover:text-white disabled:opacity-40 disabled:hover:bg-slate-100/90 dark:disabled:hover:bg-slate-800/90 disabled:hover:text-slate-700 dark:disabled:hover:text-slate-200 disabled:cursor-not-allowed transition"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
            </svg>
            <span>上一页</span>
          </button>

          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 px-1 tabular-nums">
            第 <strong className="text-slate-900 dark:text-white">{searchTotal > 0 ? currentPage : 0}</strong> / {searchTotal} 页
          </span>

          <button
            type="button"
            onClick={handleNextPage}
            disabled={currentPage >= searchTotal || loading}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 hover:bg-apple-blue hover:text-white disabled:opacity-40 disabled:hover:bg-slate-100/90 dark:disabled:hover:bg-slate-800/90 disabled:hover:text-slate-700 dark:disabled:hover:text-slate-200 disabled:cursor-not-allowed transition"
          >
            <span>下一页</span>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
            </svg>
          </button>

          <div className="hidden sm:block h-4 w-px bg-slate-300/70 dark:bg-slate-700/70" />

          <form onSubmit={handleJumpPage} className="flex items-center gap-1.5">
            <input
              type="number"
              min={1}
              max={displayTotalPages}
              value={inputPage}
              onChange={(e) => setInputPage(e.target.value)}
              aria-label="跳转页码"
              className="w-14 px-2 py-1.5 rounded-xl text-center text-xs font-medium bg-white/80 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-apple-blue/40"
              placeholder="页码"
            />
            <button
              type="submit"
              disabled={searchTotal === 0 || loading}
              className="px-3 py-1.5 rounded-xl bg-apple-blue hover:bg-apple-blueHover text-white text-xs font-semibold shadow-sm shadow-blue-500/20 transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              跳转
            </button>
          </form>
        </nav>
      </div>

      <ToastContainer position="top-center" autoClose={2500} />
    </div>
  );
}
