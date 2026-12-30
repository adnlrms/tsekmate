/* A small PDF writer: exact millimetres, built-in Helvetica, no library. */
const W = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
const WB = '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number);
const MM = 72 / 25.4;
const EXTRA = { '…': [0x85, 1000], '–': [0x96, 556], '—': [0x97, 1000], '‘': [0x91, 222], '’': [0x92, 222], '“': [0x93, 333], '”': [0x94, 333], '•': [0x95, 350], '₱': [0x50, 667] };
const base = (c) => c.normalize('NFD')[0];
function code(c) { const n = c.codePointAt(0); if (EXTRA[c]) return EXTRA[c][0]; if (n < 127 || (n >= 160 && n <= 255)) return n; const b = base(c).charCodeAt(0); return b < 127 ? b : 63; }
export function textWidth(t, size, bold) {
  let w = 0;
  for (const c of String(t).normalize('NFC')) { const i = base(c).charCodeAt(0) - 32; w += EXTRA[c] ? EXTRA[c][1] : (bold ? WB : W)[i] ?? 600; }
  return w * size / 1000;
}
const n = (v) => +v.toFixed(3);

export class Pdf {
  constructor(title) { this.title = title; this.pages = []; this.images = []; }
  page(w, h) { const p = new Page(this, w, h); this.pages.push(p); return p; }
  bytes() {
    const enc = new TextEncoder(), parts = [], off = []; let len = 0;
    const add = (d) => { const b = typeof d === 'string' ? latin(d) : d; parts.push(b); len += b.length; };
    const obj = (id, body, stream) => { off[id] = len; add(`${id} 0 obj\n${body}\n`); if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); } add('endobj\n'); };
    const np = this.pages.length, first = 5 + this.images.length;
    add('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
    obj(1, '<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None>>>>');
    obj(2, `<</Type/Pages/Count ${np}/Kids[${this.pages.map((_, i) => `${first + i * 2} 0 R`).join(' ')}]>>`);
    obj(3, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>');
    obj(4, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>');
    this.images.forEach((im, i) => obj(5 + i, `<</Type/XObject/Subtype/Image/Width ${im.w}/Height ${im.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${im.jpeg.length}>>`, im.jpeg));
    const xo = this.images.length ? `/XObject<<${this.images.map((_, i) => `/I${i} ${5 + i} 0 R`).join(' ')}>>` : '';
    this.pages.forEach((p, i) => {
      const id = first + i * 2, s = latin(p.ops.join('\n'));
      obj(id, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${n(p.w * MM)} ${n(p.h * MM)}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>${xo}>>/Contents ${id + 1} 0 R>>`);
      obj(id + 1, `<</Length ${s.length}>>`, s);
    });
    const info = first + np * 2;
    obj(info, `<</Title(${esc(this.title)})/Producer(TsekMate)>>`);
    const start = len;
    add(`xref\n0 ${info + 1}\n0000000000 65535 f \n` + Array.from({ length: info }, (_, i) => String(off[i + 1]).padStart(10, '0') + ' 00000 n \n').join(''));
    add(`trailer\n<</Size ${info + 1}/Root 1 0 R/Info ${info} 0 R>>\nstartxref\n${start}\n%%EOF`);
    const out = new Uint8Array(len); let o = 0; for (const b of parts) { out.set(b, o); o += b.length; }
    return out;
  }
}
function latin(s) { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; }
function esc(t) { let o = ''; for (const c of String(t).normalize('NFC')) { const k = String.fromCharCode(code(c)); o += '()\\'.includes(k) ? '\\' + k : k; } return o; }

class Page {
  constructor(pdf, w, h) { this.pdf = pdf; this.w = w; this.h = h; this.ops = []; }
  at(ox, oy) {
    const X = (x) => n((x + ox) * MM), Y = (y) => n((this.h - y - oy) * MM), O = this.ops, pdf = this.pdf;
    return {
      rect: (x, y, w, h, c) => O.push(`${n(c)} g ${X(x)} ${Y(y + h)} ${n(w * MM)} ${n(h * MM)} re f`),
      box: (x, y, w, h, lw, c) => O.push(`${n(c)} G ${n(lw * MM)} w ${X(x)} ${Y(y + h)} ${n(w * MM)} ${n(h * MM)} re S`),
      line: (a, b, c, d, lw, col) => O.push(`${n(col)} G ${n(lw * MM)} w ${X(a)} ${Y(b)} m ${X(c)} ${Y(d)} l S`),
      dash: (a, b, c, d) => O.push(`q [3 3] 0 d 0.6 G 0.5 w ${X(a)} ${Y(b)} m ${X(c)} ${Y(d)} l S Q`),
      circle: (x, y, r, lw, c, f) => {
        const k = r * 0.5523;
        O.push(`${f == null ? '' : n(f) + ' g '}${n(c)} G ${n(lw * MM)} w ${X(x + r)} ${Y(y)} m ` +
          `${X(x + r)} ${Y(y + k)} ${X(x + k)} ${Y(y + r)} ${X(x)} ${Y(y + r)} c ${X(x - k)} ${Y(y + r)} ${X(x - r)} ${Y(y + k)} ${X(x - r)} ${Y(y)} c ` +
          `${X(x - r)} ${Y(y - k)} ${X(x - k)} ${Y(y - r)} ${X(x)} ${Y(y - r)} c ${X(x + k)} ${Y(y - r)} ${X(x + r)} ${Y(y - k)} ${X(x + r)} ${Y(y)} c ${f == null ? 'S' : 'B'}`);
      },
      text: (x, y, t, size, a, b, c) => {
        if (t === '✓') { const q = size * 0.16; O.push(`${n(c)} G 1 w ${X(x) - q * 1.6} ${Y(y)} m ${X(x) - q * 0.4} ${Y(y) - q * 1.4} l ${X(x) + q * 2} ${Y(y) + q * 2} l S`); return; }
        const w = textWidth(t, size, b), dx = a === 'c' ? w / 2 : a === 'r' ? w : 0;
        O.push(`BT ${n(c)} g /F${b ? 2 : 1} ${n(size)} Tf ${n(X(x) - dx)} ${Y(y)} Td (${esc(t)}) Tj ET`);
      },
      image: (im, x, y, w, h) => {
        let i = pdf.images.indexOf(im); if (i < 0) i = pdf.images.push(im) - 1;
        O.push(`q ${n(w * MM)} 0 0 ${n(h * MM)} ${X(x)} ${Y(y + h)} cm /I${i} Do Q`);
      },
    };
  }
}
