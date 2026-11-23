import React from "react";

const POSITION_CLASSES = {
  right: "left-full top-1/2 ml-2.5 -translate-y-1/2",
  top: "bottom-full left-1/2 mb-2.5 -translate-x-1/2",
  left: "right-full top-1/2 mr-2.5 -translate-y-1/2",
  bottom: "left-1/2 top-full mt-2.5 -translate-x-1/2",
};

const ARROW_CLASSES = {
  right: "left-[-4px] top-1/2 -translate-y-1/2",
  top: "bottom-[-4px] left-1/2 -translate-x-1/2",
  left: "right-[-4px] top-1/2 -translate-y-1/2",
  bottom: "left-1/2 top-[-4px] -translate-x-1/2",
};

const TooltipItem = ({ children, tooltipsText, position = "bottom" }) => {
  const posCls = POSITION_CLASSES[position] || POSITION_CLASSES.bottom;
  const arrowCls = ARROW_CLASSES[position] || ARROW_CLASSES.bottom;

  return (
    <div className="group relative inline-flex max-w-full items-center">
      <span className="truncate max-w-full">{children}</span>
      {tooltipsText ? (
        <div
          role="tooltip"
          className={`pointer-events-none absolute z-30 ${posCls} max-w-xs break-all whitespace-normal rounded-xl bg-slate-900/95 dark:bg-slate-700/95 px-3 py-1.5 text-xs font-medium text-white shadow-lg ring-1 ring-white/10 opacity-0 scale-95 transition-all duration-150 group-hover:opacity-100 group-hover:scale-100`}
        >
          <span
            className={`absolute ${arrowCls} -z-10 h-2 w-2 rotate-45 bg-slate-900/95 dark:bg-slate-700/95`}
          />
          {tooltipsText}
        </div>
      ) : null}
    </div>
  );
};

export default TooltipItem;
