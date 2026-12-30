/** A text without accents and capitals, which still knows where each letter came from. */
export interface Folded {
  readonly letters: string;
  /** For each letter its position in the original text, and at the end the length of the original text */
  readonly origin: readonly number[];
}

/**
 * Prepares a text for a comparison in which "ΜΟΥΣΑΚΆΣ", "μουσακας" and "μουσακάς" are equal.
 *
 * Folding can change the length of a text. "ΐ" becomes one letter, but it may have been written with
 * three characters. A match is found in the folded text and marked in the original one.
 */
export function fold(text: string): Folded {
  let letters = "";
  const origin: number[] = [];
  let position = 0;

  for (const character of text) {
    const folded = character.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("ς", "σ");
    for (let i = 0; i < folded.length; i++) origin.push(position);
    letters += folded;
    position += character.length;
  }

  return { letters, origin: [...origin, position] };
}
