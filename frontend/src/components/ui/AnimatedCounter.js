"use client";

import React, { useEffect, useRef, useState } from "react";
import { animate, createScope } from "animejs";

export function AnimatedCounter({ value = 0, suffix = "", prefix = "", duration = 900, className = "" }) {
  const [displayValue, setDisplayValue] = useState(0);
  const rootRef = useRef(null);
  const prevValueRef = useRef(0);

  useEffect(() => {
    const target = Number(value) || 0;
    const obj = { count: prevValueRef.current };

    const scope = createScope({ root: rootRef }).add(() => {
      animate(obj, {
        count: target,
        duration,
        ease: "outExpo",
        onUpdate: () => {
          setDisplayValue(Math.round(obj.count));
        },
        onComplete: () => {
          setDisplayValue(target);
          prevValueRef.current = target;
        },
      });
    });

    return () => scope.revert();
  }, [value, duration]);

  return (
    <span ref={rootRef} className={className}>
      {prefix}
      {displayValue.toLocaleString()}
      {suffix}
    </span>
  );
}
