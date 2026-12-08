import Link from 'next/link';
import { Icon } from '@/components/Icon';
import '../report-migration-validator/project.css';
import './lakehouse.css';

const REPO = 'https://github.com/Srushti-4/lakehouse-orders-pipeline';

export const metadata = {
  title: 'Retail Orders Lakehouse on Databricks — Srushti Mohire',
  description:
    'Medallion lakehouse for e-commerce orders: Auto Loader bronze, data-quality quarantine, idempotent Delta MERGE, SCD Type 2 customer history and gold tables that reconcile with silver. Notebooks + Lakeflow (DLT), deployed with an Asset Bundle.',
  alternates: { canonical: '/projects/lakehouse/' },
};

const LAYERS = [
  ['lh-src', 'Source', 'Landing volume', ['Orders as JSON lines', 'Customers as CSV', 'One new batch of files per day']],
  ['lh-bronze', 'Bronze', 'Raw, append-only', ['Auto Loader (availableNow)', 'Every column kept as text', 'Bad JSON kept in _rescued_data', 'Source file + ingest time']],
  ['lh-silver', 'Silver', 'Clean, one row per key', ['Data-quality rules → quarantine', 'Orders: dedup + MERGE upsert', 'Customers: SCD Type 2 history', 'Re-running a batch changes nothing']],
  ['lh-gold', 'Gold', 'Reporting tables', ['Daily sales per city, using the city at order time', 'Customer value (current city)', 'Reconciled with silver on every run']],
];

const PROBLEMS = [
  ['Duplicate events', 'The same order arrives twice.', 'Keep the latest row per order_id in the batch, then MERGE on the key, so each order exists once.'],
  ['Status updates', 'An order goes placed → shipped → delivered or returned.', 'MERGE updates the row only when the incoming updated_at is newer.'],
  ['Late data', 'An order from earlier days lands in a later batch.', 'MERGE is keyed, not appended, so late rows land in the right day; gold is rebuilt from silver.'],
  ['Bad rows', 'Negative quantity, unparseable timestamp, unknown status.', 'Rules written as SQL expressions; failing rows go to a quarantine table listing every rule they broke.'],
  ['Customer moves', 'A customer changes city.', 'SCD Type 2: the old row is closed (end_ts, is_current = false) and a new current row opens.'],
  ['Stale updates', 'An old customer record arrives after a newer one.', 'Ignored: a change applies only if it is newer than the current version.'],
  ['Re-runs', 'A job is retried or a day is replayed.', 'Every step is idempotent: Auto Loader checkpoints, guarded MERGEs, gold overwritten from silver.'],
  ['Wrong-city reporting', 'Sales after a move are counted in the old city, or vice versa.', 'Point-in-time join: each order uses the customer version valid at order_ts.'],
];

const STATS = [
  ['507', 'raw orders landed over 3 days'],
  ['12', 'bad rows quarantined, with the rules they broke'],
  ['450', 'orders in silver after dedup and status MERGEs'],
  ['44 → 52', 'customers → SCD2 rows (8 moved city)'],
  ['5 / 5', 'gold-to-silver reconciliation checks pass'],
  ['0', 'rows changed when a day is replayed'],
];

const STACK = ['PySpark', 'Delta Lake', 'Auto Loader', 'Lakeflow / DLT', 'Unity Catalog', 'Databricks Jobs', 'Asset Bundles', 'pytest', 'GitHub Actions'];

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
            <strong> duplicates, late data, status updates, bad rows and customers who move</strong>. Bronze, silver and
            gold are built with Delta MERGE and SCD Type 2, and every run checks that the gold tables reconcile with silver.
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
              <strong>Built twice.</strong> As hand-written notebooks (Auto Loader, foreachBatch MERGE) run as a
              four-task Databricks Job, and as a <strong>Lakeflow (Delta Live Tables)</strong> pipeline using
              expectations and APPLY CHANGES … STORED AS SCD TYPE 2.
            </div>
            <div>
              <strong>One deploy.</strong> A <strong>Databricks Asset Bundle</strong> deploys the job and the pipeline
              into Unity Catalog, with a target for Databricks Free Edition (serverless). The notebooks and the tests
              call the same Python functions.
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
          </p>
        </div>

        <div className="rmv-section">
          <h2>Tested end to end</h2>
          <p>
            A generator writes a day of order and customer files with problems built in. In CI, an end-to-end test runs three
            days through bronze → silver → gold on Spark + Delta, using the same functions the notebooks call. It checks
            every table against an independent plain-Python model of the expected result, then replays a day and checks
            that nothing changes.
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
pytest                              # unit + Delta MERGE/SCD2 + end-to-end
databricks bundle deploy -t free    # job + Lakeflow pipeline
databricks bundle run lakehouse_job -t free`}</code></pre>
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
