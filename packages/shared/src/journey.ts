/**
 * Journey engine: walks a flow graph, entering and leaving modules.
 *
 * A position is a stack of frames. The last frame is where the patient is; earlier frames are
 * module_ref nodes waiting for their module to finish. Example while inside the Payment module:
 *   [{ flow: 'new-patient', node: 'payment' }, { flow: 'payment', node: 'cash' }]
 *
 * Rules: a module_ref enters its module; an `end` inside a module returns to the caller and
 * follows the module_ref's single outgoing edge; an `end` in a journey is the finish screen.
 */

export interface GraphNode {
  key: string;
  type: 'question' | 'step' | 'module_ref' | 'end';
  moduleKey?: string | null;
}

export interface GraphEdge {
  from: string;
  to: string;
}

export interface Graph {
  key: string;
  startKey: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface Frame {
  flow: string;
  node: string;
}

export type Position = Frame[];

function flowOf(flows: Graph[], key: string): Graph {
  const flow = flows.find((f) => f.key === key);
  if (!flow) throw new Error(`Unknown flow "${key}"`);
  return flow;
}

function nodeOf(flow: Graph, key: string): GraphNode {
  const node = flow.nodes.find((n) => n.key === key);
  if (!node) throw new Error(`Unknown node "${key}" in flow "${flow.key}"`);
  return node;
}

/** The single outgoing edge target of a step/module_ref node. */
function nextKey(flow: Graph, key: string): string {
  const edge = flow.edges.find((e) => e.from === key);
  if (!edge) throw new Error(`Node "${key}" in flow "${flow.key}" has no outgoing edge`);
  return edge.to;
}

/** Move through module_ref and module-end nodes until the top frame is something to show. */
export function settle(flows: Graph[], position: Position): Position {
  const stack = position.map((f) => ({ ...f }));
  for (let guard = 0; guard < 1000; guard++) {
    const top = stack[stack.length - 1]!;
    const flow = flowOf(flows, top.flow);
    const node = nodeOf(flow, top.node);
    if (node.type === 'module_ref') {
      const module = flowOf(flows, node.moduleKey ?? '');
      stack.push({ flow: module.key, node: module.startKey });
    } else if (node.type === 'end' && stack.length > 1) {
      stack.pop();
      const caller = stack[stack.length - 1]!;
      caller.node = nextKey(flowOf(flows, caller.flow), caller.node);
    } else {
      return stack;
    }
  }
  throw new Error('Journey loops through modules without reaching a screen');
}

/** Start of a flow. Entering a module directly runs it inside the first journey that uses it. */
export function startPosition(flows: Graph[], flowKey: string, nodeKey?: string): Position {
  const flow = flowOf(flows, flowKey);
  const frame = { flow: flow.key, node: nodeKey ?? flow.startKey };
  nodeOf(flow, frame.node);
  const caller = flows
    .flatMap((f) => f.nodes.map((n) => ({ flow: f.key, node: n })))
    .find(({ node }) => node.type === 'module_ref' && node.moduleKey === flow.key);
  const stack = caller ? [{ flow: caller.flow, node: caller.node.key }, frame] : [frame];
  return settle(flows, stack);
}

/** Go forward from the current node, to `to` (a question's chosen answer) or the single next node. */
export function advance(flows: Graph[], position: Position, to?: string): Position {
  const stack = position.map((f) => ({ ...f }));
  const top = stack[stack.length - 1]!;
  const flow = flowOf(flows, top.flow);
  const target = to ?? nextKey(flow, top.node);
  if (!flow.edges.some((e) => e.from === top.node && e.to === target)) {
    throw new Error(`No edge from "${top.node}" to "${target}" in flow "${flow.key}"`);
  }
  top.node = target;
  return settle(flows, stack);
}

/**
 * Fewest screens from each node to the end of its flow (including the node itself).
 * Used for "Step n / N". Module end nodes count 0 because they are never shown.
 */
function distances(flows: Graph[]): Map<string, number> {
  const id = (flow: string, node: string) => `${flow}/${node}`;
  const dist = new Map<string, number>();
  for (let changed = true, i = 0; changed && i < 100; i++) {
    changed = false;
    for (const flow of flows) {
      for (const node of flow.nodes) {
        let d = Infinity;
        if (node.type === 'end') {
          d = flows.some((f) => f.nodes.some((n) => n.moduleKey === flow.key)) ? 0 : 1;
        } else if (node.type === 'module_ref') {
          const module = flows.find((f) => f.key === node.moduleKey);
          const next = flow.edges.find((e) => e.from === node.key);
          if (module && next) {
            d =
              (dist.get(id(module.key, module.startKey)) ?? Infinity) +
              (dist.get(id(flow.key, next.to)) ?? Infinity);
          }
        } else {
          const outs = flow.edges.filter((e) => e.from === node.key);
          d = 1 + Math.min(...outs.map((e) => dist.get(id(flow.key, e.to)) ?? Infinity));
        }
        if (d < (dist.get(id(flow.key, node.key)) ?? Infinity)) {
          dist.set(id(flow.key, node.key), d);
          changed = true;
        }
      }
    }
  }
  return dist;
}

/** Minimum number of screens left, including the current one. */
export function remainingSteps(flows: Graph[], position: Position): number {
  const dist = distances(flows);
  const top = position[position.length - 1]!;
  let total = dist.get(`${top.flow}/${top.node}`) ?? Infinity;
  for (const caller of position.slice(0, -1)) {
    const next = flowOf(flows, caller.flow).edges.find((e) => e.from === caller.node);
    if (next) total += dist.get(`${caller.flow}/${next.to}`) ?? Infinity;
  }
  return total;
}

/**
 * Problems that would break the patient journey (empty list = OK). Used by the admin flow editor
 * and enforced by the API before saving.
 */
export function validateFlows(flows: Graph[]): string[] {
  const problems: string[] = [];
  for (const flow of flows) {
    const keys = new Set(flow.nodes.map((n) => n.key));
    const where = (key: string) => `"${flow.key}" → "${key}"`;
    if (keys.size !== flow.nodes.length)
      problems.push(`Flow "${flow.key}" has duplicate node keys`);
    if (!keys.has(flow.startKey)) problems.push(`Flow "${flow.key}" has no valid start node`);
    for (const e of flow.edges) {
      if (!keys.has(e.from) || !keys.has(e.to)) {
        problems.push(`Flow "${flow.key}" has a link to a missing node (${e.from} → ${e.to})`);
      }
    }
    for (const n of flow.nodes) {
      const outs = flow.edges.filter((e) => e.from === n.key).length;
      if (n.type === 'question' && outs < 2)
        problems.push(`${where(n.key)}: a question needs at least 2 answers`);
      if ((n.type === 'step' || n.type === 'module_ref') && outs !== 1) {
        problems.push(`${where(n.key)}: needs exactly 1 next step (has ${outs})`);
      }
      if (n.type === 'end' && outs > 0)
        problems.push(`${where(n.key)}: an end node cannot have next steps`);
      if (n.type === 'module_ref' && !flows.some((f) => f.key === n.moduleKey)) {
        problems.push(`${where(n.key)}: module "${n.moduleKey ?? ''}" does not exist`);
      }
    }
    // Every node must be able to reach an end (no dead ends or endless loops).
    const canEnd = new Set(flow.nodes.filter((n) => n.type === 'end').map((n) => n.key));
    for (let changed = true; changed;) {
      changed = false;
      for (const e of flow.edges) {
        if (canEnd.has(e.to) && !canEnd.has(e.from)) {
          canEnd.add(e.from);
          changed = true;
        }
      }
    }
    for (const n of flow.nodes) {
      if (!canEnd.has(n.key)) problems.push(`${where(n.key)}: can never reach an end`);
    }
  }
  return problems;
}
