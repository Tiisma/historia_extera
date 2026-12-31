// Reads a world written compact, `*.hxw`: the export's JSON column by column instead of row by
// row. The engine writes it (`CompactWorldWriter.cs`) and `docs/reference/export.md` lays it out.
//
// What comes out is what `JSON.parse` would have made of the same export, with one difference
// nobody can see: rows that name the same town or use the same word share one string, where
// parsing gives each its own. That is where the memory goes down.
//
// Plain JavaScript, because the development server reads the front of a file with it too.

/** Three letters and the version of the layout. */
const MAGIC = [0x48, 0x58, 0x57, 0x01];

const Kind = { Empty: 0, Same: 1, Whole: 2, Decimal: 3, Id: 4, Word: 5, Literal: 6, List: 7, Object: 8, Mixed: 9, Bytes: 10 };
const Run = { Plain: 0, Steps: 1, Beside: 2 };

const MOST_PLACES = 9;

/** How long the page may be held before it gets a turn. */
const HOLD_MS = 40;

/** A compact file that cannot be read, with how far into its inflated bytes the reader was. */
export class CompactWorldError extends Error {
  /**
   * @param {string} message
   * @param {number} offset
   */
  constructor(message, offset) {
    super(message);
    this.name = 'CompactWorldError';
    this.offset = offset;
  }
}

/** How many bytes `isCompactWorld` needs to see. */
export const COMPACT_MAGIC_LENGTH = 3;

/**
 * Whether a file's inflated bytes open as a compact world, of any version.
 *
 * @param {Uint8Array} head
 */
export function isCompactWorld(head) {
  return head.length >= COMPACT_MAGIC_LENGTH && head[0] === MAGIC[0] && head[1] === MAGIC[1] && head[2] === MAGIC[2];
}

/**
 * @typedef {object} CompactReadOptions
 * @property {ReadonlySet<string>} [skip] Sections passed over without being read.
 * @property {(documentBytes: number, columnBytes: number) => void} [onLength] Called first, with
 *   how long the export is as JSON and how many bytes there are to read. Throwing gives the file up.
 * @property {Readonly<Record<string, readonly string[]>>} [later] By section, the lists of its rows
 *   left as they are written until one is asked for: see `unread`.
 * @property {(key: string, value: unknown) => boolean | void} [onSection] Called after each
 *   section. Throwing gives the file up; answering `false` stops there and keeps what was read.
 * @property {(bytesRead: number, section: string) => void} [onProgress]
 */

/**
 * Reads a whole file from its inflated bytes.
 *
 * @param {() => Promise<Uint8Array | undefined>} next The next bytes, or nothing at the end.
 * @param {CompactReadOptions} [options]
 * @returns {Promise<Record<string, unknown>>}
 */
export async function readCompactWorld(next, options = {}) {
  const source = new Source(next);
  const magic = await source.take(MAGIC.length);
  if (!isCompactWorld(magic)) throw new CompactWorldError('it does not open as a compact world', 0);
  if (magic[3] !== MAGIC[3]) {
    throw new CompactWorldError(`it is a compact world of version ${magic[3]}, and only version ${MAGIC[3]} is known here`, 3);
  }

  const documentBytes = await source.number();
  const count = await source.number();
  /** @type {{ name: string, length: number }[]} */
  const sections = [];
  let columnBytes = 0;
  for (let i = 0; i < count; i++) {
    const name = new TextDecoder().decode(await source.take(await source.number()));
    const length = await source.number();
    sections.push({ name, length });
    columnBytes += length;
  }
  options.onLength?.(documentBytes, columnBytes);

  /** @type {Record<string, unknown>} */
  const root = {};
  const ids = new Map();
  let before = source.read;
  for (const { name, length } of sections) {
    const body = await source.take(length, () => options.onProgress?.(source.read, name));
    if (options.skip?.has(name)) {
      before = source.read;
      continue;
    }

    const reading = new Section(body, before, ids, documentBytes, options.later?.[name]).column(1, null);
    let step = reading.next();
    while (!step.done) {
      await new Promise((resolve) => setTimeout(resolve));
      heldSince = performance.now();
      step = reading.next();
    }
    const value = step.value[0];
    before = source.read;
    // Not an assignment: a section called `__proto__` is a section, as it is to JSON.parse.
    Object.defineProperty(root, name, { value, enumerable: true, writable: true, configurable: true });
    if (options.onSection?.(name, value) === false) break;
  }
  return root;
}

/** The inflated file, taken in pieces of whatever length is asked for. */
class Source {
  /** @param {() => Promise<Uint8Array | undefined>} next */
  constructor(next) {
    this.next = next;
    this.chunk = new Uint8Array(0);
    this.at = 0;
    this.read = 0;
  }

  /**
   * @param {number} count
   * @param {() => void} [onChunk]
   */
  async take(count, onChunk) {
    // Gathered, not set aside whole: a damaged length must not reserve a gigabyte.
    /** @type {Uint8Array[]} */
    const parts = [];
    let have = 0;
    while (have < count) {
      if (this.at === this.chunk.length) {
        const chunk = await this.next();
        if (!chunk) throw new CompactWorldError('it ends before it should', this.read);
        this.chunk = chunk;
        this.at = 0;
        continue;
      }
      const part = this.chunk.subarray(this.at, this.at + count - have);
      parts.push(part);
      have += part.length;
      this.at += part.length;
      this.read += part.length;
      onChunk?.();
    }
    if (parts.length === 1) return parts[0];
    const whole = new Uint8Array(count);
    let at = 0;
    for (const part of parts) {
      whole.set(part, at);
      at += part.length;
    }
    return whole;
  }

  async number() {
    let value = 0;
    for (let unit = 1; unit <= 2 ** 49; unit *= 128) {
      const byte = (await this.take(1))[0];
      value += (byte & 127) * unit;
      if (byte < 128) return value;
    }
    throw new CompactWorldError('it holds a number too large to be one', this.read);
  }
}

/** The page gets a turn every so often, however long the section: the reading stops there. */
let heldSince = 0;
const heldLong = () => performance.now() - heldSince >= HOLD_MS;

/**
 * Lists of the rows of a section still as they are written, by the first of the rows and the field.
 *
 * @type {WeakMap<object, Map<string, ((list: any[]) => void)[]>>}
 */
const waiting = new WeakMap();

/**
 * The fields of these rows nobody has asked for yet. Asking one row for one reads it for them all.
 *
 * @param {readonly object[]} rows
 * @returns {string[]}
 */
export function unread(rows) {
  return [...(waiting.get(rows[0])?.keys() ?? [])];
}

/**
 * Has every list of an unread field go through `follow` when it is read, before anyone sees it.
 *
 * @param {readonly object[]} rows
 * @param {string} field
 * @param {(list: any[]) => void} follow
 */
export function onceRead(rows, field, follow) {
  waiting.get(rows[0])?.get(field)?.push(follow);
}

/**
 * Gives these rows a field that is read when it is first asked for.
 *
 * To whoever uses a row it is a field like another: it is listed, copied and written out as one.
 *
 * @param {Record<string, any>[]} rows Every row of the section.
 * @param {Record<string, any>[]} having The rows that have the field.
 * @param {string} field
 * @param {() => any[]} read
 */
function leave(rows, having, field, read) {
  let fields = waiting.get(rows[0]);
  if (!fields) waiting.set(rows[0], (fields = new Map()));
  /** @type {((list: any[]) => void)[]} */
  const follows = [];
  fields.set(field, follows);
  /** @param {Record<string, any>} row @param {unknown} value */
  const put = (row, value) => Object.defineProperty(row, field, { value, enumerable: true, writable: true, configurable: true });
  const settled = new WeakSet();
  const later = {
    enumerable: true,
    configurable: true,
    /** @this {Record<string, any>} */
    get() {
      const lists = read();
      fields.delete(field);
      for (const list of lists) for (const follow of follows) follow(list);
      for (let i = 0; i < having.length; i++) if (!settled.has(having[i])) put(having[i], lists[i]);
      return this[field];
    },
    /** @this {Record<string, any>} @param {unknown} value */
    set(value) {
      settled.add(this);
      put(this, value);
    },
  };
  for (const row of having) Object.defineProperty(row, field, later);
}

class Section {
  /**
   * @param {Uint8Array} bytes
   * @param {number} offset Where the section starts in the inflated file.
   * @param {Map<string, string[]>} ids Every id met so far in the file, by its letters and number.
   * @param {number} most No column can have more rows than the document has bytes.
   * @param {readonly string[]} [later] Lists of the section's own rows to leave as written.
   */
  constructor(bytes, offset, ids, most, later) {
    this.bytes = bytes;
    this.offset = offset;
    this.ids = ids;
    this.most = most;
    this.later = later;
    this.at = 0;
    this.decoder = new TextDecoder();
  }

  damaged() {
    return new CompactWorldError('it is damaged', this.offset + this.at);
  }

  byte() {
    if (this.at >= this.bytes.length) throw this.damaged();
    return this.bytes[this.at++];
  }

  number() {
    const first = this.byte();
    if (first < 128) return first;
    let value = first - 128;
    for (let unit = 128; unit <= 2 ** 49; unit *= 128) {
      const byte = this.byte();
      if (byte < 128) return value + byte * unit;
      value += (byte - 128) * unit;
    }
    throw this.damaged();
  }

  /** A count of things that each take at least a byte of what is left. */
  few() {
    const count = this.number();
    if (count > this.bytes.length - this.at) throw this.damaged();
    return count;
  }

  text() {
    const length = this.few();
    const text = this.decoder.decode(this.bytes.subarray(this.at, this.at + length));
    this.at += length;
    return text;
  }

  /**
   * @param {number} count
   * @param {number[][] | null} beside
   * @returns {number[]}
   */
  numbers(count, beside) {
    const run = this.byte();
    if (run > Run.Beside || count > this.bytes.length - this.at) throw this.damaged();
    const other = run === Run.Beside ? beside?.[this.number()] : undefined;
    if (run === Run.Beside && other?.length !== count) throw this.damaged();

    const values = new Array(count);
    let last = 0;
    for (let i = 0; i < count; i++) {
      const folded = this.number();
      let value = folded % 2 === 1 ? -(folded + 1) / 2 : folded / 2;
      if (run === Run.Steps) last = value += last;
      else if (other) value += other[i];
      values[i] = value;
    }
    return values;
  }

  /**
   * Numbers that are places in a list of so many things.
   *
   * @param {number} count
   * @param {number} things
   */
  places(count, things) {
    const places = this.numbers(count, null);
    for (const place of places) if (place < 0 || place >= things) throw this.damaged();
    return places;
  }

  words() {
    const lengths = new Array(this.few());
    for (let i = 0; i < lengths.length; i++) lengths[i] = this.number();
    const text = this.text();
    let at = 0;
    const words = lengths.map((length) => text.slice(at, (at += length)));
    if (at !== text.length) throw this.damaged();
    return words;
  }

  /** Bytes written as their difference from those so many places before, as the base64 they were. */
  base64() {
    const length = this.few();
    const stride = this.number();
    if (length > this.bytes.length - this.at) throw this.damaged();
    const bytes = this.bytes.slice(this.at, this.at + length);
    this.at += length;
    if (stride > 0) for (let i = stride; i < length; i++) bytes[i] += bytes[i - stride];

    // A multiple of three at a time, so the pieces join as if made at once.
    let text = '';
    for (let i = 0; i < length; i += 24_576) text += btoa(String.fromCharCode(...bytes.subarray(i, i + 24_576)));
    return text;
  }

  /**
   * @param {string} text
   * @returns {unknown}
   */
  json(text) {
    try {
      return JSON.parse(text);
    } catch {
      throw this.damaged();
    }
  }

  /**
   * The next column, as the value on each of its rows.
   *
   * @param {number} count
   * @param {number[][] | null} beside The whole numbers of the columns before this one in the same
   *   object, which it may be written as a difference from, and joins.
   * @returns {Generator<void, any[], void>}
   */
  *column(count, beside) {
    if (count > this.most) throw this.damaged();
    const kind = this.byte();
    switch (kind) {
      case Kind.Empty:
        if (count !== 0) throw this.damaged();
        return [];

      case Kind.Same:
        return new Array(count).fill(this.json(this.text()));

      case Kind.Whole: {
        const values = this.numbers(count, beside);
        beside?.push(values);
        return values;
      }

      case Kind.Decimal: {
        const places = this.byte();
        if (places === 0 || places > MOST_PLACES) throw this.damaged();
        // Both sides are exact, so the division gives the very number the decimal text stands for.
        const unit = 10 ** places;
        const values = this.numbers(count, null);
        for (let i = 0; i < count; i++) values[i] /= unit;
        return values;
      }

      case Kind.Id:
        return this.idColumn(count, beside);

      case Kind.Word: {
        const words = this.words();
        return pick(words, this.places(count, words.length));
      }

      case Kind.Literal: {
        const values = this.words().map((text) => this.json(text));
        return pick(values, this.places(count, values.length));
      }

      case Kind.List: {
        const lengths = this.numbers(count, null);
        let total = 0;
        for (const length of lengths) {
          if (length < 0) throw this.damaged();
          total += length;
        }
        const items = yield* this.column(total, null);
        if (heldLong()) yield;
        let at = 0;
        /** @type {any[]} */
        const lists = lengths;
        for (let i = 0; i < count; i++) lists[i] = items.slice(at, (at += lengths[i]));
        return lists;
      }

      case Kind.Object:
        return yield* this.objectColumn(count);

      case Kind.Bytes: {
        const texts = [];
        for (let i = 0; i < count; i++) texts.push(this.base64());
        return texts;
      }

      case Kind.Mixed: {
        const kinds = this.few();
        const rows = this.places(count, kinds);
        const having = tally(rows, kinds);
        const columns = [];
        for (let i = 0; i < kinds; i++) columns.push(yield* this.column(having[i], null));
        const at = new Array(kinds).fill(0);
        return rows.map((column) => columns[column][at[column]++]);
      }

      default:
        throw this.damaged();
    }
  }

  /**
   * @param {number} count
   * @param {number[][] | null} beside
   */
  idColumn(count, beside) {
    const kinds = this.few();
    const letters = this.text();
    if (kinds === 0 || letters.length !== 3 * kinds) throw this.damaged();
    /** @type {{ prefix: string, known: string[] }[]} */
    const of = [];
    for (let i = 0; i < kinds; i++) {
      const prefix = letters.slice(3 * i, 3 * i + 3) + ':';
      let known = this.ids.get(prefix);
      if (!known) this.ids.set(prefix, (known = []));
      of.push({ prefix, known });
    }

    const rows = kinds > 1 ? this.places(count, kinds) : null;
    const numbers = this.numbers(count, beside);
    beside?.push(numbers);
    const values = new Array(count);
    for (let i = 0; i < count; i++) {
      const { prefix, known } = of[rows ? rows[i] : 0];
      const number = numbers[i];
      values[i] = known[number] ??= prefix + number;
    }
    return values;
  }

  /**
   * @param {number} count
   * @returns {Generator<void, Record<string, any>[], void>}
   */
  *objectColumn(count) {
    // Only of the section's own rows, which are the first objects met.
    const later = this.later;
    this.later = undefined;
    const names = new Array(this.few());
    for (let i = 0; i < names.length; i++) names[i] = this.text();

    /** @type {number[][]} */
    const shapes = new Array(this.few());
    if (shapes.length === 0) throw this.damaged();
    for (let i = 0; i < shapes.length; i++) {
      const fields = new Array(this.few());
      for (let j = 0; j < fields.length; j++) {
        fields[j] = this.number();
        if (fields[j] >= names.length) throw this.damaged();
      }
      shapes[i] = fields;
    }

    const rows = shapes.length > 1 ? this.places(count, shapes.length) : null;
    const uses = rows ? tally(rows, shapes.length) : [count];
    const having = new Array(names.length).fill(0);
    shapes.forEach((fields, shape) => {
      for (const field of fields) having[field] += uses[shape];
    });

    // One finished object of each shape to copy, so every row has its fields from the start and
    // the engine under the page lays them all out alike.
    const blanks = shapes.map((fields) => JSON.parse(`{${fields.map((field) => `${JSON.stringify(names[field])}:0`).join(',')}}`));
    // The fields have held a number and then nothing, so the engine under the page expects any
    // value in them, and does not lay every row out again at the first one of another kind.
    for (const blank of blanks) for (const name in blank) blank[name] = null;
    const objects = new Array(count);
    for (let i = 0; i < count; i++) objects[i] = { ...blanks[rows ? rows[i] : 0] };

    // Each column is put in its place and forgotten before the next is read, so the values never
    // wait in their columns all at once.
    /** @type {number[][]} */
    const beside = [];
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      const has = shapes.map((fields) => fields.includes(i));
      if (count > 0 && later?.includes(name) && this.bytes[this.at] === Kind.List) {
        const start = this.at;
        this.pass(having[i]);
        const { ids, most } = this;
        const offset = this.offset + start;
        const written = this.bytes.slice(start, this.at);
        const those = rows ? objects.filter((_, row) => has[rows[row]]) : objects;
        leave(objects, those, name, () => finished(new Section(written, offset, ids, most).column(those.length, null)));
        continue;
      }
      const values = yield* this.column(having[i], beside);
      if (rows) {
        for (let row = 0, at = 0; row < count; row++) if (has[rows[row]]) objects[row][name] = values[at++];
      } else if (has[0]) {
        for (let row = 0; row < count; row++) objects[row][name] = values[row];
      }
      if (heldLong()) yield;
    }
    return objects;
  }

  /**
   * Goes past so many numbers without reading them.
   *
   * @param {number} count
   */
  passNumbers(count) {
    if (this.byte() === Run.Beside) this.number();
    const { bytes } = this;
    let { at } = this;
    for (let i = 0; i < count; i++) while (bytes[at++] >= 128);
    if (at > bytes.length) throw this.damaged();
    this.at = at;
  }

  passText() {
    const length = this.few();
    this.at += length;
  }

  /**
   * Goes past the next column, reading only what says where it ends.
   *
   * @param {number} count
   */
  pass(count) {
    if (count > this.most) throw this.damaged();
    switch (this.byte()) {
      case Kind.Empty:
        return;
      case Kind.Same:
        return this.passText();
      case Kind.Whole:
        return this.passNumbers(count);
      case Kind.Decimal:
        this.byte();
        return this.passNumbers(count);
      case Kind.Id: {
        const kinds = this.few();
        this.passText();
        if (kinds > 1) this.passNumbers(count);
        return this.passNumbers(count);
      }
      case Kind.Word:
      case Kind.Literal:
        for (let words = this.few(); words > 0; words--) this.number();
        this.passText();
        return this.passNumbers(count);
      case Kind.List: {
        let total = 0;
        for (const length of this.numbers(count, null)) total += length;
        return this.pass(total);
      }
      case Kind.Object: {
        const having = new Array(this.few()).fill(0);
        for (let i = 0; i < having.length; i++) this.passText();
        const shapes = new Array(this.few());
        for (let i = 0; i < shapes.length; i++) {
          shapes[i] = new Array(this.few());
          for (let j = 0; j < shapes[i].length; j++) shapes[i][j] = this.number();
        }
        const uses = shapes.length > 1 ? tally(this.places(count, shapes.length), shapes.length) : [count];
        shapes.forEach((fields, shape) => {
          for (const field of fields) having[field] += uses[shape];
        });
        for (const rows of having) this.pass(rows);
        return;
      }
      case Kind.Bytes:
        for (let i = 0; i < count; i++) {
          const length = this.few();
          this.number();
          this.at += length;
        }
        return;
      case Kind.Mixed: {
        const kinds = this.few();
        for (const rows of tally(this.places(count, kinds), kinds)) this.pass(rows);
        return;
      }
      default:
        throw this.damaged();
    }
  }
}

/**
 * What a reading comes to, without giving the page a turn on the way.
 *
 * @template T
 * @param {Generator<void, T, void>} reading
 * @returns {T}
 */
function finished(reading) {
  let step = reading.next();
  while (!step.done) step = reading.next();
  return step.value;
}

/**
 * @template T
 * @param {T[]} values
 * @param {number[]} places Turned into the values themselves; it is not needed again.
 * @returns {T[]}
 */
function pick(values, places) {
  /** @type {any[]} */
  const picked = places;
  for (let i = 0; i < picked.length; i++) picked[i] = values[places[i]];
  return picked;
}

/**
 * @param {number[]} places
 * @param {number} things
 */
function tally(places, things) {
  const counts = new Array(things).fill(0);
  for (const place of places) counts[place]++;
  return counts;
}
