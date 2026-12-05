'use client';

import { useState } from 'react';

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

const KIND = (m) => (m.includes('mirror') ? 'mirror' : m.includes('EA') ? 'ea' : 'base');
const COLOR = { base: '#9bb7e0', ea: '#1f5fbf', mirror: '#d9480f' };
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

export function BciDemo() {
  const [subj, setSubj] = useState('all');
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
    </div>
  );
}
