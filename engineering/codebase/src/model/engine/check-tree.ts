import { ModelInputError } from "../checks.ts";
import { decimalFromString } from "../decimal.ts";
import { dependenciesOf } from "./tree.ts";
import type { DriverTree, NodeId, Operation, TreeNode } from "./tree.ts";

// Checks a driver tree before it runs, and finds the order to compute it in.
// A broken tree throws a ModelInputError naming the node, instead of
// producing a number: a P&L built on a missing line looks just as
// convincing as a correct one (core principle 1).

export interface CheckedTree {
  tree: DriverTree;
  // Every node, each one after all the nodes it reads.
  order: TreeNode[];
}

export function checkTree(tree: DriverTree): CheckedTree {
  if (tree.nodes.length === 0) {
    throw new ModelInputError(`Tree "${tree.name}" needs at least one node`);
  }
  const nodesById: Map<NodeId, TreeNode> = indexNodesById(tree.nodes);
  checkReferences(tree.nodes, nodesById);
  checkOperationFields(tree.nodes);
  return { tree: tree, order: orderDependenciesFirst(tree.nodes) };
}

// Rule 1: ids are unique.
function indexNodesById(nodes: TreeNode[]): Map<NodeId, TreeNode> {
  const nodesById: Map<NodeId, TreeNode> = new Map();
  for (const node of nodes) {
    if (nodesById.has(node.id)) {
      throw new ModelInputError(`Node "${node.id}" appears more than once`);
    }
    nodesById.set(node.id, node);
  }
  return nodesById;
}

// Rule 2: every node a node reads is in the tree.
function checkReferences(nodes: TreeNode[], nodesById: Map<NodeId, TreeNode>): void {
  for (const node of nodes) {
    for (const reference of dependenciesOf(node.operation)) {
      if (!nodesById.has(reference)) {
        throw new ModelInputError(`Node "${node.id}" reads "${reference}", which isn't in the tree`);
      }
    }
  }
}

// Rule 4: a constant is a number written as text, and a sum or product
// reads at least one node.
function checkOperationFields(nodes: TreeNode[]): void {
  for (const node of nodes) {
    const operation: Operation = node.operation;
    if (operation.kind === "constant") {
      checkConstantText(node.id, operation.value);
    }
    if ((operation.kind === "sum" && operation.terms.length === 0) || (operation.kind === "product" && operation.factors.length === 0)) {
      throw new ModelInputError(`Node "${node.id}" is a ${operation.kind} of nothing`);
    }
  }
}

function checkConstantText(id: NodeId, text: string): void {
  try {
    decimalFromString(text);
  } catch (error: unknown) {
    throw new ModelInputError(`Constant "${id}" isn't a number: "${text}"`);
  }
}

// Rules 3 and 6, with Kahn's algorithm: a node is ready once every node it
// reads is in the order. Ready nodes are taken in the tree's own order, so
// the same tree always gives the same order. Nodes never ready are in a loop.
function orderDependenciesFirst(nodes: TreeNode[]): TreeNode[] {
  const waitingOn: Map<NodeId, number> = new Map();
  const readBy: Map<NodeId, NodeId[]> = new Map();
  for (const node of nodes) {
    readBy.set(node.id, []);
  }
  for (const node of nodes) {
    const distinct: Set<NodeId> = new Set(dependenciesOf(node.operation));
    waitingOn.set(node.id, distinct.size);
    for (const dependency of distinct) {
      readersOf(readBy, dependency).push(node.id);
    }
  }

  const order: TreeNode[] = [];
  const placed: Set<NodeId> = new Set();
  let progress: boolean = true;
  while (progress) {
    progress = false;
    for (const node of nodes) {
      if (placed.has(node.id) || waitingOn.get(node.id) !== 0) {
        continue;
      }
      order.push(node);
      placed.add(node.id);
      progress = true;
      for (const reader of readersOf(readBy, node.id)) {
        waitingOn.set(reader, (waitingOn.get(reader) ?? 0) - 1);
      }
      // Start again from the top, so an earlier node that just became
      // ready goes next (rule 6).
      break;
    }
  }

  if (order.length < nodes.length) {
    throw new ModelInputError(`These nodes depend on each other in a loop: ${unplacedIds(nodes, placed).join(", ")}`);
  }
  return order;
}

function readersOf(readBy: Map<NodeId, NodeId[]>, id: NodeId): NodeId[] {
  const readers: NodeId[] | undefined = readBy.get(id);
  if (readers === undefined) {
    // checkReferences ran first, so every id is known here.
    throw new Error(`No node "${id}"`);
  }
  return readers;
}

function unplacedIds(nodes: TreeNode[], placed: Set<NodeId>): NodeId[] {
  const ids: NodeId[] = [];
  for (const node of nodes) {
    if (!placed.has(node.id)) {
      ids.push(node.id);
    }
  }
  return ids;
}
