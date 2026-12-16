const MAX_CONCURRENT_LOADS = 2;

export class FontLoadQueue {
  private activeCount = 0;
  private readonly pendingIds: string[] = [];
  private readonly tasksById = new Map<string, () => Promise<void>>();

  enqueue(fontId: string, task: () => Promise<void>) {
    if (this.tasksById.has(fontId)) {
      const existingIndex = this.pendingIds.indexOf(fontId);
      if (existingIndex >= 0) {
        this.pendingIds.splice(existingIndex, 1);
        this.pendingIds.push(fontId);
      }
      return;
    }

    this.tasksById.set(fontId, task);
    this.pendingIds.push(fontId);
    this.drain();
  }

  clear() {
    this.pendingIds.length = 0;
    this.tasksById.clear();
  }

  private drain() {
    while (
      this.activeCount < MAX_CONCURRENT_LOADS &&
      this.pendingIds.length > 0
    ) {
      const nextId = this.pendingIds.pop();
      if (!nextId) {
        break;
      }

      const task = this.tasksById.get(nextId);
      this.tasksById.delete(nextId);
      if (!task) {
        continue;
      }

      this.activeCount += 1;
      void task().finally(() => {
        this.activeCount -= 1;
        this.drain();
      });
    }
  }
}
