import { render, screen, fireEvent, act } from '@testing-library/react';
import WalkIn from '../components/experience/WalkIn';

const shots = [
  { image: 'room-0.jpg', title: 'Living & Dining', name: 'Drawing / Dining', kind: 'living' },
  { image: 'room-1.jpg', title: 'Primary Bedroom', name: 'Bedroom', kind: 'bedroom' },
];
const cutaway = {
  image: 'flat.webp',
  size: [1600, 1000],
  rooms: [{ name: 'Drawing / Dining', kind: 'living', at: [0.6, 0.4] }],
};
const flat = { flat_number: '401', bhk: 3, unit_type: 'Apartment' };

test('walk-in plays room by room (zoomed-out glide, then eye level) and closes after the last room', () => {
  vi.useFakeTimers();
  const onClose = vi.fn();
  render(<WalkIn base="/x/" shots={shots} cutaway={cutaway} flat={flat} onClose={onClose} />);
  expect(screen.getByRole('heading')).toHaveTextContent('Living & Dining');
  expect(screen.getByText('Room 1 of 2')).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(1700)); // glide over the cut-away → eye level
  expect(screen.getByRole('heading')).toHaveTextContent('Living & Dining');
  act(() => vi.advanceTimersByTime(5200)); // → next room
  expect(screen.getByRole('heading')).toHaveTextContent('Primary Bedroom');
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(onClose).toHaveBeenCalled();
  vi.useRealTimers();
});

test('space pauses the walk-in and Escape closes it', () => {
  vi.useFakeTimers();
  const onClose = vi.fn();
  render(<WalkIn base="/x/" shots={shots} cutaway={cutaway} flat={flat} onClose={onClose} />);
  act(() => fireEvent.keyDown(window, { key: ' ' }));
  act(() => vi.advanceTimersByTime(20000));
  expect(screen.getByRole('heading')).toHaveTextContent('Living & Dining');
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(onClose).toHaveBeenCalled();
  vi.useRealTimers();
});
