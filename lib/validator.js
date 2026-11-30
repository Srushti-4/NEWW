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
  const result = { keys, measures, attributes, rows, totals, summary, issues: rows.filter((r) => r.status !== MATCH) };
  for (const r of result.issues) r.suggestion = rowSuggestion(r, result);
  return result;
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
  if (s.passed) return [{ severity: 'info', title: 'Reports match', detail: `All ${s.compared} keys match within tolerance.` }, ...schema];
  const out = schema.filter((f) => f.severity === 'high');
  if (s.legacyRows !== s.migratedRows) {
    out.push({ severity: 'high', title: 'Row count differs', detail: `Legacy has ${s.legacyRows} rows, migrated has ${s.migratedRows}.` });
  }
  for (const [status, title, severity] of [[MISSING, 'Rows missing in migrated report', 'high'], [EXTRA, 'Unexpected extra rows in migrated report', 'medium']]) {
    const sub = rows.filter((r) => r.status === status);
    if (!sub.length) continue;
    const where = concentration(sub, keys);
    out.push({ severity, title, detail: `${sub.length} row(s).${where.length ? ` Concentrated in ${where.join('; ')} - check filters, joins or date cut-offs for this slice.` : ''}` });
  }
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
    `- Keys: ${result.keys.join(', ')}`,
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
  return `${lines.join('\n')}\n`;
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
