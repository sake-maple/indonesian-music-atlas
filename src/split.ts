const START = Buffer.from('<release ');
const END = Buffer.from('</release>');
const NONE: Buffer = Buffer.alloc(0);

/**
 * Cuts the dump into one buffer per <release>, without parsing any XML.
 * Works on bytes, so a record or a multi-byte character may be split
 * across any number of chunks.
 */
export class ReleaseSplitter {
  #carry: Buffer = NONE;
  count = 0;

  push(chunk: Buffer, onRelease: (xml: Buffer) => void): void {
    // An end tag can straddle two chunks, so search again from just before the join.
    let from = Math.max(0, this.#carry.length - END.length + 1);
    const data = this.#carry.length ? Buffer.concat([this.#carry, chunk]) : chunk;
    let start = 0;
    for (let at = data.indexOf(END, from); at !== -1; at = data.indexOf(END, from)) {
      const stop = at + END.length;
      this.count++;
      onRelease(data.subarray(start, stop));
      start = from = stop;
    }
    this.#carry = data.subarray(start);
  }

  /** Call once at the end: a half-read record means the file was cut short. */
  finish(): void {
    if (this.#carry.includes(START)) throw new Error('The dump ends in the middle of a release. Download it again.');
    if (this.count === 0) throw new Error('No releases found. Is this the releases dump, not artists, labels or masters?');
  }
}
