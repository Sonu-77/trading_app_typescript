"use client";

import { useEffect, useRef, useState } from "react";
import {
  createChart,
  ColorType,
  CandlestickSeries,
  AreaSeries,
  LineStyle,
  ISeriesApi,
  IPriceLine,
} from "lightweight-charts";

/* ---------- helpers ---------- */
const round1 = (n: number) => Number(n.toFixed(1));
const pct = (a: number, b: number) => ((a - b) / b) * 100;
const fmtTime = (unixSec: any) =>
  typeof unixSec === "number"
    ? new Date(unixSec * 1000).toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

/** Format the x-axis as just the hour (0-23) from a unix seconds timestamp */
const hourTick = (unixSec: number | string) => {
  const t =
    typeof unixSec === "number" ? unixSec * 1000 : Date.parse(unixSec as string);
  if (Number.isNaN(t)) return "";
  return new Date(t).getHours().toString();
};

/* ---------- component ---------- */
export default function MultiPaneCandlesArea() {
  const containerRef = useRef<HTMLDivElement>(null);

  // UI header (static symbol/timeframe)
  const symbol = "AAPL";
  const timeframe = "1h";

  // --- Static demo data with hourly timestamps (unix seconds) ---
  // 10 sequential hours on the same day
  const baseTs = Math.floor(Date.UTC(2024, 10, 21, 9, 0, 0) / 1000); // 2024-11-21 09:00 UTC
  const H = (h: number) => baseTs + h * 3600;

  const candles:any = [
    { time: H(0), open: 151.2, high: 153.0, low: 150.8, close: 152.6 },
    { time: H(1), open: 152.6, high: 153.8, low: 151.9, close: 153.3 },
    { time: H(2), open: 153.3, high: 154.0, low: 152.3, close: 152.8 },
    { time: H(3), open: 152.8, high: 153.6, low: 151.6, close: 151.9 },
    { time: H(4), open: 151.9, high: 152.7, low: 151.1, close: 152.0 },
    { time: H(5), open: 152.0, high: 152.9, low: 150.9, close: 151.2 },
    { time: H(6), open: 151.2, high: 152.5, low: 150.7, close: 151.9 },
    { time: H(7), open: 151.9, high: 153.1, low: 151.4, close: 152.7 },
    { time: H(8), open: 152.7, high: 154.2, low: 152.6, close: 153.8 },
    { time: H(9), open: 153.8, high: 155.0, low: 153.2, close: 154.6 },
  ];

  const area = candles.map((c:any, i:any) => ({
    time: c.time,
    value: 50 + Math.sin(i / 2) * 5 + (i * 0.6), // simple shaped demo values
  }));

  const last = candles[candles.length - 1];

  // header values (hover or last)
  const [hover, setHover] = useState<null | {
    time?: number | string;
    open: number;
    high: number;
    low: number;
    close: number;
  }>(null);
  const show = hover ?? last ?? null;
  const changeAbs = show ? round1(show.close - show.open) : null;
  const changePct = show ? round1(pct(show.close, show.open)) : null;
  const isUp = show ? show.close - show.open >= 0 : false;

  // SR toggle
  const [showSR, setShowSR] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;

    // Chart
    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: "#0f1115" },
        textColor: "#dadfe7",
        attributionLogo:false,
      },
      grid: { vertLines: { visible: false }, horzLines: { visible: false } },
      crosshair: { mode: 0 },
      rightPriceScale: { borderColor: "#2a2e37" },
      timeScale: {
        borderColor: "#2a2e37",
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: (t:any) => hourTick(t),
      },

      // Enable squeeze/expand on wheel + pan
      handleScroll: { mouseWheel: false, pressedMouseMove: true },
      handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: true },

      width: containerRef.current.clientWidth,
      height: 470, // total height for both panes
    });

    // --- Create the series in pane 0 and pane 1 (v5 signature) ---
    const candleSeries = chart.addSeries(
      CandlestickSeries,
      {
        upColor: "#11a071",
        downColor: "#be1314",
        wickUpColor: "#17c964",
        wickDownColor: "#f31260",
        borderVisible: false,
        priceLineVisible: true,
      },
      0
    ) as ISeriesApi<"Candlestick">;

    const areaSeries = chart.addSeries(
      AreaSeries,
      {
        lineColor: "#4dabf7",
        topColor: "rgba(77, 171, 247, 0.35)",
        bottomColor: "rgba(77, 171, 247, 0.05)",
        lineWidth: 2,
        priceLineVisible: false,
        crosshairMarkerVisible: true,
      },
      1
    );

    // Adjust pane heights
    const panes = chart.panes();
    if (panes[0] && panes[1]) {
      panes[0].setHeight(320);
      panes[1].setHeight(150);
    }

    // Data
    candleSeries.setData(candles);
    areaSeries.setData(area);
    chart.timeScale().fitContent();

    // Current price dotted line on candles
    if (last) {
      candleSeries.createPriceLine({
        price: last.close,
        color: "#f58319",
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: `${last.close.toFixed(2)}`,
      });
    }

    // --- Support/Resistance (toggle-able) ---
    // Demo SR prices (static)
    const SUPPORTS = [151.0, 150.5];
    const RESISTANCES = [154.0, 155.0];
    let srLines: IPriceLine[] = [];

    const drawSR = () => {
      // remove existing
      srLines.forEach((l) => candleSeries.removePriceLine(l));
      srLines = [];
      if (!showSR) return;

      for (const p of SUPPORTS) {
        srLines.push(
          candleSeries.createPriceLine({
            price: p,
            color: "#3bd292",
            lineWidth: 2,
            lineStyle: LineStyle.Dotted,
            axisLabelVisible: true,
            title: "Support",
          })
        );
      }
      for (const p of RESISTANCES) {
        srLines.push(
          candleSeries.createPriceLine({
            price: p,
            color: "#f0461e",
            lineWidth: 2,
            lineStyle: LineStyle.Dotted,
            axisLabelVisible: true,
            title: "Resistance",
          })
        );
      }
    };

    drawSR(); // initial according to state

    

    // Crosshair → header values
    const onMove = (param: any) => {
      // v5 can expose either .seriesPrices or .seriesData depending on build
      const data =
        param?.seriesPrices?.get?.(candleSeries) ??
        param?.seriesData?.get?.(candleSeries);

      if (!param || param.time === undefined || !data) {
        setHover(null);
        return;
      }
      setHover({ time: param.time, ...data });
    };
    chart.subscribeCrosshairMove(onMove);

    // Resize responsive
    const ro = new ResizeObserver(() => {
      if (!containerRef.current) return;
      chart.applyOptions({ width: containerRef.current.clientWidth });
    });
    ro.observe(containerRef.current);

    return () => {
      // cleanup
      srLines.forEach((l) => {
        try {
          candleSeries.removePriceLine(l);
        } catch {}
      });
      chart.unsubscribeCrosshairMove(onMove);
      ro.disconnect();
      chart.remove();
    };
  }, [showSR]); // re-run to apply/remove S/R

  return (
    <>
    {/* SR toggle */}
        <label className="inline-flex items-center gap-3 select-none">
          <span className="text-xs text-gray-300/80">Show Support & Resistance</span>
          <span
            role="switch"
            aria-checked={showSR}
            tabIndex={0}
            onClick={() => setShowSR((s) => !s)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setShowSR((s) => !s);
              }
            }}
            className={[
              "group relative inline-flex h-6 w-12 cursor-pointer items-center rounded-full",
              "ring-1 transition-all duration-200",
              showSR
                ? "bg-amber-500/90 ring-amber-300/30 shadow-[0_0_12px_rgba(245,158,11,0.45)]"
                : "bg-[#232833] ring-white/5",
            ].join(" ")}
          >
            <span
              className={[
                "absolute left-1 h-4 w-4 rounded-full bg-white shadow",
                "transition-transform duration-200",
                showSR ? "translate-x-6" : "translate-x-0",
              ].join(" ")}
            />
            <span
              className={[
                "absolute right-1 text-[10px] font-semibold tracking-wide",
                "transition-opacity duration-200",
                showSR ? "opacity-90 text-white" : "opacity-60 text-gray-300",
              ].join(" ")}
            >
              {showSR ? "ON" : "OFF"}
            </span>
          </span>
        </label>
    <div
      className="rounded-2xl border border-[#2a2e37] bg-[#0f1115] p-3"
      style={{ boxShadow: "0 0 0 1px #1b1f27 inset" }}
    >
      
      {/* header */}
      <div className="mb-2 flex items-center justify-between text-sm">
        <div className="flex flex-wrap items-baseline gap-3">
          <strong className="tracking-wide font-semibold">{symbol}</strong>
          <span>•</span>
          <span>{timeframe}</span>
          {show && (
            <span className="opacity-80">
              O <b className="text-red-500">{round1(show.open)}</b>
              &nbsp;&nbsp; H <b className="text-red-500">{round1(show.high)}</b>
              &nbsp;&nbsp; L <b className="text-red-500">{round1(show.low)}</b>
              &nbsp;&nbsp; C <b className="text-red-500">{round1(show.close)}</b>
              {changeAbs != null && changePct != null && (
                <span
                  className={`ml-2 font-semibold ${
                    isUp ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {isUp ? "+" : ""}
                  {changeAbs} ({isUp ? "+" : ""}
                  {changePct}%)
                </span>
              )}
            </span>
          )}
        </div>

         <div className="text-xs opacity-70">
                {last?.time != null ? `Last updated ${fmtTime(last.time)}` : ""}
              </div>
      </div>

      {/* chart container */}
      <div
        ref={containerRef}
        className="w-full rounded-xl overflow-hidden"
        style={{ height: 470 }}
        aria-label="Multi-pane (Candles + Area) — Lightweight Charts v5"
      />
    </div>
    </>
  );
}
