import { useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import useFetch from './useFetch';
import Spinner from './Spinner';
import Modal from './Modal';

/**
 * Generic admin table with create / edit / delete.
 * fields: [{ name, label, type: 'text'|'number'|'select'|'textarea'|'list'|'json', options, required }]
 */
export default function AdminCrud({
  title,
  endpoint,
  params,
  columns,
  fields,
  toForm,
  fromForm,
  extraActions,
  emptyForm = {},
}) {
  const { data, loading, error, reload } = useFetch(endpoint, params);
  const [editing, setEditing] = useState(null); // null | {} (new) | row
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const rows = data?.data || [];

  const open = (row) => {
    setEditing(row || {});
    setForm(row ? (toForm ? toForm(row) : row) : { ...emptyForm });
  };
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = fromForm ? fromForm(form) : form;
      if (editing.id) await api.put(`${endpoint}/${editing.id}`, body);
      else await api.post(endpoint, body);
      toast.success(`${title.replace(/s$/, '')} saved`);
      setEditing(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  const remove = async (row) => {
    if (
      !window.confirm(
        `Delete ${row.name || row.flat_number || row.label || `#${row.id}`}? This also deletes everything inside it.`
      )
    )
      return;
    try {
      await api.delete(`${endpoint}/${row.id}`);
      toast.success('Deleted');
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-3xl">{title}</h1>
        <button className="btn-gold" onClick={() => open(null)}>
          <Plus size={16} aria-hidden /> New
        </button>
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <p className="text-red-300">{error}</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line/20 text-left text-xs uppercase tracking-wider text-slate-400">
                {columns.map((c) => (
                  <th key={c.key} className="px-4 py-3">
                    {c.label}
                  </th>
                ))}
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-line/10 last:border-0 hover:bg-navy-600/30"
                >
                  {columns.map((c) => (
                    <td key={c.key} className="px-4 py-2.5">
                      {c.render ? c.render(row, reload) : row[c.key]}
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    {extraActions?.(row, reload)}
                    <button
                      className="btn-ghost ml-1 px-2 py-1"
                      onClick={() => open(row)}
                      aria-label={`Edit ${row.id}`}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      className="btn-ghost ml-1 px-2 py-1 text-red-300"
                      onClick={() => remove(row)}
                      aria-label={`Delete ${row.id}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className="px-4 py-10 text-center text-slate-400"
                  >
                    No records yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={`${editing?.id ? 'Edit' : 'New'} ${title.replace(/s$/, '').toLowerCase()}`}
        wide
      >
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          {fields.map((f) => (
            <div
              key={f.name}
              className={
                f.type === 'textarea' || f.type === 'json' || f.wide ? 'sm:col-span-2' : ''
              }
            >
              <label className="label" htmlFor={`f-${f.name}`}>
                {f.label}
              </label>
              {f.type === 'select' ? (
                <select
                  id={`f-${f.name}`}
                  className="input"
                  required={f.required}
                  value={form[f.name] ?? ''}
                  onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                >
                  <option value="">—</option>
                  {f.options.map((o) => (
                    <option key={o.value ?? o} value={o.value ?? o}>
                      {o.label ?? o}
                    </option>
                  ))}
                </select>
              ) : f.type === 'textarea' || f.type === 'json' ? (
                <textarea
                  id={`f-${f.name}`}
                  rows={f.type === 'json' ? 5 : 3}
                  className="input font-mono text-xs"
                  value={form[f.name] ?? ''}
                  onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                />
              ) : (
                <input
                  id={`f-${f.name}`}
                  className="input"
                  type={f.type === 'number' ? 'number' : 'text'}
                  step="any"
                  required={f.required}
                  placeholder={f.placeholder}
                  value={form[f.name] ?? ''}
                  onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                />
              )}
              {f.help && <p className="mt-1 text-xs text-slate-500">{f.help}</p>}
            </div>
          ))}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button type="submit" className="btn-gold" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
