import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SocietyList from '../pages/SocietyList';
import api from '../api/client';

vi.mock('../api/client', async (orig) => {
  const mod = await orig();
  return { ...mod, default: { get: vi.fn() } };
});

const society = {
  id: 1,
  name: 'Aurelia Heights',
  slug: 'aurelia-heights',
  city: 'Bengaluru',
  locality: 'Whitefield',
  from_price: 12000000,
  building_count: 2,
  flat_count: 72,
  available_count: 40,
  bhk_options: [1, 2, 3],
  amenities: [],
  gallery: [],
};

function mockApi(societies) {
  api.get.mockImplementation((url, { params } = {}) => {
    if (url === '/societies/cities')
      return Promise.resolve({ status: 200, data: { data: ['Bengaluru', 'Mumbai'] } });
    const rows = societies.filter((s) => !params?.city || s.city === params.city);
    return Promise.resolve({
      status: 200,
      data: { data: rows, total: rows.length, page: 1, totalPages: 1 },
    });
  });
}

test('lists societies with "from" price', async () => {
  mockApi([society]);
  render(
    <MemoryRouter initialEntries={['/societies']}>
      <SocietyList />
    </MemoryRouter>
  );
  expect(await screen.findByText('Aurelia Heights')).toBeInTheDocument();
  expect(screen.getByText('₹1.2 Cr')).toBeInTheDocument();
});

test('shows the empty state when filters match nothing', async () => {
  mockApi([society]);
  render(
    <MemoryRouter initialEntries={['/societies?city=Mumbai']}>
      <SocietyList />
    </MemoryRouter>
  );
  expect(await screen.findByText('No societies match these filters')).toBeInTheDocument();
});
