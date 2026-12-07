/* In-browser port of the report-migration-validator Python package
   (github.com/Srushti-4/report-migration-validator) for the live demo.
   Same rules: key-level comparison with tolerance, rule-based findings,
   and row-level entitlement checks. Rows are plain objects. */

export const MATCH = 'match';
export const MISMATCH = 'mismatch';
export const MISSING = 'missing_in_migrated';
export const EXTRA = 'extra_in_migrated';
export const STATUS_LABELS = { [MISMATCH]: 'Mismatch', [MISSING]: 'Missing in migrated', [EXTRA]: 'Extra in migrated' };
const CONCENTRATION = 0.6;

/* ---------------- sample data (same planted defects as the Python version) */

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const round2 = (x) => Math.round(x * 100) / 100;

export const SAMPLE_KEYS = ['month', 'region', 'product'];
const OWNERS = { North: 'Asha Rao', South: 'Ravi Kumar', East: 'Meera Shah', West: 'Arjun Nair' };

export function makeReports(seed = 42) {
  const rand = mulberry32(seed);
  const legacy = [];
  for (const month of ['2025-01', '2025-02', '2025-03', '2025-04', '2025-05', '2025-06']) {
    for (const region of ['North', 'South', 'East', 'West']) {
      for (const product of ['A', 'B', 'C', 'D', 'E']) {
        const units = 50 + Math.floor(rand() * 450);
        const revenue = round2(units * (20 + rand() * 100));
        legacy.push({ month, region, product, units, revenue, cost: round2(revenue * (0.55 + rand() * 0.25)), owner: OWNERS[region] });
      }
    }
  }
  const migrated = legacy
    .filter((r) => !(r.region === 'West' && r.month === '2025-06'))            // 1. missing slice
    .map((r) => ({
      ...r,
      revenue: r.region === 'East' ? round2(r.revenue * 1.18) : r.revenue,     // 2. 18% uplift
      owner: r.region === 'South' ? `${r.owner.toUpperCase()}  ` : r.owner,    // 3. formatting drift
    }));
  migrated.push(                                                               // 4. leaked test rows
    { month: '2025-06', region: 'North', product: 'F', units: 10, revenue: 999, cost: 600, owner: 'Asha Rao' },
    { month: '2025-06', region: 'South', product: 'F', units: 12, revenue: 1199, cost: 700, owner: 'RAVI KUMAR  ' },
  );
  return { legacy, migrated };
}

/* Second sample: hourly sales by store, with time-zone and precision defects. */
export const ORDERS_KEYS = ['hour', 'store'];
const pad = (n) => String(n).padStart(2, '0');
const stamp = (ms) => { const d = new Date(ms); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:00`; };

export function makeOrdersReports(seed = 7) {
  const rand = mulberry32(seed);
  const start = Date.UTC(2025, 5, 1);
  const legacy = [];
  for (let h = 0; h < 24; h++) {
    for (const store of ['Mall', 'Airport', 'Online']) {
      const orders = 5 + Math.floor(rand() * 60);
      const avg = Math.round((8 + rand() * 40) * 10000) / 10000;
      legacy.push({ hour: stamp(start + h * 3600e3), store, orders, revenue: round2(orders * avg), avg_price: avg });
    }
  }
  const migrated = legacy.map((r) => ({
    ...r,
    hour: r.store === 'Online' ? stamp(Date.parse(r.hour.replace(' ', 'T') + 'Z') + 5.5 * 3600e3) : r.hour, // 1. UTC -> IST
    revenue: Math.trunc(r.revenue),                                                                       // 2. cast to INT
    avg_price: round2(r.avg_price),                                                                        // 3. DECIMAL(10,4) -> (10,2)
  }));
  return { legacy, migrated };
}

/* ---------------- CSV */

export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v !== '')) rows.push(row);
  if (!rows.length) return [];
  const [head, ...body] = rows;
  const cols = head.map((h) => h.trim());
  const numeric = cols.map((_, j) => body.every((r) => (r[j] ?? '').trim() === '' || !Number.isNaN(Number(r[j]))));
  return body.map((r) => Object.fromEntries(cols.map((c, j) => {
    const v = (r[j] ?? '');
    if (v.trim() === '') return [c, null];
    return [c, numeric[j] ? Number(v) : v];
  })));
}

export function toCSV(rows, cols) {
  const esc = (v) => (v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}

/* ---------------- comparison */

export const columnsOf = (rows) => (rows.length ? Object.keys(rows[0]) : []);
export const isNumericCol = (rows, c) => rows.every((r) => r[c] == null || typeof r[c] === 'number');
const keyOf = (r, keys) => keys.map((k) => String(r[k] ?? '').trim()).join('\u0001');

function indexRows(rows, keys, name) {
  const map = new Map();
  for (const r of rows) {
    const k = keyOf(r, keys);
    if (map.has(k)) throw new Error(`The ${name} report has duplicate rows for keys ${keys.join(', ')} - choose keys that identify one row each.`);
    map.set(k, r);
  }
  return map;
}

/** Parse "old=new, old2=new2" (legacy name = migrated name). */
export function parseRename(text) {
  const map = {};
  for (const part of String(text || '').split(',')) {
    if (!part.trim()) continue;
    const i = part.indexOf('=');
    const oldName = i < 0 ? '' : part.slice(0, i).trim(), newName = i < 0 ? '' : part.slice(i + 1).trim();
    if (!oldName || !newName) throw new Error(`Bad rename '${part.trim()}': use legacy_name=migrated_name.`);
    map[oldName] = newName;
  }
  return map;
}

/** Give renamed migrated columns their legacy names so they are compared. */
export function applyRename(migrated, map) {
  const pairs = Object.entries(map || {});
  if (!pairs.length) return migrated;
  const cols = columnsOf(migrated);
  const unknown = pairs.map(([, n]) => n).filter((n) => !cols.includes(n));
  if (unknown.length) throw new Error(`Renamed column(s) ${unknown.join(', ')} not found in the migrated report.`);
  const back = Object.fromEntries(pairs.map(([o, n]) => [n, o]));
  return migrated.map((r) => Object.fromEntries(Object.entries(r).map(([k, val]) => [back[k] ?? k, val])));
}

export function compareReports(legacy, migrated, keys, absTol = 0.01, relTol = 0) {
  if (!keys.length) throw new Error('Choose at least one key column.');
  const L = indexRows(legacy, keys, 'legacy');
  const M = indexRows(migrated, keys, 'migrated');
  const lCols = columnsOf(legacy), mCols = columnsOf(migrated);
  const columnsMissing = lCols.filter((c) => !mCols.includes(c) && !keys.includes(c));
  const columnsExtra = mCols.filter((c) => !lCols.includes(c) && !keys.includes(c));
  const shared = lCols.filter((c) => mCols.includes(c) && !keys.includes(c));
  const measures = shared.filter((c) => isNumericCol(legacy, c) && isNumericCol(migrated, c));
  const attributes = shared.filter((c) => !measures.includes(c));

  const allKeys = [...new Set([...L.keys(), ...M.keys()])].sort();
  const rows = allKeys.map((k) => {
    const l = L.get(k), m = M.get(k);
    const parts = k.split('\u0001');
    const row = Object.fromEntries(keys.map((key, i) => [key, parts[i]]));
    const bad = [];
    for (const c of shared) {
      row[`${c}_legacy`] = l ? l[c] ?? null : null;
      row[`${c}_migrated`] = m ? m[c] ?? null : null;
    }
    if (l && m) {
      for (const c of measures) {
        const a = l[c], b = m[c];
        const same = (a == null && b == null)
          || (a != null && b != null && Math.abs(b - a) <= Math.max(absTol, relTol * Math.abs(a)));
        if (!same) bad.push(c);
      }
      for (const c of attributes) {
        const a = l[c] ?? null, b = m[c] ?? null;
        if (a !== b) bad.push(c);
      }
    }
    row.mismatched_columns = bad.join(', ');
    row.status = !m ? MISSING : !l ? EXTRA : bad.length ? MISMATCH : MATCH;
    return row;
  });

  const sum = (rs, c) => rs.reduce((s, r) => s + (typeof r[c] === 'number' ? r[c] : 0), 0);
  const totals = measures.map((c) => {
    const lt = sum(legacy, c), mt = sum(migrated, c);
    return { measure: c, legacy: round2(lt), migrated: round2(mt), difference: round2(mt - lt), pct: lt ? round2(((mt - lt) / lt) * 100) : null };
  });
  const count = (s) => rows.filter((r) => r.status === s).length;
  const matched = count(MATCH);
  const summary = {
    legacyRows: legacy.length, migratedRows: migrated.length, compared: rows.length, matched,
    mismatched: count(MISMATCH), missing: count(MISSING), extra: count(EXTRA),
    matchRate: rows.length ? round2((matched / rows.length) * 100) : 100,
    columnsMissing, columnsExtra,
    passed: matched === rows.length && !columnsMissing.length, absTol, relTol,
  };
  const result = { keys, measures, attributes, rows, totals, summary, issues: rows.filter((r) => r.status !== MATCH),
    profile: profileColumns(legacy, migrated) };
  for (const r of result.issues) r.suggestion = rowSuggestion(r, result);
  return result;
}

/* ---------------- key detection (same rules as validator/keys.py) */

const isBlank = (v) => v == null || (typeof v === 'string' && v.trim() === '');

/** Smallest combination of up to 4 columns that is unique (and never blank) in the legacy report. */
export function suggestKeys(legacy, migrated = null, maxColumns = 4) {
  if (!legacy?.length) return [];
  const cols = columnsOf(legacy).filter((c) => !migrated || columnsOf(migrated).includes(c));
  const text = [], whole = [];
  for (const c of cols) {
    if (legacy.some((r) => isBlank(r[c]))) continue;
    if (!isNumericCol(legacy, c)) text.push(c);
    else if (legacy.every((r) => Number.isInteger(r[c]))) whole.push(c);
  }
  const cands = [...text, ...whole].slice(0, 12);
  const combos = function* (start, size, picked) {
    if (!size) { yield picked; return; }
    for (let i = start; i <= cands.length - size; i++) yield* combos(i + 1, size - 1, [...picked, cands[i]]);
  };
  for (let size = 1; size <= maxColumns; size++) {
    for (const combo of combos(0, size, [])) {
      const seen = new Set();
      if (legacy.every((r) => { const k = keyOf(r, combo); return !seen.has(k) && seen.add(k); })) return combo;
    }
  }
  return [];
}

/* ---------------- column profiling (same rules as validator/profile.py) */

const fmtVal = (v) => (typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : String(v));

export function profileColumns(legacy, migrated) {
  const mCols = columnsOf(migrated);
  return columnsOf(legacy).filter((c) => mCols.includes(c)).map((c) => {
    const kind = (rows) => (isNumericCol(rows, c) && rows.some((r) => r[c] != null) ? 'number' : 'text');
    const lk = kind(legacy), mk = kind(migrated);
    const lv = legacy.map((r) => r[c]).filter((v) => !isBlank(v));
    const mv = migrated.map((r) => r[c]).filter((v) => !isBlank(v));
    const pct = (rows, vals) => (rows.length ? Math.round(((rows.length - vals.length) / rows.length) * 1000) / 10 : 0);
    const lnull = pct(legacy, lv), mnull = pct(migrated, mv);
    const lset = new Set(lv.map(String)), mset = new Set(mv.map(String));
    const flags = [];
    if (lk !== mk) flags.push(`type changed ${lk} -> ${mk}`);
    if (migrated.length && !mv.length && lv.length) flags.push('all blank in migrated');
    else if (Math.abs(mnull - lnull) >= 5) flags.push(`blanks ${lnull}% -> ${mnull}%`);
    if (lset.size && Math.abs(mset.size - lset.size) / lset.size >= 0.1 && Math.abs(mset.size - lset.size) >= 2) {
      flags.push(`distinct values ${lset.size} -> ${mset.size}`);
    }
    let range = {};
    if (lk === 'number' && mk === 'number' && lv.length && mv.length) {
      const [lmin, lmax, mmin, mmax] = [Math.min(...lv), Math.max(...lv), Math.min(...mv), Math.max(...mv)];
      const span = (lmax - lmin) || Math.abs(lmax) || 1;
      if (Math.abs(mmin - lmin) > 0.01 * span || Math.abs(mmax - lmax) > 0.01 * span) {
        flags.push(`range ${fmtVal(lmin)}..${fmtVal(lmax)} -> ${fmtVal(mmin)}..${fmtVal(mmax)}`);
      }
      range = { legacyMin: lmin, legacyMax: lmax, migratedMin: mmin, migratedMax: mmax };
    }
    if (lk === 'text' && mk === 'text' && lset.size <= 1000 && mset.size <= 1000) {
      const fresh = [...mset].filter((v) => !lset.has(v)).sort(), gone = [...lset].filter((v) => !mset.has(v)).sort();
      if (fresh.length) flags.push(`${fresh.length} new value(s) e.g. ${fresh.slice(0, 3).map((v) => `'${v}'`).join(', ')}`);
      if (gone.length) flags.push(`${gone.length} value(s) gone e.g. ${gone.slice(0, 3).map((v) => `'${v}'`).join(', ')}`);
    }
    return { column: c, legacyType: lk, migratedType: mk, legacyBlankPct: lnull, migratedBlankPct: mnull,
      legacyDistinct: lset.size, migratedDistinct: mset.size, ...range, flags: flags.join('; ') };
  });
}

/* ---------------- totals per group (same rules as compare_aggregated) */

export const ROW_COUNT = 'row_count';

export function rollup(rows, groupBy, measures) {
  const groups = new Map();
  for (const r of rows) {
    const k = keyOf(r, groupBy);
    let g = groups.get(k);
    if (!g) {
      g = Object.fromEntries(groupBy.map((c) => [c, String(r[c] ?? '').trim()]));
      for (const m of measures) g[m] = null;
      g[ROW_COUNT] = 0;
      groups.set(k, g);
    }
    for (const m of measures) if (typeof r[m] === 'number') g[m] = round2((g[m] ?? 0) + r[m]);
    g[ROW_COUNT] += 1;
  }
  return [...groups.values()];
}

/** Compare sums (and a row count) per group instead of row by row. */
export function compareAggregated(legacy, migrated, groupBy, absTol = 0.01, relTol = 0) {
  if (!groupBy.length) throw new Error('Choose at least one column to group by.');
  const mCols = columnsOf(migrated);
  const measures = columnsOf(legacy).filter((c) => mCols.includes(c) && !groupBy.includes(c)
    && isNumericCol(legacy, c) && isNumericCol(migrated, c));
  const result = compareReports(rollup(legacy, groupBy, measures), rollup(migrated, groupBy, measures), groupBy, absTol, relTol);
  result.summary.level = 'summary';
  result.profile = profileColumns(legacy, migrated);
  const lCols = columnsOf(legacy);
  result.summary.columnsMissing = lCols.filter((c) => !mCols.includes(c) && !groupBy.includes(c));
  result.summary.columnsExtra = mCols.filter((c) => !lCols.includes(c) && !groupBy.includes(c));
  result.summary.passed = result.summary.matched === result.summary.compared && !result.summary.columnsMissing.length;
  return result;
}

/* ---------------- data-quality rules (same checks as validator/rules.py) */

export const RULE_CHECKS = ['not_null', 'unique', 'min', 'max', 'allowed', 'pattern'];
export const SAMPLE_RULES = [
  { column: 'revenue', check: 'min', value: '0' },
  { column: 'product', check: 'allowed', value: 'A, B, C, D, E' },
  { column: 'owner', check: 'not_null', value: '' },
];
const MAX_EXAMPLES = 3;

function ruleLabel(column, check, value) {
  if (check === 'not_null') return `${column} is never blank`;
  if (check === 'unique') return `${column} is unique`;
  if (check === 'min') return `${column} >= ${value}`;
  if (check === 'max') return `${column} <= ${value}`;
  if (check === 'allowed') return `${column} in [${value.map((v) => `'${v}'`).join(', ')}]`;
  return `${column} matches /${value}/`;
}

/** Editor rows ({column, check, value text}) -> rules; throws on a bad value. */
export function parseRuleRows(rows) {
  return rows.filter((r) => r.column && r.check).map((r) => {
    const text = String(r.value ?? '').trim();
    if (r.check === 'min' || r.check === 'max') {
      if (text === '' || !Number.isFinite(Number(text))) throw new Error(`Rule on ${r.column}: ${r.check} needs a number.`);
      return { column: r.column, check: r.check, value: Number(text) };
    }
    if (r.check === 'allowed') {
      const list = text.split(',').map((v) => v.trim()).filter(Boolean);
      if (!list.length) throw new Error(`Rule on ${r.column}: list the allowed values, comma-separated.`);
      return { column: r.column, check: r.check, value: list };
    }
    if (r.check === 'pattern') {
      try { new RegExp(text); } catch (e) { throw new Error(`Rule on ${r.column}: invalid pattern - ${e.message}`); }
      if (!text) throw new Error(`Rule on ${r.column}: enter a pattern.`);
      return { column: r.column, check: r.check, value: text };
    }
    return { column: r.column, check: r.check, value: true };
  });
}

function ruleViolations(rows, { column: c, check, value }) {
  const vals = rows.map((r) => r[c]);
  const blank = vals.map(isBlank);
  if (check === 'not_null') return blank;
  if (check === 'unique') {
    const seen = new Map();
    vals.forEach((v, i) => { if (!blank[i]) seen.set(String(v), (seen.get(String(v)) || 0) + 1); });
    return vals.map((v, i) => !blank[i] && seen.get(String(v)) > 1);
  }
  if (check === 'min' || check === 'max') {
    return vals.map((v, i) => {
      if (blank[i]) return false;
      const n = typeof v === 'number' ? v : Number(v);
      if (!Number.isFinite(n)) return true; // text in a numeric column breaks the rule too
      return check === 'min' ? n < value : n > value;
    });
  }
  if (check === 'allowed') {
    const ok = new Set(value.map(String));
    return vals.map((v, i) => !blank[i] && !ok.has(String(v)));
  }
  const rx = new RegExp(`^(?:${value})$`);
  return vals.map((v, i) => !blank[i] && !rx.test(String(v)));
}

/** One row per rule: violations in the migrated (and legacy) report, with example values. */
export function checkRules(migrated, rules, legacy = null) {
  const mCols = columnsOf(migrated), lCols = legacy ? columnsOf(legacy) : [];
  return rules.map((rule) => {
    const label = ruleLabel(rule.column, rule.check, rule.value);
    if (!mCols.includes(rule.column)) {
      return { rule: label, column: rule.column, migratedViolations: migrated.length, legacyViolations: null,
        examples: 'column not found in the migrated report', passed: false };
    }
    const bad = ruleViolations(migrated, rule);
    const examples = [...new Set(migrated.filter((_, i) => bad[i]).map((r) => (isBlank(r[rule.column]) ? 'blank'
      : typeof r[rule.column] === 'number' ? String(r[rule.column]) : `'${r[rule.column]}'`)))].slice(0, MAX_EXAMPLES);
    const n = bad.filter(Boolean).length;
    const legacyViolations = legacy && lCols.includes(rule.column) ? ruleViolations(legacy, rule).filter(Boolean).length : null;
    return { rule: label, column: rule.column, migratedViolations: n, legacyViolations, examples: examples.join(', '), passed: n === 0 };
  });
}

/** Add rule results to a comparison result: a broken rule fails the run. */
export function applyRules(result, migrated, rules, legacy = null) {
  const rr = rules.length ? checkRules(migrated, rules, legacy) : [];
  result.ruleResults = rr;
  result.summary.ruleViolations = rr.reduce((s, r) => s + r.migratedViolations, 0);
  result.summary.rulesFailed = rr.filter((r) => !r.passed).length;
  result.summary.passed = result.summary.passed && !result.summary.rulesFailed;
  return result;
}

function ruleFindings(result) {
  return (result.ruleResults || []).filter((r) => !r.passed).map((r) => {
    const note = r.examples === 'column not found in the migrated report' ? ' - column not found in the migrated report'
      : r.legacyViolations == null ? '' : r.legacyViolations ? ' - also broken in legacy' : ' - new in the migrated report';
    const ex = r.examples && !note.includes('not found') ? ` e.g. ${r.examples}` : '';
    return { severity: 'high', title: `Rule failed: ${r.rule}`, detail: `${r.migratedViolations} row(s)${ex}${note}.` };
  });
}

/* ---------------- suggestions (same rules as the Python validator) */

export const CHECKLIST = {
  [MISMATCH]: [
    'Constant % difference: tax, FX rate, discount or unit conversion applied differently.',
    'Small differences (< 1): rounding - compare ROUND/CAST precision and when rounding happens.',
    'Sign flipped: debit/credit or returns sign convention.',
    'x100 / x1000: percent vs fraction, cents vs units, or thousands scaling.',
    'Null vs 0 or blank: check COALESCE / NULL handling and lookup joins with no match.',
    'Text only differs in case/spaces: formatting (TRIM/UPPER), not a data defect.',
    'Otherwise: aggregation level (SUM vs AVG, double counting), business-rule changes, or a different source of truth for the column.',
  ],
  [MISSING]: [
    'Filters: compare the WHERE clauses (status, region, product, active/deleted flags).',
    'Joins: an INNER JOIN to a lookup table drops rows with no match - try a LEFT JOIN.',
    'Dates: check the date range, cut-off day, fiscal vs calendar month and time zone (UTC vs local).',
    'Load: confirm the source table was fully loaded for this period (row counts per day/month).',
    "Keys: check the key columns were not reformatted (e.g. '2025-06' vs '2025-06-01', leading zeros).",
  ],
  [EXTRA]: [
    "Test or dummy data: look for test customers/products or values like 'TEST', 'X', 'Dummy'.",
    'Missing filter: the legacy report may exclude cancelled, deleted or inactive rows.',
    'Join fan-out: a one-to-many join can create new key combinations - check join cardinality.',
    'Dates: the migrated date range may be wider, or include future/open periods.',
    'Keys: the same row may appear under a changed key value (trimmed, re-cased, re-coded).',
  ],
};

const fmt = (x) => String(Number(x.toPrecision(4)));

function numHint(l, r) {
  if (l == null || r == null) return `blank on the ${l == null ? 'legacy' : 'migrated'} side - check NULL handling or a lookup join`;
  if (l === 0 || r === 0) return `${fmt(l)} vs ${fmt(r)} - check NULL-vs-0 handling or a missing component in the calculation`;
  if (Math.abs(r + l) < 1e-9) return 'sign flipped - check debit/credit or returns sign convention';
  const diff = r - l, ratio = r / l;
  for (const [scale, why] of [[100, 'percent vs fraction or cents vs units'], [1000, 'thousands scaling']]) {
    if (Math.abs(ratio - scale) / scale < 1e-6 || Math.abs(ratio - 1 / scale) * scale < 1e-6) return `x${fmt(ratio)} - looks like ${why}`;
  }
  if (Math.abs(diff) < 1) return `off by ${diff > 0 ? '+' : ''}${fmt(diff)} - likely rounding or precision`;
  const pct = (ratio - 1) * 100;
  return `${pct > 0 ? '+' : ''}${pct.toFixed(1)}% - check tax, FX, discount or unit conversion; if it varies by row, check aggregation (double counting) or the calculation logic`;
}

function textHint(l, r) {
  if (l == null || r == null || String(l).trim() === '' || String(r).trim() === '') return 'blank on one side - check the lookup join or default value';
  if (String(l).trim().toLowerCase() === String(r).trim().toLowerCase()) return 'case/whitespace only - formatting (TRIM/UPPER), not a data defect';
  return `'${l}' vs '${r}' - check the mapping/lookup table or which system is the source of truth`;
}

export function rowSuggestion(row, result) {
  if (row.status === MISSING) return 'Not in migrated - check filters, INNER joins and the date cut-off for this slice.';
  if (row.status === EXTRA) return 'Only in migrated - check for test data, a missing exclusion filter or join fan-out.';
  if (row.status !== MISMATCH) return '';
  return row.mismatched_columns.split(', ').filter(Boolean).map((c) => {
    const l = row[`${c}_legacy`], r = row[`${c}_migrated`];
    return `${c}: ${result.measures.includes(c) ? numHint(l, r) : textHint(l, r)}`;
  }).join('; ');
}

export function issueCounts(result, by) {
  const groups = new Map();
  for (const r of result.issues) {
    const g = groups.get(r[by]) || { label: r[by], [MISMATCH]: 0, [MISSING]: 0, [EXTRA]: 0 };
    g[r.status] += 1;
    groups.set(r[by], g);
  }
  return [...groups.values()].sort((a, b) => String(a.label).localeCompare(String(b.label)));
}

/* ---------------- findings */

function concentration(rows, keys) {
  if (rows.length < 2) return [];
  const notes = [];
  for (const k of keys) {
    const counts = new Map();
    rows.forEach((r) => counts.set(r[k], (counts.get(r[k]) || 0) + 1));
    const [top, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (n / rows.length >= CONCENTRATION) notes.push(`${k} = ${top} (${n} of ${rows.length})`);
  }
  return notes;
}

function measurePattern(rows, c) {
  const pairs = rows.map((r) => [r[`${c}_legacy`], r[`${c}_migrated`]]).filter(([a, b]) => a != null && b != null);
  if (!pairs.length) return 'values are null on one side';
  if (pairs.every(([a, b]) => Math.abs(a + b) < 1e-9)) return 'sign is flipped (migrated = -legacy)';
  const ratios = pairs.filter(([a]) => a !== 0).map(([a, b]) => Math.round((b / a) * 10000) / 10000);
  if (ratios.length && ratios.every((x) => x === ratios[0]) && ratios[0] !== 1) {
    const pct = (ratios[0] - 1) * 100;
    return `migrated is consistently ${Math.abs(pct).toFixed(1)}% ${pct > 0 ? 'higher' : 'lower'} (x${ratios[0]}) - looks like a multiplier, e.g. tax, FX or unit conversion`;
  }
  const diffs = pairs.map(([a, b]) => Math.round((b - a) * 1e6) / 1e6);
  if (diffs.every((d) => d === diffs[0])) return `constant offset of ${diffs[0] > 0 ? '+' : ''}${diffs[0]} on every affected row`;
  if (diffs.every((d) => Math.abs(d) < 1)) return 'differences are all below 1 - likely rounding or precision changes';
  return null;
}

function textPattern(rows, c) {
  const norm = (v) => String(v ?? '').trim().toLowerCase();
  return rows.every((r) => norm(r[`${c}_legacy`]) === norm(r[`${c}_migrated`]))
    ? 'only case/whitespace differs - a formatting change, not a data change' : null;
}

/* ---------------- time-zone shift and precision loss (same rules as validator/drift.py) */
const DATE_RE = /^\d{4}-\d{2}-\d{2}/;
const INT_LIMITS = [[32767, 'SMALLINT'], [-32768, 'SMALLINT'], [2147483647, 'INT'], [-2147483648, 'INT']];

function parseTime(v) {
  const s = String(v ?? '').trim();
  if (!DATE_RE.test(s)) return null;
  const iso = s.length === 10 ? `${s}T00:00:00Z` : s.replace(' ', 'T') + (/(Z|[+-]\d\d:?\d\d)$/i.test(s) ? '' : 'Z');
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : t / 1000;
}

function describeShift(sec) {
  const sign = sec > 0 ? '+' : '-', minutes = Math.abs(sec) / 60;
  if (minutes % 1440 === 0) { const d = minutes / 1440; return `${sign}${d} day${d > 1 ? 's' : ''}`; }
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return `${sign}${h}h${m ? pad(m) + 'm' : ''}`;
}

export function timeShiftFindings(result) {
  const missing = result.rows.filter((r) => r.status === MISSING), extra = result.rows.filter((r) => r.status === EXTRA);
  if (!missing.length || !extra.length) return [];
  const out = [];
  for (const k of result.keys) {
    const lt = missing.map((r) => parseTime(r[k])), mt = extra.map((r) => parseTime(r[k]));
    const share = (ts) => ts.filter((t) => t != null).length / ts.length;
    if (share(lt) < 0.9 || share(mt) < 0.9) continue;
    const others = result.keys.filter((c) => c !== k);
    if (!others.length && missing.length * extra.length > 1e6) continue;
    const counts = new Map();
    missing.forEach((a, i) => extra.forEach((b, j) => {
      if (lt[i] == null || mt[j] == null || others.some((c) => a[c] !== b[c])) return;
      const d = mt[j] - lt[i];
      counts.set(d, (counts.get(d) || 0) + 1);
    }));
    if (!counts.size) continue;
    const [d, n] = [...counts].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0];
    const plausible = d !== 0 && (Math.abs(d) === 86400 || (Math.abs(d) <= 14 * 3600 && Math.abs(d) % 900 === 0));
    if (!plausible || n / Math.min(missing.length, extra.length) < 0.6) continue;
    const shift = describeShift(d);
    const why = Math.abs(d) === 86400 ? 'a date cut-off or a UTC vs local-time conversion at the day boundary'
      : 'a time-zone conversion (UTC vs local time) in the migrated logic';
    out.push({ severity: 'high', title: `'${k}' shifted by ${shift} - looks like a time-zone change`,
      detail: `${n} missing row(s) reappear as extra rows with ${k} ${shift}. These are the same rows, not ${missing.length} missing + ${extra.length} extra: check ${why}.` });
  }
  return out;
}

function decimals(values) {
  let most = 0;
  for (const v of values) {
    const tol = 1e-9 * Math.max(1, Math.abs(v));
    let d = 0;
    while (d < 10 && Math.abs(v - Number(v.toFixed(d))) > tol) d++;
    most = Math.max(most, d);
  }
  return most;
}

export function precisionFindings(result) {
  const out = [];
  for (const c of result.measures) {
    const lv = result.rows.map((r) => r[`${c}_legacy`]).filter((v) => typeof v === 'number');
    const mv = result.rows.map((r) => r[`${c}_migrated`]).filter((v) => typeof v === 'number');
    if (!lv.length || !mv.length) continue;
    const capped = INT_LIMITS.find(([lim]) => mv.includes(lim) && !lv.includes(lim));
    if (capped) {
      const [lim, name] = capped;
      out.push({ severity: 'high', title: `'${c}' hits the ${name} limit - overflow`,
        detail: `${mv.filter((v) => v === lim).length} migrated value(s) equal ${lim.toLocaleString('en-US')}, the ${name} limit, which the legacy values never do. The column is too narrow - use BIGINT or DECIMAL.` });
    }
    const ld = decimals(lv), md = decimals(mv);
    if (md >= ld) continue;
    const hit = result.rows.filter((r) => r.status === MISMATCH && r.mismatched_columns.split(', ').includes(c)).length;
    const what = md === 0
      ? `decimals dropped (legacy up to ${ld} place(s), migrated whole numbers) - looks like a cast to INT/BIGINT truncating values; keep a DECIMAL type`
      : `precision reduced from ${ld} to ${md} decimal place(s) - check the DECIMAL(p,s) scale, CAST or ROUND in the migrated logic`;
    out.push({ severity: hit ? 'medium' : 'info', title: `'${c}' lost precision`,
      detail: `${what} (${hit ? `${hit} row(s) differ because of it` : 'still within tolerance'}).` });
  }
  return out;
}

export function buildFindings(result) {
  const { summary: s, rows, keys } = result;
  const schema = [];
  if (s.columnsMissing.length) {
    schema.push({ severity: 'high', title: 'Columns missing in migrated report',
      detail: `${s.columnsMissing.join(', ')} - dropped, or renamed (map renamed columns so they are compared).` });
  }
  if (s.columnsExtra.length) {
    schema.push({ severity: 'info', title: 'New columns in migrated report', detail: `${s.columnsExtra.join(', ')} - not compared.` });
  }
  if (s.passed) return [{ severity: 'info', title: 'Reports match', detail: `All ${s.compared} keys match within tolerance.` }, ...schema, ...precisionFindings(result)];
  const out = [...schema.filter((f) => f.severity === 'high'), ...ruleFindings(result)];
  if (s.legacyRows !== s.migratedRows) {
    out.push({ severity: 'high', title: 'Row count differs', detail: `Legacy has ${s.legacyRows} rows, migrated has ${s.migratedRows}.` });
  }
  for (const [status, title, severity] of [[MISSING, 'Rows missing in migrated report', 'high'], [EXTRA, 'Unexpected extra rows in migrated report', 'medium']]) {
    const sub = rows.filter((r) => r.status === status);
    if (!sub.length) continue;
    const where = concentration(sub, keys);
    out.push({ severity, title, detail: `${sub.length} row(s).${where.length ? ` Concentrated in ${where.join('; ')} - check filters, joins or date cut-offs for this slice.` : ''}` });
  }
  out.push(...timeShiftFindings(result), ...precisionFindings(result));
  const mism = rows.filter((r) => r.status === MISMATCH);
  for (const c of [...result.measures, ...result.attributes]) {
    const hit = mism.filter((r) => r.mismatched_columns.split(', ').includes(c));
    if (!hit.length) continue;
    const isMeasure = result.measures.includes(c);
    const pattern = isMeasure ? measurePattern(hit, c) : textPattern(hit, c);
    const where = concentration(hit, keys);
    let detail = `${hit.length} row(s) differ.`;
    if (pattern) detail += ` Pattern: ${pattern}.`;
    if (where.length) detail += ` Concentrated in ${where.join('; ')}.`;
    const severity = isMeasure ? 'high' : pattern && pattern.includes('formatting') ? 'info' : 'medium';
    out.push({ severity, title: `Column '${c}' does not match`, detail });
  }
  for (const p of result.profile || []) {
    if (p.flags && !keys.includes(p.column)) {
      out.push({ severity: 'medium', title: `Column profile changed: '${p.column}'`, detail: `${p.flags}.` });
    }
  }
  for (const t of result.totals) {
    if (t.pct != null && Math.abs(t.pct) >= 0.01) {
      out.push({ severity: 'medium', title: `Total '${t.measure}' changed`, detail: `${t.legacy.toLocaleString('en-US')} -> ${t.migrated.toLocaleString('en-US')} (${t.pct > 0 ? '+' : ''}${t.pct.toFixed(2)}%).` });
    }
  }
  out.push(...schema.filter((f) => f.severity !== 'high'));
  const order = { high: 0, medium: 1, info: 2 };
  return out.sort((a, b) => order[a.severity] - order[b.severity]);
}

export function toMarkdown(result, findings) {
  const s = result.summary;
  const lines = [
    '# Report Migration Validation', '',
    `**Verdict: ${s.passed ? 'PASS' : 'FAIL'}** - match rate ${s.matchRate}% (${s.matched} of ${s.compared} keys)`, '',
    `- Keys: ${result.keys.join(', ')}${s.level === 'summary' ? ' (summary-level comparison: totals per group)' : ''}`,
    `- Measures (tolerance ${s.absTol}${s.relTol ? ` or ${+(s.relTol * 100).toFixed(4)}%` : ''}): ${result.measures.join(', ') || '-'}`,
    `- Columns missing in migrated: ${s.columnsMissing.join(', ') || '-'} | New in migrated: ${s.columnsExtra.join(', ') || '-'}`,
    `- Mismatched: ${s.mismatched} | Missing in migrated: ${s.missing} | Extra in migrated: ${s.extra}`, '',
    '## Findings', '',
    ...findings.map((f) => `- **[${f.severity.toUpperCase()}] ${f.title}** - ${f.detail}`),
  ];
  const present = [[MISMATCH, s.mismatched], [MISSING, s.missing], [EXTRA, s.extra]].filter(([, n]) => n);
  if (present.length) {
    lines.push('', '## What to check');
    for (const [st] of present) lines.push('', `### ${STATUS_LABELS[st]}`, '', ...CHECKLIST[st].map((c) => `- ${c}`));
  }
  if (result.ruleResults?.length) {
    lines.push('', '## Data-quality rules', '', '| Rule | Migrated violations | Legacy violations | Examples | Result |', '|---|---|---|---|---|',
      ...result.ruleResults.map((r) => `| ${r.rule} | ${r.migratedViolations} | ${r.legacyViolations ?? '-'} | ${r.examples || '-'} | ${r.passed ? 'PASS' : 'FAIL'} |`));
  }
  const flagged = (result.profile || []).filter((p) => p.flags);
  if (flagged.length) {
    lines.push('', '## Column profile changes', '', '| Column | Change |', '|---|---|', ...flagged.map((p) => `| ${p.column} | ${p.flags} |`));
  }
  return `${lines.join('\n')}\n`;
}

/* ---------------- self-contained HTML report (same layout as validator/html_report.py) */

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const HTML_CSS = `:root{--bg:#fff;--fg:#1c1f24;--muted:#5d6470;--line:#e3e6ea;--card:#f7f8fa;--pass:#1a7f4b;--fail:#c0392b}
@media (prefers-color-scheme:dark){:root{--bg:#15171a;--fg:#e8eaed;--muted:#a3a9b3;--line:#2c3036;--card:#1d2024;--pass:#4cc38a;--fail:#ff7b6b}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1100px;margin:0 auto;padding:32px 20px 64px}h1{font-size:1.6rem;margin:0 0 4px}h2{font-size:1.15rem;margin:32px 0 10px}
.muted{color:var(--muted)}.verdict{display:inline-block;font-weight:700;padding:6px 14px;border-radius:999px;margin:12px 0;color:#fff}
.pass{background:var(--pass)}.fail{background:var(--fail)}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.metric{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 14px}.metric span{display:block;font-size:.8rem;color:var(--muted)}.metric strong{font-size:1.3rem}
table{border-collapse:collapse;width:100%;font-size:.85rem}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--muted);font-weight:600}td.num{text-align:right;font-variant-numeric:tabular-nums}.scroll{overflow-x:auto;border:1px solid var(--line);border-radius:10px}
.sev{font-size:.72rem;font-weight:700;text-transform:uppercase;border:1px solid currentColor;border-radius:999px;padding:1px 7px;margin-right:6px}
.high{color:var(--fail)}.medium{color:var(--muted)}.info{color:#257de0}ul.findings{list-style:none;padding:0}ul.findings li{margin:0 0 8px}
details{border-top:1px solid var(--line);padding:8px 0}summary{cursor:pointer;font-weight:600}
.bar{display:flex;height:14px;border-radius:7px;overflow:hidden;background:var(--line);margin:8px 0}.legend span{margin-right:16px;font-size:.85rem}
.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px}`;
const BAR_COLORS = { [MISMATCH]: '#257de0', [MISSING]: '#f47230', [EXTRA]: '#00b894' };

function htmlTable(rows, cols) {
  const cell = (v) => (typeof v === 'number' ? `<td class="num">${esc(fmtVal(v))}</td>` : `<td>${esc(v)}</td>`);
  return `<div class="scroll"><table><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${
    rows.map((r) => `<tr>${cols.map((c) => cell(r[c])).join('')}</tr>`).join('')}</tbody></table></div>`;
}

export function toHTML(result, findings, title = 'Report Migration Validation') {
  const s = result.summary;
  const counts = [[MISMATCH, s.mismatched], [MISSING, s.missing], [EXTRA, s.extra]];
  const total = s.mismatched + s.missing + s.extra;
  const parts = [`<h1>${esc(title)}</h1>`,
    `<div class="muted">Generated ${esc(new Date().toISOString().slice(0, 16).replace('T', ' '))} · keys: ${esc(result.keys.join(', '))}${s.level === 'summary' ? ' · summary-level comparison (totals per group)' : ''}</div>`,
    `<div class="verdict ${s.passed ? 'pass' : 'fail'}">${s.passed ? 'PASS' : 'FAIL'}</div>`,
    `<div class="metrics">${[['Match rate', `${s.matchRate}%`], ['Matched', s.matched], ['Mismatched', s.mismatched],
      ['Missing in migrated', s.missing], ['Extra in migrated', s.extra], ['Columns missing', s.columnsMissing.length],
      ...(result.ruleResults?.length ? [['Rules failed', s.rulesFailed]] : [])]
      .map(([k, v]) => `<div class="metric"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('')}</div>`];
  if (total) {
    parts.push(`<h2>Problem rows (${total})</h2><div class="bar">${counts.filter(([, n]) => n).map(([st, n]) =>
      `<div style="width:${(n / total * 100).toFixed(2)}%;background:${BAR_COLORS[st]}" title="${STATUS_LABELS[st]}: ${n}"></div>`).join('')}</div>`
      + `<div class="legend">${counts.filter(([, n]) => n).map(([st, n]) => `<span><i class="dot" style="background:${BAR_COLORS[st]}"></i>${STATUS_LABELS[st]} ${n}</span>`).join('')}</div>`);
  }
  parts.push(`<h2>Findings</h2><ul class="findings">${findings.map((f) =>
    `<li><span class="sev ${f.severity}">${esc(f.severity)}</span><strong>${esc(f.title)}</strong> - ${esc(f.detail)}</li>`).join('')}</ul>`);
  if (result.ruleResults?.length) {
    const rr = result.ruleResults.map((r) => ({ ...r, legacyViolations: r.legacyViolations ?? '', result: r.passed ? 'PASS' : 'FAIL' }));
    parts.push(`<h2>Data-quality rules</h2><p class="muted">Checks the migrated report must pass on its own; the legacy count shows whether a problem is new.</p>${
      htmlTable(rr, ['rule', 'migratedViolations', 'legacyViolations', 'examples', 'result'])}`);
  }
  if (result.totals.length) parts.push(`<h2>Totals</h2>${htmlTable(result.totals, ['measure', 'legacy', 'migrated', 'difference', 'pct'])}`);
  const present = counts.filter(([, n]) => n);
  if (present.length) {
    parts.push(`<h2>What to check</h2>${present.map(([st]) => `<details><summary>${esc(STATUS_LABELS[st])}</summary><ul>${
      CHECKLIST[st].map((c) => `<li>${esc(c)}</li>`).join('')}</ul></details>`).join('')}`);
  }
  if (result.profile?.length) {
    const prof = [...result.profile].sort((a, b) => (!a.flags) - (!b.flags));
    parts.push(`<h2>Column profile</h2>${htmlTable(prof, ['column', 'legacyType', 'migratedType', 'legacyBlankPct', 'migratedBlankPct', 'legacyDistinct', 'migratedDistinct', 'flags'])}`);
  }
  if (result.issues.length) {
    const cols = [...result.keys, 'status', 'mismatched_columns', 'suggestion',
      ...[...result.measures, ...result.attributes].flatMap((c) => [`${c}_legacy`, `${c}_migrated`])];
    const note = result.issues.length > 500 ? ` (first 500 of ${result.issues.length})` : '';
    parts.push(`<h2>Rows to review${note}</h2>${htmlTable(result.issues.slice(0, 500), cols)}`);
  }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${HTML_CSS}</style></head><body><main>${parts.join('')}</main></body></html>`;
}

/* ---------------- entitlements */

export function sampleEntitlementCase() {
  const { legacy: full } = makeReports();
  const rules = { north_manager: { region: ['North'] }, south_manager: { region: ['South'] }, finance: { region: ['*'] } };
  const outputs = {
    north_manager: full.filter((r) => r.region === 'North'),
    south_manager: [...full.filter((r) => r.region === 'South'), ...full.filter((r) => r.region === 'East' && r.month === '2025-01')],
    finance: full.filter((r) => r.month !== '2025-06'),
  };
  return { full, rules, outputs, keys: SAMPLE_KEYS };
}

export function checkEntitlements(full, outputs, rules, keys) {
  return Object.entries(rules).filter(([role]) => outputs[role]).map(([role, rule]) => {
    const allowed = full.filter((r) => Object.entries(rule).every(([c, vals]) => vals.includes('*') || vals.includes(String(r[c]).trim())));
    const exp = new Map(allowed.map((r) => [keyOf(r, keys), r]));
    const got = new Map(outputs[role].map((r) => [keyOf(r, keys), r]));
    const leaked = [...got.entries()].filter(([k]) => !exp.has(k)).map(([, r]) => r);
    const missing = [...exp.entries()].filter(([k]) => !got.has(k)).map(([, r]) => r);
    const ruleText = Object.entries(rule).map(([c, v]) => `${c} = ${v.includes('*') ? 'all' : v.join(', ')}`).join('; ');
    return { role, ruleText, expected: exp.size, returned: got.size, leaked, missing, passed: !leaked.length && !missing.length };
  });
}
