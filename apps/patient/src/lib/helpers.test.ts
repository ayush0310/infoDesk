import { describe, expect, it } from 'vitest';
import { onColor } from './config';
import { matches, normalise } from './search';

describe('search', () => {
  it('normalises case and punctuation', () => {
    expect(normalise('Dr. Meena  GUPTA')).toBe('dr meena gupta');
  });

  it('requires every query word to match some field', () => {
    const fields = ['Dr. Anita Sharma', 'Samanya rog (Medicine)', 'Medicine'];
    expect(matches('', fields)).toBe(true);
    expect(matches('anita', fields)).toBe(true);
    expect(matches('medicine sharma', fields)).toBe(true);
    expect(matches('sharma eye', fields)).toBe(false);
  });

  it('ignores missing fields', () => {
    expect(matches('ent', ['ENT OPD', null, undefined])).toBe(true);
  });
});

describe('onColor', () => {
  it('picks readable text for the brand colour', () => {
    expect(onColor('#0b5cad')).toBe('#ffffff');
    expect(onColor('#ffd54f')).toBe('#000000');
    expect(onColor('#000000')).toBe('#ffffff');
    expect(onColor('#ffffff')).toBe('#000000');
  });
});
