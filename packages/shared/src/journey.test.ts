import { describe, expect, it } from 'vitest';
import {
  advance,
  remainingSteps,
  settle,
  startPosition,
  validateFlows,
  type Graph,
} from './journey.js';

// main: q --yes--> pay(module_ref → payment) --> done(end)
//         --no---> done
// payment: choose --cash--> cash --> end
//                 --app---> app1 --> app2 --> end
const flows: Graph[] = [
  {
    key: 'payment',
    startKey: 'choose',
    nodes: [
      { key: 'choose', type: 'question' },
      { key: 'cash', type: 'step' },
      { key: 'app1', type: 'step' },
      { key: 'app2', type: 'step' },
      { key: 'end', type: 'end' },
    ],
    edges: [
      { from: 'choose', to: 'cash' },
      { from: 'choose', to: 'app1' },
      { from: 'cash', to: 'end' },
      { from: 'app1', to: 'app2' },
      { from: 'app2', to: 'end' },
    ],
  },
  {
    key: 'main',
    startKey: 'q',
    nodes: [
      { key: 'q', type: 'question' },
      { key: 'pay', type: 'module_ref', moduleKey: 'payment' },
      { key: 'done', type: 'end' },
    ],
    edges: [
      { from: 'q', to: 'pay' },
      { from: 'q', to: 'done' },
      { from: 'pay', to: 'done' },
    ],
  },
];

describe('journey engine', () => {
  it('starts at the flow start node', () => {
    expect(startPosition(flows, 'main')).toEqual([{ flow: 'main', node: 'q' }]);
  });

  it('enters a module through a module_ref', () => {
    const p = advance(flows, startPosition(flows, 'main'), 'pay');
    expect(p).toEqual([
      { flow: 'main', node: 'pay' },
      { flow: 'payment', node: 'choose' },
    ]);
  });

  it('returns to the caller when the module ends', () => {
    let p = advance(flows, startPosition(flows, 'main'), 'pay');
    p = advance(flows, p, 'cash');
    p = advance(flows, p);
    expect(p).toEqual([{ flow: 'main', node: 'done' }]);
  });

  it('rejects answers that are not edges of the current node', () => {
    expect(() => advance(flows, startPosition(flows, 'main'), 'cash')).toThrow();
  });

  it('does not mutate the previous position (Back keeps working)', () => {
    const before = advance(flows, startPosition(flows, 'main'), 'pay');
    const copy = JSON.parse(JSON.stringify(before));
    advance(flows, before, 'cash');
    expect(before).toEqual(copy);
  });

  it('deep-links into a module inside the journey that uses it', () => {
    const p = startPosition(flows, 'payment', 'app2');
    expect(p).toEqual([
      { flow: 'main', node: 'pay' },
      { flow: 'payment', node: 'app2' },
    ]);
    expect(advance(flows, p)).toEqual([{ flow: 'main', node: 'done' }]);
  });

  it('deep-links to a node in the main journey', () => {
    expect(startPosition(flows, 'main', 'done')).toEqual([{ flow: 'main', node: 'done' }]);
    expect(() => startPosition(flows, 'main', 'nope')).toThrow();
  });

  it('counts the fewest screens left, through modules', () => {
    const start = startPosition(flows, 'main');
    expect(remainingSteps(flows, start)).toBe(2); // q → done
    const inModule = advance(flows, start, 'pay');
    expect(remainingSteps(flows, inModule)).toBe(3); // choose → cash → done
    const app = advance(flows, inModule, 'app1');
    expect(remainingSteps(flows, app)).toBe(3); // app1 → app2 → done
    expect(remainingSteps(flows, settle(flows, [{ flow: 'main', node: 'done' }]))).toBe(1);
  });
});

describe('validateFlows', () => {
  it('accepts a valid set of flows', () => {
    expect(validateFlows(flows)).toEqual([]);
  });

  it('reports broken flows in plain English', () => {
    const broken: Graph[] = [
      {
        key: 'main',
        startKey: 'nope',
        nodes: [
          { key: 'q', type: 'question' },
          { key: 's', type: 'step' },
          { key: 'm', type: 'module_ref', moduleKey: 'missing' },
          { key: 'end', type: 'end' },
        ],
        edges: [
          { from: 'q', to: 's' },
          { from: 's', to: 's' },
          { from: 'm', to: 'end' },
        ],
      },
    ];
    const problems = validateFlows(broken).join('\n');
    expect(problems).toMatch(/no valid start node/);
    expect(problems).toMatch(/"q": a question needs at least 2 answers/);
    expect(problems).toMatch(/module "missing" does not exist/);
    expect(problems).toMatch(/"s": can never reach an end/);
  });
});
