"use client";
import React, { useState, useEffect, useRef } from "react";
import Switcher from "@/components/SwitchButton";
import { toast } from "react-toastify";
import FullScreenIcon from "@/components/FullScreenIcon";
import { PhotoProvider, PhotoView } from "react-photo-view";

const IMAGE_EXTENSIONS = [
  "jpg", "jpeg", "png", "gif", "bmp", "tiff", "tif", "webp",
  "svg", "ico", "heic", "heif", "raw", "psd", "ai", "eps",
];

const VIDEO_EXTENSIONS = [
  "mp4", "mkv", "avi", "mov", "wmv", "flv", "webm", "ogg",
  "ogv", "m4v", "3gp", "3g2", "mpg", "mpeg", "mxf", "vob",
];

// 缩略图加载失败 / 非媒体文件时的渐变色
const EXT_GRADIENTS = {
  PNG: "from-sky-400 to-indigo-500",
  JPG: "from-amber-400 to-rose-500",
  JPEG: "from-amber-400 to-rose-500",
  GIF: "from-emerald-400 to-teal-500",
  WEBP: "from-violet-400 to-fuchsia-500",
  MP4: "from-rose-400 to-orange-500",
  MOV: "from-rose-400 to-orange-500",
};

const THUMB_WRAPPER =
  "relative w-12 h-12 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden ring-1 ring-slate-200 dark:ring-slate-700 flex items-center justify-center group-hover:ring-indigo-400 transition-all";

function getLastSegment(url = "") {
  const lastSlashIndex = url.lastIndexOf("/");
  return url.substring(lastSlashIndex + 1);
}

function getFileExtension(url = "") {
  const segment = getLastSegment(url).split("?")[0];
  const parts = segment.split(".");
  return parts.length > 1 ? parts.pop().toLowerCase() : "";
}

function isVideo(url = "") {
  return VIDEO_EXTENSIONS.includes(getFileExtension(url));
}

function isHttpUrl(value = "") {
  return /^https?:\/\//i.test(value || "");
}

// 把 "2026年10月19日 13:40:42" 拆成 [日期, 时间]
function splitTime(time = "") {
  const idx = (time || "").indexOf(" ");
  if (idx === -1) return [time || "", ""];
  return [time.slice(0, idx), time.slice(idx + 1)];
}

const TIME_RE = /^(\d{4})年(\d{1,2})月(\d{1,2})日\s+(\d{1,2}):(\d{2}):(\d{2})/;

// 解析入库时按 Asia/Shanghai 格式化的时间字符串
function relativeTime(time = "") {
  const m = TIME_RE.exec(time || "");
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  const date = new Date(
    `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}T${h.padStart(2, "0")}:${mi}:${s}+08:00`
  );
  const diff = Date.now() - date.getTime();
  if (!Number.isFinite(diff) || diff < 0) return null;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "刚刚";
  if (min < 60) return `${min} 分钟前`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} 小时前`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day} 天前`;
  return null;
}

function RatingBadge({ rating }) {
  const base =
    "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium ring-1 ring-inset whitespace-nowrap";
  if (rating === 3) {
    return (
      <span className={`${base} bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20`}>
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        已屏蔽
      </span>
    );
  }
  if (rating === 2) {
    return (
      <span className={`${base} bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20`}>
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        疑似
      </span>
    );
  }
  if (rating === 1) {
    return (
      <span className={`${base} bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20`}>
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        已过审
      </span>
    );
  }
  return (
    <span className={`${base} bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20`}>
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
      未审核
    </span>
  );
}

// 48x48 缩略图：图片/视频可点击放大，右下角带格式角标，加载失败时回退为格式色块
function Thumb({ src, alt, video, ext }) {
  const [failed, setFailed] = useState(false);
  const label = ext || "IMG";
  const badge = (
    <span className="absolute bottom-0 right-0 px-1 py-px bg-black/60 text-[9px] font-mono text-white rounded-tl leading-none pt-[3px]">
      {label}
    </span>
  );

  if (failed) {
    return (
      <div className={`${THUMB_WRAPPER} cursor-not-allowed`} title="预览加载失败">
        <div
          className={`w-full h-full bg-gradient-to-br ${EXT_GRADIENTS[ext] || "from-slate-400 to-slate-500"
            } flex items-center justify-center text-white font-bold text-[10px] tracking-wider`}
        >
          {label}
        </div>
        {badge}
      </div>
    );
  }

  return (
    <div className={`${THUMB_WRAPPER} cursor-zoom-in`}>
      <PhotoView
        src={src}
        {...(video
          ? {
              width: 400,
              height: 400,
              render: ({ attrs }) => (
                <div {...attrs} className={`flex-none bg-white dark:bg-slate-900 ${attrs.className || ""}`}>
                  <video src={src} className="w-full h-full object-contain" controls autoPlay />
                </div>
              ),
            }
          : {})}
      >
        {video ? (
          <video src={src} className="w-full h-full object-cover" muted playsInline preload="metadata" />
        ) : (
          <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover"
          />
        )}
      </PhotoView>
      {badge}
    </div>
  );
}

const IconCopy = ({ className = "w-3.5 h-3.5" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
  </svg>
);

const IconTrash = ({ className = "w-3.5 h-3.5" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);

const IconLink = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
  </svg>
);

const IconExternal = ({ className = "w-3.5 h-3.5" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
  </svg>
);

export default function Table({
  data: initialData = [],
  loading = false,
  onDeleted,
  onRatingChanged,
  view = "list",
}) {
  const [data, setData] = useState(initialData);
  const [modalData, setModalData] = useState(null);
  const [deletingUrl, setDeletingUrl] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [batchDeleting, setBatchDeleting] = useState(false);
  const [mounted, setMounted] = useState(false);
  const modalRef = useRef(null);
  const selectAllRef = useRef(null);

  const isLog = view === "log";
  const colSpan = isLog ? 9 : 10;

  useEffect(() => {
    setData(initialData);
    setSelected(new Set());
  }, [initialData]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 支持 ESC 关闭链接详情弹窗
  useEffect(() => {
    if (!modalData) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setModalData(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalData]);

  // 表头全选框的半选态
  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = selected.size > 0 && selected.size < data.length;
    }
  }, [selected, data]);

  const handleClickOutside = (e) => {
    if (modalRef.current && !modalRef.current.contains(e.target)) {
      setModalData(null);
    }
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const getImgUrl = (url = "") => {
    return url.startsWith("/file/") ||
      url.startsWith("/cfile/") ||
      url.startsWith("/rfile/")
      ? `${origin}/api${url}`
      : url;
  };

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      toast.success("链接复制成功");
    }).catch(() => {
      toast.error("复制失败，请手动复制");
    });
  };

  const handleRatingChange = (targetUrl, newRating) => {
    setData((prev) =>
      prev.map((item) =>
        item.url === targetUrl ? { ...item, rating: newRating } : item
      )
    );
    if (onRatingChanged) onRatingChanged();
  };

  // 请求删除单个文件，成功返回 true
  const requestDelete = async (url) => {
    try {
      const res = await fetch(`/api/admin/delete`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: url }),
      });
      const res_data = await res.json();
      if (res_data.success) {
        setData((prev) => prev.filter((item) => item.url !== url));
        setSelected((prev) => {
          const next = new Set(prev);
          next.delete(url);
          return next;
        });
        if (onDeleted) onDeleted(url);
        return true;
      }
      toast.error(res_data.message || `删除「${getLastSegment(url)}」失败`);
      return false;
    } catch (error) {
      toast.error(`删除「${getLastSegment(url)}」失败: ${error.message}`);
      return false;
    }
  };

  const handleDelete = async (url) => {
    const confirmed = window.confirm(
      `确定要删除「${getLastSegment(url)}」吗？此操作不可恢复。`
    );
    if (!confirmed) return;
    setDeletingUrl(url);
    const ok = await requestDelete(url);
    setDeletingUrl(null);
    if (ok) toast.success("删除成功!");
  };

  const handleBatchDelete = async () => {
    const urls = Array.from(selected);
    if (urls.length === 0) return;
    const confirmed = window.confirm(`确定要删除选中的 ${urls.length} 个文件吗？此操作不可恢复。`);
    if (!confirmed) return;
    setBatchDeleting(true);
    let ok = 0;
    for (const url of urls) {
      if (await requestDelete(url)) ok += 1;
    }
    setBatchDeleting(false);
    setSelected(new Set());
    const failed = urls.length - ok;
    if (failed === 0) toast.success(`已删除 ${ok} 个文件`);
    else toast.warn(`已删除 ${ok} 个文件，${failed} 个删除失败`);
  };

  const allSelected = data.length > 0 && selected.size === data.length;

  const toggleAll = () => {
    setSelected(allSelected ? new Set() : new Set(data.map((d) => d.url)));
  };

  const toggleOne = (url) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  };

  const toggleFullScreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      const element = document.querySelector(".PhotoView-Portal");
      if (element) element.requestFullscreen();
    }
  };

  const TH_BASE =
    "py-3 font-semibold tracking-wider text-[11px] text-slate-500 dark:text-slate-400 uppercase whitespace-nowrap";

  return (
    <div className="w-full">
      {/* 批量操作条：仅在有选中项时出现 */}
      {!isLog && selected.size > 0 && (
        <div className="px-4 sm:px-6 py-2.5 bg-indigo-50/70 dark:bg-indigo-500/10 border-b border-indigo-100 dark:border-indigo-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>
              已选择 <strong className="font-mono">{selected.size}</strong> 项
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="px-2.5 py-1 rounded-md text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700 transition-colors"
            >
              取消选择
            </button>
            <button
              type="button"
              onClick={handleBatchDelete}
              disabled={batchDeleting}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <IconTrash className="w-3.5 h-3.5" />
              <span>{batchDeleting ? "删除中…" : "批量删除"}</span>
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto" data-purpose="media-table-container">
        <table className="w-full text-left border-collapse" id="media-assets-table">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40">
              {!isLog && (
                <th className="py-3 px-4 w-10 text-center" scope="col">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    aria-label="全选当前页"
                    checked={allSelected}
                    onChange={toggleAll}
                    disabled={loading || data.length === 0}
                    className="w-3.5 h-3.5 rounded border-slate-300 accent-indigo-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </th>
              )}
              <th className={`${TH_BASE} px-3 w-16`} scope="col">预览</th>
              <th className={`${TH_BASE} px-4 min-w-[240px]`} scope="col">文件外链与路径</th>
              <th className={`${TH_BASE} px-4 min-w-[170px]`} scope="col">{isLog ? "访问时间" : "上传 / 记录时间"}</th>
              <th className={`${TH_BASE} px-4 min-w-[200px]`} scope="col">来源 (Referer)</th>
              <th className={`${TH_BASE} px-4 min-w-[150px]`} scope="col">访问 IP 来源</th>
              <th className={`${TH_BASE} px-4 text-center`} scope="col">访问热度</th>
              <th className={`${TH_BASE} px-4 text-center`} scope="col">审核状态</th>
              <th className={`${TH_BASE} px-4 text-center`} scope="col">限制访问</th>
              <th className={`${TH_BASE} px-4 text-right pr-6`} scope="col">快捷操作</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs text-slate-600 dark:text-slate-300 font-normal">
            {loading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={`skeleton-${idx}`} className="animate-pulse">
                  {!isLog && (
                    <td className="py-3 px-4 text-center">
                      <div className="w-3.5 h-3.5 mx-auto rounded bg-slate-200/80 dark:bg-slate-700/70" />
                    </td>
                  )}
                  <td className="py-3 px-3">
                    <div className="w-12 h-12 rounded-lg bg-slate-200/80 dark:bg-slate-700/70" />
                  </td>
                  <td className="py-3 px-4">
                    <div className="h-4 w-44 rounded bg-slate-200/80 dark:bg-slate-700/70" />
                    <div className="h-3 w-20 mt-1.5 rounded bg-slate-200/60 dark:bg-slate-700/50" />
                  </td>
                  <td className="py-3 px-4">
                    <div className="h-4 w-24 rounded bg-slate-200/80 dark:bg-slate-700/70" />
                    <div className="h-3 w-16 mt-1.5 rounded bg-slate-200/60 dark:bg-slate-700/50" />
                  </td>
                  <td className="py-3 px-4">
                    <div className="h-4 w-36 rounded bg-slate-200/80 dark:bg-slate-700/70" />
                  </td>
                  <td className="py-3 px-4">
                    <div className="h-5 w-28 rounded-md bg-slate-200/80 dark:bg-slate-700/70" />
                  </td>
                  <td className="py-3 px-4 text-center">
                    <div className="h-5 w-10 mx-auto rounded-full bg-slate-200/80 dark:bg-slate-700/70" />
                  </td>
                  <td className="py-3 px-4 text-center">
                    <div className="h-5 w-14 mx-auto rounded-full bg-slate-200/80 dark:bg-slate-700/70" />
                  </td>
                  <td className="py-3 px-4 text-center">
                    <div className="h-5 w-9 mx-auto rounded-full bg-slate-200/80 dark:bg-slate-700/70" />
                  </td>
                  <td className="py-3 px-4 pr-6">
                    <div className="flex justify-end gap-2">
                      <div className="h-6 w-6 rounded bg-slate-200/80 dark:bg-slate-700/70" />
                      <div className="h-6 w-12 rounded-lg bg-slate-200/80 dark:bg-slate-700/70" />
                    </div>
                  </td>
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="py-16 px-6 text-center">
                  <div className="flex flex-col items-center justify-center text-slate-400 dark:text-slate-500">
                    <div className="w-14 h-14 mb-3 rounded-2xl bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center">
                      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="1.6"
                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                    </div>
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">暂无相关记录</p>
                    <p className="text-xs mt-1">试试切换视图、清空搜索关键词或上传新的媒体文件</p>
                  </div>
                </td>
              </tr>
            ) : (
              <PhotoProvider
                maskOpacity={0.65}
                toolbarRender={({ rotate, onRotate, onScale, scale }) => (
                  <>
                    <svg
                      className="PhotoView-Slider__toolbarIcon"
                      width="44"
                      height="44"
                      viewBox="0 0 768 768"
                      fill="white"
                      onClick={() => onScale(scale + 0.5)}
                    >
                      <path d="M384 640.5q105 0 180.75-75.75t75.75-180.75-75.75-180.75-180.75-75.75-180.75 75.75-75.75 180.75 75.75 180.75 180.75 75.75zM384 64.5q132 0 225.75 93.75t93.75 225.75-93.75 225.75-225.75 93.75-225.75-93.75-93.75-225.75 93.75-225.75 225.75-93.75zM415.5 223.5v129h129v63h-129v129h-63v-129h-129v-63h129v-129h63z" />
                    </svg>
                    <svg
                      className="PhotoView-Slider__toolbarIcon"
                      width="44"
                      height="44"
                      viewBox="0 0 768 768"
                      fill="white"
                      onClick={() => onScale(scale - 0.5)}
                    >
                      <path d="M384 640.5q105 0 180.75-75.75t75.75-180.75-75.75-180.75-180.75-75.75-180.75 75.75-75.75 180.75 75.75 180.75 180.75 75.75zM384 64.5q132 0 225.75 93.75t93.75 225.75-93.75 225.75-225.75 93.75-225.75-93.75-93.75-225.75 93.75-225.75 225.75-93.75zM223.5 352.5h321v63h-321v-63z" />
                    </svg>
                    <svg
                      className="PhotoView-Slider__toolbarIcon"
                      onClick={() => onRotate(rotate + 90)}
                      width="44"
                      height="44"
                      fill="white"
                      viewBox="0 0 768 768"
                    >
                      <path d="M565.5 202.5l75-75v225h-225l103.5-103.5c-34.5-34.5-82.5-57-135-57-106.5 0-192 85.5-192 192s85.5 192 192 192c84 0 156-52.5 181.5-127.5h66c-28.5 111-127.5 192-247.5 192-141 0-255-115.5-255-256.5s114-256.5 255-256.5c70.5 0 135 28.5 181.5 75z" />
                    </svg>
                    {typeof document !== "undefined" && document.fullscreenEnabled && (
                      <FullScreenIcon onClick={toggleFullScreen} />
                    )}
                  </>
                )}
              >
                {data.map((item, index) => {
                  const fullUrl = getImgUrl(item.url);
                  const ext = getFileExtension(fullUrl).toUpperCase();
                  const video = isVideo(fullUrl);
                  const [datePart, timePart] = splitTime(item.time);
                  const rel = mounted ? relativeTime(item.time) : null;
                  const isSelected = selected.has(item.url);
                  const isBlocked = item.rating === 3;
                  const views = Number(item.total ?? 0);

                  return (
                    <tr
                      key={item.id ?? `${item.url}-${index}`}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors group ${
                        isSelected ? "bg-indigo-50/60 dark:bg-indigo-500/10" : ""
                      } ${isBlocked && !isSelected ? "bg-rose-50/20 dark:bg-rose-500/5" : ""}`}
                    >
                      {/* 选择框 */}
                      {!isLog && (
                        <td className="py-3 px-4 text-center">
                          <input
                            type="checkbox"
                            aria-label={`选择 ${getLastSegment(item.url)}`}
                            checked={isSelected}
                            onChange={() => toggleOne(item.url)}
                            className="w-3.5 h-3.5 rounded border-slate-300 accent-indigo-600 cursor-pointer"
                          />
                        </td>
                      )}

                      {/* 预览 */}
                      <td className="py-3 px-3">
                        <Thumb
                          key={item.url}
                          src={fullUrl}
                          alt={`${getLastSegment(item.url)} 缩略图`}
                          video={video}
                          ext={ext}
                        />
                      </td>

                      {/* 文件外链与路径 */}
                      <td className="py-3 px-4 font-mono">
                        <div className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                          <button
                            type="button"
                            onClick={() => setModalData(item)}
                            title="点击查看并复制多种格式链接"
                            className="truncate max-w-xs text-left"
                          >
                            {item.url}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(fullUrl)}
                            title="复制链接"
                            aria-label="复制链接"
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all flex-shrink-0"
                          >
                            <IconCopy />
                          </button>
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-500 font-sans mt-0.5 flex items-center gap-2">
                          <span>{ext || "IMG"}</span>
                          <span>•</span>
                          <span>{video ? "视频" : "图片"}</span>
                          {item.id != null && (
                            <>
                              <span>•</span>
                              <span className="font-mono">#{item.id}</span>
                            </>
                          )}
                        </div>
                      </td>

                      {/* 时间 */}
                      <td className="py-3 px-4 font-mono text-[11px]">
                        <div className="text-slate-800 dark:text-slate-200">{datePart || item.time || "-"}</div>
                        {timePart && (
                          <div className="text-slate-400 text-[10px] mt-0.5">
                            {timePart}
                            {rel ? ` (${rel})` : ""}
                          </div>
                        )}
                      </td>

                      {/* 来源 */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                          <span className="truncate max-w-[180px] font-mono text-[11px]" title={item.referer || undefined}>
                            {item.referer || "-"}
                          </span>
                          {isHttpUrl(item.referer) && (
                            <a
                              className="text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 flex-shrink-0"
                              href={item.referer}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="打开来源页面"
                            >
                              <IconExternal />
                            </a>
                          )}
                        </div>
                      </td>

                      {/* IP */}
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-mono text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          {item.ip || "-"}
                        </span>
                      </td>

                      {/* 访问热度 */}
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center justify-center min-w-[2.25rem] px-2 py-0.5 rounded-full text-xs font-semibold font-mono ${
                            views >= 5
                              ? "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-400/20"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                          title={`累计访问 ${views} 次`}
                        >
                          {views.toLocaleString("en-US")}
                        </span>
                      </td>

                      {/* 审核状态 */}
                      <td className="py-3 px-4 text-center">
                        <RatingBadge rating={item.rating} />
                      </td>

                      {/* 限制访问开关 */}
                      <td className="py-3 px-4 text-center">
                        <Switcher
                          initialChecked={item.rating}
                          initName={item.url}
                          onRatingChange={handleRatingChange}
                        />
                      </td>

                      {/* 快捷操作 */}
                      <td className="py-3 px-4 text-right pr-6 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setModalData(item)}
                            title="复制多种格式外链 (HTML/Markdown)"
                            aria-label="复制多种格式外链"
                            className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-colors"
                          >
                            <IconLink />
                          </button>
                          {!isLog && (
                            <button
                              type="button"
                              disabled={deletingUrl === item.url}
                              onClick={() => handleDelete(item.url)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <IconTrash />
                              <span>{deletingUrl === item.url ? "删除中" : "删除"}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </PhotoProvider>
            )}
          </tbody>
        </table>
      </div>

      {/* 链接详情与一键复制弹窗 */}
      {modalData && (
        <div
          onClick={handleClickOutside}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="外链详情"
        >
          <div
            ref={modalRef}
            className="relative w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 shadow-card p-6 transition-all"
          >
            {/* 弹窗头部 */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 ring-1 ring-slate-200 dark:ring-slate-700 flex-shrink-0">
                  {isVideo(getImgUrl(modalData.url)) ? (
                    <video src={getImgUrl(modalData.url)} className="w-full h-full object-cover" muted />
                  ) : (
                    <img
                      src={getImgUrl(modalData.url)}
                      alt="缩略图"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate font-mono">
                      {getLastSegment(modalData.url)}
                    </h3>
                    <RatingBadge rating={modalData.rating} />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 font-mono">
                    {modalData.time || ""}
                    {modalData.ip ? ` · IP ${modalData.ip}` : ""}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={() => setModalData(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* 多种格式外链列表 */}
            <div className="mt-5 space-y-3">
              {[
                { label: "直链 URL", text: getImgUrl(modalData.url) },
                {
                  label: "Markdown",
                  text: `![${getLastSegment(modalData.url)}](${getImgUrl(modalData.url)})`,
                },
                {
                  label: "HTML",
                  text: `<a href="${getImgUrl(modalData.url)}" target="_blank"><img src="${getImgUrl(modalData.url)}"></a>`,
                },
                { label: "BBCode", text: `[img]${getImgUrl(modalData.url)}[/img]` },
              ].map((item) => (
                <div key={item.label}>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    {item.label}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      readOnly
                      value={item.text}
                      onClick={() => handleCopy(item.text)}
                      aria-label={item.label}
                      className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopy(item.text)}
                      className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm shadow-indigo-600/25 transition active:scale-95 whitespace-nowrap"
                    >
                      复制
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
