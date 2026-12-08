/** One bounded delivery opportunity, not a retry scheduler. Cancellation also
 * releases the waiter when a transport/auth promise ignores AbortSignal. Late
 * results remain observed but cannot perform an ACK through that waiter. */
export class LocationHistoryDeliveryDeadline {
  private readonly controller = new AbortController();
  private readonly timer: ReturnType<typeof setTimeout>;
  private readonly abortFromParent = () => this.abort();
  readonly signal = this.controller.signal;

  constructor(maximumElapsedMs: number, private readonly parent?: AbortSignal) {
    this.timer = setTimeout(() => this.abort(), maximumElapsedMs);
    parent?.addEventListener("abort", this.abortFromParent, { once: true });
    if (parent?.aborted) this.abort();
  }

  abort(): void { this.controller.abort(); }

  wait<T>(pending: PromiseLike<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const aborted = () => {
        this.signal.removeEventListener("abort", aborted);
        const error = new Error("Location history delivery opportunity ended");
        error.name = "AbortError";
        reject(error);
      };
      this.signal.addEventListener("abort", aborted, { once: true });
      Promise.resolve(pending).then(resolve, reject).finally(() => this.signal.removeEventListener("abort", aborted));
      if (this.signal.aborted) aborted();
    });
  }

  dispose(): void {
    clearTimeout(this.timer);
    this.parent?.removeEventListener("abort", this.abortFromParent);
  }
}
