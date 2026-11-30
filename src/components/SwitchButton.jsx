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

// iOS 风格小开关（h-5 w-9），开启 = 限制访问（rating=3）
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

  const disabled = !isSupported || updating;

  return (
    <label
      title={
        isSupported
          ? isChecked
            ? "已限制访问，点击恢复"
            : "点击限制访问"
          : "仅本站托管链接支持限制访问"
      }
      className={`relative inline-flex select-none items-center ${
        disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer"
      } ${updating ? "opacity-60" : ""}`}
    >
      <input
        type="checkbox"
        name="blockSwitch"
        role="switch"
        aria-checked={isChecked}
        aria-label={isChecked ? "取消限制访问" : "限制访问"}
        className="sr-only"
        checked={isChecked}
        onChange={handleCheckboxChange}
        disabled={disabled}
      />
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
          isChecked ? "bg-indigo-600" : "bg-slate-200 dark:bg-slate-600"
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
            isChecked ? "translate-x-4" : "translate-x-0"
          }`}
        />
      </span>
    </label>
  );
};

export default Switcher;
