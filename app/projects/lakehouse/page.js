import Link from 'next/link';
import { Icon } from '@/components/Icon';
import '../report-migration-validator/project.css';
import './lakehouse.css';

const REPO = 'https://github.com/Srushti-4/lakehouse-orders-pipeline';

export const metadata = {
  title: 'Retail Orders Lakehouse on Databricks — Srushti Mohire',
  description:
    'Medallion lakehouse for e-commerce orders: Auto Loader bronze, data-quality quarantine, idempotent Delta MERGE, SCD Type 2 history, GDPR erasure, incremental gold from the change data feed, and a quality gate. Notebooks + Lakeflow (DLT), deployed with an Asset Bundle.',
  alternates: { canonical: '/projects/lakehouse/' },
};

const LAYERS = [
  ['lh-src', 'Source', 'Landing volume', ['Orders as JSON lines', 'Customers as CSV', 'Erasure requests as CSV', 'One new batch of files per day']],
  ['lh-bronze', 'Bronze', 'Raw, append-only', ['Auto Loader (availableNow)', 'Every column kept as text', 'New columns added (addNewColumns)', 'Source file + ingest time']],
  ['lh-silver', 'Silver', 'Clean, one row per key', ['Data-quality rules → quarantine', 'Orders: dedup + MERGE upsert', 'Customers: SCD Type 2 history', 'Erased customers deleted everywhere', 'Re-running a batch changes nothing']],
  ['lh-gold', 'Gold', 'Reporting tables', ['Daily sales per city, using the city at order time', 'Customer value (current city)', 'Incremental, from the change data feed', 'Metrics + quality gate every run']],
];

const PROBLEMS = [
  ['Duplicate events', 'The same order arrives twice.', 'Keep the latest row per order_id in the batch, then MERGE on the key, so each order exists once.'],
  ['Status updates', 'An order goes placed → shipped → delivered or returned.', 'MERGE updates the row only when the incoming updated_at is newer.'],
  ['Late data', 'An order from earlier days lands in a later batch.', 'MERGE is keyed, not appended, so late rows land in the right day, and gold recomputes that day.'],
  ['Bad rows', 'Negative quantity, unparseable timestamp, unknown status.', 'Rules written as SQL expressions; failing rows go to a quarantine table listing every rule they broke.'],
  ['Customer moves', 'A customer changes city.', 'SCD Type 2: the old row is closed (end_ts, is_current = false) and a new current row opens.'],
  ['Stale updates', 'An old customer record arrives after a newer one.', 'Ignored: a change applies only if it is newer than the current version.'],
  ['Re-runs', 'A job is retried or a day is replayed.', 'Every step is idempotent: Auto Loader checkpoints, guarded MERGEs, bronze and quarantine rows replaced per source file.'],
  ['Schema change', 'On day 3 the source starts sending a coupon_code field.', 'Auto Loader adds the column (the task retry restarts the stream); silver has a fixed contract where older rows get NULL; any other new column is reported, not silently passed on.'],
  ['GDPR erasure', 'On day 4 a customer asks to be deleted.', 'A registry keeps only a hash of the id. The customer is deleted from bronze, silver, quarantine and gold, filtered from any late data, then REORG PURGE + VACUUM remove the old files.'],
  ['Silent bad loads', 'A feed suddenly sends 20% bad rows.', 'Each run writes metrics to pipeline_runs. The job fails if more than 5% of a batch is quarantined or gold does not reconcile with silver.'],
  ['Rebuilding everything', 'Recomputing all of gold every day grows with history.', 'Gold reads the silver change data feed; each gold table updates only the affected rows when under 5% of its keys changed, and rebuilds otherwise - the threshold comes from the benchmark below.'],
  ['Who sees customer data', 'Analysts need sales by region, not names.', 'Unity Catalog column mask on names (C*** unless in pii_readers), a row filter so each regional group sees only its cities (mapped in a table), and PII tags.'],
  ['Silent outages', 'A job fails at night, or the source simply stops sending.', 'New files start the job (file-arrival trigger); any failure emails the owner; a daily freshness check fails if no file arrived for 24 hours.'],
  ['Wrong-city reporting', 'Sales after a move are counted in the old city, or vice versa.', 'Point-in-time join: each order uses the customer version valid at order_ts.'],
];

const STATS = [
  ['855', 'raw orders landed over 5 days'],
  ['20', 'bad rows quarantined, with the rules they broke'],
  ['741', 'orders in silver after dedup and status MERGEs'],
  ['254', 'orders with the new coupon_code column'],
  ['47 → 62', 'customers → SCD2 rows (12 moved city)'],
  ['11 → 0', "erased customer's rows, in every table"],
  ['= full', 'incremental gold equals a full rebuild'],
  ['0', 'rows changed when a day is replayed'],
];

const STACK = ['PySpark', 'Delta Lake', 'Change data feed', 'Auto Loader', 'Lakeflow / DLT', 'Unity Catalog', 'Databricks Jobs', 'Asset Bundles', 'AI/BI dashboards', 'pytest', 'GitHub Actions'];

export default function LakehousePage() {
  return (
    <div className="rmv-page">
      <header className="rmv-top">
        <Link href="/#projects" className="rmv-back">← Back to portfolio</Link>
        <a href={REPO} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
          <Icon name="github" size={14} /> View code
        </a>
      </header>

      <main>
        <div className="rmv-hero">
          <div className="section-tag">Project · Data engineering</div>
          <h1>Retail Orders Lakehouse on Databricks</h1>
          <p className="rmv-lead">
            A medallion lakehouse for e-commerce orders that handles the problems real feeds have:
            <strong> duplicates, late data, status updates, bad rows, customers who move, schema changes and erasure
            requests</strong>. Bronze, silver and gold are built with Delta MERGE and SCD Type 2, gold updates incrementally, and
            every run logs its metrics and fails if quality drops or gold stops reconciling with silver.
          </p>
          <div className="rmv-hero-btns">
            <a href={REPO} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
              <Icon name="github" size={15} /> Source on GitHub
            </a>
            <a href="#architecture" className="btn btn-outline">See the architecture</a>
          </div>
          <div className="proj-stack">{STACK.map((s) => <span key={s} className="tag">{s}</span>)}</div>
        </div>

        <div className="rmv-section" id="architecture">
          <h2>Architecture</h2>
          <div className="lh-flow">
            {LAYERS.map(([cls, title, kind, items]) => (
              <div key={title} className={`lh-layer ${cls}`}>
                <div className="lh-kind">{kind}</div>
                <h3>{title}</h3>
                <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>
              </div>
            ))}
          </div>
          <div className="lh-side">
            <div>
              <strong>Built twice, checked against each other.</strong> As hand-written notebooks (Auto Loader,
              foreachBatch MERGE) and as a <strong>Lakeflow (Delta Live Tables)</strong> pipeline using expectations and
              APPLY CHANGES … STORED AS SCD TYPE 2. One job runs both on the same files, then compares their gold
              tables row by row.
            </div>
            <div>
              <strong>One deploy.</strong> A <strong>Databricks Asset Bundle</strong> deploys the job, the pipeline,
              an <strong>AI/BI dashboard</strong> and the governance policies into Unity Catalog, with a target for Databricks Free Edition
              (serverless). The notebooks and the tests call the same Python functions.
            </div>
          </div>
        </div>

        <div className="rmv-section">
          <h2>Problems it handles</h2>
          <div className="lh-table-wrap">
            <table className="lh-table">
              <thead><tr><th>Problem</th><th>Example</th><th>How it is handled</th></tr></thead>
              <tbody>
                {PROBLEMS.map(([p, e, h]) => <tr key={p}><td>{p}</td><td>{e}</td><td>{h}</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rmv-section">
          <h2>SCD Type 2 in one MERGE</h2>
          <p>
            A plain MERGE can either update or insert a matching row, not both. To close the old version and open a new
            one in the same transaction, each changed customer is fed in twice: once with its key (to close the current
            row) and once with a NULL merge key (so it never matches, and is inserted as the new current row). A change is
            applied only if it is newer than the current version, which is what makes stale records and replays harmless.
          </p>
          <div className="lh-scd">
            <table>
              <thead><tr><th>customer_id</th><th>city</th><th>start_ts</th><th>end_ts</th><th>is_current</th></tr></thead>
              <tbody>
                <tr><td>C013</td><td>Pune</td><td>2025-05-02 00:00</td><td>2025-06-02 11:00</td><td>false</td></tr>
                <tr className="lh-cur"><td>C013</td><td>Chennai</td><td>2025-06-02 11:00</td><td>-</td><td>true</td></tr>
              </tbody>
            </table>
          </div>
          <p className="lh-note">
            From the generated data: on day 2, C013 moves from Pune to Chennai. The same batch also carries an older record
            saying Kolkata (dated April), which is ignored. In gold, each order is joined to the version that was current when it was placed.
            On day 4, C013 asks to be erased: both history rows and all 11 of their order rows are deleted from every layer, and the test
            checks that time travel can no longer read them after VACUUM.
          </p>
        </div>

        <div className="rmv-section">
          <h2>Incremental gold and a quality gate</h2>
          <div className="rmv-grid">
            <div className="card rmv-feature">
              <h3>Only what changed</h3>
              <p>Both silver tables keep a Delta change data feed. Gold reads the changes since its last run and recomputes
              the dates and customers of changed or deleted orders. When a customer moves at time S, it also recomputes
              their orders placed at or after S, because only those can switch city.</p>
            </div>
            <div className="card rmv-feature">
              <h3>One MERGE per table</h3>
              <p>MERGE … WHEN NOT MATCHED BY SOURCE … DELETE replaces exactly the rows in scope in one atomic commit.
              On the last test day only some of the dates are recomputed, and the result equals a full rebuild. Whether it is
              faster depends on scale - see the benchmark below.</p>
            </div>
            <div className="card rmv-feature">
              <h3>pipeline_runs</h3>
              <p>Every run logs rows per layer, the quarantine rate and the most-broken rule, unexpected source columns,
              erased customers, how much gold was recomputed and whether it reconciles. The row is written before the gate
              decides, so failed runs are logged too.</p>
            </div>
            <div className="card rmv-feature">
              <h3>Fail loudly</h3>
              <p>The job fails if more than 5% of a batch is quarantined (a job parameter) or gold does not reconcile with
              silver. The bundle&apos;s AI/BI dashboard charts revenue by city, the quarantine rate per batch, and how much gold
              each run recomputed.</p>
            </div>
          </div>
        </div>

        <div className="rmv-section">
          <h2>Measured at 3 million orders</h2>
          <p>
            A benchmark in CI builds 60 days of history (3,000,000 orders, 500,000 customers) and applies one more day:
            50,000 new orders, 1,000 status updates and 200 customers moving city.
          </p>
          <div className="lh-table-wrap">
            <table className="lh-table">
              <thead><tr><th>Step</th><th>Time</th><th>What happened</th></tr></thead>
              <tbody>
                <tr><td>Day&apos;s MERGE into silver</td><td>5.5 s</td><td>Rewrote 2 of 60 files: only the ones holding changed rows</td></tr>
                <tr><td>Gold, forced incremental</td><td>12.3 s</td><td>Daily table 2.2 s (2 of 61 dates); customer table 5.7 s (50,628 of 500,000 customers)</td></tr>
                <tr><td>Gold, automatic choice</td><td>8.7 s</td><td>Daily table incremental (1.7 s); customer table rebuilt (4.1 s)</td></tr>
                <tr><td>Gold, full rebuild</td><td>7.5 s</td><td>Daily table 2.9 s; customer table 4.4 s</td></tr>
              </tbody>
            </table>
          </div>
          <p className="lh-note">
            All three give identical gold tables. The silver MERGE scales as it should. For gold, the right method depends
            on how much of a table a day touches: the daily table (3% of dates changed) is faster to update incrementally,
            while the customer table (10% of customers) is faster to rebuild. So each gold table now chooses for itself -
            incremental up to 5% of its keys, otherwise a rebuild - and logs the choice. At this size the automatic run is still
            a little slower overall than a plain rebuild, because finding what changed costs about 3 seconds; that cost is fixed,
            while a rebuild grows with history. My first incremental version was 3x slower than a rebuild (it listed 50,000
            customer ids in SQL and filtered dates in a way that could not skip files). Times are from a 4-core CI runner.
          </p>
        </div>

        <div className="rmv-section">
          <h2>Tested end to end</h2>
          <p>
            A generator writes a day of order and customer files with problems built in. In CI, an end-to-end test runs five
            days through bronze → silver → gold on Spark + Delta, using the same functions the notebooks call. It checks
            every table against an independent plain-Python model, checks the incremental gold tables against a full rebuild,
            checks that every run logged its metrics and passed the gate, then replays a day and checks that nothing changes.
          </p>
          <div className="lh-stats">
            {STATS.map(([n, l]) => <div key={l} className="lh-stat"><b>{n}</b><span>{l}</span></div>)}
          </div>
          <p className="lh-note">
            These numbers are for the project&apos;s generated sample data, and come from the end-to-end test and its
            reference model. They are not production volumes.
          </p>
          <pre className="rmv-code"><code>{`git clone ${REPO}.git
cd lakehouse-orders-pipeline
pip install -r requirements-dev.txt -e .
pytest                              # unit + Delta MERGE/SCD2 + 5-day end-to-end
databricks bundle deploy -t free    # job, Lakeflow pipeline, dashboard
databricks bundle run -t free lakehouse_job --params batch=0   # then 1, 2, 3, 4`}</code></pre>
        </div>

        <div className="rmv-cta">
          <a href={REPO} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
            <Icon name="github" size={15} /> View the code on GitHub
          </a>
          <Link href="/#projects" className="btn btn-outline">More projects</Link>
        </div>
      </main>
    </div>
  );
}
