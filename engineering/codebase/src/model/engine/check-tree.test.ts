import { describe, expect, it } from "vitest";
import { ModelInputError } from "../checks.ts";
import { checkTree } from "./check-tree.ts";
import type { CheckedTree } from "./check-tree.ts";
import type { DriverTree, NodeId, Operation, TreeNode } from "./tree.ts";

// Builds a node with the fields these tests don't care about filled in.
function node(id: NodeId, operation: Operation): TreeNode {
  return { id: id, unit: "count", bound: "none", operation: operation };
}

function tree(nodes: TreeNode[]): DriverTree {
  return { name: "test", nodes: nodes };
}

function orderOf(checked: CheckedTree): NodeId[] {
  return checked.order.map((item: TreeNode): NodeId => item.id);
}

describe("checkTree: the order to compute in", (): void => {
  it("keeps a tree that is already in order", (): void => {
    const checked: CheckedTree = checkTree(tree([
      node("a", { kind: "input" }),
      node("b", { kind: "constant", value: "2" }),
      node("c", { kind: "product", factors: ["a", "b"] }),
    ]));

    expect(orderOf(checked)).toEqual(["a", "b", "c"]);
  });

  it("puts dependencies first, whatever order the tree lists them in", (): void => {
    const checked: CheckedTree = checkTree(tree([
      node("c", { kind: "product", factors: ["a", "b"] }),
      node("a", { kind: "input" }),
      node("b", { kind: "constant", value: "2" }),
    ]));

    expect(orderOf(checked)).toEqual(["a", "b", "c"]);
  });

  it("waits for a repeated node once, not twice", (): void => {
    const checked: CheckedTree = checkTree(tree([
      node("s", { kind: "sum", terms: ["a", "a"] }),
      node("a", { kind: "input" }),
    ]));

    expect(orderOf(checked)).toEqual(["a", "s"]);
  });

  it("gives the same order every time", (): void => {
    const nodes: TreeNode[] = [
      node("total", { kind: "sum", terms: ["x", "y"] }),
      node("y", { kind: "input" }),
      node("x", { kind: "input" }),
    ];

    expect(orderOf(checkTree(tree(nodes)))).toEqual(["y", "x", "total"]);
    expect(orderOf(checkTree(tree(nodes)))).toEqual(["y", "x", "total"]);
  });

  it("follows a chain several levels deep", (): void => {
    const checked: CheckedTree = checkTree(tree([
      node("netImpact", { kind: "difference", from: "revenue", subtract: "costs" }),
      node("revenue", { kind: "product", factors: ["customers", "price"] }),
      node("costs", { kind: "input" }),
      node("customers", { kind: "input" }),
      node("price", { kind: "input" }),
    ]));

    expect(orderOf(checked)).toEqual(["costs", "customers", "price", "revenue", "netImpact"]);
  });
});

describe("checkTree: broken trees", (): void => {
  it("refuses a tree with no nodes", (): void => {
    expect((): CheckedTree => checkTree(tree([]))).toThrow(ModelInputError);
  });

  it("refuses two nodes with the same id", (): void => {
    expect((): CheckedTree => checkTree(tree([
      node("a", { kind: "input" }),
      node("a", { kind: "input" }),
    ]))).toThrow('Node "a" appears more than once');
  });

  it("refuses a reference to a node that isn't there, naming both", (): void => {
    expect((): CheckedTree => checkTree(tree([
      node("a", { kind: "input" }),
      node("netRevenue", { kind: "difference", from: "a", subtract: "grossRevenu" }),
    ]))).toThrow('Node "netRevenue" reads "grossRevenu", which isn\'t in the tree');
  });

  it("refuses two nodes that read each other", (): void => {
    expect((): CheckedTree => checkTree(tree([
      node("a", { kind: "sum", terms: ["b"] }),
      node("b", { kind: "sum", terms: ["a"] }),
      node("c", { kind: "input" }),
    ]))).toThrow("These nodes depend on each other in a loop: a, b");
  });

  it("refuses a node that reads itself", (): void => {
    expect((): CheckedTree => checkTree(tree([
      node("a", { kind: "cumulative", of: "a" }),
    ]))).toThrow("loop: a");
  });

  it("refuses a constant that isn't a number", (): void => {
    expect((): CheckedTree => checkTree(tree([
      node("rate", { kind: "constant", value: "1,5" }),
    ]))).toThrow('Constant "rate" isn\'t a number: "1,5"');
  });

  it("refuses a sum of nothing", (): void => {
    expect((): CheckedTree => checkTree(tree([
      node("total", { kind: "sum", terms: [] }),
    ]))).toThrow('Node "total" is a sum of nothing');
  });

  it("throws errors the app shows to the person", (): void => {
    expect((): CheckedTree => checkTree(tree([
      node("a", { kind: "sum", terms: ["missing"] }),
    ]))).toThrow(ModelInputError);
  });
});
