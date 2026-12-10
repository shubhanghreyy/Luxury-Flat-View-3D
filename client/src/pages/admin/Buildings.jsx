import AdminCrud from '../../components/ui/AdminCrud';
import useFetch from '../../components/ui/useFetch';

export default function Buildings() {
  const societies = useFetch('/admin/societies');
  const options = (societies.data?.data || []).map((s) => ({ value: s.id, label: s.name }));
  return (
    <AdminCrud
      title="Buildings"
      endpoint="/admin/buildings"
      columns={[
        { key: 'society_name', label: 'Society' },
        { key: 'name', label: 'Name' },
        { key: 'total_floors', label: 'Total floors' },
        { key: 'floor_count', label: 'Floors created' },
      ]}
      fields={[
        { name: 'society_id', label: 'Society', type: 'select', options, required: true },
        { name: 'name', label: 'Name', required: true, placeholder: 'Tower C' },
        { name: 'slug', label: 'Slug (optional)' },
        { name: 'total_floors', label: 'Total floors', type: 'number', required: true },
        { name: 'floor_height_m', label: 'Floor height (m)', type: 'number' },
      ]}
      emptyForm={{ floor_height_m: 3.2 }}
      fromForm={(f) => ({
        society_id: Number(f.society_id),
        name: f.name,
        slug: f.slug || undefined,
        total_floors: Number(f.total_floors),
        floor_height_m: Number(f.floor_height_m || 3),
      })}
    />
  );
}
