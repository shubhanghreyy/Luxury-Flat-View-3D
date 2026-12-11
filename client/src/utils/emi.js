/** EMI = P·r·(1+r)^n / ((1+r)^n − 1), r = monthly rate, n = months */
export function calcEmi(principal, annualRatePct, years) {
  const P = Number(principal);
  const n = Math.round(Number(years) * 12);
  const r = Number(annualRatePct) / 12 / 100;
  if (!(P > 0) || !(n > 0)) return { emi: 0, totalPayment: 0, totalInterest: 0 };
  const emi = r === 0 ? P / n : (P * r * (1 + r) ** n) / ((1 + r) ** n - 1);
  const totalPayment = emi * n;
  return {
    emi: Math.round(emi),
    totalPayment: Math.round(totalPayment),
    totalInterest: Math.round(totalPayment - P),
  };
}
