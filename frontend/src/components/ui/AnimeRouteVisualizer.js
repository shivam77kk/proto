"use client";

import React, { useEffect, useRef } from "react";
import { animate, createScope, stagger, svg } from "animejs";

export function AnimeRouteVisualizer({
  className = "",
  nodes = [
    { x: 45, y: 145, code: "GALBV", label: "Origin Port", color: "#10B981" },
    { x: 280, y: 95, code: "TGLFW", label: "Transshipment", color: "#38BDF8" },
    { x: 515, y: 70, code: "ITGOA", label: "Destination Port", color: "#2563EB" },
  ],
  vesselLabel = "MSC VIDHI • LIVE TRACK",
}) {
  const rootRef = useRef(null);

  useEffect(() => {
    if (!rootRef.current) return;

    const scope = createScope({ root: rootRef }).add(() => {
      // Animate SVG maritime route curves with Anime.js v5 svg.createDrawable
      const drawables = svg.createDrawable(".shipping-route-line");
      if (drawables.length > 0) {
        animate(drawables, {
          draw: ["0 0", "0 1"],
          ease: "inOutQuad",
          duration: 1800,
          delay: stagger(260),
        });
      }

      // Pulse port radar beacons
      animate(".port-radar-ring", {
        scale: [1, 2.3],
        opacity: [0.75, 0],
        duration: 2100,
        delay: stagger(350),
        ease: "outExpo",
        loop: true,
      });

      // Subtle floating motion for vessel telemetry chip
      animate(".vessel-badge-float", {
        y: [-4, 4],
        duration: 2400,
        ease: "inOutSine",
        alternate: true,
        loop: true,
      });
    });

    return () => scope.revert();
  }, []);

  return (
    <div ref={rootRef} className={`overflow-hidden ${className}`}>
      <svg viewBox="0 0 560 210" className="w-full h-auto block" aria-hidden="true">
        <defs>
          <linearGradient id="routeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="55%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>

        {/* Subtle Grid Arc */}
        <path
          d="M 45 145 Q 175 45 280 95 T 515 70"
          fill="none"
          stroke="rgba(148,163,184,0.22)"
          strokeWidth="2"
          strokeDasharray="6 6"
        />

        {/* Animated Active Shipping Route */}
        <path
          className="shipping-route-line"
          d="M 45 145 Q 175 45 280 95 T 515 70"
          fill="none"
          stroke="url(#routeGrad)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        <path
          className="shipping-route-line"
          d="M 280 95 Q 370 155 515 70"
          fill="none"
          stroke="rgba(56, 189, 248, 0.45)"
          strokeWidth="2"
          strokeDasharray="4 4"
        />

        {/* Port Nodes */}
        {nodes.map((pt) => (
          <g key={pt.code} transform={`translate(${pt.x}, ${pt.y})`}>
            <circle
              className="port-radar-ring"
              cx="0"
              cy="0"
              r="11"
              fill="none"
              stroke={pt.color}
              strokeWidth="2"
              style={{ transformOrigin: "0px 0px" }}
            />
            <circle cx="0" cy="0" r="6" fill={pt.color} stroke="#0B1D36" strokeWidth="2" />
            <text
              x="0"
              y="24"
              textAnchor="middle"
              className="fill-white text-[11px] font-mono font-bold"
            >
              {pt.code}
            </text>
            <text
              x="0"
              y="38"
              textAnchor="middle"
              className="fill-slate-400 text-[9px] font-sans"
            >
              {pt.label}
            </text>
          </g>
        ))}

        {/* Floating Vessel Telemetry Indicator */}
        <g className="vessel-badge-float" transform="translate(194, 20)">
          <rect
            x="0"
            y="0"
            width="172"
            height="28"
            rx="14"
            fill="#0284C7"
            stroke="#7DD3FC"
            strokeWidth="1"
          />
          <text
            x="86"
            y="18"
            textAnchor="middle"
            className="fill-white text-[10px] font-mono font-semibold tracking-wide"
          >
            {vesselLabel}
          </text>
        </g>
      </svg>
    </div>
  );
}
