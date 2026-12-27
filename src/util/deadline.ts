/** A time limit shared by several steps. What one step uses up is missing for the next ones. */
export class Deadline {
  private readonly endsAt: number;

  constructor(ms: number) {
    this.endsAt = Date.now() + ms;
  }

  /** The result of work, or fallback if time runs out first. work is not stopped. */
  async resultOr<T>(work: Promise<T>, fallback: T): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeUp = new Promise<T>((resolve) => {
      timer = setTimeout(() => resolve(fallback), Math.max(0, this.endsAt - Date.now()));
    });
    try {
      return await Promise.race([work, timeUp]);
    } finally {
      clearTimeout(timer);
    }
  }
}
