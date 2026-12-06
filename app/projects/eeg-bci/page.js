import Link from 'next/link';
import { BciDemo } from '@/components/BciDemo';
import { Icon } from '@/components/Icon';
import '../report-migration-validator/project.css';
import './bci.css';

const REPO = 'https://github.com/Srushti-4/eeg-mi-cross-subject';

export const metadata = {
  title: 'Calibration-free Brain-Computer Interface — Srushti Mohire',
  description:
    'Decoding imagined hand movement from EEG for a new person with no calibration session: leave-one-subject-out benchmark, Euclidean alignment and hemisphere-mirror augmentation.',
  alternates: { canonical: '/projects/eeg-bci/' },
};

const FINDINGS = [
  ['Alignment wins', 'Euclidean alignment lifts CSP+LDA from 64.5% to 75.0% (p = 0.008) and the worst person from chance (51%) to 62% - using only unlabelled trials from the new person.'],
  ['Mirroring helps without alignment', 'Hemisphere-mirror augmentation lifts CSP+LDA to 71.5% (p = 0.039) with no data at all from the new person - useful for pure zero-shot use.'],
  ['Small beats deep here', 'EEGNet (69.5%) does not beat the classic methods with only 8 training people. CSP+LDA + EA is ~10x faster per trial with fewer weights.'],
  ['Some people stay hard', 'Persons 2 and 5 stay at 51-63% with every method - the open problem for future work.'],
];

const STEPS = [
  ['Load', 'Public EEG from BCI Competition IV 2a and PhysioNet via MOABB; 8-30 Hz band, 0.5-2.5 s after the cue, 128 Hz; optionally only the motor-cortex electrodes.'],
  ['Hold one person out', 'Train on everyone else, test on the held-out person, repeat for every person. A check on every fold proves no test labels leak into training.'],
  ['Adapt without labels', 'Euclidean alignment whitens each person by their own average covariance; mirror augmentation swaps left/right electrodes and labels to double the training data.'],
  ['Compare fairly', 'CSP+LDA, Riemannian tangent space + LR and EEGNet, with paired Wilcoxon tests, worst-person accuracy, model size and speed.'],
];

const STACK = ['Python', 'MNE', 'MOABB', 'pyRiemann', 'scikit-learn', 'PyTorch', 'SciPy', 'pytest'];

export default function EegBciPage() {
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
          <div className="section-tag">Project · Machine learning research</div>
          <h1>Calibration-free Brain-Computer Interface</h1>
          <p className="rmv-lead">
            A brain-computer interface can tell whether you are <strong>imagining moving your left or right hand</strong> from
            EEG - but usually only after a calibration session for every new user. This project asks how well a decoder
            trained on <strong>other people</strong> works on a <strong>brand-new person with no calibration</strong>, and
            which lightweight methods close that gap.
          </p>
          <div className="rmv-hero-btns">
            <a href="#demo" className="btn btn-primary">Explore the results</a>
            <a href="/projects/eeg-bci/writeup.pdf" target="_blank" rel="noopener noreferrer" className="btn btn-outline">
              Read the 2-page write-up (PDF)
            </a>
            <a href={REPO} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
              <Icon name="github" size={15} /> Source on GitHub
            </a>
          </div>
          <div className="proj-stack">{STACK.map((s) => <span key={s} className="tag">{s}</span>)}</div>
        </div>

        <div className="rmv-section" id="demo">
          <h2>Interactive results</h2>
          <p>
            Pick a person to see how each method decodes their brain signals when it has never seen them before.
            Real results from 9 people in BCI Competition IV 2a (left vs right hand, chance = 50%).
          </p>
          <BciDemo />
        </div>

        <div className="rmv-section">
          <h2>What I found</h2>
          <div className="rmv-grid">
            {FINDINGS.map(([t, d]) => (
              <div key={t} className="card rmv-feature"><h3>{t}</h3><p>{d}</p></div>
            ))}
          </div>
        </div>

        <div className="rmv-section">
          <h2>My new idea: hemisphere-mirror augmentation</h2>
          <p>
            Imagining the <strong>left</strong> hand changes the rhythm over the <strong>right</strong> motor cortex, and
            vice versa. So a left-hand trial with its left/right electrodes swapped (C3↔C4, FC1↔FC2, ...) looks like a
            plausible right-hand trial. Training on the original trials plus their mirrored, relabelled copies doubles the
            data and pushes the model to learn the left/right symmetry instead of one person&apos;s quirks. It needs no extra
            data and adds no cost at prediction time.
          </p>
        </div>

        <div className="rmv-section">
          <h2>All methods compared</h2>
          <figure className="bci-fig">
            <img src="/projects/eeg-bci/comparison.png" alt="Accuracy on an unseen person for each method, with the worst person marked" loading="lazy" />
            <figcaption>Mean ± std across 9 held-out people; the black tick is the worst person.</figcaption>
          </figure>
          <figure className="bci-fig">
            <img src="/projects/eeg-bci/psd.png" alt="Power spectrum at C3, Cz and C4 for left vs right hand imagery" loading="lazy" />
            <figcaption>Sanity check on the raw data: imagining the right hand lowers mu-band (8-12 Hz) power over the left motor cortex (C3).</figcaption>
          </figure>
        </div>

        <div className="rmv-section">
          <h2>Second dataset: does it hold up?</h2>
          <p>
            I repeated everything on <strong>PhysioNet Motor Imagery</strong> (20 people, 64 electrodes, only ~45 trials
            each). It is much harder - every method lands at 58-61% - and at first <strong>alignment stopped working</strong>{' '}
            (58.0% to 58.2%).
          </p>
          <p>
            I tested two explanations. Shrinking the alignment estimate barely helped (59.2%), so too few trials was not
            the cause. Keeping only the <strong>21 electrodes over the motor cortex</strong> did: whitening all 64 channels
            was amplifying noise from electrodes that carry no hand-imagery signal.
          </p>
          <div className="bci-table-wrap">
            <table className="bci-table">
              <thead><tr><th>PhysioNet, 20 people</th><th>All 64 channels</th><th>21 motor channels</th></tr></thead>
              <tbody>
                <tr><td>CSP+LDA</td><td>58.0%</td><td>59.3%</td></tr>
                <tr><td>CSP+LDA + alignment</td><td>58.2%</td><td><strong>63.2%</strong></td></tr>
                <tr><td>CSP+LDA + mirror</td><td>60.7%</td><td>61.9%</td></tr>
                <tr><td>TS+LR + mirror + alignment</td><td>58.7%</td><td><strong>63.4%</strong></td></tr>
              </tbody>
            </table>
          </div>
          <p>
            Honest result: the same methods help on both datasets, but with 20 people the PhysioNet gains are not yet
            statistically significant (p = 0.08). The 109-person run is the real test.
          </p>
          <figure className="bci-fig">
            <img src="/projects/eeg-bci/physionet-motor.png" alt="PhysioNet accuracy per method using only motor-cortex electrodes" loading="lazy" />
            <figcaption>PhysioNet with the 21 motor electrodes: mean ± std across 20 held-out people.</figcaption>
          </figure>
        </div>

        <div className="rmv-section">
          <h2>How it works</h2>
          <ol className="rmv-steps">
            {STEPS.map(([t, d], i) => (
              <li key={t}><span>{i + 1}</span><div><strong>{t}</strong><p>{d}</p></div></li>
            ))}
          </ol>
          <pre className="rmv-code"><code>{`git clone ${REPO}.git
cd eeg-mi-cross-subject
pip install -r requirements.txt
pytest                                          # offline tests, synthetic EEG
python scripts/run_baselines.py --synthetic     # whole pipeline, no download
python scripts/run_baselines.py --dataset BNCI2014_001 --subjects 1-9`}</code></pre>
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
