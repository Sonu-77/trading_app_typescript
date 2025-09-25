"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createChart, CandlestickSeries, LineStyle, ColorType } from "lightweight-charts";
import { DATA } from "@/data/data";
import SectorOverview from "./SectorOverview";
import SectorComparison from "./SectorCamparision";
import VAMPanels from "./VAMPanels";
import SigleChartPanel from "./SingleChartPanel";
import SigleChartAPI from "./SingleChartApi";
import SwingMetricsCharts from "./SwingMetricsCharts";
import MultiplaneChart from "./MultiplaneChart";
import MultiPaneCandlesArea from "./MultiplaneChart";

/* ----------------------------- helpers ----------------------------- */
const round1 = (n: any) => (typeof n === "number" ? Number(n.toFixed(1)) : n);
const pct = (a: number | null, b: number | null) =>
  a == null || b == null ? null : ((a - b) / b) * 100;
const fmtTime = (unixSec: number) =>
  new Date(unixSec * 1000).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });

const formatBucketLabel = (unixSeconds: number, timeframe: string) => {
  const d = new Date(unixSeconds * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  let H = d.getHours();
  let M = d.getMinutes();
  if (timeframe === "5m" || timeframe === "15m") {
    M = M < 30 ? 0 : 30;
    return `${pad(H)}:${pad(M)}`;
  }
  if (timeframe === "1h") return `${pad(H)}:00`;
  return `${pad(H)}:${pad(M)}`;
};

/* -------- tiny DOM makers (markers sit ON TOP of candles) ---------- */
function makeTag(text: string, bg = "#2563eb", title = "") {
  const el = document.createElement("div");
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
  const tip = document.createElement("div");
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

function makeZoneLabel(text: string) {
  const el = document.createElement("div");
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

/* -------- swing classifier (Higher/Lower H/L) ---------- */
function classifySwingLabels(swingAnns: any[] = []) {
  const sorted = [...swingAnns].sort((a, b) => a.center.time - b.center.time);
  let lastHigh: number | null = null;
  let lastLow: number | null = null;

  return sorted.map((a) => {
    const price = Number(a.center?.price);
    const isLow = a.annotation_type === "swing_low";
    let kind: string;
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

/* =================================================================== */
/*                          Reusable Chart Panel                        */
/* =================================================================== */
function ChartPanel({
  symbolEntry,
  timeframe,
  onChangeTimeframe,
  showOverlays = true,
}: {
  symbolEntry: any;
  timeframe: "5m" | "15m" | "1h";
  onChangeTimeframe: (tf: "5m" | "15m" | "1h") => void;
  showOverlays?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hover, setHover] = useState<any>(null);

  const chartData = symbolEntry?.chart_data?.[timeframe];

  // pick overlays from annotations for THIS timeframe
  const { supports, resistances, testArea, swingAnns } = useMemo(() => {
    const anns = chartData?.annotations || [];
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

  useEffect(() => {
    if (!chartData || !containerRef.current) return;
    const el = containerRef.current;

    const chart = createChart(el, {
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
        tickMarkFormatter: (time: any) =>
          formatBucketLabel(time as any, timeframe),
      },
      grid: { vertLines: { visible: false }, horzLines: { visible: false } },
      crosshair: { mode: 0 },
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#11a071",
      downColor: "#be1314",
      wickUpColor: "#17c964",
      wickDownColor: "#f31260",
      borderVisible: false,
    });

    series.setData(chartData.candles);
    chart.timeScale().fitContent?.();

    // current price dotted line
    const lastC = chartData.candles.at(-1);
    if (lastC?.close != null) {
      series.createPriceLine?.({
        price: round1(lastC.close),
        color: "#f59e0b",
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: `${round1(lastC.close)}`,
      });
    }

    /* ------- SUPPORT/RESISTANCE dotted lines + inline pills ------- */
    const SR_COLOR = { support: "#10b981", resistance: "#ef4444" };

    const srAnns = (chartData.annotations || []).filter(
      (a: any) =>
        a.shape_type === "line" &&
        (a.annotation_type === "support_band" ||
          a.annotation_type === "resistance_band")
    );

    const srLines: any[] = [];
    srAnns.forEach((a: any) => {
      const y = a.points?.[0]?.price;
      if (typeof y !== "number") return;
      const color =
        a.annotation_type === "support_band"
          ? SR_COLOR.support
          : SR_COLOR.resistance;

      const line = series.createPriceLine({
        price: round1(y),
        color,
        lineWidth: 2,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: false,
      });
      srLines.push(line);
    });
    if (!showOverlays) {
      try {
        srLines.forEach((ln) => series.removePriceLine?.(ln));
      } catch {}
    }

    // pills at left of line inside chart
    const srOverlay = document.createElement("div");
    srOverlay.style.position = "absolute";
    srOverlay.style.inset = "0";
    srOverlay.style.pointerEvents = "none";
    srOverlay.style.zIndex = "3";
    el.appendChild(srOverlay);
    srOverlay.style.display = showOverlays ? "block" : "none";

    const makeSRPill = (text: string, bg: string) => {
      const pill = document.createElement("div");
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

    const srPills = srAnns.map((a: any) => {
      const isSupport = a.annotation_type === "support_band";
      const bg = isSupport ? SR_COLOR.support : SR_COLOR.resistance;
      const pill = makeSRPill(
        a.text || (isSupport ? "Support" : "Resistance"),
        bg
      );
      srOverlay.appendChild(pill);
      return { pill, price: a.points?.[0]?.price };
    });

    const placeSR = () => {
      const toY = (p: number) => series.priceToCoordinate(p);
      const range = chart.timeScale().getVisibleRange?.();
      let leftX = el.clientWidth * 0.05;
      if (range && (range as any).from != null) {
        const x = chart.timeScale().timeToCoordinate((range as any).from);
        if (x != null) leftX = x + 8;
      }
      srPills.forEach(({ pill, price }) => {
        const y = toY(price);
        pill.style.display = y == null ? "none" : "block";
        if (y != null) {
          pill.style.left = `${leftX}px`;
          pill.style.top = `${y}px`;
        }
      });
    };

    setTimeout(placeSR, 0);
    const unsubSR = chart
      .timeScale()
      .subscribeVisibleTimeRangeChange?.(placeSR);
    const roSR = new ResizeObserver(() => {
      chart.applyOptions({ width: el.clientWidth });
      placeSR();
    });
    roSR.observe(el);

    /* ----------------- Overlay layer for swings & zone ----------------- */
    const overlay = document.createElement("div");
    overlay.style.position = "absolute";
    overlay.style.inset = "0";
    overlay.style.zIndex = "999";
    overlay.style.pointerEvents = "none";
    el.appendChild(overlay);
    overlay.style.display = showOverlays ? "block" : "none";

    // swings
    const swingsWithKind = classifySwingLabels(swingAnns || []);
    const swingObjs = swingsWithKind.map((a: any) => {
      const isLow = a.annotation_type === "swing_low";
      const abbr = isLow ? "SL" : "SH";
      const pivotText = a.pivot ? ` (${a.pivot})` : "";
      const kindText = a.__swingKind ? ` ${a.__swingKind}` : "";
      const label = `${abbr}${pivotText}${kindText}`.trim();
      const title = `${isLow ? "Swing Low" : "Swing High"} • ${
        a.__swingKind || ""
      } • ${round1(a.center.price)}`;
      const tag = makeTag(label, "#2563eb", title);
      overlay.appendChild(tag);
      return { el: tag, time: a.center.time, price: a.center.price };
    });

    // test area
    const zones: any[] = [];
    if (testArea?.points?.length >= 2) {
      const top = testArea.points[0];
      const bot = testArea.points[1];
      const zone = document.createElement("div");
      zone.style.position = "absolute";
      zone.style.zIndex = "1";
      zone.style.background = "rgba(168,85,247,0.12)";
      zone.style.border = "1px dotted #a855f7";
      zone.style.borderRadius = "4px";
      zone.style.pointerEvents = "none";
      overlay.appendChild(zone);

      const labelText =
        typeof testArea.time_in_zone_pct === "number"
          ? `${testArea.time_in_zone_pct}% Time in Zone`
          : testArea.text || "Test Area";
      const zLabel = makeZoneLabel(labelText);
      overlay.appendChild(zLabel);

      zones.push({
        zone,
        zLabel,
        t1: top.time,
        t2: bot.time,
        p1: top.price,
        p2: bot.price,
      });
    }

    const place = () => {
      const toX = (t: number) => chart.timeScale().timeToCoordinate(t);
      const toY = (p: number) => series.priceToCoordinate(p);

      swingObjs.forEach((o) => {
        const x = toX(o.time);
        const y = toY(o.price);
        o.el.style.display = x == null || y == null ? "none" : "block";
        if (x != null && y != null) {
          o.el.style.left = `${x}px`;
          o.el.style.top = `${y}px`;
        }
      });

      zones.forEach((z) => {
        const x1 = toX(z.t1);
        const x2 = toX(z.t2);
        const y1 = toY(z.p1);
        const y2 = toY(z.p2);
        if ([x1, x2, y1, y2].some((v) => v == null)) {
          z.zone.style.display = "none";
          z.zLabel.style.display = "none";
          return;
        }
        z.zone.style.display = "block";
        z.zLabel.style.display = "block";
        const left = Math.min(x1, x2);
        const right = Math.max(x1, x2);
        const top = Math.min(y1, y2);
        const bottom = Math.max(y1, y2);
        z.zone.style.left = `${left}px`;
        z.zone.style.top = `${top}px`;
        z.zone.style.width = `${right - left}px`;
        z.zone.style.height = `${bottom - top}px`;
        z.zLabel.style.left = `${(left + right) / 2}px`;
        z.zLabel.style.top = `${top}px`;
      });
    };

    setTimeout(place, 0);
    const unsubRange = chart
      .timeScale()
      .subscribeVisibleTimeRangeChange?.(place);
    const ro = new ResizeObserver(() => {
      chart.applyOptions({ width: el.clientWidth });
      place();
    });
    ro.observe(el);

    const onMove = (param: any) => {
      const point = param?.seriesData?.get?.(series);
      setHover(point && typeof point.open === "number" ? point : null);
    };
    chart.subscribeCrosshairMove(onMove);

    return () => {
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
        chart.remove();
      } catch {}
    };
  }, [
    chartData,
    timeframe,
    showOverlays,
    swingAnns,
    supports,
    resistances,
    testArea,
  ]);

  const last = chartData?.candles?.at?.(-1);
  const show = hover || last;
  const changeAbs = show ? round1(show.close - show.open) : null;
  const changePct = show ? round1(pct(show.close, show.open)) : null;
  const isUp = show ? show.close - show.open >= 0 : false;

  return (
    <div
      className="rounded-2xl border border-[#2a2e37] bg-[#0f1115] p-3 shadow-inner"
      style={{ boxShadow: "0 0 0 1px #1b1f27 inset" }}
    >
      {/* header */}
      <div className="mb-2 flex items-center justify-between text-sm">
        <div className="flex flex-wrap items-baseline gap-3">
          <strong className="tracking-wide font-semibold">
            {symbolEntry?.chart_data?.symbol}
          </strong>
          <span>•</span>
          {/* timeframe selector for this panel */}
          <select
            value={timeframe}
            onChange={(e) => onChangeTimeframe(e.target.value as any)}
            className="rounded bg-[#1b1f27] px-2 py-1 text-xs"
          >
            <option value="5m">5m</option>
            <option value="15m">15m</option>
            <option value="1h">1h</option>
          </select>

          {chartData && show && (
            <span className="opacity-80">
              O <b className="text-red-500">{round1(show.open)}</b>&nbsp;&nbsp;
              H <b className="text-red-500">{round1(show.high)}</b>&nbsp;&nbsp;
              L <b className="text-red-500">{round1(show.low)}</b>&nbsp;&nbsp; C{" "}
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
        className="w-[520px] h-[420px] rounded-xl overflow-hidden relative"
      />
    </div>
  );
}

/* =================================================================== */
/*                              Page View                               */
/* =================================================================== */
export default function ChartView() {
  const [symbol, setSymbol] = useState(DATA[0]?.chart_data.symbol || "");
  const symbolEntry = DATA.find((d) => d.chart_data.symbol === symbol);

  // two independent timeframes
  const [timeframeA, setTimeframeA] = useState<"5m" | "15m" | "1h">("5m");
  const [timeframeB, setTimeframeB] = useState<"5m" | "15m" | "1h">("15m");

  // overlays toggle (applies to both charts)
  const [showOverlays, setShowOverlays] = useState(true);

  // choose which panel feeds the metrics (left panel by default)
  const metricsSource = symbolEntry?.chart_data?.[timeframeA];
  const metricVel = metricsSource?.metrics?.velocity || [];
  const metricAcc = metricsSource?.metrics?.acceleration || [];
  const metricMag = metricsSource?.metrics?.magnitude || [];

  // sector cards
  const highlights = symbolEntry?.chart_data?.highlights;
  const infrastructure = symbolEntry?.chart_data?.infrastructure;
  const itServices = symbolEntry?.chart_data?.itServices;
  const financial = symbolEntry?.chart_data?.financial;
  const banking = symbolEntry?.chart_data?.banking;
  const pharma = symbolEntry?.chart_data?.pharma;

  return (
    <main className="min-h-screen bg-[#0f0f0f] rounded-2xl text-gray-200 p-4">
      <div className="max-w-[1180px] mx-auto mt-6 space-y-4">
        <div className="mt-2">
          {" "}
          <h3 className="text-3xl  ">Multipane chart TimeFrame</h3>{" "}
        </div>
        <MultiPaneCandlesArea />
        <div className="px-4 sm:px-6 lg:px-8">
          <h3 className="mt-2 mb-4 text-3xl font-semibold tracking-tight">
            Multiple Charts
          </h3>

          {/* Layout */}
          <div className="grid gap-6 lg:grid-cols-[420px_minmax(0,1fr)]">
            {/* Left: chart column (fixed width on lg+) */}
            <div className="flex flex-col">
              {/* Card wrapper for consistent padding/border/shadow */}
              {/* <div
                className="rounded-2xl border border-[#2a2e37] bg-[#0f1115] p-3 shadow-inner"
                style={{ boxShadow: "0 0 0 1px #1b1f27 inset" }}
              > */}
                {/* Make the chart expand to column width */}
                <SigleChartAPI />
              {/* </div> */}
            </div>

            {/* Right: sector overview (flexible) */}
            <div className="min-w-0">
              <SectorOverview
                highlights={highlights}
                infrastructure={infrastructure}
                itServices={itServices}
                financial={financial}
                banking={banking}
                pharma={pharma}
              />
            </div>
          </div>
        </div>

        <div className="mt-2">
          {" "}
          <h3 className="text-3xl  ">Api chart TimeFrame</h3>{" "}
        </div>
        <SigleChartAPI />
        <main className="min-h-screen bg-[#0b0d11] text-gray-200 p-6">
          <SwingMetricsCharts />
        </main>
        <div className="mt-2">
          {" "}
          <h3 className="text-3xl  ">Single TimeFrame</h3>{" "}
        </div>
        <SigleChartPanel />

        {/* top selectors */}
        <div className="flex items-center gap-4">
          <select
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            className="rounded bg-[#1b1f27] p-2"
          >
            {Array.from(new Set(DATA.map((d) => d.chart_data.symbol))).map(
              (s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              )
            )}
          </select>

          <label className="ml-auto inline-flex items-center gap-3 select-none">
            <span className="text-xs text-gray-300/80">
              Show Support & Resistance
            </span>

            <button
              type="button"
              role="switch"
              aria-checked={showOverlays}
              aria-label="Show Support and Resistance"
              onClick={() => setShowOverlays((s) => !s)}
              className={[
                "group relative inline-flex h-6 w-12 items-center rounded-full cursor-pointer",
                "ring-1 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-amber-400/60",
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
            </button>
          </label>
        </div>
        {/* two charts side-by-side */}
        <div className="mt-2">
          {" "}
          <h3 className="text-3xl capitalize ">
            Multiple Timeframe - same asset, different timeframe
          </h3>{" "}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <ChartPanel
            symbolEntry={symbolEntry}
            timeframe={timeframeA}
            onChangeTimeframe={setTimeframeA}
            showOverlays={showOverlays}
          />
          <ChartPanel
            symbolEntry={symbolEntry}
            timeframe={timeframeB}
            onChangeTimeframe={setTimeframeB}
            showOverlays={showOverlays}
          />
        </div>

        {/* Velocity / Acceleration / Magnitude (from left panel timeframe) */}
        <VAMPanels
          velocity={metricVel}
          acceleration={metricAcc}
          magnitude={metricMag}
        />

        {/* Optional: sector sections */}
        <SectorOverview
          highlights={highlights}
          infrastructure={infrastructure}
          itServices={itServices}
          financial={financial}
          banking={banking}
          pharma={pharma}
        />
        <SectorComparison />
      </div>
    </main>
  );
}
