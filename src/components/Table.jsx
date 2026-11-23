import React, { useState, useEffect, useRef } from "react";
import Switcher from "@/components/SwitchButton";
import { toast } from "react-toastify";
import TooltipItem from "@/components/Tooltip";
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

function RatingBadge({ rating }) {
  if (rating === 3) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/20 whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        已屏蔽
      </span>
    );
  }
  if (rating === 2) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/20 whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        疑似
      </span>
    );
  }
  if (rating === 1) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        正常
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/15 whitespace-nowrap">
      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
      {rating === 0 || rating === undefined || rating === null ? "未审核" : `级别 ${rating}`}
    </span>
  );
}

export default function Table({ data: initialData = [], loading = false, onDeleted }) {
  const [data, setData] = useState(initialData);
  const [modalData, setModalData] = useState(null);
  const [deletingUrl, setDeletingUrl] = useState(null);
  const modalRef = useRef(null);

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  // 支持 ESC 关闭链接详情弹窗
  useEffect(() => {
    if (!modalData) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setModalData(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalData]);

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
  };

  const deleteItem = async (initName) => {
    setDeletingUrl(initName);
    try {
      const res = await fetch(`/api/admin/delete`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: initName,
        }),
      });
      const res_data = await res.json();
      if (res_data.success) {
        toast.success("删除成功!");
        setData((prevData) => prevData.filter((item) => item.url !== initName));
        if (onDeleted) onDeleted(initName);
      } else {
        toast.error(res_data.message || "删除失败");
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setDeletingUrl(null);
    }
  };

  const handleDelete = async (initName) => {
    const confirmed = window.confirm(`确定要删除「${getLastSegment(initName)}」吗？此操作不可恢复。`);
    if (confirmed) {
      await deleteItem(initName);
    }
  };

  const renderFile = (fileUrl, index) => {
    const ext = getFileExtension(fileUrl);

    if (VIDEO_EXTENSIONS.includes(ext)) {
      return (
        <video
          key={`video-${index}`}
          src={fileUrl}
          className="w-full h-full object-cover"
          controls
        >
          Your browser does not support the video tag.
        </video>
      );
    }

    return (
      <img
        key={`image-${index}`}
        src={fileUrl}
        alt={`预览 ${index + 1}`}
        loading="lazy"
        className="w-full h-full object-cover transition-transform duration-300 group-hover/thumb:scale-105"
      />
    );
  };

  function toggleFullScreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      const element = document.querySelector(".PhotoView-Portal");
      if (element) {
        element.requestFullscreen();
      }
    }
  }

  const elementSize = 400;

  return (
    <div className="w-full">
      <div className="ios-card-glass rounded-2xl shadow-ios-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/70 dark:divide-white/[0.08]">
            <thead>
              <tr className="bg-slate-100/70 dark:bg-slate-800/70">
                <th className="py-3.5 pl-5 pr-3 text-left text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  预览
                </th>
                <th className="py-3.5 px-3 text-left text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  文件链接
                </th>
                <th className="py-3.5 px-3 text-left text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  时间
                </th>
                <th className="py-3.5 px-3 text-left text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  来源 (Referer)
                </th>
                <th className="py-3.5 px-3 text-left text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  IP 地址
                </th>
                <th className="py-3.5 px-3 text-center text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  访问量
                </th>
                <th className="py-3.5 px-3 text-center text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  状态
                </th>
                <th className="py-3.5 pl-3 pr-5 text-right text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  限制访问 / 操作
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="animate-pulse">
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="w-14 h-14 rounded-xl bg-slate-200/80 dark:bg-slate-700/70" />
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="h-4 w-36 rounded bg-slate-200/80 dark:bg-slate-700/70" />
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="h-4 w-28 rounded bg-slate-200/80 dark:bg-slate-700/70" />
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="h-4 w-24 rounded bg-slate-200/80 dark:bg-slate-700/70" />
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="h-5 w-24 rounded-md bg-slate-200/80 dark:bg-slate-700/70" />
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <div className="h-5 w-10 mx-auto rounded-full bg-slate-200/80 dark:bg-slate-700/70" />
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <div className="h-5 w-14 mx-auto rounded-full bg-slate-200/80 dark:bg-slate-700/70" />
                    </td>
                    <td className="py-3.5 pl-3 pr-5">
                      <div className="flex justify-end gap-3">
                        <div className="h-6 w-11 rounded-full bg-slate-200/80 dark:bg-slate-700/70" />
                        <div className="h-7 w-12 rounded-lg bg-slate-200/80 dark:bg-slate-700/70" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 px-6 text-center">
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
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                        暂无相关记录
                      </p>
                      <p className="text-xs mt-1">
                        试试切换视图、清空搜索关键词或上传新的媒体文件
                      </p>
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
                    return (
                      <tr
                        key={item.id ?? `${item.url}-${index}`}
                        className="hover:bg-blue-50/40 dark:hover:bg-slate-800/40 transition-colors duration-150"
                      >
                        {/* 预览图 */}
                        <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                          <div className="group/thumb w-14 h-14 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 ring-1 ring-black/5 dark:ring-white/10 shadow-sm cursor-zoom-in flex items-center justify-center">
                            {isVideo(fullUrl) ? (
                              <PhotoView
                                key={`${item.url}-${index}`}
                                width={elementSize}
                                height={elementSize}
                                render={({ attrs }) => (
                                  <div
                                    {...attrs}
                                    className={`flex-none bg-white dark:bg-slate-800 ${attrs.className || ""}`}
                                  >
                                    {renderFile(fullUrl, index)}
                                  </div>
                                )}
                              >
                                {renderFile(fullUrl, index)}
                              </PhotoView>
                            ) : (
                              <PhotoView key={`${item.url}-${index}`} src={fullUrl}>
                                {renderFile(fullUrl, index)}
                              </PhotoView>
                            )}
                          </div>
                        </td>

                        {/* 文件链接 */}
                        <td className="py-3 px-3 max-w-[220px]">
                          <button
                            type="button"
                            onClick={() => setModalData(item)}
                            title="点击查看并复制多种格式链接"
                            className="group/link flex items-center gap-1.5 text-left max-w-full text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-apple-blue dark:hover:text-blue-400 transition"
                          >
                            <span className="truncate">{item.url}</span>
                            <svg
                              className="w-3.5 h-3.5 flex-shrink-0 opacity-0 group-hover/link:opacity-100 text-apple-blue transition-opacity"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                              />
                            </svg>
                          </button>
                        </td>

                        {/* 时间 */}
                        <td className="py-3 px-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {item.time || "-"}
                        </td>

                        {/* 来源 */}
                        <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300 max-w-[160px]">
                          <TooltipItem tooltipsText={item.referer} position="bottom">
                            {item.referer || "-"}
                          </TooltipItem>
                        </td>

                        {/* IP */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <TooltipItem tooltipsText={item.ip} position="bottom">
                            <code className="px-2 py-0.5 rounded-md bg-slate-100/90 dark:bg-slate-800/90 border border-black/[0.04] dark:border-white/[0.06] font-mono text-[11px] text-slate-600 dark:text-slate-300">
                              {item.ip || "-"}
                            </code>
                          </TooltipItem>
                        </td>

                        {/* 访问量 */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span className="inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400">
                            {item.total ?? 0}
                          </span>
                        </td>

                        {/* 审核状态 */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <RatingBadge rating={item.rating} />
                        </td>

                        {/* 操作 */}
                        <td className="py-3 pl-3 pr-5 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-3">
                            <Switcher
                              initialChecked={item.rating}
                              initName={item.url}
                              onRatingChange={handleRatingChange}
                            />
                            <button
                              type="button"
                              disabled={deletingUrl === item.url}
                              onClick={() => handleDelete(item.url)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500 hover:text-white dark:hover:bg-rose-600 dark:hover:text-white transition disabled:opacity-50"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth="2"
                                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                />
                              </svg>
                              <span>{deletingUrl === item.url ? "删除中" : "删除"}</span>
                            </button>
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
      </div>

      {/* 链接详情与一键复制弹窗 */}
      {modalData && (
        <div
          onClick={handleClickOutside}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 ios-backdrop-blur"
        >
          <div
            ref={modalRef}
            className="relative w-full max-w-xl rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-white/60 dark:border-white/10 shadow-2xl p-6 transition-all"
          >
            {/* 弹窗头部 */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200/70 dark:border-white/[0.08]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 ring-1 ring-black/5 dark:ring-white/10 flex-shrink-0">
                  {isVideo(getImgUrl(modalData.url)) ? (
                    <video src={getImgUrl(modalData.url)} className="w-full h-full object-cover" />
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
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {getLastSegment(modalData.url)}
                    </h3>
                    <RatingBadge rating={modalData.rating} />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {modalData.time || ""} {modalData.ip ? `· IP ${modalData.ip}` : ""}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={() => setModalData(null)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* 多种格式外链列表 */}
            <div className="mt-5 space-y-3">
              {[
                {
                  label: "直链 URL",
                  text: getImgUrl(modalData.url),
                },
                {
                  label: "Markdown",
                  text: `![${getLastSegment(modalData.url)}](${getImgUrl(modalData.url)})`,
                },
                {
                  label: "HTML",
                  text: `<a href="${getImgUrl(modalData.url)}" target="_blank"><img src="${getImgUrl(modalData.url)}"></a>`,
                },
                {
                  label: "BBCode",
                  text: `[img]${getImgUrl(modalData.url)}[/img]`,
                },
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
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-black/[0.05] dark:border-white/10 font-mono text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-apple-blue/40 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopy(item.text)}
                      className="px-3 py-2 rounded-xl bg-apple-blue hover:bg-apple-blueHover text-white text-xs font-semibold shadow-sm shadow-blue-500/20 transition active:scale-95 whitespace-nowrap"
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
