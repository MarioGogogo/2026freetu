"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import { signIn, signOut } from "next-auth/react";
import Link from "next/link";
import { compressImage } from "@/lib/compress";

// 上传卡片数据结构对齐 Figma 设计稿（pixdrop 极简首页）
// item: { id, name, file, previewUrl, originalSize, finalSize, compressed, quality, progress, done, error, url }
// progress 阶段划分：0-35 压缩阶段（动画），35-100 真实 XHR 上传进度

const COLORS = ["#9bd23c", "#6ab4f5", "#fbc843", "#f7a08f", "#5e9a1e"];

function formatSize(b) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
}

function randomKey() {
  return Math.random().toString(36).slice(2, 10);
}

export default function Home() {
  const [items, setItems] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  // 默认值与设计稿一致；localStorage 仅在客户端 effect 中读取（Next 服务端预渲染无 window）
  const [compress, setCompress] = useState(true);
  const [quality, setQuality] = useState(50);
  const [toasts, setToasts] = useState([]);
  const [isAuthapi, setisAuthapi] = useState(false);
  const [Loginuser, setLoginuser] = useState("");
  const [selectedImage, setSelectedImage] = useState(null); // 放大预览的图片 URL
  const inputRef = useRef(null);
  const dragDepth = useRef(0);
  const previewUrlsRef = useRef([]); // 全部本地预览 objectURL，卸载时统一释放

  useEffect(() => {
    setCompress(localStorage.getItem("pixdrop:compress") !== "0");
    const savedQuality = Number(localStorage.getItem("pixdrop:quality"));
    if (savedQuality >= 10 && savedQuality <= 100) setQuality(savedQuality);
  }, []);

  useEffect(() => {
    localStorage.setItem("pixdrop:compress", compress ? "1" : "0");
  }, [compress]);
  useEffect(() => {
    localStorage.setItem("pixdrop:quality", String(quality));
  }, [quality]);

  const showToast = useCallback((msg) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, msg, leaving: false }]);
    window.setTimeout(() => setToasts((t) => t.map((x) => (x.id === id ? { ...x, leaving: true } : x))), 1900);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2200);
  }, []);

  const isAuth = useCallback(async () => {
    try {
      const res = await fetch(`/api/enableauthapi/isauth`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      if (res.ok) {
        const data = await res.json();
        setisAuthapi(true);
        setLoginuser(data.role);
      } else {
        setisAuthapi(false);
      }
    } catch (error) {
      console.error("请求出错:", error);
    }
  }, []);

  useEffect(() => {
    isAuth();
  }, [isAuth]);

  // 卸载时释放全部本地预览 blob URL
  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrlsRef.current = [];
    };
  }, []);

  // 单个卡片进度更新（保持单调递增，未完成时不越过 99.5）
  const bumpProgress = useCallback((id, p) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, progress: Math.max(it.progress, Math.min(p, 99.5)) } : it)),
    );
  }, []);

  // XHR 上传以获得真实进度回调
  const uploadXhr = useCallback((blob, targetUrl, onProgress) => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", targetUrl);
      const fd = new FormData();
      fd.append("file", blob, blob.name);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(e.loaded / e.total);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const result = JSON.parse(xhr.responseText);
            if (!result.url) throw new Error("接口未返回链接");
            resolve(result.url);
          } catch (err) {
            reject(err);
          }
        } else {
          let errorMsg = `HTTP ${xhr.status}`;
          try {
            errorMsg = JSON.parse(xhr.responseText).message || errorMsg;
          } catch (e) {
            /* 忽略非 JSON 响应 */
          }
          reject(new Error(errorMsg));
        }
      };
      xhr.onerror = () => reject(new Error("网络错误"));
      xhr.send(fd);
    });
  }, []);

  // 单个文件的上传流水线：压缩（可选）→ XHR 上传 → 完成
  const uploadItem = useCallback(
    async (id, file, willCompress, q, authed) => {
      const targetUrl = authed ? "/api/enableauthapi/r2" : "/api/58img";
      let toUpload = file;

      try {
        if (willCompress) {
          // 压缩阶段：进度动画在 35% 以下缓动（设计稿同款节奏）
          const timer = window.setInterval(() => {
            setItems((prev) =>
              prev.map((it) =>
                it.id === id && !it.done && !it.error && it.progress < 34
                  ? { ...it, progress: Math.min(34, it.progress + 1.5 + Math.random() * 3) }
                  : it,
              ),
            );
          }, 140);
          try {
            toUpload = await compressImage(file, { quality: q / 100 });
          } finally {
            window.clearInterval(timer);
          }
          setItems((prev) =>
            prev.map((it) => (it.id === id ? { ...it, finalSize: toUpload.size, name: toUpload.name } : it)),
          );
        } else {
          setItems((prev) => prev.map((it) => (it.id === id ? { ...it, finalSize: file.size } : it)));
        }

        const url = await uploadXhr(toUpload, targetUrl, (ratio) => bumpProgress(id, 35 + ratio * 64));
        setItems((prev) => prev.map((it) => (it.id === id ? { ...it, progress: 100, done: true, url } : it)));
        showToast(`已成功上传 ${toUpload.name}`);
      } catch (err) {
        setItems((prev) => prev.map((it) => (it.id === id ? { ...it, error: true } : it)));
        showToast(`上传 ${file.name} 失败：${err?.message || "未知错误"}`);
      }
    },
    [uploadXhr, bumpProgress, showToast],
  );

  // 重试失败的卡片
  const retryItem = useCallback(
    (id) => {
      const target = items.find((it) => it.id === id);
      if (!target) return;
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, error: false, progress: 0 } : it)));
      uploadItem(id, target.file, target.compressed, target.quality, isAuthapi);
    },
    [items, uploadItem, isAuthapi],
  );

  // 入队即上传（设计稿行为：拖入/粘贴/选择后卡片立即出现并开始上传）
  const handleFiles = useCallback(
    (files) => {
      if (!files) return;
      const imgs = Array.from(files).filter((f) => f.type.startsWith("image/"));
      if (!imgs.length) {
        showToast("仅支持图片文件");
        return;
      }
      imgs.forEach((f, i) =>
        window.setTimeout(() => {
          const id = randomKey();
          const previewUrl = URL.createObjectURL(f);
          previewUrlsRef.current.push(previewUrl);
          const item = {
            id,
            name: f.name || "paste.png",
            file: f,
            previewUrl,
            originalSize: f.size,
            finalSize: null,
            compressed: compress,
            quality,
            progress: 0,
            done: false,
            error: false,
            url: "",
          };
          setItems((prev) => [item, ...prev]);
          uploadItem(id, f, compress, quality, isAuthapi);
        }, i * 120),
      );
    },
    [compress, quality, isAuthapi, uploadItem, showToast],
  );

  // 全局粘贴 / 拖拽监听（设计稿同款交互：全页拖入高亮，logo 跳动）
  useEffect(() => {
    const onPaste = (e) => {
      if (loginOpen) return;
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length) {
        e.preventDefault();
        handleFiles(files);
      }
    };
    const onEnter = (e) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      dragDepth.current++;
      setDragging(true);
    };
    const onOver = (e) => e.preventDefault();
    const onLeave = () => {
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragging(false);
    };
    const onDrop = (e) => {
      e.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      handleFiles(e.dataTransfer?.files ?? null);
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragover", onOver);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [handleFiles, loginOpen]);

  const copy = (text, label) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    showToast(`已复制${label}`);
  };

  const handleSignOut = () => {
    signOut({ callbackUrl: "/" });
  };

  const isMac = typeof navigator !== "undefined" && /Mac/.test(navigator.platform);
  const hasItems = items.length > 0;

  const renderButton = () => {
    const cls =
      "rounded-full border-2 border-ink bg-frog px-5 py-1.5 text-sm font-semibold text-ink shadow-[0_3px_0_#1f3a14] transition hover:-translate-y-0.5 hover:shadow-[0_5px_0_#1f3a14] active:translate-y-[2px] active:shadow-[0_1px_0_#1f3a14]";
    if (!isAuthapi) {
      return (
        <button onClick={() => setLoginOpen(true)} className={cls} type="button">
          登录
        </button>
      );
    }
    switch (Loginuser) {
      case "user":
        return (
          <button onClick={handleSignOut} className={cls} type="button">
            登出
          </button>
        );
      case "admin":
        return (
          <Link href="/admin" className={cls}>
            管理
          </Link>
        );
      default:
        return (
          <button onClick={() => setLoginOpen(true)} className={cls} type="button">
            登录
          </button>
        );
    }
  };

  return (
    <div className="pixdrop-root relative min-h-screen overflow-x-hidden bg-cream text-ink">
      <div className="dot-grid pointer-events-none fixed inset-0" />
      <div
        className={`pointer-events-none fixed left-1/2 top-[32%] h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-all duration-700 ${
          dragging ? "scale-125 opacity-80" : "scale-100 opacity-50"
        }`}
        style={{
          background:
            "radial-gradient(circle at 30% 35%, #d9f0a3, transparent 60%), radial-gradient(circle at 72% 55%, #bfe0fb, transparent 55%), radial-gradient(circle at 45% 82%, #fde3b0, transparent 55%)",
        }}
      />

      {/* Header */}
      <header className="relative z-10 mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <img
            src="/logo.png"
            alt=""
            className="h-10 w-10 -rotate-6 transition-transform hover:rotate-6 hover:scale-110"
          />
          <span className="text-[17px] font-bold tracking-tight">pixdrop</span>
        </div>
        {renderButton()}
      </header>

      {/* Main */}
      <main
        className={`relative z-10 mx-auto flex max-w-5xl flex-col items-center px-6 transition-all duration-700 ${
          hasItems ? "pt-4" : "pt-[9vh]"
        }`}
      >
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`group relative w-full max-w-xl rounded-[30px] p-[2px] outline-none transition-all duration-500 focus-visible:ring-4 focus-visible:ring-frog/40 ${
            dragging ? "scale-[1.04]" : "hover:scale-[1.01]"
          }`}
        >
          <div
            className={`zone-border absolute inset-0 rounded-[30px] transition-opacity duration-500 ${
              dragging ? "opacity-100" : "opacity-0 group-hover:opacity-70"
            }`}
          />
          <div
            className={`relative flex flex-col items-center justify-center rounded-[28px] border-2 bg-white/90 backdrop-blur transition-all duration-500 ${
              hasItems ? "py-8" : "py-14"
            } ${
              dragging
                ? "border-transparent shadow-2xl shadow-frog/30"
                : "border-dashed border-line shadow-[0_12px_40px_-16px_rgba(31,58,20,0.18)]"
            }`}
          >
            <div className="relative mb-4">
              {dragging && (
                <>
                  <span className="ripple absolute inset-2 rounded-full bg-frog/50" />
                  <span className="ripple absolute inset-2 rounded-full bg-sky/40" style={{ animationDelay: "0.5s" }} />
                </>
              )}
              <img
                src="/logo.png"
                alt=""
                draggable={false}
                className={`relative transition-all duration-500 ${hasItems ? "h-20 w-20" : "h-28 w-28"} ${
                  dragging ? "hop scale-110" : "float-y group-hover:scale-105"
                }`}
              />
            </div>
            <p className="text-lg font-bold tracking-tight text-ink">{dragging ? "松开，交给我！" : "拖入、粘贴或点击上传"}</p>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-moss">
              PNG · JPG · GIF · WebP · SVG
              <span className="mx-1 h-3 w-px bg-line" />
              <kbd className="rounded-md border border-line bg-frog-soft/60 px-1.5 py-0.5 font-mono text-[11px] text-frog-deep">
                {isMac ? "⌘" : "Ctrl"} V
              </kbd>
            </p>
          </div>
        </button>

        <CompressSwitch on={compress} onChange={setCompress} quality={quality} onQuality={setQuality} />

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />

        {hasItems && (
          <section className="mt-8 grid w-full grid-cols-1 gap-4 pb-20 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((it) => (
              <UploadCard
                key={it.id}
                item={it}
                onCopy={copy}
                onRetry={retryItem}
                onOpen={setSelectedImage}
              />
            ))}
          </section>
        )}
      </main>

      {loginOpen && (
        <LoginModal
          onClose={() => setLoginOpen(false)}
          onSuccess={() => {
            setLoginOpen(false);
            showToast("登录成功");
            isAuth();
          }}
          onError={(msg) => showToast(msg)}
        />
      )}

      {/* 图片放大预览 */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-40 grid place-items-center bg-ink/40 p-6 backdrop-blur-sm"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative">
            <button
              type="button"
              aria-label="关闭"
              onClick={() => setSelectedImage(null)}
              className="absolute -top-3 -right-3 z-10 grid h-8 w-8 place-items-center rounded-full border-2 border-ink bg-white text-ink shadow-[0_2px_0_#1f3a14] transition hover:-translate-y-0.5"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <img src={selectedImage} alt="预览" className="max-h-[85vh] max-w-full rounded-2xl border-2 border-ink shadow-[0_6px_0_#1f3a14]" />
          </div>
        </div>
      )}

      {/* Toasts: top-right, slide in from the right */}
      <div className="pointer-events-none fixed right-5 top-5 z-50 flex flex-col items-end gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`${
              t.leaving ? "toast-out" : "toast-in"
            } flex items-center gap-2.5 rounded-2xl border-2 border-ink bg-white py-2.5 pl-2.5 pr-4 text-sm font-medium text-ink shadow-[0_4px_0_#1f3a14]`}
          >
            <span className="grid h-6 w-6 place-items-center rounded-full bg-frog">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="#1f3a14" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12l5 5L20 7" />
              </svg>
            </span>
            {t.msg}
          </div>
        ))}
      </div>

      {/* 页脚（设计稿无页脚，保留合规声明并沿用设计语言） */}
      <footer className="relative z-10 pb-10 pt-4 text-center text-xs text-moss">
        <p>Copyright © 2024 All rights reserved. 请勿上传违反中国法律的图片，违者后果自负。</p>
        <p className="mt-1.5">
          基于 Cloudflare Pages ·{" "}
          <Link
            className="font-semibold text-frog-deep hover:underline"
            href="https://github.com/x-dr/telegraph-Image"
            rel="noopener noreferrer"
            target="_blank"
          >
            GitHub Telegraph-Image
          </Link>
        </p>
      </footer>
    </div>
  );
}

function CompressSwitch({ on, onChange, quality, onQuality }) {
  return (
    <div
      className={`mt-5 w-full max-w-sm overflow-hidden border border-line bg-white/80 shadow-sm backdrop-blur transition-[border-radius] duration-300 ${
        on ? "rounded-3xl" : "rounded-[28px]"
      }`}
    >
      <div className="flex items-center gap-3 p-1.5 pr-4">
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="压缩上传"
          onClick={() => onChange(!on)}
          className={`relative h-7 w-12 shrink-0 rounded-full border-2 border-ink transition-colors duration-300 ${on ? "bg-frog" : "bg-line"}`}
        >
          <span
            className={`absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border-2 border-ink bg-white transition-all duration-300 ease-[cubic-bezier(0.3,1.5,0.5,1)] ${
              on ? "left-[calc(100%-22px)]" : "left-[2px]"
            }`}
          />
        </button>
        <div className="flex min-w-0 flex-1 items-baseline gap-2 text-sm">
          <span key={String(on)} className="fade-up shrink-0 font-semibold text-ink" style={{ animationDuration: "0.3s" }}>
            {on ? "压缩上传" : "原图上传"}
          </span>
          <span className="truncate text-xs text-moss">{on ? "体积更小 · 拖动调节画质" : "保留原始画质与尺寸"}</span>
        </div>
      </div>

      {/* Collapsible quality slider */}
      <div className={`grid transition-all duration-400 ease-out ${on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="overflow-hidden">
          <div className="px-4 pb-3.5 pt-1">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="text-moss">画质</span>
              <span className="rounded-full bg-frog-soft px-2 py-0.5 font-mono font-semibold tabular-nums text-frog-deep">
                {quality}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={1}
              value={quality}
              tabIndex={on ? 0 : -1}
              aria-label="压缩画质"
              onChange={(e) => onQuality(Number(e.target.value))}
              onDoubleClick={() => onQuality(50)}
              className="quality-range w-full"
              style={{ "--val": `${((quality - 10) / 90) * 100}%` }}
            />
            <div className="mt-1.5 flex justify-between text-[11px] text-moss/80">
              <span>体积更小</span>
              <span>更清晰</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function UploadCard({ item, onCopy, onRetry, onOpen }) {
  const [format, setFormat] = useState("url");
  const r = 18;
  const c = 2 * Math.PI * r;
  const link = item.url || "";
  const value =
    format === "url"
      ? link
      : format === "md"
        ? `![${item.name}](${link})`
        : format === "html"
          ? `<img src="${link}" alt="${item.name}" />`
          : `[img]${link}[/img]`;
  const label = format === "url" ? "链接" : format === "md" ? " Markdown" : format === "html" ? " HTML" : " BBCode";

  const saved =
    item.compressed && item.finalSize !== null ? Math.max(0, Math.round((1 - item.finalSize / item.originalSize) * 100)) : 0;

  return (
    <div className="card-in group overflow-hidden rounded-3xl border-2 border-ink/90 bg-white shadow-[0_4px_0_rgba(31,58,20,0.9)]">
      <div className="relative aspect-[4/3] overflow-hidden border-b-2 border-ink/90 bg-frog-soft">
        <img
          src={item.previewUrl}
          alt={item.name}
          onClick={() => onOpen(item.previewUrl)}
          className="h-full w-full cursor-zoom-in object-cover transition-all duration-700"
          style={{
            filter: item.done
              ? "none"
              : `blur(${12 - item.progress / 10}px) grayscale(${1 - item.progress / 100}) brightness(1.05)`,
            transform: item.done ? "scale(1)" : "scale(1.08)",
          }}
        />

        {!item.done && !item.error && (
          <>
            <div className="absolute inset-0 bg-frog-soft/30" />
            <div className="scan-beam absolute left-0 right-0 h-1/3 bg-gradient-to-b from-transparent via-frog/45 to-transparent">
              <div className="absolute bottom-1/2 left-0 right-0 h-[2px] bg-frog shadow-[0_0_14px_3px_rgba(155,210,60,0.8)]" />
            </div>
            <div className="absolute inset-0 grid place-items-center">
              <div className="relative grid h-16 w-16 place-items-center rounded-full bg-white/90 shadow-lg backdrop-blur">
                <svg viewBox="0 0 44 44" className="absolute inset-0 h-full w-full -rotate-90">
                  <defs>
                    <linearGradient id={`g-${item.id}`} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#9bd23c" />
                      <stop offset="100%" stopColor="#6ab4f5" />
                    </linearGradient>
                  </defs>
                  <circle cx="22" cy="22" r={r} fill="none" stroke="#efeadb" strokeWidth="3.5" />
                  <circle
                    cx="22"
                    cy="22"
                    r={r}
                    fill="none"
                    stroke={`url(#g-${item.id})`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={c}
                    strokeDashoffset={c - (c * item.progress) / 100}
                    style={{ transition: "stroke-dashoffset 140ms linear" }}
                  />
                </svg>
                <span className="font-mono text-xs font-semibold tabular-nums text-ink">{Math.floor(item.progress)}%</span>
              </div>
            </div>
            {item.compressed && item.finalSize === null && item.progress >= 20 && (
              <span className="fade-up absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium text-frog-deep shadow">
                正在压缩…
              </span>
            )}
          </>
        )}

        {item.done && (
          <>
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="shine absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
            </div>
            <Burst />
            {/* compression badge */}
            <div className="pop absolute left-3 top-3" style={{ animationDelay: "0.15s" }}>
              {item.compressed ? (
                saved > 0 ? (
                  <span className="flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 text-xs font-bold text-ink shadow-[0_2px_0_#1f3a14]">
                    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 5v14M6 13l6 6 6-6" />
                    </svg>
                    {saved}%
                    <span className="ml-0.5 font-medium opacity-60">· 画质 {item.quality}%</span>
                  </span>
                ) : (
                  <span className="rounded-full border-2 border-ink bg-white px-2.5 py-0.5 text-xs font-semibold text-ink shadow-[0_2px_0_#1f3a14]">
                    已是最优
                  </span>
                )
              ) : (
                <span className="rounded-full border-2 border-ink bg-sky px-2.5 py-0.5 text-xs font-bold text-white shadow-[0_2px_0_#1f3a14]">
                  原图
                </span>
              )}
            </div>
            <div className="pop absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full border-2 border-ink bg-frog shadow-[0_2px_0_#1f3a14]">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="#1f3a14" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12l5 5L20 7" />
              </svg>
            </div>
          </>
        )}

        {item.error && (
          <div className="absolute inset-0 grid place-items-center bg-blush/25">
            <span className="pop rounded-full border-2 border-ink bg-blush px-3 py-1 text-xs font-bold text-ink shadow-[0_2px_0_#1f3a14]">
              上传失败
            </span>
          </div>
        )}
      </div>

      <div className="p-3.5">
        <div className="flex items-center justify-between gap-3">
          <p className="truncate text-sm font-semibold text-ink">{item.name}</p>
          {item.done && item.compressed && item.finalSize !== null && saved > 0 ? (
            <span className="fade-up flex shrink-0 items-center gap-1 font-mono text-[11px]">
              <span className="text-moss line-through decoration-blush/70">{formatSize(item.originalSize)}</span>
              <span className="text-moss">→</span>
              <span className="font-semibold text-frog-deep">{formatSize(item.finalSize)}</span>
            </span>
          ) : (
            <span className="shrink-0 font-mono text-[11px] text-moss">{formatSize(item.originalSize)}</span>
          )}
        </div>

        {item.error ? (
          <div className="fade-up mt-3">
            <button
              onClick={() => onRetry(item.id)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-ink bg-frog py-2 text-sm font-semibold text-ink shadow-[0_3px_0_#1f3a14] transition hover:-translate-y-0.5 hover:shadow-[0_5px_0_#1f3a14] active:translate-y-[2px] active:shadow-[0_1px_0_#1f3a14]"
            >
              重新上传
            </button>
          </div>
        ) : item.done ? (
          <div className="fade-up mt-3">
            {item.compressed && saved > 0 && (
              <div className="mb-3 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-frog-soft">
                  <div
                    className="h-full rounded-full bg-frog transition-[width] duration-1000 ease-out"
                    style={{ width: `${100 - saved}%` }}
                  />
                </div>
                <span className="shrink-0 text-[11px] text-moss">
                  体积为原图 <b className="font-semibold text-ink">{100 - saved}%</b>
                </span>
              </div>
            )}
            <div className="mb-2 flex gap-1 rounded-xl bg-cream p-0.5 text-[11px] font-medium">
              {(["url", "md", "html", "bbcode"]).map((f) => (
                <button
                  key={f}
                  onClick={() => setFormat(f)}
                  className={`flex-1 rounded-[10px] py-1 transition ${
                    format === f ? "bg-frog text-ink shadow-sm" : "text-moss hover:text-ink"
                  }`}
                >
                  {f === "url" ? "URL" : f === "md" ? "Markdown" : f === "html" ? "HTML" : "BBCode"}
                </button>
              ))}
            </div>
            <button
              onClick={() => onCopy(value, label)}
              className="flex w-full items-center gap-2 rounded-xl border border-line bg-cream/60 px-2.5 py-2 text-left transition hover:border-frog hover:bg-frog-soft/50 active:scale-[0.98]"
            >
              <span className="flex-1 truncate font-mono text-[11px] text-moss">{value}</span>
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-frog-deep" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="11" height="11" rx="2" />
                <path d="M5 15V6a2 2 0 0 1 2-2h9" />
              </svg>
            </button>
          </div>
        ) : (
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-frog-soft">
            <div
              className="h-full rounded-full bg-gradient-to-r from-frog via-sky to-sun transition-[width] duration-150"
              style={{ width: `${item.progress}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function Burst() {
  const [parts] = useState(() =>
    Array.from({ length: 24 }, (_, i) => {
      const angle = (i / 24) * Math.PI * 2 + Math.random() * 0.3;
      const dist = 60 + Math.random() * 70;
      return {
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist,
        size: 5 + Math.random() * 6,
        color: COLORS[i % COLORS.length],
        delay: Math.random() * 0.08,
        round: Math.random() > 0.35,
      };
    }),
  );
  return (
    <div className="pointer-events-none absolute inset-0">
      {parts.map((p, i) => (
        <span
          key={i}
          className="particle absolute left-1/2 top-1/2"
          style={{
            width: p.size,
            height: p.size,
            background: p.color,
            borderRadius: p.round ? "9999px" : "2px",
            animationDelay: `${p.delay}s`,
            "--dx": `${p.dx}px`,
            "--dy": `${p.dy}px`,
          }}
        />
      ))}
    </div>
  );
}

function LoginModal({ onClose, onSuccess, onError }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      onError("请输入用户名和密码");
      return;
    }
    setSubmitting(true);
    try {
      const result = await signIn("credentials", {
        redirect: false,
        username: username.trim(),
        password,
      });
      if (result?.error) {
        onError("用户名或密码错误，请核对后再登录");
        setSubmitting(false);
      } else {
        onSuccess();
      }
    } catch (err) {
      onError("登录请求异常，请稍后重试");
      setSubmitting(false);
    }
  };

  const field =
    "w-full rounded-2xl border-2 border-line bg-cream/60 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-moss/70 focus:border-frog focus:bg-white";

  return (
    <div className="fixed inset-0 z-40 grid place-items-center p-6">
      <div className="fade-up absolute inset-0 bg-ink/25 backdrop-blur-sm" style={{ animationDuration: "0.25s" }} onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="modal-in relative w-full max-w-sm rounded-[28px] border-2 border-ink bg-white p-7 pt-14 shadow-[0_6px_0_#1f3a14]"
      >
        <img src="/logo.png" alt="" className="absolute -top-12 left-1/2 h-24 w-24 -translate-x-1/2" />
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭"
          className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-moss transition hover:bg-cream hover:text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <h2 className="text-center text-xl font-bold tracking-tight text-ink">欢迎回来</h2>
        <p className="mt-1 text-center text-sm text-moss">登录后可管理你的全部图片</p>

        <div className="mt-6 space-y-3">
          <input
            type="text"
            required
            autoFocus
            autoComplete="username"
            placeholder="用户名"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className={field}
          />
          <input
            type="password"
            required
            autoComplete="current-password"
            placeholder="密码"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={field}
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="mt-5 w-full rounded-2xl border-2 border-ink bg-frog py-3 text-sm font-bold text-ink shadow-[0_3px_0_#1f3a14] transition hover:-translate-y-0.5 hover:shadow-[0_5px_0_#1f3a14] active:translate-y-[2px] active:shadow-[0_1px_0_#1f3a14] disabled:opacity-60"
        >
          {submitting ? "登录中…" : "登录"}
        </button>
        <p className="mt-4 text-center text-xs text-moss">
          还没有账号？<span className="font-semibold text-frog-deep">联系站长开通</span>
        </p>
      </form>
    </div>
  );
}
