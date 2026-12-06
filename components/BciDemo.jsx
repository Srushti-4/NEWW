'use client';

import { useEffect, useState } from 'react';

// Leave-one-subject-out accuracy on BCI Competition IV 2a (left vs right hand), from
// results/BNCI2014_001_per_subject.csv in the eeg-mi-cross-subject repo. Index = subject 1-9.
const ACC = {
  'CSP+LDA': [0.594, 0.573, 0.795, 0.594, 0.507, 0.528, 0.59, 0.944, 0.681],
  'CSP+LDA + EA': [0.83, 0.615, 0.903, 0.701, 0.628, 0.705, 0.705, 0.906, 0.753],
  'CSP+LDA + mirror': [0.819, 0.549, 0.899, 0.573, 0.559, 0.646, 0.684, 0.948, 0.753],
  'TS+LR': [0.788, 0.583, 0.878, 0.615, 0.538, 0.691, 0.649, 0.903, 0.705],
  'TS+LR + EA': [0.778, 0.569, 0.903, 0.677, 0.566, 0.67, 0.632, 0.899, 0.764],
  'TS+LR + mirror': [0.833, 0.549, 0.931, 0.628, 0.51, 0.698, 0.656, 0.938, 0.729],
  EEGNet: [0.84, 0.566, 0.913, 0.521, 0.507, 0.646, 0.576, 0.91, 0.774],
  'EEGNet + EA': [0.781, 0.597, 0.851, 0.583, 0.528, 0.674, 0.556, 0.941, 0.722],
};

// Mean power spectrum (dB) per person at C3 (left motor cortex) and C4 (right motor cortex),
// by imagined hand. Computed with Welch's method from the same preprocessed trials (8-30 Hz).
import PSD from '@/lib/bci-psd.json';

const W = 300, H = 170, PAD = { l: 30, r: 18, t: 20, b: 24 };
const HAND = { left: '#1f5fbf', right: '#d9480f' };

function Spectrum({ subj, ch }) {
  const d = PSD.subjects[subj];
  const f = PSD.freqs;
  const L = d[`${ch}_left`], R = d[`${ch}_right`];
  const all = [...L, ...R];
  const lo = Math.floor(Math.min(...all)) - 1, hi = Math.ceil(Math.max(...all)) + 1;
  const x = (v) => PAD.l + ((v - f[0]) / (f[f.length - 1] - f[0])) * (W - PAD.l - PAD.r);
  const y = (v) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const path = (a) => a.map((v, i) => `${i ? 'L' : 'M'}${x(f[i]).toFixed(1)},${y(v).toFixed(1)}`).join('');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="bci-psd" role="img"
      aria-label={`Power spectrum at ${ch} for person ${subj}, left vs right hand imagery`}>
      <rect x={x(8)} y={PAD.t} width={x(13) - x(8)} height={H - PAD.t - PAD.b} className="bci-mu" />
      <text x={(x(8) + x(13)) / 2} y={PAD.t + 10} textAnchor="middle" className="bci-ax">mu</text>
      <text x={PAD.l} y={11} className="bci-ch">{ch} - {ch === 'C3' ? 'left motor cortex' : 'right motor cortex'} (dB)</text>
      <path d={path(L)} fill="none" stroke={HAND.left} strokeWidth="2" />
      <path d={path(R)} fill="none" stroke={HAND.right} strokeWidth="2" />
      {[10, 20, 30].map((v) => (
        <text key={v} x={x(v)} y={H - 8} textAnchor="middle" className="bci-ax">{v} Hz</text>
      ))}
      <text x={PAD.l - 4} y={y(hi - 1) + 3} textAnchor="end" className="bci-ax">{hi - 1}</text>
      <text x={PAD.l - 4} y={y(lo + 1) + 3} textAnchor="end" className="bci-ax">{lo + 1}</text>
      <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={H - PAD.b} className="bci-axis" />
      <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} className="bci-axis" />
    </svg>
  );
}

// How much lower mu power (8-13 Hz) is on the side opposite the imagined hand, averaged over
// C3 (right hand) and C4 (left hand). Positive = the expected pattern.
const muDrop = (subj) => {
  const d = PSD.subjects[subj];
  const mu = (a) => a.slice(0, 6).reduce((s, v) => s + v, 0) / 6;
  return ((mu(d.C3_left) - mu(d.C3_right)) + (mu(d.C4_right) - mu(d.C4_left))) / 2;
};

const KIND =(m) => (m.includes('mirror') ? 'mirror' : m.includes('EA') ? 'ea' : 'base');
const COLOR = { base: '#9bb7e0', ea: '#1f5fbf', mirror: '#d9480f' };
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

export function BciDemo() {
  const [subj, setSubj] = useState('all');
  // Open on a person from the link, e.g. /projects/eeg-bci/#person-3
  useEffect(() => {
    const m = /person-(\d)/.exec(window.location.hash);
    if (m && +m[1] >= 1 && +m[1] <= 9) setSubj(+m[1]);
  }, []);
  const methods = Object.keys(ACC);
  const value = (m) => (subj === 'all' ? mean(ACC[m]) : ACC[m][subj - 1]);
  const rows = methods.map((m) => [m, value(m)]).sort((a, b) => b[1] - a[1]);
  const base = value('CSP+LDA');
  const best = rows[0];

  return (
    <div className="card bci-demo">
      <div className="bci-pick">
        <span>Held-out person:</span>
        <div className="rmv-seg-ctl">
          <button type="button" className={subj === 'all' ? 'on' : ''} onClick={() => setSubj('all')}>Average</button>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => (
            <button key={s} type="button" className={subj === s ? 'on' : ''} onClick={() => setSubj(s)}>{s}</button>
          ))}
        </div>
      </div>

      <p className="bci-caption">
        {subj === 'all'
          ? 'Mean accuracy over all 9 people. Each model was trained on the other 8 people only - none of the test person\'s labels.'
          : `Trained on the other 8 people, tested on person ${subj} with no calibration. Best: ${best[0]} at ${(best[1] * 100).toFixed(1)}% (classic CSP+LDA: ${(base * 100).toFixed(1)}%).`}
        {(subj === 2 || subj === 5) && ' This is one of the two hard people - every method stays near chance.'}
      </p>

      <div className="bci-bars" role="list">
        {rows.map(([m, v]) => (
          <div key={m} className="bci-row" role="listitem">
            <span className="bci-name">{m}</span>
            <div className="bci-track">
              <div className="bci-chance" title="chance = 50%" />
              <div className="bci-fill" style={{ width: `${((v - 0.4) / 0.6) * 100}%`, background: COLOR[KIND(m)] }} />
            </div>
            <span className="bci-val">{(v * 100).toFixed(1)}%</span>
          </div>
        ))}
      </div>
      <div className="bci-legend">
        <span><i style={{ background: COLOR.base }} /> no adaptation</span>
        <span><i style={{ background: COLOR.ea }} /> Euclidean alignment (EA)</span>
        <span><i style={{ background: COLOR.mirror }} /> mirror augmentation</span>
        <span><i className="dash" /> chance (50%)</span>
      </div>

      {subj !== 'all' && (
        <div className="bci-signal">
          <h3>Person {subj}&apos;s brain signals</h3>
          <p className="bci-caption">
            Average power at the two motor-cortex electrodes while imagining the{' '}
            <b style={{ color: HAND.left }}>left</b> or <b style={{ color: HAND.right }}>right</b> hand. Imagining a
            hand should <em>lower</em> mu-band power (8-13 Hz) on the opposite side of the brain.{' '}
            {muDrop(subj) > 1
              ? `Person ${subj} shows this clearly: ${muDrop(subj).toFixed(1)} dB lower on the opposite side.`
              : muDrop(subj) > 0.25
                ? `Person ${subj} shows a small drop (${muDrop(subj).toFixed(1)} dB) on the opposite side.`
                : `Person ${subj} shows almost no mu difference here (${muDrop(subj).toFixed(1)} dB).`}{' '}
            The decoders also use the beta band (13-30 Hz) and all 22 electrodes, so this is only part of the picture.
          </p>
          <div className="bci-psd-row">
            <Spectrum subj={subj} ch="C3" />
            <Spectrum subj={subj} ch="C4" />
          </div>
        </div>
      )}
    </div>
  );
}
