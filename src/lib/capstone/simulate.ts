type Num = number | string;

interface DagNode {
  id: string;
  repeat: "once" | "daily" | "result";
  draw?: { type: string; mean: Num; sd: Num };
  option?: string;
  compute?: string;
}

function randn(): number {
  let u = 0;
  while (u === 0) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
}

function quantile(sorted: number[], p: number): number {
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

function compileResult(node: DagNode, allNodes: DagNode[]) {
  const m = node.compute?.match(/^sum over the (\d+) days of (.+)$/i);
  if (!m) throw new Error(`Can't parse compute for ${node.id}: ${node.compute}`);
  let expr = m[2];
  const order: string[] = [];
  const ids = allNodes.map((n) => n.id).sort((a, b) => b.length - a.length);
  for (const id of ids) {
    if (expr.includes(id)) {
      expr = expr.split(id).join(` v${order.length} `);
      order.push(id);
    }
  }
  if (!/^[\sv\d+\-*/().]+$/.test(expr)) throw new Error(`Unsupported expression: ${node.compute}`);
  const fn = new Function("v", `const [${order.map((_, i) => `v${i}`).join(",")}] = v; return ${expr};`) as (
    v: number[]
  ) => number;
  return { days: Number(m[1]), order, fn };
}

export function decide(problem: any) {
  const nodes: DagNode[] = problem.dag.nodes;
  const runs: number = problem.scenario.params.runs ?? 10000;
  const once = nodes.filter((n) => n.repeat === "once");
  const daily = nodes.filter((n) => n.repeat === "daily");
  const compiled = nodes
    .filter((n) => n.repeat === "result")
    .map((n) => ({ node: n, ...compileResult(n, nodes) }));

  const draw = (n: DagNode, vals: Record<string, number>) => {
    if (n.draw?.type !== "normal") throw new Error(`Unsupported draw type on ${n.id}`);
    const get = (x: Num) => (typeof x === "number" ? x : vals[x]);
    return get(n.draw.mean) + get(n.draw.sd) * randn();
  };

  const totals: Record<string, number[]> = {};
  for (const c of compiled) totals[c.node.option!] = [];

  for (let r = 0; r < runs; r++) {
    const vals: Record<string, number> = {};
    for (const n of once) vals[n.id] = draw(n, vals);
    const sums = compiled.map(() => 0);
    for (let d = 0; d < compiled[0].days; d++) {
      for (const n of daily) vals[n.id] = draw(n, vals);
      compiled.forEach((c, i) => (sums[i] += c.fn(c.order.map((id) => vals[id]))));
    }
    compiled.forEach((c, i) => totals[c.node.option!].push(sums[i]));
  }

  const { atLeast, atMost, maxChance } = problem.limit;
  const outcomes: Record<string, any> = {};
  const chance: Record<string, number> = {};
  const typical: Record<string, number> = {};

  for (const cand of problem.candidates) {
    const t = totals[cand.id];
    const sorted = [...t].sort((a, b) => a - b);
    chance[cand.id] =
      t.filter((x) => (atLeast !== undefined ? x < atLeast : x > atMost)).length / t.length;
    typical[cand.id] = quantile(sorted, 0.5);
    outcomes[cand.id] = {
      typical: Math.round(typical[cand.id]),
      low: Math.round(quantile(sorted, 0.05)),
      high: Math.round(quantile(sorted, 0.95)),
      chanceShort: Math.round(chance[cand.id] * 1000) / 1000,
    };
  }

  const ids: string[] = problem.candidates.map((c: any) => c.id);
  const eligible = ids.filter((id) => chance[id] <= maxChance);
  const action = eligible.length
    ? eligible.reduce((a, b) => (typical[b] > typical[a] ? b : a))
    : ids.reduce((a, b) => (chance[b] < chance[a] ? b : a));
  const other = ids.find((id) => id !== action)!;

  let wins = 0;
  for (let i = 0; i < runs; i++) if (totals[action][i] > totals[other][i]) wins++;

  const label = (id: string) => problem.candidates.find((c: any) => c.id === id).label;
  const pct = (id: string) => Math.round(chance[id] * 100);

  return {
    action,
    outcomes,
    chanceActionBeatsOther: Math.round((wins / runs) * 100) / 100,
    reasoning: `${label(action)} falls short in about ${pct(action)}% of simulated ${
      problem.scenario.params.periodName ?? "periods"
    }; ${label(other)} in about ${pct(other)}%.`,
  };
}