import { type Folded, fold } from "./fold.ts";

export type Language = "el" | "en";
export type Text = Readonly<Record<Language, string>>;

export interface Dish {
  readonly name: Text;
  readonly description: Text;
}

/** A part of a text, from the first position to the one after the last */
export type Range = readonly [start: number, end: number];

export interface Hit<D extends Dish> {
  readonly dish: D;
  /** Which parts to mark in the language that the visitor reads */
  readonly marks: Readonly<Record<Field, readonly Range[]>>;
}

type Field = "name" | "description";

interface Entry<D> {
  readonly dish: D;
  readonly texts: Readonly<Record<Field, Readonly<Record<Language, Folded>>>>;
}

const LANGUAGES: readonly Language[] = ["el", "en"];
const FIELDS: readonly Field[] = ["name", "description"];

/**
 * Searches a menu in both languages at once. A guest who reads the English page can type "φέτα",
 * and one who reads the Greek page can type "lemon".
 */
export class MenuSearch<D extends Dish> {
  readonly #entries: readonly Entry<D>[];

  constructor(dishes: readonly D[]) {
    const both = ({ el, en }: Text) => ({ el: fold(el), en: fold(en) });
    this.#entries = dishes.map((dish) => ({
      dish,
      texts: { name: both(dish.name), description: both(dish.description) },
    }));
  }

  /** The dishes that contain every word. Those with a match in the name come first, otherwise the menu decides. */
  find(query: string, language: Language): Hit<D>[] {
    const words = fold(query).letters.match(/[\p{L}\p{N}]+/gu) ?? [];
    if (words.length === 0) return [];

    const inName: Hit<D>[] = [];
    const elsewhere: Hit<D>[] = [];
    for (const { dish, texts } of this.#entries) {
      const contains = (word: string, fields: readonly Field[]) =>
        fields.some((field) => LANGUAGES.some((l) => beginningsOf(word, texts[field][l].letters).length > 0));

      if (!words.every((word) => contains(word, FIELDS))) continue;
      const name = marks(words, texts.name[language]);
      const description = marks(words, texts.description[language]);
      const list = words.some((word) => contains(word, ["name"])) ? inName : elsewhere;
      list.push({ dish, marks: { name, description } });
    }
    return [...inName, ...elsewhere];
  }
}

/** All places where a word of the text begins with the letters. "ham" finds "ham", not "champagne". */
function beginningsOf(letters: string, text: string): number[] {
  const places: number[] = [];
  for (let i = text.indexOf(letters); i !== -1; i = text.indexOf(letters, i + 1)) {
    if (i === 0 || !/[\p{L}\p{N}]/u.test(text.charAt(i - 1))) places.push(i);
  }
  return places;
}

/** The matches in the original text, in order and without overlaps */
function marks(words: readonly string[], { letters, origin }: Folded): Range[] {
  const found = words
    .flatMap((word) => beginningsOf(word, letters).map((start) => [start, start + word.length] as const))
    .sort(([a, endA], [b, endB]) => a - b || endB - endA);

  const ranges: Range[] = [];
  let last = -1;
  for (const [start, end] of found) {
    if (start < last) continue;
    ranges.push([origin[start] ?? 0, origin[end] ?? 0]);
    last = end;
  }
  return ranges;
}

/** Splits a text into marked and unmarked pieces, so that the page needs no HTML in its data. */
export function pieces(text: string, ranges: readonly Range[]): { text: string; marked: boolean }[] {
  const result: { text: string; marked: boolean }[] = [];
  let position = 0;
  for (const [start, end] of ranges) {
    result.push({ text: text.slice(position, start), marked: false });
    result.push({ text: text.slice(start, end), marked: true });
    position = end;
  }
  result.push({ text: text.slice(position), marked: false });
  return result.filter((piece) => piece.text !== "");
}
