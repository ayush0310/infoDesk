import { describe, expect, it } from 'vitest';
import { formatPlace, formatSlot, formatTime } from './format.js';
import { PICTOGRAM_KEYS, isPictogramKey, pictogramUrl } from './pictograms.js';

describe('formatTime', () => {
  it('uses Hinglish parts of the day', () => {
    expect(formatTime('09:00')).toBe('subah 9 baje');
    expect(formatTime('09:30')).toBe('subah 9:30');
    expect(formatTime('12:00')).toBe('dopahar 12 baje');
    expect(formatTime('14:05')).toBe('dopahar 2:05');
    expect(formatTime('17:00')).toBe('shaam 5 baje');
    expect(formatTime('20:00')).toBe('raat 8 baje');
    expect(formatTime('00:00')).toBe('raat 12 baje');
  });
});

describe('formatSlot / formatPlace', () => {
  it('formats a slot and a place', () => {
    expect(formatSlot({ startTime: '09:00', endTime: '14:00' })).toBe(
      'subah 9 baje – dopahar 2 baje',
    );
    const floor = { label: { 'hi-Latn': 'Ground floor (G)' } };
    expect(formatPlace({ roomNumber: '22', floor })).toBe('Kamra 22 · Ground floor (G)');
    expect(formatPlace({ roomNumber: null, floor })).toBe('Ground floor (G)');
  });
});

describe('pictograms', () => {
  it('has unique keys and resolves URLs, falling back for unknown keys', () => {
    expect(new Set(PICTOGRAM_KEYS).size).toBe(PICTOGRAM_KEYS.length);
    expect(isPictogramKey('pharmacy')).toBe(true);
    expect(isPictogramKey('toString')).toBe(false);
    expect(pictogramUrl('pharmacy')).toBe('/pictograms/pharmacy.svg');
    expect(pictogramUrl('nope', '/admin/')).toBe('/admin/pictograms/question.svg');
  });
});
