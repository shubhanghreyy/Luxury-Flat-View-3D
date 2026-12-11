import AdminCrud from '../../components/ui/AdminCrud';

const parseJson = (s, fb) => {
  try {
    return s ? JSON.parse(s) : fb;
  } catch {
    return fb;
  }
};

export default function Societies() {
  return (
    <AdminCrud
      title="Societies"
      endpoint="/admin/societies"
      columns={[
        { key: 'name', label: 'Name' },
        { key: 'city', label: 'City' },
        { key: 'locality', label: 'Locality' },
        { key: 'building_count', label: 'Towers' },
      ]}
      fields={[
        { name: 'name', label: 'Name', required: true },
        { name: 'slug', label: 'Slug (optional)', placeholder: 'auto from name' },
        { name: 'city', label: 'City', required: true },
        { name: 'locality', label: 'Locality' },
        { name: 'latitude', label: 'Latitude', type: 'number' },
        { name: 'longitude', label: 'Longitude', type: 'number' },
        {
          name: 'cover_image',
          label: 'Cover image URL',
          wide: true,
          help: 'Upload images via POST /api/admin/uploads/image or paste a URL',
        },
        { name: 'amenities', label: 'Amenities (comma separated)', wide: true },
        { name: 'description', label: 'Description', type: 'textarea' },
        { name: 'gallery', label: 'Gallery JSON [{url, credit, license}]', type: 'json' },
      ]}
      toForm={(r) => ({
        ...r,
        amenities: (r.amenities || []).join(', '),
        gallery: JSON.stringify(r.gallery || [], null, 2),
      })}
      fromForm={(f) => ({
        name: f.name,
        slug: f.slug || undefined,
        city: f.city,
        locality: f.locality || null,
        description: f.description || null,
        latitude: f.latitude === '' || f.latitude == null ? null : Number(f.latitude),
        longitude: f.longitude === '' || f.longitude == null ? null : Number(f.longitude),
        cover_image: f.cover_image || null,
        amenities: String(f.amenities || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        gallery: parseJson(f.gallery, []),
      })}
    />
  );
}
