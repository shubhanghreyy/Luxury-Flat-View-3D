import { useEffect, useState } from 'react';
import { calcEmi } from '../../utils/emi';
import { formatINR, formatPrice } from '../../utils/format';

export default function EmiCalculator({ price }) {
  const [principal, setPrincipal] = useState(Math.round(price * 0.8));
  const [rate, setRate] = useState(8.5);
  const [years, setYears] = useState(20);
  useEffect(() => setPrincipal(Math.round(price * 0.8)), [price]);
  const { emi, totalInterest } = calcEmi(principal, rate, years);
  const slider = (label, value, set, min, max, step, fmt) => (
    <div>
      <div className="flex justify-between text-xs">
        <label className="text-slate-400" htmlFor={`emi-${label}`}>
          {label}
        </label>
        <span className="font-semibold text-white">{fmt(value)}</span>
      </div>
      <input
        id={`emi-${label}`}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        className="w-full accent-[#d9a441]"
      />
    </div>
  );
  return (
    <section
      className="rounded-xl border border-line/25 bg-navy-900/70 p-4"
      aria-label="EMI calculator"
    >
      <h4 className="mb-3 font-sans text-sm font-semibold uppercase tracking-wider text-gold">
        EMI calculator
      </h4>
      <div className="space-y-3">
        {slider(
          'Loan amount',
          principal,
          setPrincipal,
          Math.round(price * 0.1),
          price,
          10000,
          formatPrice
        )}
        {slider('Interest rate', rate, setRate, 6, 14, 0.05, (v) => `${v.toFixed(2)}%`)}
        {slider('Tenure', years, setYears, 5, 30, 1, (v) => `${v} yrs`)}
      </div>
      <div className="mt-4 flex items-end justify-between border-t border-line/20 pt-3">
        <div>
          <p className="text-xs text-slate-400">Monthly EMI</p>
          <p className="text-2xl font-bold text-white" data-testid="emi-value">
            {formatINR(emi)}
          </p>
        </div>
        <p className="text-right text-xs text-slate-400">
          Total interest
          <br />
          <span className="text-slate-200">{formatPrice(totalInterest)}</span>
        </p>
      </div>
    </section>
  );
}
