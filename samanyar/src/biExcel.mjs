import { zipSync, strToU8 } from "fflate";
const xml = (s) =>
  String(s)
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function workbook(tables) {
  const rel =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const files = {};
  const put = (name, body) => {
    files[name] = strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + body,
    );
  };
  const relationships = (rows) =>
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    rows
      .map(
        ([t, path], i) =>
          '<Relationship Id="rId' +
          (i + 1) +
          '" Type="' +
          rel +
          "/" +
          t +
          '" Target="' +
          path +
          '"/>',
      )
      .join("") +
    "</Relationships>";
  const names = Object.keys(tables);
  put("_rels/.rels", relationships([["officeDocument", "xl/workbook.xml"]]));
  put(
    "xl/_rels/workbook.xml.rels",
    relationships(
      names.map((_, i) => ["worksheet", "worksheets/sheet" + (i + 1) + ".xml"]),
    ),
  );
  put(
    "xl/workbook.xml",
    '<workbook xmlns="' +
      ns +
      '" xmlns:r="' +
      rel +
      '"><sheets>' +
      names
        .map(
          (name, i) =>
            '<sheet name="' +
            xml(name) +
            '" sheetId="' +
            (i + 1) +
            '" r:id="rId' +
            (i + 1) +
            '"/>',
        )
        .join("") +
      "</sheets></workbook>",
  );
  put(
    "[Content_Types].xml",
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' +
      mime +
      'sheet.main+xml"/>' +
      names
        .map(
          (_, i) =>
            '<Override PartName="/xl/worksheets/sheet' +
            (i + 1) +
            '.xml" ContentType="' +
            mime +
            'worksheet+xml"/>',
        )
        .join("") +
      "</Types>",
  );
  names.forEach((name, i) => {
    const rows = tables[name]
      .map(
        (row, j) =>
          '<row r="' +
          (j + 1) +
          '">' +
          row
            .map((v) =>
              typeof v === "number" && Number.isFinite(v)
                ? "<c><v>" + v + "</v></c>"
                : '<c t="inlineStr"><is><t>' + xml(v ?? "—") + "</t></is></c>",
            )
            .join("") +
          "</row>",
      )
      .join("");
    put(
      "xl/worksheets/sheet" + (i + 1) + ".xml",
      '<worksheet xmlns="' +
        ns +
        '"><sheetViews><sheetView workbookViewId="0" rightToLeft="1"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="46" customWidth="1"/><col min="2" max="12" width="24" customWidth="1"/></cols><sheetData>' +
        rows +
        "</sheetData></worksheet>",
    );
  });
  return zipSync(files);
}
