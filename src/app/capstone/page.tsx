import fs from "fs";
import path from "path";
import { decide } from "@/lib/capstone/simulate";

const fmt = (n: number) => n.toLocaleString("en-US");

export default function CapstonePage() {
  const problem = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "my-problem.json"), "utf8")
  );
  const result = decide(problem);
  const best = result.outcomes[result.action];
  const limit: number = problem.limit.atLeast;
  const nodes: any[] = problem.dag.nodes;
  const history: any[] = problem.history;
  const cands: any[] = problem.candidates;
  const label = (id: string) => cands.find((c) => c.id === id).label;
  const chanceText = `${Math.round(best.chanceShort * 100)}%`;

  // ---- All-data chart geometry ----
  const W = 640, H = 260, L = 40, R = 15, T = 15, B = 30;
  const xAt = (i: number) => L + (i * (W - L - R)) / (history.length - 1);
  const yAt = (v: number) => T + (1 - v / 60) * (H - T - B);

  // ---- Outcome chart geometry ----
  const lows = cands.map((c) => result.outcomes[c.id].low);
  const highs = cands.map((c) => result.outcomes[c.id].high);
  const xMin = Math.floor((Math.min(...lows, limit) - 100) / 100) * 100;
  const xMax = Math.ceil((Math.max(...highs, limit) + 100) / 100) * 100;
  const OW = 640, OH = 60 + cands.length * 60;
  const ox = (v: number) => 20 + ((v - xMin) / (xMax - xMin)) * (OW - 40);

  return (
    <main style={{ maxWidth: 720, margin: "0 auto", padding: 24, fontFamily: "sans-serif", lineHeight: 1.5 }}>
      <h1>A staffing recommendation for Patrick</h1>

      <p data-capstone="recommendation">
        I, based on the data, would recommend that you work at {label(result.action)}, as this
        gives only a {chanceText} chance of falling short next quarter, which is significantly
        less than the 1 in 10 quarters you allow.
      </p>

      <p>
        Shop to work at: <strong data-capstone="action">{result.action}</strong>
        <br />
        Typical cars fixed next quarter:{" "}
        <strong data-capstone="typical-result">{best.typical}</strong>
        <br />
        Chance of falling short of {fmt(limit)}:{" "}
        <strong data-capstone="chance-short">{chanceText}</strong>
      </p>

      <h2>Everything that happened in the past</h2>
      <p>
        What the graph shows is that the shop with Patrick performs better than without.
        However, this is more consistent at Shop 2, and there is also more data to support
        that, as Patrick only worked at Shop 1 two days.
      </p>
      <div data-capstone="all-data-chart" data-points={history.length}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Cars fixed on every past day">
          <line x1={L} y1={H - B} x2={W - R} y2={H - B} stroke="#888" />
          <line x1={L} y1={T} x2={L} y2={H - B} stroke="#888" />
          {[0, 20, 40, 60].map((v) => (
            <text key={v} x={L - 6} y={yAt(v) + 4} fontSize="10" textAnchor="end">{v}</text>
          ))}
          <text x={10} y={12} fontSize="10">cars</text>
          <text x={W / 2} y={H - 8} fontSize="10" textAnchor="middle">
            each dot is one past day, grouped by shop and by whether Patrick was there
          </text>
          {history.map((h, i) => (
            <circle
              key={i}
              cx={xAt(i)}
              cy={yAt(h.cars)}
              r={3.5}
              stroke={h.shop === 1 ? "#d9480f" : "#1971c2"}
              fill={h.patrick ? (h.shop === 1 ? "#d9480f" : "#1971c2") : "none"}
              strokeWidth={1.5}
            />
          ))}
        </svg>
        <p style={{ fontSize: 13 }}>
          Orange = Shop 1, blue = Shop 2. Filled dots = Patrick was there; hollow dots = he was not.
        </p>
      </div>

      <h2>What next quarter could look like</h2>
      <p>
        Based on the estimates that I ran, Shop 2 has much more predictable results, as you can
        see the bar for Shop 2 is much shorter. The likely range for Shop 1 does have a higher
        average, but it also has a significant amount of predicted outcomes below Patrick&apos;s
        minimum number of cars, while Shop 2&apos;s likely range sits just above the minimum.
      </p>
      <div data-capstone="outcome-chart">
        <svg viewBox={`0 0 ${OW} ${OH}`} width="100%" role="img" aria-label="Likely range of cars fixed under each option">
          {cands.map((c, i) => {
            const o = result.outcomes[c.id];
            const y = 45 + i * 60;
            return (
              <g key={c.id}>
                <text x={20} y={y - 12} fontSize="12">{c.label} (Patrick works here)</text>
                <line x1={ox(o.low)} y1={y} x2={ox(o.high)} y2={y} stroke="#555" strokeWidth={8} strokeLinecap="round" />
                <circle cx={ox(o.typical)} cy={y} r={7} fill="#fff" stroke="#000" strokeWidth={2} />
                <text x={ox(o.low)} y={y + 22} fontSize="10" textAnchor="middle">{fmt(o.low)}</text>
                <text x={ox(o.high)} y={y + 22} fontSize="10" textAnchor="middle">{fmt(o.high)}</text>
              </g>
            );
          })}
          <line x1={ox(limit)} y1={20} x2={ox(limit)} y2={OH - 10} stroke="#c92a2a" strokeWidth={2} strokeDasharray="5 4" />
          <text x={ox(limit)} y={14} fontSize="11" fill="#c92a2a" textAnchor="middle">
            Patrick&apos;s minimum: {fmt(limit)}
          </text>
        </svg>
        <p style={{ fontSize: 13 }}>Bars show the likely range; the circle marks the typical result.</p>
      </div>

      <h2>How the estimate was made</h2>
      <p>
        Based on the numbers that I gathered, which are listed below, I was able to create this
        estimate as a prediction of what is likely to happen.
      </p>
      <ol data-capstone="dag" data-nodes={nodes.length}>
        {nodes.map((n) => (
          <li key={n.id}>{n.plain}</li>
        ))}
      </ol>

      <h2>How sure can Patrick be?</h2>
      <p data-capstone="uncertainty">
        Shop 2&apos;s numbers are much more trustworthy than Shop 1&apos;s, because are drawing from dozens of past days
        both with and without you there. Shop 1&apos;s results with you there rely on only two tracked days,
        so that estimate is the shakiest and the real result could be very different. Out of 100
        simulated quarters, {label(result.action)} fell short about{" "}
        {Math.round(best.chanceShort * 100)} times, and the likely range was {fmt(best.low)} to{" "}
        {fmt(best.high)} cars.
      </p>
    </main>
  );
}