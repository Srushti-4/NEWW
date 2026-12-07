'use client';

import { useMemo, useState } from 'react';
import {
  CHECKLIST, EXTRA, RULE_CHECKS, SAMPLE_RULES, applyRename, applyRules, parseRuleRows, compareAggregated, parseRename, suggestKeys, toHTML, MISMATCH, MISSING, SAMPLE_KEYS, STATUS_LABELS,
  buildFindings, checkEntitlements, columnsOf, compareReports, isNumericCol, issueCounts,
  makeReports, makeOrdersReports, ORDERS_KEYS, parseCSV, sampleEntitlementCase, toCSV, toMarkdown,
} from '@/lib/validator';

const STATUSES = [MISMATCH, MISSING, EXTRA];
const SEV = { high: 'High', medium: 'Medium', info: 'Info' };
const RULE_HINT = { not_null: '', unique: '', min: 'number', max: 'number', allowed: 'A, B, C', pattern: 'regex' };

function RulesEditor({ rows, setRows, columns }) {
  const update = (i, patch) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <fieldset className="rmv-rules">
      <legend>Data-quality rules</legend>
      <p className="rmv-note">Checks the migrated report must pass on its own - a broken rule fails the run.</p>
      {rows.map((r, i) => (
        <div key={i} className="rmv-rule">
          <select aria-label="Rule column" value={r.column} onChange={(e) => update(i, { column: e.target.value })}>
            {!columns.includes(r.column) && <option value={r.column}>{r.column || 'column'}</option>}
            {columns.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select aria-label="Rule check" value={r.check} onChange={(e) => update(i, { check: e.target.value })}>
            {RULE_CHECKS.map((c) => <option key={c}>{c}</option>)}
          </select>
          {RULE_HINT[r.check] && (
            <input type="text" aria-label="Rule value" value={r.value} placeholder={RULE_HINT[r.check]}
                   onChange={(e) => update(i, { value: e.target.value })} />
          )}
          <button type="button" className="btn btn-outline btn-sm" aria-label="Remove rule"
                  onClick={() => setRows(rows.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
      <button type="button" className="btn btn-outline btn-sm"
              onClick={() => setRows([...rows, { column: columns[0] || '', check: 'not_null', value: '' }])}>+ Add rule</button>
    </fieldset>
  );
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

function IssueChart({ result }) {
  const [by, setBy] = useState(result.keys[Math.min(1, result.keys.length - 1)]);
  const [hover, setHover] = useState(null);
  const data = issueCounts(result, by);
  const max = Math.max(1, ...data.map((d) => STATUSES.reduce((s, k) => s + d[k], 0)));
  const H = 200;

  return (
    <div className="rmv-panel">
      <div className="rmv-panel-head">
        <h4>Where are the problems?</h4>
        <label className="rmv-inline">
          Group by{' '}
          <select value={by} onChange={(e) => setBy(e.target.value)}>
            {result.keys.map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
      </div>
      <div className="rmv-legend" aria-hidden="true">
        {STATUSES.map((s, i) => <span key={s}><i className={`rmv-sw rmv-c${i + 1}`} />{STATUS_LABELS[s]}</span>)}
      </div>
      <div className="rmv-chart" role="img" aria-label={`Rows with issues by ${by}`}>
        <div className="rmv-chart-grid"><span>{max}</span><span>{Math.round(max / 2)}</span><span>0</span></div>
        <div className="rmv-bars" style={{ height: H }}>
          {data.map((d) => {
            const total = STATUSES.reduce((s, k) => s + d[k], 0);
            return (
              <div key={d.label} className="rmv-bar-col"
                   onMouseEnter={() => setHover(d.label)} onMouseLeave={() => setHover(null)}
                   onFocus={() => setHover(d.label)} onBlur={() => setHover(null)} tabIndex={0}>
                <span className="rmv-bar-total">{total}</span>
                <div className="rmv-bar" style={{ height: (total / max) * H }}>
                  {STATUSES.map((s, i) => d[s] > 0 && (
                    <div key={s} className={`rmv-seg rmv-c${i + 1}`} style={{ flexGrow: d[s] }} />
                  ))}
                </div>
                <span className="rmv-bar-label">{d.label}</span>
                {hover === d.label && (
                  <div className="rmv-tip" role="tooltip">
                    <strong>{by} = {d.label}</strong>
                    {STATUSES.map((s, i) => (
                      <div key={s}><i className={`rmv-sw rmv-c${i + 1}`} />{STATUS_LABELS[s]}: <b>{d[s]}</b></div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <details className="rmv-details">
        <summary>Chart data as a table</summary>
        <table className="rmv-table">
          <thead><tr><th>{by}</th>{STATUSES.map((s) => <th key={s}>{STATUS_LABELS[s]}</th>)}</tr></thead>
          <tbody>{data.map((d) => <tr key={d.label}><td>{d.label}</td>{STATUSES.map((s) => <td key={s}>{d[s]}</td>)}</tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}

function ComparisonTab() {
  const sample = useMemo(() => makeReports(), []);
  const ordersSample = useMemo(() => makeOrdersReports(), []);
  const [source, setSource] = useState('sample');
  const [files, setFiles] = useState({ legacy: null, migrated: null });
  const [keys, setKeys] = useState(SAMPLE_KEYS);
  const [tol, setTol] = useState(0.01);
  const [relPct, setRelPct] = useState(0);
  const [rename, setRename] = useState('');
  const [filter, setFilter] = useState(STATUSES);
  const [mode, setMode] = useState('rows');
  const [ruleRows, setRuleRows] = useState(SAMPLE_RULES);

  const builtIn = source === 'sample' ? sample : source === 'orders' ? ordersSample : null;
  const legacy = builtIn ? builtIn.legacy : files.legacy?.rows;
  const rawMigrated = builtIn ? builtIn.migrated : files.migrated?.rows;
  let migrated = rawMigrated, renameError = '';
  if (rawMigrated) {
    try { migrated = applyRename(rawMigrated, parseRename(rename)); }
    catch (e) { renameError = e.message; }
  }
  const shared = legacy && migrated ? columnsOf(legacy).filter((c) => columnsOf(migrated).includes(c)) : [];

  const onFile = (side) => async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const rows = parseCSV(await f.text());
    setFiles((prev) => {
      const next = { ...prev, [side]: { name: f.name, rows } };
      const base = next.legacy?.rows;
      if (base) {
        const found = suggestKeys(base, next.migrated?.rows);
        setKeys(found.length ? found : columnsOf(base).filter((c) => !isNumericCol(base, c)).slice(0, 3));
      }
      return next;
    });
  };

  const detected = useMemo(() => (legacy && migrated ? suggestKeys(legacy, migrated) : []), [legacy, migrated]);

  let rules = [], ruleError = '';
  try { rules = parseRuleRows(ruleRows); } catch (e) { ruleError = e.message; }

  let result = null, error = '';
  if (legacy && migrated && keys.length) {
    const useKeys = keys.filter((k) => shared.includes(k)), abs = Number(tol) || 0, rel = (Number(relPct) || 0) / 100;
    try {
      result = mode === 'rows' ? compareReports(legacy, migrated, useKeys, abs, rel)
        : compareAggregated(legacy, migrated, useKeys, abs, rel);
      applyRules(result, migrated, rules, legacy);
    } catch (e) { error = e.message; }
  }
  const findings = result ? buildFindings(result) : [];
  const s = result?.summary;
  const visible = result ? result.issues.filter((r) => filter.includes(r.status)) : [];
  const cols = result ? [...result.keys, 'status', 'mismatched_columns', 'suggestion',
    ...[...result.measures, ...result.attributes].flatMap((c) => [`${c}_legacy`, `${c}_migrated`])] : [];

  return (
    <div>
      <div className="rmv-controls">
        <div className="rmv-seg-ctl" role="radiogroup" aria-label="Data source">
          {[['sample', 'Sample sales report'], ['orders', 'Hourly orders (time zones)'], ['upload', 'Upload my CSVs']].map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={source === v}
                    className={source === v ? 'on' : ''}
                    onClick={() => { setSource(v); setMode('rows'); setRuleRows(v === 'sample' ? SAMPLE_RULES : []); if (v === 'sample') setKeys(SAMPLE_KEYS); if (v === 'orders') setKeys(ORDERS_KEYS); }}>{l}</button>
          ))}
        </div>
        {source === 'upload' && (
          <div className="rmv-uploads">
            <label>Legacy report (CSV) <input type="file" accept=".csv" onChange={onFile('legacy')} /></label>
            <label>Migrated report (CSV) <input type="file" accept=".csv" onChange={onFile('migrated')} /></label>
            <p className="rmv-note">Files stay in your browser - nothing is uploaded to a server.</p>
          </div>
        )}
        {source === 'sample' && (
          <p className="rmv-note">120-row sales report with 4 planted migration defects. Can the validator find them?</p>
        )}
        {source === 'orders' && (
          <p className="rmv-note">72-row hourly sales report with 3 planted defects: online orders converted from UTC to India time, revenue cast to INT, and prices cut from 4 to 2 decimals.</p>
        )}
        {shared.length > 0 && (
          <div className="rmv-settings">
            <div className="rmv-seg-ctl" role="radiogroup" aria-label="Compare">
              {[['rows', 'Row by row'], ['totals', 'Totals per group']].map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={mode === v}
                        className={mode === v ? 'on' : ''}
                        onClick={() => { setMode(v); if (v === 'totals') setKeys(keys.slice(0, 1)); else setKeys(detected.length ? detected : keys); }}>{l}</button>
              ))}
            </div>
            <p className="rmv-note">
              {mode === 'rows'
                ? <>Detected keys: <strong>{detected.join(', ') || 'none unique'}</strong> - the smallest column set that identifies one row.{' '}
                    {detected.length > 0 && detected.join() !== keys.join() && (
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setKeys(detected)}>Use detected keys</button>
                    )}</>
                : 'Sums every numeric column (plus a row count) per group - use when the reports differ in detail, e.g. daily vs monthly.'}
            </p>
            <fieldset>
              <legend>{mode === 'rows' ? 'Key columns' : 'Group by'}</legend>
              {shared.map((c) => (
                <label key={c} className="rmv-check">
                  <input type="checkbox" checked={keys.includes(c)}
                         onChange={(e) => setKeys(e.target.checked ? [...keys, c] : keys.filter((k) => k !== c))} />
                  {c}
                </label>
              ))}
            </fieldset>
            <label className="rmv-inline">Tolerance{' '}
              <input type="number" min="0" step="0.01" value={tol} onChange={(e) => setTol(e.target.value)} />
            </label>
            <label className="rmv-inline" title="A value matches when it is within the absolute OR the % tolerance, whichever is larger.">
              or %{' '}
              <input type="number" min="0" step="0.1" value={relPct} onChange={(e) => setRelPct(e.target.value)} />
            </label>
            <label className="rmv-inline">Renamed columns{' '}
              <input type="text" value={rename} placeholder="revenue=net_revenue"
                     onChange={(e) => setRename(e.target.value)} aria-describedby="rmv-rename-help" />
            </label>
            <p id="rmv-rename-help" className="rmv-note">Renamed columns: legacy=migrated, comma-separated.</p>
            <RulesEditor rows={ruleRows} setRows={setRuleRows} columns={columnsOf(migrated)} />
          </div>
        )}
      </div>

      {renameError && <div className="rmv-banner rmv-fail" role="alert">{renameError}</div>}
      {ruleError && <div className="rmv-banner rmv-fail" role="alert">{ruleError}</div>}
      {error && <div className="rmv-banner rmv-fail" role="alert">{error}</div>}
      {legacy && migrated && !keys.length && <div className="rmv-banner rmv-warn">Choose at least one key column.</div>}

      {result && (
        <>
          <div className={`rmv-banner ${s.passed ? 'rmv-pass' : 'rmv-fail'}`} role="status">
            <strong>{s.passed ? 'PASS' : 'FAIL'}</strong>{' '}
            {s.passed ? `all ${s.compared} keys match within tolerance.` : [
              s.compared - s.matched ? `${s.compared - s.matched} of ${s.compared} keys need attention` : '',
              s.columnsMissing.length ? `${s.columnsMissing.length} column(s) missing in migrated: ${s.columnsMissing.join(', ')}` : '',
              s.rulesFailed ? `${s.rulesFailed} data-quality rule(s) broken` : '',
            ].filter(Boolean).join('; ') + '.'}
          </div>
          <div className="rmv-metrics">
            {[['Match rate', `${s.matchRate}%`], ['Matched', s.matched], ['Mismatched', s.mismatched],
              ['Missing in migrated', s.missing], ['Extra in migrated', s.extra],
              ...(result.ruleResults.length ? [['Rules failed', s.rulesFailed]] : [])].map(([l, v]) => (
              <div key={l} className="rmv-metric"><span>{l}</span><strong>{v}</strong></div>
            ))}
          </div>

          <div className="rmv-two">
            <div className="rmv-panel">
              <h4>Findings</h4>
              <ul className="rmv-findings">
                {findings.map((f, i) => (
                  <li key={i} className={`sev-${f.severity}`}>
                    <span className="rmv-sev">{SEV[f.severity]}</span>
                    <div><strong>{f.title}</strong><p>{f.detail}</p></div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rmv-panel">
              <h4>Totals</h4>
              <table className="rmv-table">
                <thead><tr><th>Measure</th><th>Legacy</th><th>Migrated</th><th>Diff %</th></tr></thead>
                <tbody>
                  {result.totals.map((t) => (
                    <tr key={t.measure}>
                      <td>{t.measure}</td><td>{t.legacy.toLocaleString('en-US')}</td><td>{t.migrated.toLocaleString('en-US')}</td>
                      <td>{t.pct == null ? '' : `${t.pct > 0 ? '+' : ''}${t.pct.toFixed(2)}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {result.ruleResults.length > 0 && (
            <div className="rmv-panel">
              <h4>Data-quality rules</h4>
              <div className="rmv-scroll">
                <table className="rmv-table">
                  <thead><tr><th>Rule</th><th>Migrated</th><th>Legacy</th><th>Examples</th><th>Result</th></tr></thead>
                  <tbody>
                    {result.ruleResults.map((r) => (
                      <tr key={r.rule}>
                        <td>{r.rule}</td><td>{r.migratedViolations}</td><td>{r.legacyViolations ?? '-'}</td>
                        <td>{r.examples}</td>
                        <td><span className={`rmv-pill ${r.passed ? 'ok' : 'bad'}`}>{r.passed ? 'PASS' : 'FAIL'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="rmv-note">Violations per report; a rule broken only in the migrated report is a new problem.</p>
            </div>
          )}

          {s.compared !== s.matched && <IssueChart result={result} />}

          {s.compared !== s.matched && (
            <div className="rmv-panel">
              <h4>What to check</h4>
              {[[MISMATCH, s.mismatched], [MISSING, s.missing], [EXTRA, s.extra]].filter(([, n]) => n).map(([st, n]) => (
                <details key={st} className="rmv-check-list">
                  <summary>{STATUS_LABELS[st]} ({n} rows) - likely causes</summary>
                  <ul>{CHECKLIST[st].map((c) => <li key={c}>{c}</li>)}</ul>
                </details>
              ))}
            </div>
          )}

          {result.profile?.length > 0 && (
            <div className="rmv-panel">
              <details className="rmv-check-list" open={result.profile.some((p) => p.flags)}>
                <summary>Column profile - {result.profile.filter((p) => p.flags).length} column(s) changed</summary>
                <p className="rmv-note">Blanks, distinct values and ranges per column - catches blank columns, new values
                  like TEST and shifted ranges, even when rows can&apos;t be matched.</p>
                <div className="rmv-scroll">
                  <table className="rmv-table">
                    <thead><tr>{['Column', 'Type', 'Blank %', 'Distinct', 'Change'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
                    <tbody>
                      {[...result.profile].sort((a, b) => (!a.flags) - (!b.flags)).map((p) => (
                        <tr key={p.column}>
                          <td>{p.column}</td>
                          <td>{p.legacyType === p.migratedType ? p.legacyType : `${p.legacyType} -> ${p.migratedType}`}</td>
                          <td>{p.legacyBlankPct} -&gt; {p.migratedBlankPct}</td>
                          <td>{p.legacyDistinct} -&gt; {p.migratedDistinct}</td>
                          <td className="rmv-suggest">{p.flags || 'no change'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          )}

          {s.compared !== s.matched && (
            <div className="rmv-panel">
              <div className="rmv-panel-head">
                <h4>Rows to review ({visible.length})</h4>
                <div className="rmv-inline">
                  {STATUSES.map((st) => (
                    <label key={st} className="rmv-check">
                      <input type="checkbox" checked={filter.includes(st)}
                             onChange={(e) => setFilter(e.target.checked ? [...filter, st] : filter.filter((x) => x !== st))} />
                      {STATUS_LABELS[st]}
                    </label>
                  ))}
                </div>
              </div>
              <div className="rmv-scroll">
                <table className="rmv-table">
                  <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                  <tbody>
                    {visible.slice(0, 200).map((r, i) => (
                      <tr key={i}>{cols.map((c) => <td key={c} className={c === 'suggestion' ? 'rmv-suggest' : undefined}>{r[c] == null ? '' : String(r[c])}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {visible.length > 200 && <p className="rmv-note">Showing the first 200 rows - download the CSV for all.</p>}
            </div>
          )}

          <div className="rmv-actions">
            <button type="button" className="btn btn-outline btn-sm"
                    onClick={() => download('validation_report.html', toHTML(result, findings), 'text/html')}>
              Download report (HTML)
            </button>
            <button type="button" className="btn btn-outline btn-sm"
                    onClick={() => download('validation_report.md', toMarkdown(result, findings), 'text/markdown')}>
              Download report (Markdown)
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={!result.issues.length}
                    onClick={() => download('rows_to_review.csv', toCSV(result.issues, cols), 'text/csv')}>
              Download rows to review (CSV)
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function EntitlementTab() {
  const { full, rules, outputs, keys } = useMemo(() => sampleEntitlementCase(), []);
  const results = useMemo(() => checkEntitlements(full, outputs, rules, keys), [full, outputs, rules, keys]);
  const failed = results.filter((r) => !r.passed);
  const show = ['month', 'region', 'product', 'revenue'];

  return (
    <div>
      <p className="rmv-note">
        The same report is run <strong>as each role</strong>. Every role must see exactly the rows its access rule allows:
        no <strong>leaked</strong> rows (a security defect) and no <strong>missing</strong> rows (an over-restrictive filter).
        Sample: 3 roles, 2 planted defects.
      </p>
      <div className={`rmv-banner ${failed.length ? 'rmv-fail' : 'rmv-pass'}`} role="status">
        <strong>{failed.length ? 'FAIL' : 'PASS'}</strong>{' '}
        {failed.length ? `${failed.length} of ${results.length} roles see the wrong rows.` : 'every role sees exactly its entitled rows.'}
      </div>
      <div className="rmv-scroll">
        <table className="rmv-table">
          <thead><tr><th>Role</th><th>Access rule</th><th>Expected</th><th>Returned</th><th>Leaked</th><th>Missing</th><th>Result</th></tr></thead>
          <tbody>
            {results.map((r) => (
              <tr key={r.role}>
                <td><code>{r.role}</code></td><td>{r.ruleText}</td><td>{r.expected}</td><td>{r.returned}</td>
                <td>{r.leaked.length}</td><td>{r.missing.length}</td>
                <td><span className={`rmv-pill ${r.passed ? 'ok' : 'bad'}`}>{r.passed ? 'PASS' : 'FAIL'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {failed.map((r) => (
        <details key={r.role} className="rmv-panel rmv-details" open>
          <summary><code>{r.role}</code>: {r.leaked.length} leaked, {r.missing.length} missing</summary>
          {[['Leaked rows - returned but not allowed', r.leaked], ['Missing rows - allowed but not returned', r.missing]]
            .filter(([, rows]) => rows.length)
            .map(([title, rows]) => (
              <div key={title}>
                <p className="rmv-note"><strong>{title}</strong> (rule: {r.ruleText})</p>
                <div className="rmv-scroll">
                  <table className="rmv-table">
                    <thead><tr>{show.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                    <tbody>{rows.map((row, i) => <tr key={i}>{show.map((c) => <td key={c}>{row[c]}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              </div>
            ))}
        </details>
      ))}
    </div>
  );
}

export function ValidatorDemo() {
  const [tab, setTab] = useState('compare');
  return (
    <div className="rmv-demo card">
      <div className="rmv-tabs" role="tablist">
        {[['compare', 'Report comparison'], ['ent', 'Entitlement test']].map(([v, l]) => (
          <button key={v} type="button" role="tab" aria-selected={tab === v}
                  className={tab === v ? 'on' : ''} onClick={() => setTab(v)}>{l}</button>
        ))}
      </div>
      {tab === 'compare' ? <ComparisonTab /> : <EntitlementTab />}
    </div>
  );
}
