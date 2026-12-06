/** A dependency between two nodes, by position. */
export interface GraphEdge {
  from: number;
  to: number;
}

export interface GraphOrder {
  /** Every node, each after all its predecessors once the cycle-closing edges are set aside. */
  order: number[];
  /** Per edge: true when it closes a cycle and is ignored. */
  closesCycle: boolean[];
  /** Each group of nodes caught in a cycle (ascending), with the edges set aside inside it. */
  cycles: { nodes: number[]; edges: number[] }[];
}

/**
 * Orders nodes so predecessors come first. A depth-first search from each node in turn marks
 * the edges that point back into the current path: those close cycles, and dropping them
 * leaves a graph whose reverse finishing order is a valid order. Ties follow node and edge order,
 * so the same input always drops the same links.
 */
export function orderGraph(nodeCount: number, edges: readonly GraphEdge[]): GraphOrder {
  const out: number[][] = Array.from({ length: nodeCount }, () => []);
  edges.forEach((edge, k) => out[edge.from]!.push(k));

  const state = new Uint8Array(nodeCount); // 0 unseen, 1 on the current path, 2 finished
  const closesCycle = edges.map(() => false);
  const finished: number[] = [];
  const stack: number[] = [];
  const next: number[] = [];
  for (let root = 0; root < nodeCount; root++) {
    if (state[root] !== 0) continue;
    state[root] = 1;
    stack.push(root);
    next.push(0);
    while (stack.length > 0) {
      const top = stack.length - 1;
      const v = stack[top]!;
      const list = out[v]!;
      const i = next[top]!;
      if (i < list.length) {
        next[top] = i + 1;
        const k = list[i]!;
        const w = edges[k]!.to;
        if (state[w] === 0) {
          state[w] = 1;
          stack.push(w);
          next.push(0);
        } else if (state[w] === 1) {
          closesCycle[k] = true;
        }
      } else {
        state[v] = 2;
        finished.push(v);
        stack.pop();
        next.pop();
      }
    }
  }
  const order = finished.reverse();
  const cycles = closesCycle.includes(true) ? stronglyConnected(nodeCount, edges, order, closesCycle) : [];
  return { order, closesCycle, cycles };
}

/**
 * Groups of mutually reachable nodes (Kosaraju's second pass: walk the reversed graph in the
 * order the first pass produced). Every cycle lies inside one group.
 */
function stronglyConnected(
  nodeCount: number,
  edges: readonly GraphEdge[],
  order: readonly number[],
  closesCycle: readonly boolean[],
): { nodes: number[]; edges: number[] }[] {
  const into: number[][] = Array.from({ length: nodeCount }, () => []);
  for (const edge of edges) into[edge.to]!.push(edge.from);
  const group = new Int32Array(nodeCount).fill(-1);
  const members: number[][] = [];
  for (const start of order) {
    if (group[start] !== -1) continue;
    const id = members.length;
    const nodes: number[] = [];
    const stack = [start];
    group[start] = id;
    while (stack.length > 0) {
      const v = stack.pop()!;
      nodes.push(v);
      for (const u of into[v]!) {
        if (group[u] === -1) {
          group[u] = id;
          stack.push(u);
        }
      }
    }
    members.push(nodes);
  }
  const result: { nodes: number[]; edges: number[] }[] = [];
  members.forEach((nodes, id) => {
    if (nodes.length < 2) return;
    const dropped: number[] = [];
    edges.forEach((edge, k) => {
      if (closesCycle[k] && group[edge.from] === id) dropped.push(k);
    });
    result.push({ nodes: nodes.sort((a, b) => a - b), edges: dropped });
  });
  return result.sort((a, b) => a.nodes[0]! - b.nodes[0]!);
}

/** True when `ancestorId` is a parent, grandparent, … of `id`. */
function isAncestor(parents: ReadonlyMap<string, string | null>, ancestorId: string, id: string): boolean {
  const seen = new Set<string>();
  let current = parents.get(id) ?? null;
  while (current !== null && !seen.has(current)) {
    if (current === ancestorId) return true;
    seen.add(current);
    current = parents.get(current) ?? null;
  }
  return false;
}

/**
 * Whether adding predecessor → successor would loop: a self-link, a path already running from
 * the successor back to the predecessor, or (when the tasks are given) one task being an ancestor
 * of the other, which MS Project also refuses as circular.
 */
export function wouldCreateCycle(
  links: ReadonlyArray<{ predecessorId: string; successorId: string }>,
  predecessorId: string,
  successorId: string,
  tasks?: ReadonlyArray<{ id: string; parentId: string | null }>,
): boolean {
  if (predecessorId === successorId) return true;
  if (tasks) {
    const parents = new Map(tasks.map((task) => [task.id, task.parentId]));
    if (isAncestor(parents, predecessorId, successorId) || isAncestor(parents, successorId, predecessorId)) return true;
  }
  const out = new Map<string, string[]>();
  for (const link of links) {
    const list = out.get(link.predecessorId);
    if (list) list.push(link.successorId);
    else out.set(link.predecessorId, [link.successorId]);
  }
  const seen = new Set([successorId]);
  const stack = [successorId];
  while (stack.length > 0) {
    for (const next of out.get(stack.pop()!) ?? []) {
      if (next === predecessorId) return true;
      if (!seen.has(next)) {
        seen.add(next);
        stack.push(next);
      }
    }
  }
  return false;
}
