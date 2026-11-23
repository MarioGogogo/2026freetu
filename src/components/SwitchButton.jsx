import React, { useState, useEffect } from "react";
import { toast } from "react-toastify";

const updateRating = async (initName, rating) => {
  try {
    const res = await fetch(`/api/admin/block`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: initName,
        rating: rating,
      }),
    });
    const res_data = await res.json();
    if (res_data.success) {
      toast.success(rating === 3 ? "已限制访问" : "已恢复访问");
      return true;
    } else {
      toast.error(res_data.message || "操作失败!");
      return false;
    }
  } catch (error) {
    toast.error(error.message);
    return false;
  }
};

const Switcher = ({ initialChecked, initName = "", onRatingChange }) => {
  const [isChecked, setIsChecked] = useState(initialChecked === 3);
  const [updating, setUpdating] = useState(false);

  const isSupported =
    initName.startsWith("/file") ||
    initName.startsWith("/cfile") ||
    initName.startsWith("/rfile");

  useEffect(() => {
    setIsChecked(initialChecked === 3);
  }, [initialChecked]);

  const handleCheckboxChange = async () => {
    if (!isSupported || updating) return;

    const newRating = isChecked ? 1 : 3;
    setUpdating(true);
    const ok = await updateRating(initName, newRating);
    setUpdating(false);

    if (ok) {
      setIsChecked(!isChecked);
      if (onRatingChange) {
        onRatingChange(initName, newRating);
      }
    }
  };

  return (
    <label
      title={
        isSupported
          ? isChecked
            ? "点击恢复访问"
            : "点击限制访问"
          : "仅本站托管链接支持限制访问"
      }
      className={`relative inline-flex select-none items-center ${
        isSupported && !updating
          ? "cursor-pointer"
          : "cursor-not-allowed opacity-40"
      }`}
    >
      <input
        type="checkbox"
        name="blockSwitch"
        aria-label={isChecked ? "取消限制访问" : "限制访问"}
        className="sr-only"
        checked={isChecked}
        onChange={handleCheckboxChange}
        disabled={!isSupported || updating}
      />
      <span
        className={`flex h-6 w-11 items-center rounded-full p-0.5 transition-colors duration-200 ${
          isChecked
            ? "bg-rose-500 shadow-inner shadow-rose-600/30"
            : "bg-slate-300 dark:bg-slate-600"
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            isChecked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </span>
    </label>
  );
};

export default Switcher;
