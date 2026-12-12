import type { Editor } from "../editor";

export type StateNodeClass = {
  children?: () => StateNodeClass[];
  id: string;
  initial?: string;
  new (editor: Editor, parent: StateNode | null): StateNode;
};

export type StateNodeEvent =
  | "onCancel"
  | "onKeyDown"
  | "onPointerDown"
  | "onPointerMove"
  | "onPointerUp";

type Handler = (info: unknown) => void;

export class StateNode {
  static children?: () => StateNodeClass[];
  static id: string;
  static initial?: string;

  readonly children: Map<string, StateNode> | null;
  current: StateNode | null = null;
  readonly editor: Editor;
  readonly id: string;
  readonly parent: StateNode | null;

  constructor(editor: Editor, parent: StateNode | null = null) {
    const type = this.constructor as StateNodeClass;

    this.editor = editor;
    this.parent = parent;
    this.id = type.id;
    this.children = type.children
      ? new Map(
          type.children().map((Child) => [Child.id, new Child(editor, this)])
        )
      : null;
    this.current = type.initial
      ? (this.children?.get(type.initial) ?? null)
      : null;
  }

  getPath(): string {
    const childPath = this.current?.getPath();

    return [this.current?.id, childPath].filter(Boolean).join(".");
  }

  transition(path: string, info: unknown = {}) {
    const [id, ...rest] = path.split(".");
    const next = this.children?.get(id);

    if (!next) {
      throw new Error(`${this.id} has no child state "${id}"`);
    }

    const from = this.current?.id ?? null;

    this.current?.exit(info, id);
    this.current = next;
    next.enter(info, from);

    if (rest.length > 0) {
      next.transition(rest.join("."), info);
    }
  }

  enter(info: unknown, from: string | null) {
    const initial = (this.constructor as StateNodeClass).initial;

    this.onEnter?.(info, from);

    if (initial && this.children) {
      this.current = this.children.get(initial) ?? null;
      this.current?.enter(info, from);
    }
  }

  exit(info: unknown, to: string) {
    this.current?.exit(info, to);
    this.onExit?.(info, to);
  }

  handleEvent(name: StateNodeEvent, info: unknown = {}) {
    const child = this.current;
    const handler = (this as unknown as Record<string, Handler | undefined>)[
      name
    ];

    handler?.call(this, info);

    if (child && child === this.current) {
      child.handleEvent(name, info);
    }
  }

  onEnter?(info: unknown, from: string | null): void;
  onExit?(info: unknown, to: string): void;
}
