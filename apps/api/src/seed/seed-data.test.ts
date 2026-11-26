/**
 * Consistency checks for the seed data — no database needed.
 */
import {
  ADMIN_ROLES,
  EDGE_TONES,
  FACILITY_CATEGORY_KEYS,
  LOCATION_TYPES,
  NODE_TYPES,
  advance,
  routeSegmentsSchema,
  remainingSteps,
  startPosition,
  type Graph,
  type Position,
} from '@infodesk/shared';
import { describe, expect, it } from 'vitest';
import { AdminRole, EdgeTone, LocationType, NodeType } from '../generated/prisma/enums.js';
import { FLOWS } from './data/flows.js';
import { PLACES, ROOM_PINS, ROUTES } from './data/ground-floor.js';
import { DEPARTMENTS, FACILITIES, ROOMS } from './data/rooms.js';
import { SAMPLE_DOCTORS } from './data/sample-doctors.js';

const roomNumbers = new Set(ROOMS.map((r) => Number(r.number)));
const publicRooms = new Set(ROOMS.filter((r) => r.isPublic).map((r) => Number(r.number)));

describe('shared constants match Prisma enums', () => {
  it('LocationType', () => expect([...LOCATION_TYPES]).toEqual(Object.values(LocationType)));
  it('NodeType', () => expect([...NODE_TYPES]).toEqual(Object.values(NodeType)));
  it('EdgeTone', () => expect([...EDGE_TONES]).toEqual(Object.values(EdgeTone)));
  it('AdminRole', () => expect([...ADMIN_ROLES]).toEqual(Object.values(AdminRole)));
});

describe('rooms (Sadar Hospital, Ramgarh list)', () => {
  it('has unique room numbers', () => {
    expect(roomNumbers.size).toBe(ROOMS.length);
  });

  it('matches the source list: rooms 1–40 on ground floor, 42+ on first floor', () => {
    for (const r of ROOMS) {
      expect(r.floor, `room ${r.number}`).toBe(Number(r.number) <= 40 ? 'G' : '1');
    }
    expect(ROOMS.filter((r) => r.floor === 'G')).toHaveLength(40);
    expect(ROOMS.filter((r) => r.floor === '1')).toHaveLength(43);
  });

  it('hides staff-only rooms from patients', () => {
    for (const name of [
      'Store Room',
      'Server Room',
      'UPS Room',
      'DS Office',
      'Sterilization Room',
    ]) {
      for (const r of ROOMS.filter((x) => x.name === name))
        expect(r.isPublic, r.number).toBe(false);
    }
    for (const n of [1, 21, 22, 25, 35, 40]) expect(publicRooms.has(n), `room ${n}`).toBe(true);
  });

  it('every OPD room is public and has a department', () => {
    const deptRooms = new Set(DEPARTMENTS.map((d) => d.room));
    for (const r of ROOMS.filter((x) => x.type === 'opd')) {
      expect(r.isPublic, r.number).toBe(true);
      expect(deptRooms.has(Number(r.number)), `OPD room ${r.number} has no department`).toBe(true);
    }
  });

  it('departments and facilities point at existing public rooms', () => {
    for (const d of DEPARTMENTS) expect(publicRooms.has(d.room), d.key).toBe(true);
    for (const f of FACILITIES) {
      expect(publicRooms.has(f.room), `facility room ${f.room}`).toBe(true);
      expect(FACILITY_CATEGORY_KEYS).toContain(f.category);
    }
  });

  it('sample doctors reference existing departments and rooms', () => {
    const deptKeys = new Set(DEPARTMENTS.map((d) => d.key));
    for (const d of SAMPLE_DOCTORS) {
      expect(deptKeys.has(d.department), d.name).toBe(true);
      expect(publicRooms.has(d.room), d.name).toBe(true);
      expect(d.name).toMatch(/^Sample /);
    }
  });
});

describe('flows', () => {
  const flowKeys = new Set(FLOWS.map((f) => f.key));

  for (const flow of FLOWS) {
    describe(flow.key, () => {
      const nodeKeys = new Set(flow.nodes.map((n) => n.key));
      const out = (key: string) => flow.edges.filter((e) => e.from === key);

      it('has unique node keys and a valid start node', () => {
        expect(nodeKeys.size).toBe(flow.nodes.length);
        expect(nodeKeys.has(flow.start)).toBe(true);
      });

      it('edges connect existing nodes', () => {
        for (const e of flow.edges) {
          expect(nodeKeys.has(e.from), e.from).toBe(true);
          expect(nodeKeys.has(e.to), e.to).toBe(true);
        }
      });

      it('respects node-type edge rules', () => {
        for (const n of flow.nodes) {
          const edges = out(n.key);
          if (n.type === 'question') {
            expect(edges.length, n.key).toBeGreaterThanOrEqual(2);
            for (const e of edges) expect(e.label, `${n.key} → ${e.to}`).toBeTruthy();
          }
          if (n.type === 'step' || n.type === 'module_ref') expect(edges.length, n.key).toBe(1);
          if (n.type === 'end') expect(edges.length, n.key).toBe(0);
          if (n.type === 'module_ref') expect(flowKeys.has(n.module ?? ''), n.key).toBe(true);
          // A step's destination is either a public room number or a known place key.
          if (typeof n.room === 'number') expect(publicRooms.has(n.room), n.key).toBe(true);
          if (typeof n.room === 'string') {
            expect(
              PLACES.some((pl) => pl.key === n.room),
              n.key,
            ).toBe(true);
          }
        }
      });

      it('every node is reachable from the start and can reach an end', () => {
        const reachable = new Set([flow.start]);
        const queue = [flow.start];
        while (queue.length) {
          for (const e of out(queue.shift()!)) {
            if (!reachable.has(e.to)) {
              reachable.add(e.to);
              queue.push(e.to);
            }
          }
        }
        expect([...nodeKeys].filter((k) => !reachable.has(k))).toEqual([]);

        const canEnd = new Set(flow.nodes.filter((n) => n.type === 'end').map((n) => n.key));
        let changed = true;
        while (changed) {
          changed = false;
          for (const e of flow.edges) {
            if (canEnd.has(e.to) && !canEnd.has(e.from)) {
              canEnd.add(e.from);
              changed = true;
            }
          }
        }
        expect([...nodeKeys].filter((k) => !canEnd.has(k))).toEqual([]);
      });
    });
  }

  it('has exactly one default journey and the three modules', () => {
    expect(FLOWS.filter((f) => f.isDefault).map((f) => f.key)).toEqual(['new-patient']);
    expect(
      FLOWS.filter((f) => f.kind === 'module')
        .map((f) => f.key)
        .sort(),
    ).toEqual(['abha-creation', 'payment', 'scan-share']);
  });

  it('modules are listed before the flows that reference them', () => {
    const seen = new Set<string>();
    for (const f of FLOWS) {
      for (const n of f.nodes) if (n.module) expect(seen.has(n.module), n.module).toBe(true);
      seen.add(f.key);
    }
  });
});

describe('seeded journey through the engine', () => {
  const graphs: Graph[] = FLOWS.map((f) => ({
    key: f.key,
    startKey: f.start,
    nodes: f.nodes.map((n) => ({ key: n.key, type: n.type, moduleKey: n.module ?? null })),
    edges: f.edges,
  }));

  it('every combination of answers reaches "Aapka kaam ho gaya"', () => {
    const finishes: string[] = [];
    const walk = (p: Position, depth: number) => {
      expect(depth, 'journey too long or looping').toBeLessThan(50);
      const top = p[p.length - 1]!;
      const flow = graphs.find((g) => g.key === top.flow)!;
      const node = flow.nodes.find((n) => n.key === top.node)!;
      if (node.type === 'end') {
        expect(p).toHaveLength(1);
        finishes.push(top.node);
        return;
      }
      for (const e of flow.edges.filter((x) => x.from === top.node))
        walk(advance(graphs, p, e.to), depth + 1);
    };
    walk(startPosition(graphs, 'new-patient'), 0);
    expect(new Set(finishes)).toEqual(new Set(['finish']));
    expect(finishes.length).toBeGreaterThan(20); // many distinct paths
  });

  it('shows a sensible minimum step count from the start', () => {
    // has-abha → (Scan & Share: 4) → registration → vitals → doctor → tests → medicine → finish
    expect(remainingSteps(graphs, startPosition(graphs, 'new-patient'))).toBe(11);
  });
});

describe('ground floor map data', () => {
  const pinOf = (end: number | string) =>
    typeof end === 'number' ? ROOM_PINS[end] : PLACES.find((pl) => pl.key === end)?.pin;

  it('pins only existing ground-floor rooms, inside the image', () => {
    for (const [n, [x, y]] of Object.entries(ROOM_PINS)) {
      const room = ROOMS.find((r) => r.number === n);
      expect(room?.floor, `room ${n}`).toBe('G');
      for (const v of [x, y]) expect(v).toBeGreaterThan(0);
      for (const v of [x, y]) expect(v).toBeLessThan(100);
    }
  });

  it('routes start and end exactly at their pins', () => {
    for (const r of ROUTES) {
      const label = `${r.from} → ${r.to}`;
      expect(pinOf(r.from), label).toBeDefined();
      expect(pinOf(r.to), label).toBeDefined();
      expect(r.points[0], label).toEqual(pinOf(r.from));
      expect(r.points.at(-1), label).toEqual(pinOf(r.to));
      expect(routeSegmentsSchema.safeParse([{ floorId: 'G', points: r.points }]).success).toBe(
        true,
      );
    }
  });

  it('has a route from the main entrance to every pinned public place in the journey', () => {
    const fromEntrance = new Set(ROUTES.filter((r) => r.from === 'main-entrance').map((r) => r.to));
    for (const n of [1, 22, 35, 40, 'vitals-room', 'abha-desk'])
      expect(fromEntrance.has(n), `${n}`).toBe(true);
  });

  // After Registration the app shows the route starting at room 1, so this route must exist.
  it('guides the patient from Registration to the Vitals Room', () => {
    expect(ROUTES.some((r) => r.from === 1 && r.to === 'vitals-room')).toBe(true);
  });
});
