/**
 * Frontend-only mode (VITE_STATIC=1): answers the read-only API from the JSON snapshot in /snapshot
 * (client/scripts/snapshot.mjs), with the same filters / sorting / paging as the server. Writes (enquiries,
 * admin) are not available in the static showcase.
 */
const PAGE_SIZE = 6;
const cache = new Map();
const load = (p) => {
  if (!cache.has(p))
    cache.set(
      p,
      fetch(`/snapshot${p}.json`).then((r) => {
        if (!r.ok) throw Object.assign(new Error('Not found'), { status: 404 });
        return r.json();
      })
    );
  return cache.get(p);
};

async function societies(params = {}) {
  const { societies: all, societyFlats } = await load('/index');
  const { city, q, bhk, minPrice, maxPrice, sort = 'name' } = params;
  const page = Number(params.page) || 1;
  let rows = all.filter((s) => {
    if (city && s.city !== city) return false;
    if (
      q &&
      ![s.name, s.locality, s.city].some((v) => v?.toLowerCase().includes(String(q).toLowerCase()))
    )
      return false;
    if (bhk || minPrice || maxPrice)
      return societyFlats[s.id].some(
        (f) =>
          f.status === 'Available' &&
          (!bhk || f.bhk === Number(bhk)) &&
          (!minPrice || f.price_inr >= Number(minPrice)) &&
          (!maxPrice || f.price_inr <= Number(maxPrice))
      );
    return true;
  });
  const by =
    {
      price_asc: (a, b) => (a.from_price ?? Infinity) - (b.from_price ?? Infinity),
      price_desc: (a, b) => (b.from_price ?? -Infinity) - (a.from_price ?? -Infinity),
      newest: (a, b) => b.id - a.id,
    }[sort] || ((a, b) => a.name.localeCompare(b.name));
  rows = [...rows].sort(by);
  return {
    data: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    page,
    pageSize: PAGE_SIZE,
    total: rows.length,
    totalPages: Math.max(1, Math.ceil(rows.length / PAGE_SIZE)),
  };
}

async function handle(config) {
  const url = (config.url || '').split('?')[0].replace(/\/$/, '');
  const params = config.params || {};
  const method = (config.method || 'get').toLowerCase();
  if (method !== 'get') {
    const err = new Error('Static showcase');
    err.response = {
      status: 503,
      data: {
        error: {
          code: 'STATIC_DEMO',
          message: 'This is a static showcase: enquiries and admin are disabled.',
        },
      },
    };
    throw err;
  }
  if (url === '/societies') return societies(params);
  if (url === '/flats') {
    const ids = String(params.ids || '')
      .split(',')
      .filter(Boolean);
    const flats = await Promise.all(
      ids.map((id) =>
        load(`/flats/${id}`)
          .then((r) => r.data)
          .catch(() => null)
      )
    );
    return { data: flats.filter(Boolean) };
  }
  try {
    return await load(url);
  } catch {
    const err = new Error('Not found');
    err.response = { status: 404, data: { error: { code: 'NOT_FOUND', message: 'Not found' } } };
    throw err;
  }
}

/** axios adapter */
export default async function staticAdapter(config) {
  try {
    const data = await handle(config);
    return { data, status: 200, statusText: 'OK', headers: {}, config, request: {} };
  } catch (e) {
    if (e.response) {
      e.config = config;
      e.response.config = config;
      e.isAxiosError = true;
    }
    throw e;
  }
}
