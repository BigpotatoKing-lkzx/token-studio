const Sim = (() => {
  const DAY = 86400000;
  const max = 1e12;
  const keys = ['tokens', 'input', 'output', 'cents', 'requests'];
  function tokens(value) {
    const s = String(value).normalize('NFKC').trim();
    const m = /^((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*(万亿|亿|万|[KMBT])?$/i.exec(s);
    if (!m || s.length > 55) throw Error('Token 用量请填整数，或使用万、亿、K、M、B、T。');
    const [whole, fraction = ''] = m[1].replaceAll(',', '').split('.');
    const scale = { '': 1, '万': 1e4, '亿': 1e8, '万亿': 1e12, K: 1e3, M: 1e6, B: 1e9, T: 1e12 };
    const numerator = BigInt(whole + fraction) * BigInt(scale[(m[2] || '').toUpperCase()]);
    const denominator = 10n ** BigInt(fraction.length);
    if (numerator % denominator || numerator > BigInt(max) * denominator) throw Error('Token 用量须为 0 到 1 万亿之间的整数。');
    return Number(numerator / denominator);
  }
  function integer(value, label, lower, upper) {
    const s = String(value).trim();
    const n = Number(s);
    if (!/^\d+$/.test(s) || !Number.isSafeInteger(n) || n < lower || n > upper) throw Error(label + '须为 ' + lower + ' 至 ' + upper + ' 的整数。');
    return n;
  }
  function cents(value, label) {
    const s = String(value).trim();
    if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(s)) throw Error(label + '请填非负金额，最多两位小数。');
    const [whole, decimal = ''] = s.split('.');
    return Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
  }
  function iso(time) { return new Date(time).toISOString().slice(0, 10); }
  function today() {
    const d = new Date();
    return iso(d.getTime() - d.getTimezoneOffset() * 60000);
  }
  function defaults(end = today()) {
    return { layout: 'deepseek', name: '本地玩家', handle: 'local-player', total: '308,746,179', period: 30, end,
      share: 82, cost: '25.59', balance: '16.80', requests: '1780', five: 68, week: 42,
      task: 244, seed: 82, plan: 'Pro', model: 'gpt-5.1-codex-max', usd: '' };
  }
  function randomFor(seed) {
    let current = seed >>> 0;
    return () => { current = (Math.imul(current, 1664525) + 1013904223) >>> 0; return current / 4294967296; };
  }
  function distribute(quantity, weights, roundingPhase = 0) {
    const sum = BigInt(weights.reduce((a, b) => a + b, 0));
    // A shared fractional offset randomizes integer remainders without changing the total.
    const offset = BigInt(Math.floor(Number(sum) * roundingPhase));
    let cumulative = 0n, prior = 0;
    return weights.map(w => {
      cumulative += BigInt(w);
      const next = Number((BigInt(quantity) * cumulative + offset) / sum);
      const n = next - prior;
      prior = next;
      return n;
    });
  }
  function splitModel(d, fraction) {
    const a = {model: 'deepseek-flash'}, b = {model: 'deepseek-pro'};
    for (const k of ['input', 'output', 'cents', 'requests']) {
      a[k] = Number(BigInt(d[k]) * BigInt(fraction) / 100n); b[k] = d[k] - a[k];
    }
    for (const m of [a, b]) {
      m.tokens = m.input + m.output;
      m.hit = Math.floor(m.input * 0.6); m.miss = m.input - m.hit; m.cost = m.cents / 100;
    }
    return [a, b];
  }
  function calculate(s) {
    const n = tokens(s.total), period = Number(s.period);
    if (![7, 30, 90, 365].includes(period)) throw Error('请选择有效的统计周期。');
    const stop = Date.parse(s.end + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.end) || !Number.isFinite(stop) || iso(stop) !== s.end || s.end < '1001-01-01') throw Error('请选择有效的截止日期。');
    const share = integer(s.share, '输入占比', 0, 100);
    const five = integer(s.five, '5 小时剩余额度', 0, 100), week = integer(s.week, '每周剩余额度', 0, 100);
    const task = integer(s.task, '最长任务分钟数', 0, 525600);
    const seed = integer(s.seed, '分布编号', 0, 4294967295);
    const fee = String(s.cost).trim() === '' ? Math.round(n / 20000) : cents(s.cost, '消费金额');
    const requests = String(s.requests).trim() === '' ? Math.ceil(n / 90000) : integer(s.requests, '请求次数', 0, max);
    const balance = cents(s.balance, '余额');
    const rng = randomFor(seed);
    const weights = Array.from({length: period}, () => rng() < 0.17 ? 0 : 3 + Math.floor(130 * rng() ** 2));
    weights[period - 1] ||= 8;
    const dollars = String(s.usd ?? '').trim() === '' ? Math.round(fee / 7) : cents(s.usd, 'Claude 费用');
    const usd = distribute(dollars, weights);
    const daily = distribute(n, weights), fees = distribute(fee, weights), calls = distribute(requests, weights);
    let seen = 0, inputs = 0, current = 0, longest = 0;
    const days = daily.map((amount, i) => {
      seen += amount;
      const cumulative = Math.round(seen * share / 100);
      const d = { date: iso(stop - (period - 1 - i) * DAY), tokens: amount, input: cumulative - inputs, cents: fees[i], usd: usd[i], requests: calls[i] };
      inputs = cumulative;
      d.output = d.tokens - d.input;
      d.models = splitModel(d, 58 + Math.floor(rng() * 35));
      current = amount ? current + 1 : 0; longest = Math.max(longest, current);
      return d;
    });
    return {tokens:n, input:inputs, output:n-inputs, cents:fee, requests, balance, five, week, task, seed, days,
      longest, current, peak:Math.max(...daily), start:days[0].date, end:s.end, period};
  }
  function sum(rows) {
    return Object.fromEntries(keys.map(key => [key, rows.reduce((a, item) => a + item[key], 0)]));
  }
  function claudeRows(result, mode) {
    const groups = new Map();
    for (const d of result.days) {
      const date = mode === 'monthly' ? d.date.slice(0,7) : d.date;
      const row = groups.get(date) || {date, tokens:0, input:0, output:0, write:0, read:0, usd:0};
      const read = Math.floor(d.input * .6), write = Math.floor(d.input * .08);
      row.input += d.input - read - write; row.read += read; row.write += write;
      row.output += d.output; row.tokens += d.tokens; row.usd += d.usd;
      groups.set(date, row);
    }
    return Array.from(groups.values());
  }
  function plotDays(days) {
    if (days.length <= 31) return days;
    const monthly = days.length > 90;
    const buckets = new Map();
    for (const [i,d] of days.entries()) {
      const key = monthly ? d.date.slice(0,7) : Math.floor(i/7);
      if (!buckets.has(key)) buckets.set(key,[]);
      buckets.get(key).push(d);
    }
    return Array.from(buckets.values(), entries => {
      const date = entries[0].date, end = entries.at(-1).date;
      const models = entries[0].models.map((model,i)=>{
        const parts = entries.map(d=>d.models[i]);
        const counts = sum(parts);
        const hit = parts.reduce((a,m)=>a+m.hit,0);
        return {...counts,model:model.model,cost:counts.cents/100,hit,miss:counts.input-hit};
      });
      return {date,models,periodTitle:date+' — '+end,periodLabel:monthly?Number(date.slice(5,7))+'月':Number(date.slice(5,7))+'/'+Number(date.slice(8))};
    });
  }
  return {defaults, tokens, integer, cents, randomFor, distribute, calculate, sum, claudeRows, plotDays, iso, DAY};
})();
