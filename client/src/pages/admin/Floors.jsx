import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2, FileUp, ScanSearch, XCircle } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import AdminCrud from '../../components/ui/AdminCrud';
import useFetch from '../../components/ui/useFetch';
import Modal from '../../components/ui/Modal';
import Spinner from '../../components/ui/Spinner';
import SvgFloorViewer from '../../components/plan/SvgFloorViewer';
import useFloorSvg from '../../components/plan/useFloorSvg';

function MappingReport({ report }) {
  const ok = report.mapped === report.total && !report.unmappedSvgIds.length;
  return (
    <div
      className={`rounded-xl border p-4 ${ok ? 'border-status-available/60 bg-status-available/10' : 'border-red-400/60 bg-red-500/10'}`}
      data-testid="mapping-report"
    >
      <div className="flex items-center gap-3">
        {ok ? (
          <CheckCircle2 className="text-status-available" aria-hidden />
        ) : (
          <XCircle className="text-red-400" aria-hidden />
        )}
        <p className={`text-3xl font-bold ${ok ? 'text-status-available' : 'text-red-300'}`}>
          {report.mapped} / {report.total}
        </p>
        <p className="text-sm text-slate-300">flats mapped to a shape in the SVG</p>
      </div>
      {report.unmappedSvgIds.length > 0 && (
        <p className="mt-3 text-sm">
          <b className="text-red-300">Unmapped SVG ids</b> (shape exists, no DB flat):{' '}
          <code>{report.unmappedSvgIds.join(', ')}</code>
        </p>
      )}
      {report.flatsWithoutShape.length > 0 && (
        <p className="mt-1 text-sm">
          <b className="text-red-300">Flats without a shape:</b>{' '}
          {report.flatsWithoutShape.map((f) => `${f.flat_number} (${f.svg_element_id})`).join(', ')}
        </p>
      )}
      {report.sanitised?.length > 0 && (
        <p className="mt-1 text-xs text-gold">Sanitised: removed {report.sanitised.join(', ')}</p>
      )}
    </div>
  );
}

function Preview({ floorId, svgPath }) {
  const floor = useFetch(`/floors/${floorId}`, { t: svgPath });
  const svg = useFloorSvg(svgPath);
  if (floor.loading || svg.status === 'loading') return <Spinner />;
  if (svg.status !== 'ready') return null;
  return (
    <SvgFloorViewer
      svg={svg.svg}
      flats={floor.data?.data?.flats || []}
      showUnmapped
      className="h-[380px]"
    />
  );
}

function SvgManager({ floor, onClose, onUploaded }) {
  const [report, setReport] = useState(null);
  const [svgPath, setSvgPath] = useState(floor.svg_path);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);

  const check = useCallback(async () => {
    setBusy(true);
    try {
      const r = await api.get(`/admin/floors/${floor.id}/svg-report`);
      setReport(r.data.data);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }, [floor.id]);

  const upload = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    setBusy(true);
    setReport(null);
    try {
      const r = await api.post(`/admin/floors/${floor.id}/svg`, fd);
      setReport(r.data.data);
      setSvgPath(r.data.data.svg_path);
      toast.success('SVG uploaded');
      onUploaded();
    } catch (e) {
      toast.error(errorMessage(e, 'Upload failed'));
      setReport({ error: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`${floor.society_name} · ${floor.building_name} · ${floor.label}`}
      wide
    >
      <div className="space-y-4">
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            upload(e.dataTransfer.files[0]);
          }}
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition ${drag ? 'border-gold bg-gold/10' : 'border-line/40 hover:border-line'}`}
        >
          <FileUp className="text-gold" aria-hidden />
          <span className="text-sm">
            Drag &amp; drop a floor SVG here, or <span className="text-gold underline">browse</span>
          </span>
          <span className="text-xs text-slate-500">
            .svg only · max 2 MB · scripts and event handlers are stripped
          </span>
          <input
            type="file"
            accept=".svg,image/svg+xml"
            className="sr-only"
            onChange={(e) => upload(e.target.files[0])}
            data-testid="svg-input"
          />
        </label>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={check} disabled={busy || !svgPath}>
            <ScanSearch size={16} aria-hidden /> Check current SVG mapping
          </button>
        </div>
        {busy && <Spinner label="Working…" />}
        {report?.error && (
          <p
            className="rounded-xl border border-red-400/60 bg-red-500/10 p-4 text-sm text-red-300"
            role="alert"
          >
            {report.error}
          </p>
        )}
        {report && !report.error && <MappingReport report={report} />}
        {svgPath ? (
          <Preview floorId={floor.id} svgPath={svgPath} />
        ) : (
          <p className="text-sm text-slate-400">No SVG uploaded for this floor yet.</p>
        )}
      </div>
    </Modal>
  );
}

export default function Floors() {
  const buildings = useFetch('/admin/buildings');
  const [buildingId, setBuildingId] = useState('');
  const [managing, setManaging] = useState(null);
  const [nonce, setNonce] = useState(0);
  const options = (buildings.data?.data || []).map((b) => ({
    value: b.id,
    label: `${b.society_name} · ${b.name}`,
  }));
  return (
    <div className="space-y-4">
      <div className="max-w-sm">
        <label className="label" htmlFor="fb">
          Filter by building
        </label>
        <select
          id="fb"
          className="input"
          value={buildingId}
          onChange={(e) => setBuildingId(e.target.value)}
        >
          <option value="">All buildings</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <AdminCrud
        key={nonce}
        title="Floors"
        endpoint="/admin/floors"
        params={buildingId ? { building_id: buildingId } : undefined}
        columns={[
          { key: 'society_name', label: 'Society' },
          { key: 'building_name', label: 'Building' },
          { key: 'label', label: 'Floor' },
          { key: 'flat_count', label: 'Flats' },
          {
            key: 'svg_path',
            label: 'SVG',
            render: (r) =>
              r.svg_path ? (
                <span className="text-status-available">✓ uploaded</span>
              ) : (
                <span className="text-slate-500">— none</span>
              ),
          },
        ]}
        extraActions={(row) => (
          <button className="btn-gold px-3 py-1 text-xs" onClick={() => setManaging(row)}>
            <FileUp size={14} aria-hidden /> SVG
          </button>
        )}
        fields={[
          { name: 'building_id', label: 'Building', type: 'select', options, required: true },
          { name: 'level', label: 'Level (0 = Ground)', type: 'number', required: true },
          { name: 'label', label: 'Label', required: true, placeholder: 'Floor 6' },
        ]}
        fromForm={(f) => ({
          building_id: Number(f.building_id),
          level: Number(f.level),
          label: f.label,
        })}
      />
      {managing && (
        <SvgManager
          floor={managing}
          onClose={() => setManaging(null)}
          onUploaded={() => setNonce((n) => n + 1)}
        />
      )}
    </div>
  );
}
