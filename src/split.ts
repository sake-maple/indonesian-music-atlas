const NONE: Buffer = Buffer.alloc(0);

/**
 * Cuts a dump into one buffer per record, without parsing any XML.
 * Works on bytes, so a record or a multi-byte character may be split
 * across any number of chunks.
 */
export class RecordSplitter {
  #carry: Buffer = NONE;
  #kind: 'release' | 'artist';
  #start: Buffer;
  #end: Buffer;
  count = 0;

  constructor(kind: 'release' | 'artist') {
    this.#kind = kind;
    this.#start = Buffer.from(kind === 'release' ? '<release ' : '<artist>');
    this.#end = Buffer.from(`</${kind}>`);
  }

  push(chunk: Buffer, onRecord: (xml: Buffer) => void): void {
    // An end tag can straddle two chunks, so search again from just before the join.
    let from = Math.max(0, this.#carry.length - this.#end.length + 1);
    const data = this.#carry.length ? Buffer.concat([this.#carry, chunk]) : chunk;
    let start = 0;
    for (let at = data.indexOf(this.#end, from); at !== -1; at = data.indexOf(this.#end, from)) {
      const stop = at + this.#end.length;
      this.count++;
      onRecord(data.subarray(start, stop));
      start = from = stop;
    }
    this.#carry = data.subarray(start);
  }

  /** Call once at the end: a half-read record means the file was cut short. */
  finish(): void {
    if (this.#carry.includes(this.#start))
      throw new Error(`The dump ends in the middle of a ${this.#kind}. Download it again.`);
    if (this.count === 0) throw new Error(`No ${this.#kind}s found. Is this the ${this.#kind}s dump?`);
  }
}
