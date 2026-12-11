import { useState } from 'react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../../api/client';
import AdminCrud from '../../components/ui/AdminCrud';
import useFetch from '../../components/ui/useFetch';
import { STATUSES, STATUS_COLORS, formatPrice } from '../../utils/format';

const FACINGS = [
  'East',
  'West',
  'North',
  'South',
  'North-East',
  'North-West',
  'South-East',
  'South-West',
];

function StatusSelect({ row, reload }) {
  const change = async (status) => {
    try {
      await api.patch(`/admin/flats/${row.id}/status`, { status });
      toast.success(`${row.flat_number} → ${status}`);
      reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  return (
    <select
      aria-label={`Status of ${row.flat_number}`}
      value={row.status}
      onChange={(e) => change(e.target.value)}
      className="rounded-lg border border-line/40 bg-navy-800 px-2 py-1 text-xs font-semibold"
      style={{ color: STATUS_COLORS[row.status] }}
    >
      {STATUSES.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </select>
  );
}

export default function Flats() {
  const floors = useFetch('/admin/floors');
  const buildings = useFetch('/admin/buildings');
  const [filters, setFilters] = useState({ building_id: '', status: '', q: '' });
  const floorOptions = (floors.data?.data || []).map((f) => ({
    value: f.id,
    label: `${f.society_name} · ${f.building_name} · ${f.label}`,
  }));
  const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <select
          className="input"
          aria-label="Building"
          value={filters.building_id}
          onChange={(e) => setFilters({ ...filters, building_id: e.target.value })}
        >
          <option value="">All buildings</option>
          {(buildings.data?.data || []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.society_name} · {b.name}
            </option>
          ))}
        </select>
        <select
          className="input"
          aria-label="Status"
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
        >
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input
          className="input"
          placeholder="Search flat number (e.g. A102)"
          value={filters.q}
          onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          aria-label="Search flats"
        />
      </div>
      <AdminCrud
        title="Flats"
        endpoint="/admin/flats"
        params={params}
        columns={[
          { key: 'flat_number', label: 'Flat' },
          {
            key: 'where',
            label: 'Location',
            render: (r) => (
              <span className="text-xs text-slate-400">{`${r.society_name} · ${r.building_name} · ${r.floor_label}`}</span>
            ),
          },
          {
            key: 'svg_element_id',
            label: 'SVG id',
            render: (r) => <code className="text-xs">{r.svg_element_id}</code>,
          },
          { key: 'bhk', label: 'BHK' },
          { key: 'carpet_area_sqft', label: 'Carpet' },
          { key: 'price_inr', label: 'Price', render: (r) => formatPrice(r.price_inr) },
          {
            key: 'status',
            label: 'Status',
            render: (r, reload) => <StatusSelect row={r} reload={reload} />,
          },
        ]}
        fields={[
          {
            name: 'floor_id',
            label: 'Floor',
            type: 'select',
            options: floorOptions,
            required: true,
            wide: true,
          },
          { name: 'flat_number', label: 'Flat number', required: true },
          {
            name: 'svg_element_id',
            label: 'SVG element id',
            required: true,
            help: 'Must match the id of the flat shape in the floor SVG, e.g. flat-A101',
          },
          { name: 'bhk', label: 'BHK', type: 'number', required: true },
          { name: 'facing', label: 'Facing', type: 'select', options: FACINGS },
          {
            name: 'carpet_area_sqft',
            label: 'Carpet area (sq ft)',
            type: 'number',
            required: true,
          },
          { name: 'super_area_sqft', label: 'Super area (sq ft)', type: 'number' },
          { name: 'price_inr', label: 'Price (INR)', type: 'number', required: true },
          { name: 'status', label: 'Status', type: 'select', options: STATUSES, required: true },
        ]}
        emptyForm={{ status: 'Available' }}
        fromForm={(f) => ({
          floor_id: Number(f.floor_id),
          flat_number: f.flat_number,
          svg_element_id: f.svg_element_id,
          bhk: Number(f.bhk),
          facing: f.facing || null,
          carpet_area_sqft: Number(f.carpet_area_sqft),
          super_area_sqft: f.super_area_sqft ? Number(f.super_area_sqft) : null,
          price_inr: Number(f.price_inr),
          status: f.status,
        })}
      />
    </div>
  );
}
