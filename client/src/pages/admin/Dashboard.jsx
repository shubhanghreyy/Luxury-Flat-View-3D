import useFetch from '../../components/ui/useFetch';
import Spinner from '../../components/ui/Spinner';
import { STATUS_COLORS } from '../../utils/format';

function EnquiryChart({ rows }) {
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 86400000);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return {
      key,
      label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      count: rows.find((r) => r.day === key)?.count || 0,
    };
  });
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <svg
      viewBox="0 0 560 200"
      className="w-full"
      role="img"
      aria-label="Enquiries in the last 14 days"
    >
      {[0, 0.5, 1].map((t) => (
        <line
          key={t}
          x1="30"
          x2="555"
          y1={170 - t * 150}
          y2={170 - t * 150}
          stroke="#5b8cc4"
          strokeOpacity="0.15"
        />
      ))}
      <text x="24" y="24" fontSize="10" fill="#94a3b8" textAnchor="end">
        {max}
      </text>
      {days.map((d, i) => {
        const h = (d.count / max) * 150;
        const x = 36 + i * 37;
        return (
          <g key={d.key}>
            <rect x={x} y={170 - h} width="24" height={h} rx="4" fill="#d9a441">
              <title>{`${d.label}: ${d.count}`}</title>
            </rect>
            {d.count > 0 && (
              <text x={x + 12} y={165 - h} fontSize="10" fill="#fff" textAnchor="middle">
                {d.count}
              </text>
            )}
            {i % 2 === 0 && (
              <text x={x + 12} y="188" fontSize="9" fill="#94a3b8" textAnchor="middle">
                {d.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function StatusPie({ rows }) {
  const total = rows.reduce((s, r) => s + r.count, 0) || 1;
  let acc = 0;
  const arcs = rows.map((r) => {
    const a0 = (acc / total) * Math.PI * 2;
    acc += r.count;
    const a1 = (acc / total) * Math.PI * 2;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (a) => [80 + 70 * Math.sin(a), 80 - 70 * Math.cos(a)];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return { ...r, d: `M80 80 L${x0} ${y0} A70 70 0 ${large} 1 ${x1} ${y1} Z` };
  });
  return (
    <div className="flex items-center gap-6">
      <svg
        viewBox="0 0 160 160"
        className="h-40 w-40"
        role="img"
        aria-label="Flat status distribution"
      >
        {arcs.map((a) => (
          <path
            key={a.status}
            d={a.d}
            fill={STATUS_COLORS[a.status]}
            stroke="#0b1626"
            strokeWidth="2"
          >
            <title>{`${a.status}: ${a.count}`}</title>
          </path>
        ))}
        <circle cx="80" cy="80" r="38" fill="#1e3048" />
        <text x="80" y="86" textAnchor="middle" fontSize="18" fill="#fff" fontWeight="700">
          {total}
        </text>
      </svg>
      <ul className="space-y-2 text-sm">
        {rows.map((r) => (
          <li key={r.status} className="flex items-center gap-2">
            <span
              className="h-3 w-3 rounded-sm"
              style={{ background: STATUS_COLORS[r.status] }}
              aria-hidden
            />
            {r.status}: <b>{r.count}</b> ({Math.round((r.count / total) * 100)}%)
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const { data, loading, error } = useFetch('/admin/dashboard');
  if (loading) return <Spinner />;
  if (error) return <p className="text-red-300">{error}</p>;
  const { totals, status, enquiriesByDay } = data.data;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl">Dashboard</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {Object.entries(totals).map(([k, v]) => (
          <div key={k} className="card p-4">
            <p className="text-2xl font-bold text-white">{v}</p>
            <p className="text-xs uppercase tracking-wider text-slate-400">{k.replace('_', ' ')}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 text-lg">Enquiries · last 14 days</h2>
          <EnquiryChart rows={enquiriesByDay} />
        </section>
        <section className="card p-5">
          <h2 className="mb-3 text-lg">Flat status</h2>
          <StatusPie rows={status} />
        </section>
      </div>
    </div>
  );
}
