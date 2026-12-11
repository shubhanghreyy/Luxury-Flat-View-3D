import { useState } from 'react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../../api/client';
import useFetch from '../../components/ui/useFetch';
import Spinner from '../../components/ui/Spinner';

const STATUSES = ['New', 'Contacted', 'Closed'];
const COLORS = { New: '#d9a441', Contacted: '#5b8cc4', Closed: '#7fc8a0' };

export default function Enquiries() {
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useFetch(
    '/admin/enquiries',
    status ? { status } : undefined
  );
  const update = async (row, next) => {
    try {
      await api.patch(`/admin/enquiries/${row.id}`, { status: next });
      toast.success(`Marked ${next}`);
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const rows = data?.data || [];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Enquiries</h1>
        <div className="flex gap-1">
          {['', ...STATUSES].map((s) => (
            <button
              key={s || 'all'}
              className={`chip ${status === s ? 'chip-active' : ''}`}
              onClick={() => setStatus(s)}
            >
              {s || 'All'}
            </button>
          ))}
        </div>
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <p className="text-red-300">{error}</p>
      ) : !rows.length ? (
        <p className="card p-10 text-center text-slate-400">No enquiries.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((e) => (
            <li key={e.id} className="card grid gap-3 p-4 md:grid-cols-[1fr_auto]">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <b className="text-white">{e.name}</b>
                  <span className="text-xs text-slate-400">
                    {e.phone} · {e.email}
                  </span>
                  <span
                    className="rounded-full px-2 text-xs font-semibold text-navy-900"
                    style={{ background: COLORS[e.status] }}
                  >
                    {e.status}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-300">
                  {e.flat_number ? (
                    <>
                      <span className="text-gold">{e.flat_number}</span> · {e.society_name},{' '}
                      {e.building_name}
                    </>
                  ) : (
                    'General enquiry'
                  )}
                  {e.preferred_visit_date && <> · visit on {e.preferred_visit_date}</>}
                </p>
                {e.message && <p className="mt-1 text-sm text-slate-400">“{e.message}”</p>}
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(e.created_at).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="flex items-start gap-1">
                {STATUSES.filter((s) => s !== e.status).map((s) => (
                  <button
                    key={s}
                    className="btn-ghost px-3 py-1 text-xs"
                    onClick={() => update(e, s)}
                  >
                    Mark {s}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
