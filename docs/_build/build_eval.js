// Багийн гишүүдийн үнэлгээний загвар (.docx) — хэвлээд гараар бөглөх, эсвэл Word-д шууд бичих.  node build_eval.js
const fs = require("fs");
const path = require("path");
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, AlignmentType, WidthType, ShadingType, BorderStyle,
  PageOrientation, LevelFormat } = require("docx");

const FONT = "Arial";
const W = 14400; // A4 хэвтээ, 0.75" зай: 16838 − 2×1080 ≈ 14678 → 14400
const TEAM = [
  ["Чаминзул", "UI/UX дизайн", "Дэлгэцийн дизайн, дизайн систем, админ дэлгэц"],
  ["Амарбилиг", "Front-end", "Сэтгүүлч, редакторын дэлгэц, API холболт"],
  ["Эгшиглэн", "Back-end", "Нэвтрэлт, мэдээ, шалгалт, эрхийн API, AI шошго, мэдэгдэл"],
  ["Лувсандагва", "DB + DevOps", "Өгөгдлийн сан, байршуулалт, тест, аюулгүй байдал"],
  ["", "", ""],
];
const CRIT = [
  ["Ажлын хувь нэмэр", "Хариуцсан ажлаа бүрэн гүйцэтгэсэн байдал"],
  ["Хугацаа баримтлалт", "Ажлыг тохирсон хугацаанд хүлээлгэн өгсөн"],
  ["Ажлын чанар", "Алдаа багатай, шаардлагад нийцсэн, тестэлсэн"],
  ["Техникийн ур чадвар", "Сонгосон технологийг зөв хэрэглэсэн"],
  ["Хамтын ажиллагаа", "Багтай харилцсан, тусалсан, уулзалтад оролцсон"],
  ["Санаачилга", "Шинэ санаа, сайжруулалт гаргасан"],
  ["Баримтжуулалт", "Шаардлага, UML, тайлан, код тайлбарт оролцсон"],
];

const t = (text, o = {}) => new TextRun({ text, font: FONT, size: o.size || 20, bold: o.bold, color: o.color });
const P = (text, o = {}) => new Paragraph({ spacing: { after: o.after ?? 100, before: o.before ?? 0 }, alignment: o.align, children: [t(text, o)] });
const line = { style: BorderStyle.SINGLE, size: 4, color: "8A8F98" };
const borders = { top: line, bottom: line, left: line, right: line };
const cell = (text, width, o = {}) => new TableCell({
  borders, width: { size: width, type: WidthType.DXA }, verticalAlign: "center",
  shading: o.fill ? { fill: o.fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
  margins: { top: 60, bottom: 60, left: 90, right: 90 },
  children: [new Paragraph({ alignment: o.center ? AlignmentType.CENTER : AlignmentType.LEFT, spacing: { before: o.tall ? 160 : 0, after: o.tall ? 160 : 0 },
    children: [t(text, { size: o.size || 18, bold: o.bold, color: o.color })] })],
});
function table(widths, head, rows, o = {}) {
  if (widths.reduce((a, b) => a + b, 0) !== W) throw new Error("width");
  return new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: widths, rows: [
    new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, widths[i], { bold: true, fill: "E2F0F2", center: i > 0 && o.centerHead })) }),
    ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((v, i) => cell(v, widths[i], { tall: o.tall, center: i > 0 && o.centerBody, color: o.muted && i > 0 ? "8A8F98" : undefined })) })),
  ] });
}
const blankLine = () => new Paragraph({ spacing: { before: 200, after: 0 }, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "8A8F98", space: 1 } }, children: [t(" ")] });

const names = TEAM.map((m) => m[0] || "………………");
const body = [
  P("Pulse.mn — Багийн гишүүдийн үнэлгээ", { size: 34, bold: true, color: "0C2430", after: 60 }),
  P("Хэвлээд гараар бөглөж, эсвэл Word дээр шууд бичиж болно. Оноо: 1 — маш муу, 2 — муу, 3 — дунд, 4 — сайн, 5 — маш сайн.", { size: 18, color: "627080", after: 200 }),
  table([3600, 3600, 3600, 3600], ["Үнэлгээ өгсөн гишүүн", "Хичээл / төсөл", "Огноо", "Хамрах хугацаа"],
    [["", "Pulse.mn", "20…… . …… . ……", "20…… . …… . …… — …… . ……"]], { tall: true }),
  P("1. Багийн бүрэлдэхүүн", { size: 24, bold: true, before: 240 }),
  table([2800, 2800, 8800], ["Нэр", "Үүрэг", "Хариуцсан ажил (засварлаж болно)"], TEAM.map((m) => m.map((x) => x || " ")), { tall: true }),
  P("2. Шалгуур тус бүрээр оноо (1–5)", { size: 24, bold: true, before: 240 }),
  table([3000, 3400, ...names.map(() => 1600)], ["Шалгуур", "Тайлбар", ...names],
    [...CRIT.map((c) => [c[0], c[1], ...names.map(() => "")]), ["Нийт оноо (35-аас)", "", ...names.map(() => "")]], { tall: true, centerHead: true, centerBody: true }),
];
// 3. Хувь нэмэр
body.push(P("3. Төслийн нийт ажилд эзлэх хувь нэмэр (нийлбэр 100%)", { size: 24, bold: true, before: 240 }));
body.push(table([3000, ...names.map(() => 2280)], ["", ...names], [["Хувь нэмэр, %", ...names.map(() => "")]], { tall: true, centerHead: true, centerBody: true }));
// 4. Сэтгэгдэл
body.push(P("4. Гишүүн бүрийн давуу тал ба сайжруулах зүйл", { size: 24, bold: true, before: 240 }));
body.push(table([2400, 6000, 6000], ["Гишүүн", "Давуу тал", "Сайжруулах зүйл"], names.map((n) => [n, "", ""]), { tall: true }));
// 5. Өөрийн үнэлгээ
body.push(P("5. Өөрийгөө үнэлэх", { size: 24, bold: true, before: 240 }));
body.push(table([4800, 4800, 4800], ["Миний хийсэн гол ажил", "Хүндрэл, сурсан зүйл", "Дараагийн удаа өөрөөр хийх зүйл"], [["", "", ""]], { tall: true }));
body.push(blankLine(), blankLine());
// 6. Гарын үсэг
body.push(P("6. Баталгаажуулалт", { size: 24, bold: true, before: 300 }));
body.push(table([3600, 3600, 3600, 3600], ["Гишүүн", "Гарын үсэг", "Гишүүн", "Гарын үсэг"],
  [[names[0], "", names[1], ""], [names[2], "", names[3], ""], [names[4], "", "Багш / удирдагч", ""]], { tall: true }));

const doc = new Document({
  creator: "Pulse.mn", title: "Pulse.mn — Багийн гишүүдийн үнэлгээ",
  styles: { default: { document: { run: { font: FONT, size: 20 } } } },
  sections: [{ properties: { page: { size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE },
    margin: { top: 1000, bottom: 1000, left: 1080, right: 1080 } } }, children: body }],
});
const out = path.resolve(__dirname, "..", "Pulse.mn — Багийн гишүүдийн үнэлгээ (загвар).docx");
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(out, b); console.log(out); });
