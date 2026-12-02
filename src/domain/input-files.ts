// Names and limits of the input files. The analysis reads them from data/; the page can also
// upload them. One rule for both, so a file is recognised only by its name.

export const REQUEST_FILE = "solicitud_compra.csv";
export const SUPPLIERS_FILE = "proveedores.csv";

/** A supplier's quote is the file named after its code: cotizacion_proveedor_<code>.csv or .txt. */
const QUOTE_FILE = /^cotizacion_proveedor_([A-Z0-9]{1,8})\.(csv|txt)$/;

/** The supplier code in a quote file name, or null when the name is not a quote file. */
export function quoteSupplier(name: string): string | null {
  return QUOTE_FILE.exec(name)?.[1] ?? null;
}

export const MAX_UPLOADS = 8;
/** The sample quotes are under 1 KB; this leaves room and still bounds the cost of a model call. */
export const MAX_UPLOAD_BYTES = 50_000;

export type Upload = { name: string; bytes: Uint8Array };
export type UploadsResult = { ok: true; files: Map<string, string> } | { ok: false; error: string };

/**
 * Checks uploaded files and returns their text by name. Uploads are untrusted: only known names,
 * a size limit, and valid UTF-8 text. They are never written to disk.
 */
export function readUploads(uploads: Upload[]): UploadsResult {
  if (uploads.length > MAX_UPLOADS) {
    return { ok: false, error: `Máximo ${MAX_UPLOADS} archivos por análisis.` };
  }
  const files = new Map<string, string>();
  for (const { name, bytes } of uploads) {
    const fail = (problem: string): UploadsResult => ({ ok: false, error: `${name}: ${problem}` });
    if (name !== REQUEST_FILE && name !== SUPPLIERS_FILE && !quoteSupplier(name)) {
      return fail(
        `nombre no reconocido. Usa ${REQUEST_FILE}, ${SUPPLIERS_FILE} o cotizacion_proveedor_<CÓDIGO>.csv o .txt.`,
      );
    }
    if (files.has(name)) return fail("está repetido.");
    if (bytes.byteLength > MAX_UPLOAD_BYTES) {
      return fail(`supera el máximo de ${MAX_UPLOAD_BYTES / 1000} KB.`);
    }
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return fail("no es un archivo de texto.");
    }
    if (text.includes("\u0000")) return fail("no es un archivo de texto.");
    if (text.trim() === "") return fail("está vacío.");
    files.set(name, text);
  }
  return { ok: true, files };
}
