"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createChart, CandlestickSeries, LineStyle, ColorType } from "lightweight-charts";

// -------- helpers ----------
const round1 = (n: any) => (typeof n === "number" ? Number(n.toFixed(1)) : n);
const pct = (a: any, b: any) =>
  a == null || b == null ? null : ((a - b) / b) * 100;
const fmtTime = (unixSec: any) =>
  typeof unixSec === "number"
    ? new Date(unixSec * 1000).toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

const formatBucketLabel = (unixSeconds: any, timeframe: any) => {
  if (typeof unixSeconds !== "number") return "";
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

// -------- tiny DOM makers (markers sit ON TOP of candles) ----------
function makeTag(text: any, bg = "#2563eb", title = "") {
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
  el.textContent = text ?? "";
  el.title = title || text || "";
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

function makePill(text: any, bg = "#f59e0b", fg = "#111827") {
  const el = document.createElement("div");
  el.style.position = "absolute";
  el.style.zIndex = "4";
  el.style.transform = "translateY(-50%)";
  el.style.padding = "2px 6px";
  el.style.fontSize = "11px";
  el.style.fontWeight = "700";
  el.style.color = fg;
  el.style.background = bg;
  el.style.borderRadius = "6px";
  el.style.pointerEvents = "none";
  el.style.whiteSpace = "nowrap";
  el.textContent = text ?? "";
  return el;
}

function makeZoneLabel(text: any) {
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
  el.style.pointerEvents = "none";
  el.style.whiteSpace = "nowrap";
  el.textContent = text ?? "";
  return el;
}

// =================================================================

export default function SigleChartAPI() {
  const baseURL: any = process.env.NEXT_PUBLIC_API_BASE_URL;
  const containerRef: any = useRef(null);
  const [hover, setHover]: any = useState(null);
  const [error, setError]: any = useState();
  const [showOverlays, setShowOverlays]: any = useState(false);

  // API payload adapted to local shape
  const [remoteList, setRemoteList]: any = useState<any[]>([]);
  const [chat_ID, setChat_ID] = useState<string>(
    "a1b2c3d4-e5f6-4789-a012-b3c4d5e6f789"
  );
  // const [chat_ID, setChat_ID] = useState<string>(
  //   "a1b2c3d4-e5f6-4789-a012-b3c4d5e6f789"
  // );
  const [message_ID, setMessage_ID] = useState<string>(
    "f47ac10b-58cc-4372-a567-0e02b2c3d479"
  );
  // const [message_ID, setMessage_ID] = useState<string>(
  //   "a1b2c3d4-e5f6-4789-abcd-b3c4d5e6f78"
  // );

  console.log("chart data", remoteList);
  console.log(" data error", error);

  // Use API data if present, otherwise fall back to DATA (kept as-is)
  const SOURCE: any[] =
    Array.isArray(remoteList) && remoteList.length ? remoteList : [];

  const [symbol, setSymbol]: any = useState(
    SOURCE[0]?.chart_data?.symbol || ""
  );
  const [timeframe, setTimeframe]: any = useState("1h");

  // when API finishes, default to its first symbol
  useEffect(() => {
    if (Array.isArray(remoteList) && remoteList.length) {
      const first = remoteList[0]?.chart_data?.symbol;
      if (first) setSymbol(first);
    }
  }, [remoteList]);

  const symbolEntry: any =
    SOURCE.find((d: any) => d?.chart_data?.symbol === symbol) ?? SOURCE[0];

  // --- sanitize candles to avoid runtime errors ---
  const candlesSafe = useMemo(() => {
    const raw = symbolEntry?.chart_data?.[timeframe]?.candles;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(
        (c: any) =>
          c &&
          typeof c.time === "number" &&
          ["open", "high", "low", "close"].every(
            (k) => typeof c[k] === "number"
          )
      )
      .map((c: any) => ({
        time: c.time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        ...(typeof c.volume === "number" ? { volume: c.volume } : {}),
      }));
  }, [symbolEntry, timeframe]);

  const chartData: any = useMemo(() => {
    const block = symbolEntry?.chart_data?.[timeframe] || {};
    return {
      candles: candlesSafe,
      annotations: Array.isArray(block.annotations) ? block.annotations : [],
      metrics: block.metrics || {
        velocity: [],
        acceleration: [],
        magnitude: [],
      },
    };
  }, [symbolEntry, timeframe, candlesSafe]);

  // overlays from annotations (all conditional & safe)
  const { supports, resistances, testArea, swingAnns }: any = useMemo(() => {
    const anns: any[] = Array.isArray(chartData.annotations)
      ? chartData.annotations
      : [];
    const lines = anns.filter((a) => a && a.shape_type === "line");
    const supports = lines.filter(
      (a) =>
        a.annotation_type === "support_band" &&
        Array.isArray(a.points) &&
        typeof a.points?.[0]?.price === "number"
    );
    const resistances = lines.filter(
      (a) =>
        a.annotation_type === "resistance_band" &&
        Array.isArray(a.points) &&
        typeof a.points?.[0]?.price === "number"
    );
    const testArea =
      anns.find(
        (a) =>
          a?.annotation_type === "test_area" &&
          Array.isArray(a.points) &&
          a.points.length >= 2 &&
          typeof a.points[0]?.time === "number" &&
          typeof a.points[0]?.price === "number" &&
          typeof a.points[1]?.time === "number" &&
          typeof a.points[1]?.price === "number"
      ) || null;
    const swingAnns = anns.filter(
      (a) =>
        a?.shape_type === "triangle" &&
        a?.center &&
        typeof a.center.time === "number" &&
        typeof a.center.price === "number" &&
        (a.annotation_type === "swing_low" ||
          a.annotation_type === "swing_high")
    );
    return { supports, resistances, testArea, swingAnns };
  }, [chartData]);

  function classifySwingLabels(swingAnnsInput: any = []) {
    const sorted = [...swingAnnsInput].sort(
      (a, b) => a.center.time - b.center.time
    );
    let lastHigh: number | null = null;
    let lastLow: number | null = null;

    return sorted.map((a) => {
      const price = Number(a.center?.price);
      if (!Number.isFinite(price)) return { ...a, __swingKind: undefined };
      const isLow = a.annotation_type === "swing_low";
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
    if (!Array.isArray(candlesSafe) || !candlesSafe.length) return;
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

    // keep original style; safe fallback for older LW versions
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

    // set data (already sanitized)
    series.setData(candlesSafe);
    chart.timeScale().fitContent?.();

    // CURRENT PRICE dotted line (only if we have a last candle)
    const lastC: any = candlesSafe.at?.(-1);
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

    /* SUPPORT/RESISTANCE LINES + PILLS (draw ALL points from ALL annotations) */
    const SR_COLOR: any = { support: "#3bd292", resistance: "#f0461e" };

    // take every SR annotation and expand to one item per price in its points[]
    const srAnns: any[] = [...supports, ...resistances];

    type SRItem = { isSupport: boolean; price: number; text: string };
    const srItems: SRItem[] = [];

    srAnns.forEach((a: any) => {
      const isSupport = a.annotation_type === "support_band";
      const label = a.text || (isSupport ? "Support" : "Resistance");

      // collect ALL prices from points[] (no longer a single one)
      const prices = (Array.isArray(a.points) ? a.points : [])
        .map((p: any) => (typeof p?.price === "number" ? p.price : null))
        .filter((n: any) => typeof n === "number");

      prices.forEach((price: number) => {
        srItems.push({ isSupport, price, text: label });
      });
    });

    // draw dotted price lines (one per item)
    const srLines: any[] = [];
    if (showOverlays && srItems.length) {
      srItems.forEach(({ isSupport, price }) => {
        const color = isSupport ? SR_COLOR.support : SR_COLOR.resistance;
        const line: any = series.createPriceLine({
          price: round1(price),
          color,
          lineWidth: 2,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: false, // we show our own pill
        });
        srLines.push(line);
      });
    }

    // overlay for SR pills (one pill per item)
    const srOverlay: any = document.createElement("div");
    srOverlay.style.position = "absolute";
    srOverlay.style.inset = "0";
    srOverlay.style.pointerEvents = "none";
    srOverlay.style.zIndex = "3";
    el.appendChild(srOverlay);
    srOverlay.style.display = showOverlays && srItems.length ? "block" : "none";

    const makeSRPill = (text: any, bg: any) => {
      const pill = makePill(text, bg, "#0b0d11");
      pill.style.color = "#fff";
      return pill;
    };

    const srPills =
      showOverlays && srItems.length
        ? srItems.map(({ isSupport, price, text }) => {
            const bg = isSupport ? SR_COLOR.support : SR_COLOR.resistance;
            const pill = makeSRPill(text, bg);
            srOverlay.appendChild(pill);
            return { pill, price };
          })
        : [];

    // keep pill positions in sync with chart
    const placeSR = () => {
      const toY: any = (p: any) => series.priceToCoordinate(p);
      const range: any = chart.timeScale().getVisibleRange?.();

      let leftX: number = el.clientWidth * 0.05;
      if (range && range.from != null) {
        const x: any = chart.timeScale().timeToCoordinate(range.from);
        if (typeof x === "number") leftX = x + 8;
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

    // overlay layer for swings + zone (only if overlays on, and data exists)
    const overlay: any = document.createElement("div");
    overlay.style.position = "absolute";
    overlay.style.inset = "0";
    overlay.style.zIndex = "999";
    overlay.style.pointerEvents = "none";
    el.appendChild(overlay);
    const overlayShouldShow = showOverlays && (swingAnns.length || testArea);
    overlay.style.display = overlayShouldShow ? "block" : "none";

    const objects: any[] = [];

    if (showOverlays && swingAnns.length) {
      const swingsWithKind: any = classifySwingLabels(swingAnns);
      swingsWithKind.forEach((a: any) => {
        if (
          typeof a?.center?.time !== "number" ||
          typeof a?.center?.price !== "number"
        )
          return;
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
    }

    const zones: any[] = [];
    if (showOverlays && testArea) {
      const pts = testArea.points;
      const top = pts?.[0];
      const bottom = pts?.[1];
      if (
        top &&
        bottom &&
        typeof top.time === "number" &&
        typeof top.price === "number" &&
        typeof bottom.time === "number" &&
        typeof bottom.price === "number"
      ) {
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
    }

    const place = () => {
      const toX = (t: any) => chart.timeScale().timeToCoordinate(t);
      const toY = (p: any) => series.priceToCoordinate(p);

      objects.forEach((o: any) => {
        if (o.type === "swing") {
          const x = toX(o.time);
          const y = toY(o.price);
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
    candlesSafe,
    timeframe,
    supports,
    resistances,
    testArea,
    swingAnns,
    showOverlays,
  ]);

  // ===== Fetch API and adapt to local shape (no extras shown) =====
  useEffect(() => {
    const fetchTradingChat = async () => {
      try {
        const res = await fetch(
          `${baseURL}/chart/data/${chat_ID}/${message_ID}/`
        );
        if (!res.ok) {
          const error = await res
            .json()
            .catch(() => ({ message: res.statusText }));
          setError(error);
          return;
        }
        const json = await res.json();

        const arr = Array.isArray(json?.chart_data) ? json.chart_data : [];

        // Adapt to DATA’s shape strictly from what API sends
        const bySymbol: Record<string, any> = {};
        arr.forEach((item: any) => {
          const sym = item?.symbol;
          const tf = item?.timeframe;
          if (!sym || !tf) return;

          if (!bySymbol[sym]) bySymbol[sym] = { chart_data: { symbol: sym } };

          // only attach keys that exist
          bySymbol[sym].chart_data[tf] = {
            candles: Array.isArray(item.candles) ? item.candles : [],
            annotations: Array.isArray(item.annotations)
              ? item.annotations
              : [],
            ...(item.metrics ? { metrics: item.metrics } : {}),
          };
        });

        const adapted = Object.values(bySymbol);
        if (adapted.length) setRemoteList(adapted as any[]);
      } catch (error) {
        // silent: fallback SOURCE will handle UI
        console.log("fetch error", error);
        setError(error);
      }
    };

    if (baseURL) fetchTradingChat();
  }, [baseURL]);

  const last: any = candlesSafe.at?.(-1);
  const show: any = hover || last || null;
  const changeAbs: any = show ? round1(show.close - show.open) : null;
  const changePct: any = show ? round1(pct(show.close, show.open)) : null;
  const isUp: any = show ? show.close - show.open >= 0 : false;

  const symbolOptions = useMemo(
    () =>
      Array.from(
        new Set(SOURCE.map((d: any) => d?.chart_data?.symbol).filter(Boolean))
      ),
    [SOURCE]
  );

  return (
    <main className="h-auto bg-[#0f1115] rounded-2xl text-gray-200 p-4">
      {error?.detail ? (
        <div className="mx-auto mt-4 max-w-md rounded-lg bg-red-50 border border-red-200 px-4 py-3 shadow-sm">
          <p className="text-sm font-medium text-red-700 text-center">
            {error.detail}
          </p>
        </div>
      ) : (
        <div className="max-w-[1100px] mx-auto mt-6 space-y-3">
          {/* selectors */}
          <div className="flex gap-4">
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
                <span
                  className={[
                    "absolute left-1 h-4 w-4 rounded-full bg-white shadow",
                    "transition-transform duration-200",
                    showOverlays ? "translate-x-6" : "translate-x-0",
                  ].join(" ")}
                />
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
                <strong className="tracking-wide font-semibold">
                  {symbol}
                </strong>
                <span>•</span>
                <span>{timeframe}</span>
                {show && (
                  <span className="opacity-80">
                    O <b className="text-red-500">{round1(show.open)}</b>
                    &nbsp;&nbsp; H{" "}
                    <b className="text-red-500">{round1(show.high)}</b>
                    &nbsp;&nbsp; L{" "}
                    <b className="text-red-500">{round1(show.low)}</b>
                    &nbsp;&nbsp; C{" "}
                    <b className="text-red-500">{round1(show.close)}</b>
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

            {/* chart canvas (only renders if we had candles) */}
            <div
              ref={containerRef}
              className="w-full h-[420px] rounded-xl overflow-hidden relative"
            />
          </div>
        </div>
      )}
    </main>
  );
}
