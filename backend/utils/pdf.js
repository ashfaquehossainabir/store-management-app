const PDFDocument = require('pdfkit');

// Mirrors the light-theme tokens in frontend/src/styles/tokens.css
const C = {
  navy: '#0c1a3e', brand: '#1f5eee', soft: '#e2ebff', gold: '#f4b740',
  text: '#0f1a36', muted: '#5d6b8c', line: '#d2dbed', surface: '#f7f9fe', white: '#ffffff',
  good: '#14724a', goodBg: '#e0f4e8', warn: '#875406', warnBg: '#fcf0d6', bad: '#b3342b', badBg: '#fbe8e5',
};
const TONES = { good: [C.good, C.goodBg], warn: [C.warn, C.warnBg], bad: [C.bad, C.badBg] };

const LEFT = 40;
const WIDTH = 515;
const RIGHT = LEFT + WIDTH;
const BOTTOM = 752; // content must stop above the footer

/** The built-in PDF fonts cannot draw symbols such as ৳ or ₹, so fall back to the currency code. */
function currencyPrefix({ currencySymbol = '$', currency = 'USD' }) {
  return /^[\x20-\x7e\u00a0-\u00ff€]*$/.test(currencySymbol) ? currencySymbol : `${currency} `;
}

function money(value, symbol = '$') {
  const n = Number(value) || 0;
  const abs = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${n < 0 ? '-' : ''}${symbol}${abs}`;
}

const formatDate = (d) => new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
const titleCase = (s = '') => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

function font(doc, size, color = C.text, bold = false) {
  return doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color);
}

/** Draws wrapped text and returns the y position just below it. */
function write(doc, str, x, y, width, { size = 9.5, color, bold, ...opts } = {}) {
  font(doc, size, color, bold).text(String(str), x, y, { width, lineGap: 1.5, ...opts });
  return doc.y;
}

/** One labelled line per contact detail, stacked vertically. */
function contactStack(doc, entries, x, y, width) {
  entries.filter(([, v]) => v).forEach(([label, value]) => {
    write(doc, label, x, y + 1, 48, { size: 7, color: C.muted, bold: true });
    y = write(doc, value, x + 50, y, width - 50, { size: 9 }) + 3;
  });
  return y;
}

const phoneEntries = (phone = '') =>
  phone.split(/\s*(?:[,;|\n]|\s\/\s)\s*/).filter(Boolean).map((p, i) => [i ? '' : 'PHONE', p]);

function contactEntries({ address, phone, email }) {
  return [['ADDRESS', address], ...phoneEntries(phone), ['EMAIL', email]];
}

function drawHeader(doc, store, { title, number, status }) {
  doc.rect(0, 0, doc.page.width, 10).fill(C.navy);
  doc.rect(0, 10, doc.page.width, 3).fill(C.gold);

  const name = store.storeName || 'My Store';
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  doc.roundedRect(LEFT, 40, 40, 40, 9).fill(C.brand);
  write(doc, initials, LEFT, 53, 40, { size: 15, color: C.white, bold: true, align: 'center' });

  let y = write(doc, name, LEFT + 52, 42, 240, { size: 17, color: C.navy, bold: true });
  if (store.storeType) y = write(doc, store.storeType, LEFT + 52, y, 240, { size: 9, color: C.muted });
  const contactEnd = contactStack(doc, contactEntries(store), LEFT, Math.max(y, 80) + 14, 290);

  write(doc, title, 340, 42, RIGHT - 340, { size: title.length > 10 ? 18 : 24, color: C.brand, bold: true, align: 'right' });
  write(doc, `# ${number}`, 340, 72, RIGHT - 340, { size: 11, bold: true, align: 'right' });
  const [fg, bg] = TONES[status.tone];
  const w = font(doc, 8, fg, true).widthOfString(status.label) + 22;
  doc.roundedRect(RIGHT - w, 94, w, 18, 9).fill(bg);
  write(doc, status.label, RIGHT - w, 99.5, w, { size: 8, color: fg, bold: true, align: 'center' });

  return Math.max(contactEnd, 120) + 14;
}

function drawParties(doc, y, party, details) {
  const half = (WIDTH - 12) / 2;
  const boxes = [LEFT, LEFT + half + 12];
  const draw = (measureOnly) => {
    let a = write(doc, party.heading, boxes[0] + 14, y + 12, half, { size: 7.5, color: C.brand, bold: true });
    a = write(doc, party.name || '—', boxes[0] + 14, a + 4, half - 28, { size: 12, bold: true }) + 5;
    a = contactStack(doc, contactEntries(party), boxes[0] + 14, a, half - 28);

    let b = write(doc, 'DETAILS', boxes[1] + 14, y + 12, half, { size: 7.5, color: C.brand, bold: true }) + 5;
    details.forEach(([label, value]) => {
      write(doc, label, boxes[1] + 14, b, 90, { color: C.muted });
      b = write(doc, value, boxes[1] + 104, b, half - 118, { bold: true, align: 'right' }) + 4;
    });
    if (measureOnly) return Math.max(a, b) + 10;
    return null;
  };
  // Draw once to measure, paint the cards over it, then draw the text on top.
  const end = draw(true);
  boxes.forEach((x) => doc.roundedRect(x, y, half, end - y, 8).fillAndStroke(C.surface, C.line));
  draw(false);
  return end + 18;
}

function drawTableHeader(doc, y, columns) {
  doc.roundedRect(LEFT, y, WIDTH, 24, 5).fill(C.brand);
  let x = LEFT;
  columns.forEach((c) => {
    write(doc, c.label, x + 8, y + 8.5, c.width - 16, { size: 7.5, color: C.white, bold: true, align: c.align });
    x += c.width;
  });
  return y + 24;
}

function newPage(doc, store, number) {
  doc.addPage();
  doc.rect(0, 0, doc.page.width, 6).fill(C.navy);
  write(doc, `${store.storeName || 'My Store'}  |  ${number} (continued)`, LEFT, 24, WIDTH, { color: C.muted });
  return 48;
}

function drawItems(doc, y, store, number, columns, rows) {
  y = drawTableHeader(doc, y, columns);
  rows.forEach((row, i) => {
    const height = Math.max(
      ...columns.map((c, j) => font(doc, 9.5).heightOfString(String(row[j]), { width: c.width - 16, lineGap: 1.5 }))
    ) + 13;
    if (y + height > BOTTOM) y = drawTableHeader(doc, newPage(doc, store, number), columns);
    if (i % 2) doc.rect(LEFT, y, WIDTH, height).fill(C.surface);
    let x = LEFT;
    columns.forEach((c, j) => {
      write(doc, row[j], x + 8, y + 7, c.width - 16, { align: c.align, color: j ? C.text : C.muted });
      x += c.width;
    });
    y += height;
    doc.moveTo(LEFT, y).lineTo(RIGHT, y).lineWidth(0.5).strokeColor(C.line).stroke();
  });
  return y + 14;
}

function drawSummary(doc, y, store, number, totals, notes) {
  const needed = totals.length * 22 + 20;
  const notesHeight = notes ? font(doc, 9.5).heightOfString(notes, { width: 250, lineGap: 1.5 }) + 20 : 0;
  if (y + Math.max(needed, notesHeight) > BOTTOM) y = newPage(doc, store, number);

  let t = y;
  totals.forEach(({ label, value, strong, due }) => {
    if (strong) doc.roundedRect(325, t, RIGHT - 325, 28, 6).fill(C.navy);
    if (due) doc.roundedRect(325, t, RIGHT - 325, 22, 6).fill(C.badBg);
    const color = strong ? C.white : due ? C.bad : C.text;
    const ty = t + (strong ? 8 : 6);
    const size = strong ? 12 : 9.5;
    write(doc, label, 337, ty, 100, { size, color: strong || due ? color : C.muted, bold: strong || due });
    write(doc, value, 420, ty, RIGHT - 432, { size, color, bold: strong || due, align: 'right' });
    t += strong ? 32 : 22;
  });

  if (notes) {
    // Long notes go below the totals on their own, so they can flow onto new pages.
    const long = notesHeight > BOTTOM - y;
    const ny = long ? t + 14 : y;
    write(doc, 'NOTES', LEFT, ny + 6, 250, { size: 7.5, color: C.brand, bold: true });
    write(doc, notes, LEFT, ny + 20, long ? WIDTH : 250);
  }
}

function drawFooters(doc, message, store) {
  const { start, count } = doc.bufferedPageRange();
  for (let i = start; i < start + count; i += 1) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0; // otherwise text this low triggers a blank page
    doc.moveTo(LEFT, 772).lineTo(RIGHT, 772).lineWidth(1).strokeColor(C.line).stroke();
    const one = { height: 12, ellipsis: true };
    write(doc, message, LEFT, 782, 390, { size: 9, color: C.navy, bold: true, ...one });
    write(doc, store.storeName || 'My Store', LEFT, 796, 390, { size: 8, color: C.muted, ...one });
    write(doc, `Page ${i + 1} of ${count}`, 440, 782, RIGHT - 440, { size: 8, color: C.muted, align: 'right' });
    doc.rect(0, doc.page.height - 6, doc.page.width, 6).fill(C.navy);
  }
}

/** Builds an invoice or purchase order and streams it as a download. */
function sendDocument(res, store, spec) {
  const doc = new PDFDocument({ size: 'A4', margin: LEFT, bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${spec.number}.pdf"`);
  doc.pipe(res);

  let y = drawHeader(doc, store, spec);
  y = drawParties(doc, y, spec.party, spec.details);
  y = drawItems(doc, y, store, spec.number, spec.columns, spec.rows);
  drawSummary(doc, y, store, spec.number, spec.totals, spec.notes);
  drawFooters(doc, spec.footer, store);
  doc.end();
}

module.exports = { sendDocument, money, currencyPrefix, formatDate, titleCase };
