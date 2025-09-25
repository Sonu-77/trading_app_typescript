"use client";

import React, { useEffect, useMemo, useRef } from "react";
import {
  createChart,
  ColorType,
  LineSeries,
  HistogramSeries,
  LineStyle,
  Time,
} from "lightweight-charts";

/** ---------- Dummy data ---------- */
const metrics = {
  velocity: [
    { label: "A–B", value: 2.2 },
    { label: "B–C", value: 1.55 },
    { label: "C–D", value: 3.2 },
    { label: "D–E", value: 1.35 },
  ],
  acceleration: [
    { label: "Swing 1→2 (A–B→B–C)", value: -0.65 },
    { label: "Swing 2→3 (B–C→C–D)", value: 1.65 },
    { label: "Swing 3→4 (C–D→D–E)", value: -1.85 },
  ],
  magnitude: [
    { label: "A–B", value: 2.2 },
    { label: "B–C", value: 3.1 },
    { label: "C–D", value: 3.2 },
    { label: "D–E", value: 2.7 },
  ],
};

/** ---------- Styling ---------- */
const CARD_BG = "#0f1115";
const TEXT = "#ffd54f";
const GRID = "#2a2e37";
const AXIS = "#2a2e37";
const LINE = "#ffd54f";
const BAR = "#ffcc33";
const DASH = "#958008";
const PINK = "#ff75ff";

/** helpers for the charts that remain */
function indexedTime(values: number[]) {
  const start = Math.floor(Date.now() / 1000);
  return values.map((v, i) => ({ time: (start + i * 60) as Time, value: v }));
}
function baseOptions() {
  return {
    layout: {
      background: { type: ColorType.Solid, color: CARD_BG },
      textColor: TEXT,
    },
    grid: {
      vertLines: { color: GRID },
      horzLines: { color: GRID },
    },
    rightPriceScale: { borderColor: AXIS },
    timeScale: {
      borderColor: AXIS,
      timeVisible: false,
      secondsVisible: false,
    },
    crosshair: { vertLine: { color: DASH, style: LineStyle.Dashed } },
  } as const;
}

const cardCls =
  "rounded-xl border border-[#2a2e37] bg-[#0f1115] p-4 shadow-inner";
const titleCls =
  "text-xs tracking-[0.3em] text-[#aa8705] mb-3 uppercase select-none";

/** ============ COMPONENT ============ */
export default function SwingMetricsCharts() {
  /** ------- ACCELERATION   ------- */
  const accWrapRef = useRef<HTMLDivElement>(null);
  const accChartRef = useRef<HTMLDivElement>(null);
  const accOverlayRef = useRef<HTMLDivElement>(null);

  /** ------- MAGNITUDE  ------- */
  const magRef = useRef<HTMLDivElement>(null);

  const acceleration = useMemo(
    () => ({
      labels: metrics.acceleration.map((d) => d.label),
      data: indexedTime(metrics.acceleration.map((d) => d.value)),
    }),
    []
  );
  const magnitude = useMemo(() => metrics.magnitude, []);

  /** --------- ACCELERATION chart + overlay  --------- */
  useEffect(() => {
    if (!accChartRef.current || !accOverlayRef.current) return;
    if (accWrapRef.current) accWrapRef.current.style.position = "relative";

    const chart = createChart(accChartRef.current, {
      ...baseOptions(),
      height: 220,
    });
    const start =
      (acceleration.data[0]?.time as number) ?? Math.floor(Date.now() / 1000);

    chart.applyOptions({
      timeScale: {
        ...baseOptions().timeScale,
        tickMarkFormatter: (t: number) => {
          const i = Math.round((t - start) / 60);
          return acceleration.labels[i] ?? "";
        },
      },
    });

    const series = chart.addSeries(LineSeries, {
      color: LINE,
      lineWidth: 2,
      priceLineVisible: false,
    });
    series.setData(acceleration.data);
    chart.timeScale().fitContent();

    const overlay = accOverlayRef.current;
    const draw = () => {
      overlay.innerHTML = "";
      const ts = chart.timeScale();
      const { clientWidth, clientHeight } = accChartRef.current!;
      const clamp = (n: number, a: number, b: number) =>
        Math.max(a, Math.min(b, n));

      acceleration.data.forEach((p, idx) => {
        const cx = ts.timeToCoordinate(p.time);
        const cy = series.priceToCoordinate(p.value);
        if (cx == null || cy == null) return;

        const x = clamp(cx, 8, clientWidth - 60);
        const y = clamp(cy, 10, clientHeight - 12);

        const dot = document.createElement("div");
        Object.assign(dot.style, {
          position: "absolute",
          width: "10px",
          height: "10px",
          left: `${x - 5}px`,
          top: `${y - 5}px`,
          borderRadius: "9999px",
          background:
            "radial-gradient(circle at 30% 30%, #ffe680, #ffcc33 60%, #d6a500)",
          boxShadow: "0 0 10px rgba(255, 204, 51, .7)",
        });
        overlay.appendChild(dot);

        const pill = document.createElement("div");
        pill.textContent = p.value.toFixed(4);
        Object.assign(pill.style, {
          position: "absolute",
          left: `${clamp(x + 8, 0, clientWidth - 48)}px`,
          top: `${clamp(y - 22, 0, clientHeight - 16)}px`,
          fontSize: "12px",
          color: PINK,
          fontWeight: "600",
        } as CSSStyleDeclaration);
        overlay.appendChild(pill);

        if (idx === acceleration.data.length - 1) {
          const tag = document.createElement("div");
          tag.textContent = "SWING 3 (C–D)";
          Object.assign(tag.style, {
            position: "absolute",
            left: `${clamp(x + 12, 0, clientWidth - 120)}px`,
            top: `${clamp(y + 6, 0, clientHeight - 18)}px`,
            fontSize: "14px",
            fontWeight: "800",
            color: TEXT,
          } as CSSStyleDeclaration);
          overlay.appendChild(tag);
        }
      });
    };

    const apply = () =>
      chart.applyOptions({
        width: Math.max(260, accChartRef.current!.clientWidth),
      });
    const ro = new ResizeObserver(() => {
      apply();
      requestAnimationFrame(draw);
    });
    apply();
    ro.observe(accChartRef.current);

    const handler = () => requestAnimationFrame(draw);
    chart.timeScale().subscribeVisibleTimeRangeChange(handler);

    requestAnimationFrame(draw);

    return () => {
      ro.disconnect();
      chart.timeScale().unsubscribeVisibleTimeRangeChange(handler);
      chart.remove();
    };
  }, [acceleration]);

  /** --------- MAGNITUDE horizontal bars  --------- */
  useEffect(() => {
    if (!magRef.current) return;
  }, []);

  /** --------- VELOCITY bullet/slider rows ) --------- */
  const vMin = useMemo(
    () => Math.min(...metrics.velocity.map((v) => v.value)),
    []
  );
  const vMax = useMemo(
    () => Math.max(...metrics.velocity.map((v) => v.value)),
    []
  );
  const vMaxIdx = useMemo(
    () => metrics.velocity.findIndex((v) => v.value === vMax),
    [vMax]
  );

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {/* VELOCITY — bullet rows */}
      <div className={cardCls}>
        <div className={titleCls}>VELOCITY</div>

        <div className="space-y-6">
          {metrics.velocity.map((row, i) => {
            const BULLET = 12; // px
            const pct = vMax === vMin ? 1 : (row.value - vMin) / (vMax - vMin); // 0..1
            const leftPct = Math.min(100, Math.max(0, pct * 100)); // 0..100

            // dashed length should stop just under the dot's center
            const dashWidth =
              leftPct <= 0 ? "0px" : `calc(${leftPct}% - ${BULLET / 2}px)`;
            const bulletLeft = `calc(${leftPct}% - ${BULLET / 2}px)`;

            return (
              <div
                key={row.label}
                className="grid items-center"
                style={{
                  gridTemplateColumns: "90px 60px 1fr 60px",
                  gap: "16px",
                }}
              >
                {/* SWING # */}
                <div className="text-[#ffd54f] font-semibold">{`SWING ${
                  i + 1
                }`}</div>
                {/* A–B label */}
                <div className="text-[#ffd54f]">{row.label}</div>

                {/* dashed guide (clipped to the range) + bullet */}
                <div className="relative h-4 overflow-visible">
                  {/* dashed line up to knob */}
                  <div
                    className="absolute left-0 top-1/2 -translate-y-1/2"
                    style={{
                      width: dashWidth,
                      borderTop: "2px dashed rgba(255,213,79,.7)",
                    }}
                  />
                  {/* glowing knob */}
                  <div
                    className="absolute top-[2px]"
                    style={{
                      left: bulletLeft,
                      width: `${BULLET}px`,
                      height: `${BULLET}px`,
                      borderRadius: "9999px",
                      background:
                        "radial-gradient(circle at 30% 30%, #ffe680, #ffcc33 60%, #d6a500)",
                      boxShadow: "0 0 10px rgba(255, 204, 51, .7)",
                      border: "2px solid rgba(0,0,0,.2)",
                    }}
                  />
                </div>

                {/* right value */}
                <div className="text-[#ffd54f] text-right font-bold">
                  {row.value.toFixed(2)}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 text-sm text-[#aa8705] leading-relaxed">
          Max velocity observed at Swing {vMaxIdx + 1} (
          {metrics.velocity[vMaxIdx].label}) at {vMax.toFixed(2)} which is an up
          swing.
        </div>
      </div>

      {/* ACCELERATION   */}
      <div className={cardCls}>
        <div className={titleCls}>ACCELERATION</div>
        <div ref={accWrapRef} style={{ width: "100%", height: 220 }}>
          <div ref={accChartRef} style={{ width: "100%", height: "100%" }} />
          <div
            ref={accOverlayRef}
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              zIndex: 10,
            }}
          />
        </div>
        <div className="mt-3 text-xs text-[#aa8705] leading-snug">
          Acceleration peaks at Swing 2 → Swing 3 with 1.6500.
        </div>
      </div>

      {/* MAGNITUDE   */}
      <div className={cardCls}>
        <div className={titleCls}>MAGNITUDE</div>
        <div ref={magRef} className="space-y-4">
          {magnitude.map((row, i) => {
            const max = Math.max(...magnitude.map((m) => m.value));
            const pct = Math.max(2, Math.round((row.value / max) * 100));
            return (
              <div key={row.label} className="flex items-center gap-4">
                <div className="w-24 text-right text-sm text-gray-300/90">
                  {`SWING ${i + 1}`}
                </div>
                <div className="w-20 text-sm text-gray-300/90">{row.label}</div>
                <div className="flex-1">
                  <div
                    className="h-6 rounded-full"
                    style={{
                      background:
                        "linear-gradient(90deg, #ffd780 0%, #ffcc33 60%, #ffb300 100%)",
                      width: `${pct}%`,
                      boxShadow: "0 0 10px rgba(255, 204, 51, .45) inset",
                    }}
                  />
                </div>
                <div className="w-10 text-sm text-gray-300/90">{row.value}</div>
              </div>
            );
          })}
        </div>
        <div className="mt-3 text-xs text-[#aa8705] leading-snug">
          Peak magnitude occurs at C–D.
        </div>
      </div>
    </div>
  );
}
