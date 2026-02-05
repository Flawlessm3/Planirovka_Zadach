import type { Task } from "@/types";

export type TaskTreeNode = Omit<Task, "children"> & { children: TaskTreeNode[] };

export function buildTaskTree(tasks: Task[]): TaskTreeNode[] {
  const byId = new Map<string, TaskTreeNode>();
  tasks.forEach((t) => byId.set(t.id, { ...t, children: [] }));
  const roots: TaskTreeNode[] = [];
  tasks.forEach((t) => {
    const node = byId.get(t.id)!;
    if (!t.parentId) {
      roots.push(node);
    } else {
      const parent = byId.get(t.parentId);
      if (parent) parent.children.push(node);
      else roots.push(node);
    }
  });
  roots.sort((a, b) => a.order - b.order);
  byId.forEach((n) => n.children.sort((a, b) => a.order - b.order));
  return roots;
}
