"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createChart, CandlestickSeries, LineStyle, ColorType } from "lightweight-charts";
import { DATA } from "@/data/data";
import SectorOverview from "./SectorOverview";
import SectorComparison from "./SectorCamparision";
import VAMPanels from "./VAMPanels";

//  helpers
const round1 = (n: any) => (typeof n === "number" ? Number(n.toFixed(1)) : n);
const pct = (a: any, b: any) =>
  a == null || b == null ? null : ((a - b) / b) * 100;
const fmtTime = (unixSec: any) =>
  new Date(unixSec * 1000).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });

const formatBucketLabel = (unixSeconds: any, timeframe: any) => {
  const d = new Date(unixSeconds * 1000);
  const pad = (n: any) => String(n).padStart(2, "0");
  let H = d.getHours();
  let M = d.getMinutes();
  if (timeframe === "5m" || timeframe === "15m") {
    M = M < 30 ? 0 : 30;
    return `${pad(H)}:${pad(M)}`;
  }
  if (timeframe === "1h") return `${pad(H)}:00`;
  return `${pad(H)}:${pad(M)}`;
};

// DOM makers
function makeTag(text: any, bg: any = "#2563eb", title: any = ""): any {
  const el: any = document.createElement("div");
  el.style.position = "absolute";
  el.style.zIndex = "5";
  el.style.transform = "translate(-50%, -100%)";
  el.style.padding = "2px 6px";
  el.style.fontSize = "11px";
  el.style.fontWeight = "700";
  el.style.lineHeight = "1";
  el.style.color = "#fff";
  el.style.background = bg;
  el.style.borderRadius = "6px";
  el.style.pointerEvents = "auto";
  el.style.whiteSpace = "nowrap";
  el.textContent = text;
  el.title = title || text;

  const tip: any = document.createElement("div");
  tip.style.position = "absolute";
  tip.style.left = "50%";
  tip.style.bottom = "-5px";
  tip.style.transform = "translateX(-50%)";
  tip.style.width = "0";
  tip.style.height = "0";
  tip.style.borderLeft = "5px solid transparent";
  tip.style.borderRight = "5px solid transparent";
  tip.style.borderTop = `5px solid ${bg}`;
  el.appendChild(tip);
  return el;
}

function makePill(
  text: any,
  bg: any = "#f59e0b",
  fg: any = "#111827",
  title: any = ""
): any {
  const el: any = document.createElement("div");
  el.style.position = "absolute";
  el.style.zIndex = "4";
  el.style.transform = "translateY(-50%)";
  el.style.padding = "2px 6px";
  el.style.fontSize = "11px";
  el.style.fontWeight = "700";
  el.style.color = fg;
  el.style.background = bg;
  el.style.borderRadius = "6px";
  el.style.pointerEvents = "auto";
  el.style.whiteSpace = "nowrap";
  el.textContent = text;
  el.title = title || text;
  return el;
}

function makeZoneLabel(text: any): any {
  const el: any = document.createElement("div");
  el.style.position = "absolute";
  el.style.zIndex = "3";
  el.style.transform = "translate(-50%, -120%)";
  el.style.padding = "2px 6px";
  el.style.fontSize = "10px";
  el.style.fontWeight = "700";
  el.style.color = "#111827";
  el.style.background = "#e879f9";
  el.style.borderRadius = "6px";
  el.style.pointerEvents = "auto";
  el.style.whiteSpace = "nowrap";
  el.textContent = text;
  el.title = text;
  return el;
}

// =================================================================

export default function SigleChartPanel() {
  const baseURL: any = process.env.NEXT_PUBLIC_API_BASE_URL;
  const containerRef: any = useRef(null);
  const [hover, setHover]: any = useState(null);
  const [showOverlays, setShowOverlays]: any = useState(false);

  const [symbol, setSymbol]: any = useState(DATA[0]?.chart_data.symbol || "");
  const [timeframe, setTimeframe]: any = useState("1h");

  const symbolEntry: any = DATA.find(
    (d: any) => d.chart_data.symbol === symbol
  );
  const chartData: any = symbolEntry?.chart_data?.[timeframe];

  // sector cards
  const highlights: any = symbolEntry?.chart_data?.highlights;
  const infrastructure: any = symbolEntry?.chart_data?.infrastructure;
  const itServices: any = symbolEntry?.chart_data?.itServices;
  const financial: any = symbolEntry?.chart_data?.financial;
  const banking: any = symbolEntry?.chart_data?.banking;
  const pharma: any = symbolEntry?.chart_data?.pharma;

  // V/A/M
  const metricVel: any = chartData?.metrics?.velocity || [];
  const metricAcc: any = chartData?.metrics?.acceleration || [];
  const metricMag: any = chartData?.metrics?.magnitude || [];

  // overlays from annotations
  const { supports, resistances, testArea, swingAnns }: any = useMemo(() => {
    const anns: any = chartData?.annotations || [];
    return {
      supports: anns.filter((a: any) => a.annotation_type === "support_band"),
      resistances: anns.filter(
        (a: any) => a.annotation_type === "resistance_band"
      ),
      testArea:
        anns.find((a: any) => a.annotation_type === "test_area") || null,
      swingAnns: anns.filter(
        (a: any) => a.shape_type === "triangle" && a.center?.time
      ),
    };
  }, [chartData]);

  function classifySwingLabels(swingAnnsInput: any = []): any {
    const sorted: any = [...swingAnnsInput].sort(
      (a: any, b: any) => a.center.time - b.center.time
    );

    let lastHigh: any = null;
    let lastLow: any = null;

    return sorted.map((a: any) => {
      const price: any = Number(a.center?.price);
      const isLow: any = a.annotation_type === "swing_low";
      let kind: any;

      if (isLow) {
        if (lastLow == null) kind = "Low";
        else if (price < lastLow) kind = "Lower Low";
        else if (price > lastLow) kind = "Higher Low";
        else kind = "Equal Low";
        lastLow = price;
      } else {
        if (lastHigh == null) kind = "High";
        else if (price > lastHigh) kind = "Higher High";
        else if (price < lastHigh) kind = "Lower High";
        else kind = "Equal High";
        lastHigh = price;
      }
      return { ...a, __swingKind: kind };
    });
  }

  useEffect(() => {
    if (!chartData) return;
    const el: any = containerRef.current;
    if (!el) return;

    const chart: any = createChart(el, {
      width: el.clientWidth,
      height: 420,
      layout: {
        background: { type: ColorType.Solid, color: "#0f1115" },
        textColor: "#e5e7eb",
         attributionLogo:false,
      },
      rightPriceScale: { borderVisible: false },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: (time: any) => formatBucketLabel(time, timeframe),
      },
      grid: { vertLines: { visible: false }, horzLines: { visible: false } },
      crosshair: { mode: 0 },
    });

    // keep original style; add a safe fallback to avoid runtime assert
    const series: any =
      chart.addSeries?.(CandlestickSeries as any, {
        upColor: "#11a071",
        downColor: "#be1314",
        wickUpColor: "#17c964",
        wickDownColor: "#f31260",
        borderVisible: false,
      }) ??
      chart.addCandlestickSeries?.({
        upColor: "#11a071",
        downColor: "#be1314",
        wickUpColor: "#17c964",
        wickDownColor: "#f31260",
        borderVisible: false,
      });

    series.setData(chartData.candles);
    chart.timeScale().fitContent?.();

    // CURRENT PRICE (only dotted line we keep)
    if (chartData?.candles?.length) {
      const lastC: any = chartData.candles.at(-1);
      if (lastC?.close != null) {
        series.createPriceLine?.({
          price: round1(lastC.close),
          color: "#f58319",
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
          title: `${round1(lastC.close)}`,
        });
      }
    }

    // SUPPORT/RESISTANCE LINES + PILLS
    const SR_COLOR: any = { support: "#3bd292", resistance: "#f0461e" };

    const srAnns: any = (chartData.annotations || []).filter(
      (a: any) =>
        a.shape_type === "line" &&
        (a.annotation_type === "support_band" ||
          a.annotation_type === "resistance_band")
    );

    const srLines: any[] = [];
    srAnns.forEach((a: any) => {
      const price: any = a.points?.[0]?.price;
      if (typeof price !== "number") return;
      const color: any =
        a.annotation_type === "support_band"
          ? SR_COLOR.support
          : SR_COLOR.resistance;

      const line: any = series.createPriceLine({
        price: round1(price),
        color,
        lineWidth: 2,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: false,
      });
      srLines.push(line);
    });
    if (!showOverlays) {
      try {
        srLines.forEach((ln: any) => series.removePriceLine?.(ln));
      } catch {}
    }

    const srOverlay: any = document.createElement("div");
    srOverlay.style.position = "absolute";
    srOverlay.style.inset = "0";
    srOverlay.style.pointerEvents = "none";
    srOverlay.style.zIndex = "3";
    el.appendChild(srOverlay);
    srOverlay.style.display = showOverlays ? "block" : "none";

    const makeSRPill = (text: any, bg: any) => {
      const pill: any = document.createElement("div");
      pill.style.position = "absolute";
      pill.style.transform = "translateY(-50%)";
      pill.style.padding = "2px 6px";
      pill.style.fontSize = "11px";
      pill.style.fontWeight = "700";
      pill.style.lineHeight = "1";
      pill.style.color = "#fff";
      pill.style.background = bg;
      pill.style.borderRadius = "6px";
      pill.style.whiteSpace = "nowrap";
      pill.style.pointerEvents = "none";
      pill.textContent = text;
      return pill;
    };

    const srPills: any = srAnns.map((a: any) => {
      const isSupport: any = a.annotation_type === "support_band";
      const bg: any = isSupport ? SR_COLOR.support : SR_COLOR.resistance;
      const pill: any = makeSRPill(
        a.text || (isSupport ? "Support" : "Resistance"),
        bg
      );
      srOverlay.appendChild(pill);
      return { pill, price: a.points?.[0]?.price };
    });

    const placeSR = (): any => {
      const toY: any = (p: any) => series.priceToCoordinate(p);
      const range: any = chart.timeScale().getVisibleRange?.();

      let leftX: any = el.clientWidth * 0.05;
      if (range && range.from != null) {
        const x: any = chart.timeScale().timeToCoordinate(range.from);
        if (x != null) leftX = x + 8;
      }

      srPills.forEach(({ pill, price }: any) => {
        const y: any = toY(price);
        pill.style.display = y == null ? "none" : "block";
        if (y != null) {
          pill.style.left = `${leftX}px`;
          pill.style.top = `${y}px`;
        }
      });
    };

    setTimeout(placeSR, 0);
    const unsubSR: any = chart
      .timeScale()
      .subscribeVisibleTimeRangeChange?.(placeSR);
    const roSR: any = new ResizeObserver(() => {
      chart.applyOptions({ width: el.clientWidth });
      placeSR();
    });
    roSR.observe(el);

    // overlay layer
    const overlay: any = document.createElement("div");
    overlay.style.position = "absolute";
    overlay.style.inset = "0";
    overlay.style.zIndex = "999";
    overlay.style.pointerEvents = "none";
    el.appendChild(overlay);
    overlay.style.display = showOverlays ? "block" : "none";

    const objects: any[] = [];

    const swingsWithKind: any = classifySwingLabels(swingAnns || []);
    swingsWithKind.forEach((a: any) => {
      const isLow: any = a.annotation_type === "swing_low";
      const abbr: any = isLow ? "SL" : "SH";
      const pivotText: any = a.pivot ? ` (${a.pivot})` : "";
      const kindText: any = a.__swingKind ? ` ${a.__swingKind}` : "";
      const label: any = `${abbr}${pivotText}${kindText}`.trim();

      const title: any = `${isLow ? "Swing Low" : "Swing High"} • ${
        a.__swingKind || ""
      } • ${round1(a.center?.price)}`;
      const tag: any = makeTag(label, "#2563eb", title);

      overlay.appendChild(tag);
      objects.push({
        type: "swing",
        el: tag,
        time: a.center.time,
        price: a.center.price,
      });
    });

    const zones: any[] = [];
    if (testArea?.points?.length >= 2) {
      const top: any = testArea.points[0];
      const bottom: any = testArea.points[1];

      const zone: any = document.createElement("div");
      zone.style.position = "absolute";
      zone.style.zIndex = "1";
      zone.style.background = "rgba(168, 85, 247, 0.12)";
      zone.style.border = "1px dotted #a855f7";
      zone.style.borderRadius = "4px";
      zone.style.pointerEvents = "none";
      overlay.appendChild(zone);

      const labelText: any =
        typeof testArea.time_in_zone_pct === "number"
          ? `${testArea.time_in_zone_pct}% Time in Zone`
          : testArea.text || "Test Area";
      const zLabel: any = makeZoneLabel(labelText);
      overlay.appendChild(zLabel);

      zones.push({
        zone,
        zLabel,
        t1: top.time,
        t2: bottom.time,
        p1: top.price,
        p2: bottom.price,
      });
    }

    const place = (): any => {
      const toX: any = (t: any) => chart.timeScale().timeToCoordinate(t);
      const toY: any = (p: any) => series.priceToCoordinate(p);

      objects.forEach((o: any) => {
        if (o.type === "swing") {
          const x: any = toX(o.time);
          const y: any = toY(o.price);
          o.el.style.display = x == null || y == null ? "none" : "block";
          if (x != null && y != null) {
            o.el.style.left = `${x}px`;
            o.el.style.top = `${y}px`;
          }
        }
      });

      zones.forEach((z: any) => {
        const x1: any = toX(z.t1);
        const x2: any = toX(z.t2);
        const y1: any = toY(z.p1);
        const y2: any = toY(z.p2);
        if ([x1, x2, y1, y2].some((v: any) => v == null)) {
          z.zone.style.display = "none";
          z.zLabel.style.display = "none";
          return;
        }
        z.zone.style.display = "block";
        z.zLabel.style.display = "block";
        const left: any = Math.min(x1, x2);
        const right: any = Math.max(x1, x2);
        const top: any = Math.min(y1, y2);
        const bottom: any = Math.max(y1, y2);
        z.zone.style.left = `${left}px`;
        z.zone.style.top = `${top}px`;
        z.zone.style.width = `${right - left}px`;
        z.zone.style.height = `${bottom - top}px`;
        z.zLabel.style.left = `${(left + right) / 2}px`;
        z.zLabel.style.top = `${top}px`;
      });
    };

    setTimeout(place, 0);
    const unsubRange: any = chart
      .timeScale()
      .subscribeVisibleTimeRangeChange?.(place);
    const ro: any = new ResizeObserver(() => {
      chart.applyOptions({ width: el.clientWidth });
      place();
    });
    ro.observe(el);

    const onMove = (param: any) => {
      const point: any = param?.seriesData?.get?.(series);
      setHover(point && typeof point.open === "number" ? point : null);
    };
    chart.subscribeCrosshairMove(onMove);

    return () => {
      try {
        unsubSR &&
          chart.timeScale().unsubscribeVisibleTimeRangeChange?.(placeSR);
      } catch {}
      try {
        roSR.disconnect();
      } catch {}
      try {
        el.removeChild(srOverlay);
      } catch {}

      try {
        chart.unsubscribeCrosshairMove(onMove);
      } catch {}
      try {
        unsubRange &&
          chart.timeScale().unsubscribeVisibleTimeRangeChange?.(place);
      } catch {}
      try {
        ro.disconnect();
      } catch {}
      try {
        el.removeChild(overlay);
      } catch {}
      try {
        chart.remove();
      } catch {}
    };
  }, [
    chartData,
    timeframe,
    supports,
    resistances,
    testArea,
    swingAnns,
    showOverlays,
  ]);

  

  const last: any = chartData?.candles?.at?.(-1);
  const show: any = hover || last;
  const changeAbs: any = show ? round1(show.close - show.open) : null;
  const changePct: any = show ? round1(pct(show.close, show.open)) : null;
  const isUp: any = show ? show.close - show.open >= 0 : false;

  return (
    <main className="h-auto bg-[#0f1115] rounded-2xl text-gray-200 p-4">
      <div className="max-w-[1100px] mx-auto mt-6 space-y-3">
        {/* selectors */}
        <div className="flex gap-4">
          <select
            value={symbol}
            onChange={(e: any) => setSymbol(e.target.value)}
            className="rounded bg-[#1b1f27] p-2"
          >
            {Array.from(new Set(DATA.map((d: any) => d.chart_data.symbol))).map(
              (s: any) => (
                <option key={s} value={s}>
                  {s}
                </option>
              )
            )}
          </select>
          <select
            value={timeframe}
            onChange={(e: any) => setTimeframe(e.target.value)}
            className="rounded bg-[#1b1f27] p-2"
          >
            <option value="1h">1h</option>
            <option value="15m">15m</option>
            <option value="5m">5m</option>
          </select>
          <label className="ml-auto inline-flex items-center gap-3 select-none">
            <span className="text-xs text-gray-300/80">
              Show Support & Resistance
            </span>

            <span
              role="switch"
              aria-checked={showOverlays}
              tabIndex={0}
              onClick={() => setShowOverlays((s: any) => !s)}
              onKeyDown={(e: any) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setShowOverlays((s: any) => !s);
                }
              }}
              className={[
                "group relative inline-flex h-6 w-12 cursor-pointer items-center rounded-full",
                "ring-1 transition-all duration-200",
                showOverlays
                  ? "bg-amber-500/90 ring-amber-300/30 shadow-[0_0_12px_rgba(245,158,11,0.45)]"
                  : "bg-[#232833] ring-white/5",
              ].join(" ")}
            >
              {/* knob */}
              <span
                className={[
                  "absolute left-1 h-4 w-4 rounded-full bg-white shadow",
                  "transition-transform duration-200",
                  showOverlays ? "translate-x-6" : "translate-x-0",
                ].join(" ")}
              />

              {/* ON/OFF micro-label */}
              <span
                className={[
                  "absolute right-1 text-[10px] font-semibold tracking-wide",
                  "transition-opacity duration-200",
                  showOverlays
                    ? "opacity-90 text-white"
                    : "opacity-60 text-gray-300",
                ].join(" ")}
              >
                {showOverlays ? "ON" : "OFF"}
              </span>
            </span>
          </label>
        </div>

        {/* card header */}
        <div
          className="rounded-2xl border border-[#2a2e37] bg-[#0f1115] p-3 shadow-inner"
          style={{ boxShadow: "0 0 0 1px #1b1f27 inset" }}
        >
          <div className="mb-2 flex items-center justify-between text-sm">
            <div className="flex flex-wrap items-baseline gap-3">
              <strong className="tracking-wide font-semibold">{symbol}</strong>
              <span>•</span>
              <span>{timeframe}</span>
              {chartData && show && (
                <span className="opacity-80">
                  O <b className="text-red-500">{round1(show.open)}</b>
                  &nbsp;&nbsp; H{" "}
                  <b className="text-red-500">{round1(show.high)}</b>
                  &nbsp;&nbsp; L{" "}
                  <b className="text-red-500">{round1(show.low)}</b>
                  &nbsp;&nbsp; C{" "}
                  <b className="text-red-500">{round1(show.close)}</b>
                  <span
                    className={`ml-2 font-semibold ${
                      isUp ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {isUp ? "+" : ""}
                    {changeAbs} ({isUp ? "+" : ""}
                    {changePct}%)
                  </span>
                </span>
              )}
            </div>
            <div className="text-xs opacity-70">
              {chartData &&
                `Last updated ${fmtTime(chartData.candles.at(-1).time)}`}
            </div>
          </div>

          {/* chart canvas + overlay */}
          <div
            ref={containerRef}
            className="w-full h-[420px] rounded-xl overflow-hidden relative"
          />
        </div>
      </div>
    </main>
  );
}
