"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/formatters";

export function CustomDropdown({
  label,
  value,
  onChange,
  options = [],
  placeholder = "Select option",
  icon: LeftIcon,
  className,
  menuWidthClass = "w-full",
  disabled = false,
  required = false,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const labelId = useId();

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const selectedOption = options.find((opt) => opt.value === value);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      {label && (
        <span id={labelId} className="block text-xs font-semibold text-slate-700 mb-1.5">
          {label}
          {required && <span className="text-rose-500 ml-0.5">*</span>}
        </span>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-labelledby={label ? labelId : undefined}
        className={cn(
          "w-full min-h-[42px] flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-all text-left",
          disabled
            ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
            : "bg-white text-slate-800 border-slate-200 hover:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 shadow-xs",
          open && "border-sky-500 ring-2 ring-sky-500/20"
        )}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {LeftIcon && <LeftIcon className="w-4 h-4 text-slate-400 shrink-0" />}
          {selectedOption?.icon && (
            <selectedOption.icon className="w-4 h-4 text-sky-600 shrink-0" />
          )}
          <span className={cn("truncate", !selectedOption && "text-slate-400")}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200",
            open && "rotate-180 text-sky-600"
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className={cn(
              "absolute z-50 mt-1.5 rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 overflow-hidden max-w-[calc(100vw-2rem)]",
              menuWidthClass
            )}
          >
            <div className="max-h-60 overflow-y-auto custom-scrollbar p-1.5 space-y-0.5">
              {options.length === 0 ? (
                <div className="px-3 py-2 text-xs text-slate-400">No options available</div>
              ) : (
                options.map((opt) => {
                  const isSelected = opt.value === value;
                  const OptIcon = opt.icon;
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={cn(
                        "w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                        isSelected
                          ? "bg-sky-50 text-sky-700 font-semibold"
                          : "text-slate-700 hover:bg-slate-50"
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {OptIcon && (
                          <OptIcon
                            className={cn(
                              "w-4 h-4 shrink-0",
                              isSelected ? "text-sky-600" : "text-slate-400"
                            )}
                          />
                        )}
                        <span className="flex flex-col min-w-0">
                          <span className="truncate">{opt.label}</span>
                          {opt.subtitle && (
                            <span className="text-[11px] text-slate-400 truncate">
                              {opt.subtitle}
                            </span>
                          )}
                        </span>
                      </span>
                      {isSelected && <Check className="w-4 h-4 text-sky-600 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
