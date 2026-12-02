import "server-only";
import { normalizeText } from "./text";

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
    terms: ["permanente", "indeleble"],
    note: 'A permanent marker ("permanente", "indeleble") is not dry-erase and is not a whiteboard marker.',
  },
  {
    terms: ["pintura", "paint"],
    note: 'A paint marker ("marcador de pintura", often called "acrílico") is not a whiteboard marker.',
  },
  {
    terms: ["domestic", "hogar"],
    note: 'A household detergent ("uso doméstico", "hogar") is not an industrial detergent.',
  },
  {
    terms: ["bond", "papel", "hojas"],
    note: '"Hojas bond" and "papel bond" are the same product. Plain A4 office paper of 75 g sold in packs or reams of 500 sheets is bond paper.',
  },
  {
    terms: ["resma"],
    note: 'A "resma" of paper is a pack of 500 sheets.',
  },
];

/** The glossary notes that apply to these texts. */
export function glossaryFor(texts: string[]): string[] {
  const haystack = normalizeText(texts.join("\n"));
  return GLOSSARY.filter((entry) => entry.terms.some((term) => haystack.includes(term))).map(
    (entry) => entry.note,
  );
}
