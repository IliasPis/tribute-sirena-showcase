import assert from "node:assert/strict";
import { test } from "node:test";
import { fold } from "../src/menu/fold.ts";
import { type Dish, type Language, MenuSearch, pieces } from "../src/menu/search.ts";

const dish = (elName: string, enName: string, el: string, en: string): Dish => ({
  name: { el: elName, en: enName },
  description: { el, en },
});

const menu = [
  dish("Χωριάτικη σαλάτα", "Greek salad", "Ντομάτα, αγγούρι, φέτα", "Tomato, cucumber, feta"),
  dish("Μουσακάς", "Moussaka", "Μελιτζάνα, κιμάς, μπεσαμέλ", "Aubergine, minced meat, béchamel"),
  dish("Φέτα στον φούρνο", "Baked feta", "Μέλι, σουσάμι", "Honey, sesame"),
  dish("Τάρτα λεμόνι", "Lemon tart", "Μαρέγκα", "Meringue"),
];
const search = new MenuSearch(menu);
const names = (query: string, language: Language = "en") =>
  search.find(query, language).map((hit) => hit.dish.name.en);

/** Shows the marked parts in square brackets. */
const marked = (query: string, language: Language) =>
  search.find(query, language).flatMap(({ dish, marks }) =>
    (["name", "description"] as const).map((field) =>
      pieces(dish[field][language], marks[field])
        .map((piece) => (piece.marked ? `[${piece.text}]` : piece.text))
        .join(""),
    ),
  );

test("accents, capitals and the final sigma make no difference", () => {
  for (const query of ["μουσακάς", "ΜΟΥΣΑΚΑΣ", "μουσακασ", "μουσ"])
    assert.deepEqual(names(query), ["Moussaka"]);
  assert.deepEqual(names("bechamel"), ["Moussaka"]);
});

test("both languages are searched on every page", () => {
  assert.deepEqual(names("λεμόνι", "en"), ["Lemon tart"]);
  assert.deepEqual(names("lemon", "el"), ["Lemon tart"]);
  assert.deepEqual(marked("lemon", "el"), ["Τάρτα λεμόνι", "Μαρέγκα"]);
});

test("a match in the name comes before a match in the description", () => {
  assert.deepEqual(names("feta"), ["Baked feta", "Greek salad"]);
});

test("every word has to match, and only from its beginning", () => {
  assert.deepEqual(names("feta honey"), ["Baked feta"]);
  assert.deepEqual(names("feta lemon"), []);
  assert.deepEqual(names("eta"), []);
});

test("matches are marked in the original text", () => {
  assert.deepEqual(marked("φετα μελι", "el"), ["[Φέτα] στον φούρνο", "[Μέλι], σουσάμι"]);
  assert.deepEqual(marked("m mince", "en"), ["[M]oussaka", "Aubergine, [mince]d [m]eat, béchamel"]);
});

test("a query without letters finds nothing", () => {
  for (const query of ["", "  ", "'", "́"]) assert.deepEqual(names(query), []);
});

test("a position in the folded text leads back to the original one", () => {
  // The same word, once with ready-made letters and once with separate accents
  for (const form of ["NFC", "NFD"] as const) {
    const text = "Παΐδια İzmir".normalize(form);
    const { letters, origin } = fold(text);
    assert.equal(letters, "παιδια izmir");

    const start = letters.indexOf("izmir");
    assert.equal(text.slice(origin[start], origin[start + 5]).normalize("NFC"), "İzmir");
    assert.equal(origin.length, letters.length + 1);
  }
});
