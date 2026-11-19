import type { FloorDto, LocationDto, RouteDto } from '@infodesk/shared';
import { describe, expect, it } from 'vitest';
import { findRoute, floorBreadcrumb, nearestHelpDesk } from './places';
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

describe('places', () => {
  const floor = {
    id: 'g',
    level: 0,
    label: { 'hi-Latn': 'G' },
    shortLabel: 'G',
    mapImageUrl: null,
  };
  const loc = (id: string, type: string, x: number | null = 10, floorId = 'g') =>
    ({ id, type, x, y: x, floor: { ...floor, id: floorId } }) as unknown as LocationDto;
  const locations = [
    loc('gate', 'entrance'),
    loc('reg', 'help_desk'),
    loc('xray', 'radiology'),
    loc('desk1', 'help_desk', 10, 'f1'),
    loc('unpinned', 'help_desk', null, 'f1'),
  ];
  const route = (fromId: string, toId: string) =>
    ({
      id: `${fromId}-${toId}`,
      fromId,
      toId,
      segments: [],
      directions: {},
      accessible: true,
    }) as RouteDto;
  const routes = [route('gate', 'xray'), route('reg', 'xray')];

  it('prefers a route from "you are here", else from an entrance', () => {
    expect(findRoute(routes, locations, 'xray', 'reg')?.id).toBe('reg-xray');
    expect(findRoute(routes, locations, 'xray', null)?.id).toBe('gate-xray');
    expect(findRoute(routes, locations, 'xray', 'nowhere')?.id).toBe('gate-xray');
    expect(findRoute(routes, locations, 'reg', null)).toBeUndefined();
  });

  it('finds the nearest pinned help desk, same floor first', () => {
    expect(nearestHelpDesk(locations, 'xray')?.id).toBe('reg');
    expect(nearestHelpDesk(locations, 'desk1')?.id).toBe('desk1');
    expect(nearestHelpDesk(locations, null)?.id).toBe('reg');
  });

  it('describes multi-floor routes', () => {
    const floors = [
      { ...floor, id: 'g', shortLabel: 'G' },
      { ...floor, id: 'f1', shortLabel: '1' },
    ] as unknown as FloorDto[];
    const multi = {
      ...route('a', 'b'),
      segments: [
        { floorId: 'g', points: [] },
        { floorId: 'f1', points: [], via: 'lift' as const },
      ],
    };
    expect(floorBreadcrumb(multi, floors)).toBe('Floor G → Lift → Floor 1');
    expect(floorBreadcrumb(route('a', 'b'), floors)).toBe('');
  });
});
