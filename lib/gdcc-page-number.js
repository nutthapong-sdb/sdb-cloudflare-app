// GDCC page-number setting. Stored inside the template HTML as a comment so it travels with the template
// (template JSON export/import, Background Jobs, browser export) without any DB or localStorage.
//   <!--gdcc-pagenum:{"enabled":true,"pos":"bottom-right","size":14,"hideFirst":true,"format":"number"}-->
// text: custom template, variables @PAGE@ (current page) and @TOTAL@ (total pages), e.g. "หน้า @PAGE@ / @TOTAL@".
// Older settings stored format:"number" / "of-total"; they are read as "@PAGE@" / "@PAGE@/@TOTAL@".
export const PAGE_NUMBER_MIN_PT = 6;
export const PAGE_NUMBER_MAX_PT = 72;
export const DEFAULT_PAGE_NUMBER = { enabled: false, pos: 'bottom-right', size: 14, hideFirst: true, text: '@PAGE@' };
export const PAGE_NUMBER_VARIABLES = [
    { name: '@PAGE@', label: 'หน้าปัจจุบัน', sample: '2' },
    { name: '@TOTAL@', label: 'จำนวนหน้าทั้งหมด', sample: '9' },
];
export const PAGE_NUMBER_MAX_TEXT = 120;

const RE = /<!--\s*gdcc-pagenum:(\{[\s\S]*?\})\s*-->/i;
const RE_ALL = /<!--\s*gdcc-pagenum:\{[\s\S]*?\}\s*-->/gi;

export function normalizePageNumber(raw) {
    const o = raw && typeof raw === 'object' ? raw : {};
    let size = parseFloat(o.size);
    if (!isFinite(size)) size = DEFAULT_PAGE_NUMBER.size;
    size = Math.min(PAGE_NUMBER_MAX_PT, Math.max(PAGE_NUMBER_MIN_PT, size));
    let text = typeof o.text === 'string' ? o.text : (o.format === 'of-total' ? '@PAGE@/@TOTAL@' : '@PAGE@');
    text = text.replace(/[\r\n]+/g, ' ').slice(0, PAGE_NUMBER_MAX_TEXT);
    return {
        enabled: o.enabled === true,
        pos: o.pos === 'top-right' ? 'top-right' : 'bottom-right',
        size,
        hideFirst: o.hideFirst !== false,
        text,
    };
}

// A report is built in the order Main (Domain) template -> Middle template -> Sub-domain template(s), joined into one
// document with one continuous page count. The first marker in that order is the one that applies, so a Middle template
// followed straight away by a Sub template (or several Sub templates) is still numbered as one sequence, once.
export function parsePageNumber(html) {
    const m = typeof html === 'string' ? html.match(RE) : null;
    if (!m) return { ...DEFAULT_PAGE_NUMBER };
    try { return normalizePageNumber(JSON.parse(m[1])); } catch (_) { return { ...DEFAULT_PAGE_NUMBER }; }
}

export function stripPageNumber(html) {
    return typeof html === 'string' ? html.replace(RE_ALL, '') : '';
}

// Returns html with exactly one marker (none when disabled).
export function writePageNumber(html, setting) {
    const s = normalizePageNumber(setting);
    const base = stripPageNumber(html);
    if (!s.enabled) return base;
    // keep the comment well-formed whatever the user typed: no '<', '>' or '--' inside it
    const json = JSON.stringify(s).replace(/[<>]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/-/g, '\\u002d');
    return `${base}<!--gdcc-pagenum:${json}-->`;
}
