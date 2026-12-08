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
  ['No warm-up needed', 'Online alignment updates after every trial using only past trials, so decoding works from the first trial: 74.8% - matching full offline alignment (75.0%), up from 64.5% (p = 0.008).'],
  ['It holds on 109 people', 'On all 109 people of a second dataset (PhysioNet) alignment lifts CSP+LDA from 61.7% to 68.9% (p = 5e-12) - 82 of 109 people improve.'],
  ['Works across labs', 'A model trained on one dataset is at chance (52%) on another. With alignment it reaches 61% - alignment is what makes transfer between recording setups possible.'],
  ['Mirroring for zero-shot', 'With no data at all from the new person, hemisphere-mirror augmentation lifts CSP+LDA from 64.5% to 71.5% (p = 0.039).'],
  ['Small beats deep here', 'EEGNet + alignment (73.2%) does not beat CSP+LDA + alignment (75.0%) with only 8 training people, and CSP+LDA is ~5x faster with fewer weights.'],
];

const STEPS = [
  ['Load', 'Public EEG from BCI Competition IV 2a and PhysioNet via MOABB; 8-30 Hz band, 0.5-2.5 s after the cue, 128 Hz; optionally only the motor-cortex electrodes.'],
  ['Hold one person out', 'Train on everyone else, test on the held-out person, repeat for every person. A check on every fold proves no test labels leak into training.'],
  ['Adapt without labels', 'Euclidean alignment whitens each person by their own average covariance; mirror augmentation swaps left/right electrodes and labels to double the training data.'],
  ['Compare fairly', 'CSP+LDA, Riemannian tangent space + LR and EEGNet, with paired Wilcoxon tests, worst-person accuracy, model size and speed.'],
];

const STATS = [
  ['75.0%', 'accuracy on a brand-new person, no calibration (BCI IV 2a, up from 64.5%)'],
  ['+7.2 pts', 'on all 109 people of a second dataset (p = 5 × 10⁻¹²)'],
  ['Trial 1', 'online alignment decodes from the first trial, no warm-up - 74.8% vs 64.5%'],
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
          <div className="bci-stats">
            {STATS.map(([big, label]) => (
              <div key={label} className="card bci-stat"><strong>{big}</strong><span>{label}</span></div>
            ))}
          </div>
        </div>

        <div className="rmv-section">
          <h2>The idea in one picture</h2>
          <figure className="bci-fig">
            <a href="/projects/eeg-bci/alignment_picture.png" target="_blank" rel="noopener noreferrer"><img src="/projects/eeg-bci/alignment_picture.png" width={1300} height={572} alt="Brain-signal trials of 9 people: separate clusters before alignment, one shared centre after" loading="lazy" /></a>
            <figcaption><span className="bci-zoom">Tap the chart to enlarge. </span>
              Every dot is one trial of brain signals. Before alignment each person forms their own cluster, so a
              decoder trained on others meets a newcomer somewhere it has never seen. After alignment - using only
              unlabelled EEG - everyone shares one centre.
            </figcaption>
          </figure>
        </div>

        <div className="rmv-section" id="demo">
          <h2>Interactive results</h2>
          <p>
            Pick a dataset and a person to see how each method decodes their brain signals when it has never seen them
            before. Real results, left vs right hand, chance = 50%.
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
            <a href="/projects/eeg-bci/comparison.png" target="_blank" rel="noopener noreferrer"><img src="/projects/eeg-bci/comparison.png" width={1040} height={702} alt="Accuracy on an unseen person for each method, with the worst person marked" loading="lazy" /></a>
            <figcaption><span className="bci-zoom">Tap the chart to enlarge. </span>Mean ± std across 9 held-out people; the black tick is the worst person.</figcaption>
          </figure>
          <figure className="bci-fig">
            <a href="/projects/eeg-bci/psd.png" target="_blank" rel="noopener noreferrer"><img src="/projects/eeg-bci/psd.png" width={1560} height={416} alt="Power spectrum at C3, Cz and C4 for left vs right hand imagery" loading="lazy" /></a>
            <figcaption><span className="bci-zoom">Tap the chart to enlarge. </span>Sanity check on the raw data: imagining the right hand lowers mu-band (8-12 Hz) power over the left motor cortex (C3).</figcaption>
          </figure>
        </div>

        <div className="rmv-section">
          <h2>Does a new user need a warm-up at all?</h2>
          <p>
            Alignment needs some unlabelled EEG from the new person. I aligned each held-out person using only their
            first <em>N</em> trials and scored the trials after that.
          </p>
          <div className="bci-table-wrap">
            <table className="bci-table">
              <thead><tr><th>CSP+LDA + alignment</th><th>no alignment</th><th>5 trials</th><th>20 trials</th><th>all trials</th></tr></thead>
              <tbody>
                <tr><td>BCI IV 2a (9 people)</td><td>64.5%</td><td><strong>70.7%</strong></td><td>71.6%</td><td>75.4%</td></tr>
                <tr><td>PhysioNet (20 people)</td><td>59.3%</td><td><strong>64.0%</strong></td><td>66.4%</td><td>66.6%</td></tr>
              </tbody>
            </table>
          </div>
          <p>
            <strong>About 30 seconds of unlabelled EEG recovers most of the gain</strong> - a short warm-up instead of a
            labelled calibration session.
          </p>
          <p>
            Then I removed the warm-up altogether. <strong>Online alignment</strong> updates the alignment after every
            trial using only the trials seen so far - no labels, no look-ahead - so the decoder works from the very
            first trial, as a real-time BCI would:
          </p>
          <div className="bci-table-wrap">
            <table className="bci-table">
              <thead><tr><th>CSP+LDA, all trials</th><th>no alignment</th><th>online (from trial 1)</th><th>offline (all trials)</th></tr></thead>
              <tbody>
                <tr><td>BCI IV 2a (9 people)</td><td>64.5%</td><td><strong>74.8%</strong></td><td>75.0%</td></tr>
                <tr><td>PhysioNet (20 people)</td><td>59.3%</td><td><strong>65.7%</strong></td><td>65.1%</td></tr>
              </tbody>
            </table>
          </div>
          <p>
            Online alignment matches the offline upper bound, which uses future trials it could never have in real
            use (p = 0.79 and 0.90), and clearly beats no alignment (p = 0.008 and 0.019).
          </p>
        </div>

        <div className="rmv-section">
          <h2>Second dataset: does it hold up?</h2>
          <p>
            I repeated everything on <strong>PhysioNet Motor Imagery</strong> - a different lab and amplifier, with only
            ~45 trials per person - once with all 64 electrodes and once with only the 21 over the motor cortex. Click
            <em>PhysioNet</em> in the demo above to explore each person (21-electrode version).
          </p>
          <div className="bci-table-wrap">
            <table className="bci-table">
              <thead><tr><th>PhysioNet, 20 people</th><th>All 64 electrodes</th><th>21 motor electrodes</th></tr></thead>
              <tbody>
                <tr><td>CSP+LDA</td><td>58.0%</td><td>59.3%</td></tr>
                <tr><td>CSP+LDA + alignment</td><td><strong>67.3%</strong> (p = 0.001)</td><td>65.1% (p = 0.006)</td></tr>
                <tr><td>CSP+LDA + mirror</td><td>60.7%</td><td>61.9%</td></tr>
                <tr><td>CSP+LDA + mirror + alignment</td><td>64.2%</td><td><strong>66.1%</strong> (p = 0.002)</td></tr>
                <tr><td>Model size (weights)</td><td>8,199</td><td>889</td></tr>
              </tbody>
            </table>
          </div>
          <p>
            <strong>The result replicates</strong>: alignment gives a significant gain with either electrode set, and is
            best with all 64. With the 21 motor electrodes - a 9x smaller model - <strong>mirroring adds on top of
            alignment</strong>.
          </p>
          <p>
            Finally I ran the main comparison on <strong>all 109 PhysioNet people</strong> (21 motor electrodes):
            alignment lifts CSP+LDA from <strong>61.7% to 68.9%</strong> (p = 5 × 10<sup>-12</sup>), and
            <strong>82 of 109 people improve</strong>. Mirroring adds nothing at this scale (69.0% with alignment +
            mirror): with 108 training people there is already enough variety. It helps when training data is
            scarce - 9 people, or only a few trials per person.
          </p>
          <figure className="bci-fig">
            <a href="/projects/eeg-bci/physionet109.png" target="_blank" rel="noopener noreferrer"><img src="/projects/eeg-bci/physionet109.png" width={1040} height={374} alt="Accuracy on all 109 PhysioNet people per method" loading="lazy" /></a>
            <figcaption><span className="bci-zoom">Tap the chart to enlarge. </span>All 109 PhysioNet people, 21 motor electrodes: mean ± std across held-out people.</figcaption>
          </figure>
          <p>
            <strong>Who does it fail?</strong> 82 people improve, 11 are unchanged and 16 get worse. The gain does not
            depend on how unusual a person&apos;s signals are, their starting accuracy, or their mu-rhythm strength - it
            is broad. The 16 lose about 6 points on average, which is within the noise of a 45-trial test (about ±7
            points per person).
          </p>
          <figure className="bci-fig">
            <a href="/projects/eeg-bci/who_benefits.png" target="_blank" rel="noopener noreferrer"><img src="/projects/eeg-bci/who_benefits.png" width={1170} height={468} alt="Gain from alignment per person against signal difference and baseline accuracy" loading="lazy" /></a>
            <figcaption><span className="bci-zoom">Tap the chart to enlarge. </span>Each dot is one of 109 people; blue = improved, orange = worse.</figcaption>
          </figure>
          <figure className="bci-fig">
            <a href="/projects/eeg-bci/physionet-motor.png" target="_blank" rel="noopener noreferrer"><img src="/projects/eeg-bci/physionet-motor.png" width={1040} height={702} alt="PhysioNet accuracy per method using only motor-cortex electrodes" loading="lazy" /></a>
            <figcaption><span className="bci-zoom">Tap the chart to enlarge. </span>PhysioNet with the 21 motor electrodes: mean ± std across 20 held-out people.</figcaption>
          </figure>
        </div>

        <div className="rmv-section">
          <h2>Train in one lab, test in another</h2>
          <p>
            The hardest test: train on one dataset and decode people from the other - different lab, amplifier, cap
            and population - using the 22 electrodes both share.
          </p>
          <div className="bci-table-wrap">
            <table className="bci-table">
              <thead><tr><th>CSP+LDA</th><th>no alignment</th><th>alignment</th><th>+ mirror</th></tr></thead>
              <tbody>
                <tr><td>PhysioNet → BCI IV 2a</td><td>52.4%</td><td>61.3%</td><td><strong>61.4%</strong></td></tr>
                <tr><td>BCI IV 2a → PhysioNet</td><td>48.2%</td><td>54.4%</td><td><strong>55.4%</strong></td></tr>
              </tbody>
            </table>
          </div>
          <p>Without alignment the model is at chance in the other lab; alignment is what makes the transfer work.</p>
        </div>

        <div className="rmv-section">
          <h2>A bug I caught</h2>
          <p>
            While adding the warm-up test, a sanity check did not match the stored benchmark. The cause: a numerical
            floor on eigenvalues was fixed at 1e-10, but EEG in volts has covariance eigenvalues near 1e-12 - so
            alignment was silently switched off in some runs. The unit tests used unit-scale synthetic data and missed it.
            I made the floor relative, added a test at real EEG scale, and re-ran every affected experiment. The headline
            BCI IV 2a result reproduced exactly; the corrected PhysioNet results turned out <em>stronger</em>.
          </p>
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

        <div className="rmv-section">
          <h2>If I had more time</h2>
          <ul className="bci-list">
            <li>Online alignment on all 109 PhysioNet people, and with breaks and electrode drift in a live session.</li>
            <li>Methods for the people every decoder fails on (BCI IV 2a persons 2 and 5) - possibly a different mental strategy.</li>
            <li>Pre-training a network on many datasets at once, then aligning to each new user.</li>
            <li>A real-time demo with a consumer headset.</li>
          </ul>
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
