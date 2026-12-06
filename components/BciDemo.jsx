'use client';

import { useEffect, useState } from 'react';
// Generated from the eeg-mi-cross-subject repo: leave-one-subject-out accuracy per person and
// method (results/*_per_subject.csv), plus each person's mean power spectrum (dB, Welch) at C3
// and C4 by imagined hand, from the same preprocessed trials.
import DATA from '@/lib/bci-results.json';

const W = 300, H = 170, PAD = { l: 30, r: 18, t: 20, b: 24 };
const HAND = { left: '#1f5fbf', right: '#d9480f' };
const KIND = (m) => (m.includes('mirror') ? 'mirror' : m.includes('EA') ? 'ea' : 'base');
const COLOR = { base: '#9bb7e0', ea: '#1f5fbf', mirror: '#d9480f' };
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

function Spectrum({ psd, subj, ch }) {
  const d = psd.subjects[subj];
  const f = psd.freqs;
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
const muDrop = (psd, subj) => {
  const d = psd.subjects[subj];
  const mu = (a) => a.slice(0, 6).reduce((s, v) => s + v, 0) / 6;
  return ((mu(d.C3_left) - mu(d.C3_right)) + (mu(d.C4_right) - mu(d.C4_left))) / 2;
};

export function BciDemo() {
  const keys = Object.keys(DATA);
  const [ds, setDs] = useState(keys[0]);
  const [subj, setSubj] = useState('all');
  const D = DATA[ds];
  const people = D.subjects;

  // Open on a person from the link, e.g. /projects/eeg-bci/#person-3 or #physionet-person-12
  useEffect(() => {
    const m = /(?:(\w+)-)?person-(\d+)/.exec(window.location.hash);
    if (!m) return;
    const k = m[1] && DATA[m[1]] ? m[1] : keys[0];
    if (DATA[k].subjects.includes(+m[2])) { setDs(k); setSubj(+m[2]); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (k) => { setDs(k); setSubj('all'); };
  const idx = subj === 'all' ? -1 : people.indexOf(subj);
  const value = (m) => (idx < 0 ? mean(D.acc[m]) : D.acc[m][idx]);
  const rows = Object.keys(D.acc).map((m) => [m, value(m)]).sort((a, b) => b[1] - a[1]);
  const base = value('CSP+LDA');
  const best = rows[0];
  const hard = idx >= 0 && rows[0][1] < 0.6;

  return (
    <div className="card bci-demo">
      <div className="bci-pick">
        <span>Dataset:</span>
        <div className="rmv-seg-ctl">
          {keys.map((k) => (
            <button key={k} type="button" className={ds === k ? 'on' : ''} onClick={() => pick(k)}>{DATA[k].label}</button>
          ))}
        </div>
      </div>
      <div className="bci-pick">
        <span>Held-out person:</span>
        <div className="rmv-seg-ctl">
          <button type="button" className={subj === 'all' ? 'on' : ''} onClick={() => setSubj('all')}>Average</button>
          {people.map((s) => (
            <button key={s} type="button" className={subj === s ? 'on' : ''} onClick={() => setSubj(s)}>{s}</button>
          ))}
        </div>
      </div>

      <p className="bci-caption">
        {D.note}{' '}
        {idx < 0
          ? `Mean accuracy over all ${people.length} people. Each model was trained on the other ${people.length - 1} people only - none of the test person's labels.`
          : `Trained on the other ${people.length - 1} people, tested on person ${subj} with no calibration. Best: ${best[0]} at ${(best[1] * 100).toFixed(1)}% (classic CSP+LDA: ${(base * 100).toFixed(1)}%).`}
        {hard && ' A hard person - every method stays below 60%.'}
      </p>

      <div className="bci-bars" role="list">
        {rows.map(([m, v]) => (
          <div key={m} className="bci-row" role="listitem">
            <span className="bci-name">{m}</span>
            <div className="bci-track">
              <div className="bci-chance" title="chance = 50%" />
              <div className="bci-fill" style={{ width: `${Math.max(0, ((v - 0.4) / 0.6) * 100)}%`, background: COLOR[KIND(m)] }} />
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

      {idx >= 0 && D.psd && (
        <div className="bci-signal">
          <h3>Person {subj}&apos;s brain signals</h3>
          <p className="bci-caption">
            Average power at the two motor-cortex electrodes while imagining the{' '}
            <b style={{ color: HAND.left }}>left</b> or <b style={{ color: HAND.right }}>right</b> hand. Imagining a
            hand should <em>lower</em> mu-band power (8-13 Hz) on the opposite side of the brain.{' '}
            {muDrop(D.psd, subj) > 1
              ? `Person ${subj} shows this clearly: ${muDrop(D.psd, subj).toFixed(1)} dB lower on the opposite side.`
              : muDrop(D.psd, subj) > 0.25
                ? `Person ${subj} shows a small drop (${muDrop(D.psd, subj).toFixed(1)} dB) on the opposite side.`
                : `Person ${subj} shows almost no mu difference here (${muDrop(D.psd, subj).toFixed(1)} dB).`}{' '}
            The decoders also use the beta band (13-30 Hz) and the other electrodes, so this is only part of the picture.
          </p>
          <div className="bci-psd-row">
            <Spectrum psd={D.psd} subj={subj} ch="C3" />
            <Spectrum psd={D.psd} subj={subj} ch="C4" />
          </div>
        </div>
      )}
    </div>
  );
}
