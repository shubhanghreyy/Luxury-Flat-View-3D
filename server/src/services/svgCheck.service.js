/**
 * SVG check service — validates, sanitises and inspects floor-plan SVGs.
 * The key idea of the platform: every flat shape has an id (e.g. "flat-A101")
 * that maps to flats.svg_element_id in the database.
 */
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');
const xpath = require('xpath');
const AppError = require('../utils/AppError');

const DANGEROUS_TAGS = ['script', 'foreignObject', 'iframe', 'object', 'embed'];

const BINARY_SIGNATURES = [
  [0x89, 0x50, 0x4e, 0x47], // PNG
  [0xff, 0xd8, 0xff], // JPEG
  [0x47, 0x49, 0x46, 0x38], // GIF
  [0x25, 0x50, 0x44, 0x46], // PDF
  [0x50, 0x4b, 0x03, 0x04], // ZIP
];

function invalid() {
  return new AppError(
    400,
    'INVALID_SVG',
    'Non-SVG uploads rejected: file content is not a valid SVG document'
  );
}

function parseSvg(input) {
  if (Buffer.isBuffer(input)) {
    if (BINARY_SIGNATURES.some((sig) => sig.every((b, i) => input[i] === b))) throw invalid();
    input = input.toString('utf8');
  }
  const text = String(input);
  if (text.includes('\u0000') || !/<svg[\s>]/i.test(text)) throw invalid();
  const errors = [];
  let doc;
  try {
    doc = new DOMParser({
      onError: (level, msg) => {
        if (level !== 'warning') errors.push(msg);
      },
    }).parseFromString(text, 'image/svg+xml');
  } catch {
    throw invalid();
  }
  const root = doc && doc.documentElement;
  if (errors.length || !root || root.localName !== 'svg') {
    throw invalid();
  }
  return doc;
}

/** <image href="/uploads/..."> (a plan drawing served by this API) is allowed; anything else external is stripped. */
function isSameOriginImage(el, value) {
  return (
    el.localName === 'image' &&
    /^\/uploads\/[\w./-]+\.(png|jpe?g|webp)$/i.test(value) &&
    !value.includes('..')
  );
}

/** Returns sanitised SVG text + list of removed things. */
function sanitiseSvg(input) {
  const doc = parseSvg(input);
  const removed = [];

  for (const tag of DANGEROUS_TAGS) {
    const nodes = xpath.select(`//*[local-name()='${tag}']`, doc);
    for (const n of nodes) {
      n.parentNode.removeChild(n);
      removed.push(`<${tag}>`);
    }
  }
  const all = xpath.select('//*', doc);
  for (const el of all) {
    const attrs = Array.from(el.attributes || []);
    for (const a of attrs) {
      const name = a.name.toLowerCase();
      const value = String(a.value || '')
        .trim()
        .toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(a.name);
        removed.push(`@${a.name}`);
      } else if (
        (name === 'href' || name === 'xlink:href') &&
        !value.startsWith('#') &&
        !isSameOriginImage(el, value)
      ) {
        el.removeAttribute(a.name);
        removed.push(`@${a.name}`);
      } else if (value.includes('javascript:')) {
        el.removeAttribute(a.name);
        removed.push(`@${a.name}`);
      }
    }
  }
  return { svg: new XMLSerializer().serializeToString(doc), removed };
}

/** All flat shape ids in the SVG: elements with id starting "flat-" or class "flat". */
function listFlatIds(text) {
  const doc = typeof text === 'string' ? parseSvg(text) : text;
  const nodes = xpath.select(
    "//*[@id and (starts-with(@id,'flat-') or contains(concat(' ', normalize-space(@class), ' '), ' flat '))]",
    doc
  );
  return [...new Set(nodes.map((n) => n.getAttribute('id')))];
}

/** Compare SVG ids with DB flats of a floor. */
function mappingReport(svgIds, dbFlats) {
  const svgSet = new Set(svgIds);
  const dbIds = dbFlats.map((f) => f.svg_element_id);
  const dbSet = new Set(dbIds);
  const mapped = dbIds.filter((id) => svgSet.has(id));
  return {
    mapped: mapped.length,
    total: dbFlats.length,
    unmappedSvgIds: svgIds.filter((id) => !dbSet.has(id)),
    flatsWithoutShape: dbFlats
      .filter((f) => !svgSet.has(f.svg_element_id))
      .map((f) => ({ id: f.id, flat_number: f.flat_number, svg_element_id: f.svg_element_id })),
  };
}

module.exports = { parseSvg, sanitiseSvg, listFlatIds, mappingReport };
