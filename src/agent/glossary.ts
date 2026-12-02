import "server-only";

/**
 * Business vocabulary for the equivalence judge, kept as data. Each note is added to the prompt
 * only when one of its terms appears in the request or the offers. A note may say what a kind of
 * product means; it must not invent attributes an offer does not state.
 */
export const GLOSSARY: { terms: string[]; note: string }[] = [
  {
    terms: ["plumon", "marcador"],
    note: '"Plumón" and "marcador" are synonyms.',
  },
  {
    terms: ["pizarra"],
    note:
      'A marker for an acrylic whiteboard ("pizarra acrílica", "pizarra blanca") is dry-erase by definition. ' +
      '"Acrílico" alone, without saying it is for a whiteboard, does not say it is a whiteboard marker.',
  },
  {
    terms: ["bond", "papel", "hojas"],
    note: '"Hojas bond" and "papel bond" are the same product. Plain A4 office paper of 75 g sold in packs or reams of 500 sheets is bond paper.',
  },
  {
    terms: ["resma"],
    note: 'A "resma" of paper is 500 sheets.',
  },
];

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** The glossary notes that apply to these texts. */
export function glossaryFor(texts: string[]): string[] {
  const haystack = normalize(texts.join("\n"));
  return GLOSSARY.filter((entry) => entry.terms.some((term) => haystack.includes(term))).map(
    (entry) => entry.note,
  );
}
