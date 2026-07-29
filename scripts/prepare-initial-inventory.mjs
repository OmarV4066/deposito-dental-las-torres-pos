import fs from "node:fs/promises";
import path from "node:path";

const inputPath = process.argv[2];
const outputPath = process.argv[3] || "prisma/initial-products.json";

if (!inputPath) {
  throw new Error("Uso: node scripts/prepare-initial-inventory.mjs <inventario-extraido.json> [salida.json]");
}

function cleanSourceName(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function ascii(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

const wordFormatting = new Map([
  ["3m", "3M"],
  ["ac", "AC"],
  ["azdent", "AZDent"],
  ["ck", "CK"],
  ["c/u", "C/U"],
  ["dentsply", "Dentsply"],
  ["ez", "EZ"],
  ["fd", "FD"],
  ["hu-friedy", "Hu-Friedy"],
  ["lc", "LC"],
  ["mf", "MF"],
  ["mta", "MTA"],
  ["niti", "NiTi"],
  ["op", "OP"],
  ["pk", "PK"],
  ["rx", "RX"],
]);

const lowerWords = new Set(["a", "con", "de", "del", "en", "para", "por", "sin", "y"]);

function titleWord(word, index) {
  const lower = word.toLocaleLowerCase("es-MX");
  if (wordFormatting.has(lower)) return wordFormatting.get(lower);
  if (index > 0 && lowerWords.has(lower)) return lower;
  if (/^[a-z]$/i.test(word)) return word.toUpperCase();
  if (/^[0-9.#/\-x]+$/i.test(word)) return word.toUpperCase();
  return `${lower.charAt(0).toLocaleUpperCase("es-MX")}${lower.slice(1)}`;
}

function standardizeName(sourceName) {
  let value = cleanSourceName(sourceName).toUpperCase();
  const replacements = [
    [/\bDENSTPLY\b/g, "DENTSPLY"],
    [/\bHUFRIEDY\b/g, "HU-FRIEDY"],
    [/\bJGO\b/g, "JUEGO"],
    [/\bCUCH\b/g, "CUCHARILLAS"],
    [/\bPZAS\b/g, "PIEZAS"],
    [/\bPAQ\b/g, "PAQUETE"],
    [/\bCASSETE\b|\bCASETTE\b/g, "CASETE"],
    [/\bP\/\s*ESTERILIZAR\b/g, "PARA ESTERILIZAR"],
    [/\bP\/\s*INSTRUMENTAL\b/g, "PARA INSTRUMENTAL"],
    [/\bP\/\s*FLUOR\b/g, "PARA FLUOR"],
    [/\bJUEGO CUCHARILLAS([^\n]*)\bINF\b/g, "JUEGO CUCHARILLAS$1 INFANTIL"],
    [/\bSUP\b/g, "SUPERIOR"],
    [/\bINF\b/g, "INFERIOR"],
    [/\bESPATULA\b/g, "ESPÁTULA"],
    [/\bPLASTICO\b/g, "PLÁSTICO"],
    [/\bACRILICO\b/g, "ACRÍLICO"],
    [/\bACETADO\b/g, "ACETATO"],
    [/\bRIGIDO\b/g, "RÍGIDO"],
    [/\bRAPIDO\b/g, "RÁPIDO"],
    [/\bMETALICO\b/g, "METÁLICO"],
    [/\bCURACION\b/g, "CURACIÓN"],
    [/\bPROTECCION\b/g, "PROTECCIÓN"],
    [/\bLIDOCAINA\b/g, "LIDOCAÍNA"],
    [/\bMEPIVACAINA\b/g, "MEPIVACAÍNA"],
    [/\bTURBOCAINA\b/g, "TURBOCAÍNA"],
    [/\bDENTOCAINA\b/g, "DENTOCAÍNA"],
    [/\bMONOMERO\b/g, "MONÓMERO"],
    [/\bOXIDO\b/g, "ÓXIDO"],
    [/\bCANULA\b/g, "CÁNULA"],
    [/\bRIÑON\b/g, "RIÑÓN"],
    [/\bACIDO\b/g, "ÁCIDO"],
    [/\bORTODONCIA\b/g, "ORTODONCIA"],
    [/\bMETALICA\b/g, "METÁLICA"],
    [/\bQUIRURGICA\b/g, "QUIRÚRGICA"],
    [/\bENDODONTICO\b/g, "ENDODÓNTICO"],
    [/\bCALCULO\b/g, "CÁLCULO"],
    [/\bPRACTICA\b/g, "PRÁCTICA"],
    [/\bLIQUIDOS\b/g, "LÍQUIDOS"],
    [/\bSILICON\b/g, "SILICÓN"],
    [/\bNIÑO\b/g, "NIÑO"],
  ];

  for (const [pattern, replacement] of replacements) value = value.replace(pattern, replacement);
  return value.replace(/\s+/g, " ").trim().split(" ").map(titleWord).join(" ");
}

const categoryRules = [
  {
    category: "Endodoncia",
    code: "END",
    pattern: /\b(LIMAS?|GUTAPERCHA|PUNTAS? PAPEL|IRRIGADOR[A-Z]*|ENDODONT[A-Z]*|ENDO\b|ENDO Z|PROTAPER|GATES|PEESO|CAVIT|GLICK|RECORTADOR GUTAPERCHA|PUNTA PARA ESCARIADOR|ENDO CLEAN)\b/,
  },
  {
    category: "Cirugía",
    code: "CIR",
    pattern: /\b(SUTURA|BISTURI|PORTA AGUJAS|TIJERA SUTURA|LEGRA|CANULA( QUIRURGICA| C\/U)?|FRESA QUIRURGICA|SPONGOSTAN|ALVEOGYL|RETRACTOR MINNESOTA|FORCEP|ELEVADOR|PINZA MOSCO|PINZA ADSON|PAD DE SUTURA|PRACTICA DE SUTURA|CAMPO HENDIDO|RINON)\b/,
  },
  {
    category: "Ortodoncia",
    code: "ORT",
    pattern: /\b(BRACKETS?|ORTHO|ORTODONCIA|LIGAS? INTRAORALES|LIGAS? EXTRAORALES|LIGADURA METALICA|ARCO (NITI|ACERO|SUPERIOR|INFERIOR|SUP|INF|PK)|BOTON (CURVO|PLANO)|TUBO (DOBLE )?CON MALLA|CADENA (ABIERTA|MEDIA|CERRADA)|RESORTE|BANDAS? #[0-9]+|MODULOS?|ALAMBRE|QUITABRACKETS|PORTA BRACKETS|MATHIEU|MATHEW|PINZA DE LA ROSA|PK THOMAS|RATONCITOS|GANCHO BOLA|CAJA ORTHO|RESINA PARA ORTO|PIN (ROJO|AZUL|AMARILLO))\b/,
  },
  {
    category: "Anestesia",
    code: "ANE",
    pattern: /\b(TOPICAINA|DENTOCAINA?|TURBOCAINA?|MEPIVACAINA?|LIDOCAINA?|CARPULE|AGUJA C\/U|AGUJAS AMBIDERM)\b/,
  },
  {
    category: "Aislamiento",
    code: "AIS",
    pattern: /\b(DIQUE|GRAPAS?|ARCO (DE )?YOUNG|PLANTILLA PARA DIQUE|PORTAGRAPAS|ABREBOCAS|OPTRA GATE|RETRACTOR ADULTO|RETRACTOR DE CARRILLO)\b/,
  },
  {
    category: "Blanqueamiento",
    code: "BLA",
    pattern: /\b(OPALESCENCE|WHITENESS|YOTUEL)\b/,
  },
  {
    category: "Radiografía",
    code: "RXD",
    pattern: /\b(RX|REVELADOR[A-Z]*|SOLUCION REVELADORA|GANCHO RX|MICAS? PARA RX|JGO LIQUIDOS REVELADO)\b/,
  },
  {
    category: "Profilaxis y Prevención",
    code: "PRE",
    pattern: /\b(PROFILAX[A-Z]*|CEPILLOS?|COPA PROFILAXIS|FLUOR|FLUORDENT|CLINPRO|TABLETAS? REVELADORAS?|SELLANT|CALCULO DENTAL|PASTA PROFILAXIS)\b/,
  },
  {
    category: "Fresas y Pulido",
    code: "FRE",
    pattern: /\b(FRESA|FRESON|DISCOS?|PIEDRA ROSA|ARKANSAS|BORLA|PELO DE CABRA|MANDRIL|PULIDO)\b/,
  },
  {
    category: "Impresión y Laboratorio",
    code: "LAB",
    pattern: /\b(ALGINATO|YESO|ACRILICO|MONOMERO|ACETATO|ACETADO|CERA|MODELINA|ZOCALO|TIPODONTO|CUCHARILLAS|JGO CUCH|PALATRAY|PLATINA FOX|LOSETA|GODETE|TAZA DE HULE|MOLDE|ARTICULADOR|TABLILLAS DENTALES|PLACA BASE|SIMPLEX|SEPARADOR YESO|BLOCK OUT|POLYCRIL|POLYSHINE|FLAMIL|FLUX|SOLDADURA|VERNIER|CUBO DE ACRILICO|MACROMODELO|SPEEDEX|ZETAPLUS|GUARDA OCLUSAL)\b/,
  },
  {
    category: "Restauración",
    code: "RES",
    pattern: /\b(RESINA|ADHESIVO|DYCAL|MTA|CEMENTO|FUJI|TEMP BOND|HIDROXIDO DE CALCIO|OXIDO DE Z(INC|N)|EUGENOL|GRABADOR|ETCH|BANDA MATRIZ|CUNAS?|CELULOIDE|AMALGAMA|THERACAL|CORONA|TE ECONOM|HELIOSEAL|SINGLE BOND|MI PASTE|VISCOSTAT|VICOSTAT|VIARCLEAN|HILO RETRACTOR|PAPEL ARTICULAR|MATRICES? DENTALES|SILANO|ACIDO FLO|PUNTAS MEZCLADORAS|TIRA LIJA)\b/,
  },
  {
    category: "Esterilización",
    code: "EST",
    pattern: /\b(ESTERILIZ[A-Z]*|CASSETTE|CASETTE|CINTA TESTIGO|CHAROLA PARA INSTRUMENTAL|CAJA BOLSA)\b/,
  },
  {
    category: "Desechables y Protección",
    code: "DES",
    pattern: /\b(GUANTES|CUBREBOCAS|GORRO|BATA|PAQ BATAS|CAMPOS? DESECHABLES|EYECTORES?|GASAS?|ROLLOS? DE ALGODON|LENTE DE PROTECCION|VASOS DE PAPEL|FUNDAS|PUNTAS? JERINGA TRIPLE|MICRO APPLICATORS?)\b/,
  },
  {
    category: "Desinfección",
    code: "BIO",
    pattern: /\b(KRIT|ANTIBENZIL|CONSEPSIS|CLORHEXIDINA|RECOLECTOR)\b/,
  },
  {
    category: "Equipo Dental",
    code: "EQP",
    pattern: /\b(PIEZA DE ALTA|PIEZA ALTA|PIEZA DE BAJA|LAMPARA|MICROTORCH|GAS BUTANO|ACEITE LUBRICANTE)\b/,
  },
  {
    category: "Instrumental",
    code: "INS",
    pattern: /\b(SONDA|ESPATULA|PINZA|TIJERA|APLICADOR|CK6|ESPEJO|EXPLORADOR|BRUNIDOR|CURETA|VERNIER|RINON|CHAROLA|REGLA|GOTERO|FRESON|CARPULE)\b/,
  },
];

function classify(sourceName) {
  const searchable = ascii(sourceName);
  return categoryRules.find((rule) => rule.pattern.test(searchable)) || {
    category: "Consumibles Dentales",
    code: "CON",
  };
}

function inferUnit(sourceName) {
  const searchable = ascii(sourceName);
  if (/\bBOLSA\b/.test(searchable)) return "Bolsa";
  if (/\b(FRASCO|[0-9]+\s*ML|[0-9.]+\s*L(T)?\b|MONOMERO|SOLUCION|ACEITE|GAS BUTANO)\b/.test(searchable)) return "Frasco";
  if (/\b(CAJA|C\/[0-9]+|CON [0-9]+|PK 10|SET)\b/.test(searchable)) return "Caja";
  if (/\b(KIT|JGO|JUEGO|PAQ|PAQUETE|ROLLO|TABLILLA)\b/.test(searchable)) return "Paquete";
  return "Pieza";
}

const skuStopWords = new Set([
  "DE", "DEL", "PARA", "POR", "CON", "SIN", "Y", "EL", "LA", "LOS", "LAS",
  "PIEZA", "PIEZAS", "CAJA", "BOLSA", "PAQUETE", "CADA", "UNO",
]);

function buildSku(categoryCode, name, sourceCode, usedSkus) {
  const tokens = ascii(name)
    .split(/[^A-Z0-9]+/)
    .filter((token) => token && !skuStopWords.has(token))
    .slice(0, 3)
    .map((token) => token.slice(0, 3));
  const body = tokens.join("-") || "PRO";
  const suffix = String(sourceCode).replace(/\D/g, "").slice(-4).padStart(4, "0");
  const base = `${categoryCode}-${body}-${suffix}`;
  let sku = base;
  let sequence = 2;
  while (usedSkus.has(sku)) sku = `${base}-${sequence++}`;
  usedSkus.add(sku);
  return sku;
}

const rows = JSON.parse(await fs.readFile(inputPath, "utf8"));
const parsed = rows
  .slice(1)
  .filter((row) => row.some((value) => value !== null && String(value).trim() !== ""))
  .map(([code, name, stock], index) => ({
    row: index + 2,
    sourceCode: String(code || "").trim(),
    sourceName: cleanSourceName(name),
    stock: Number(stock || 0),
  }));

for (const product of parsed) {
  if (!product.sourceCode || !product.sourceName) throw new Error(`Fila ${product.row}: codigo o producto vacio.`);
  if (!Number.isInteger(product.stock) || product.stock < 0) throw new Error(`Fila ${product.row}: existencia invalida.`);
}

const byCode = new Map();
for (const product of parsed) {
  const current = byCode.get(product.sourceCode);
  if (!current || product.stock > current.stock || (product.stock === current.stock && product.sourceName.length > current.sourceName.length)) {
    byCode.set(product.sourceCode, { ...product, sourceCodes: [product.sourceCode] });
  }
}

const byName = new Map();
for (const product of byCode.values()) {
  const key = ascii(product.sourceName).replace(/\s+/g, " ").trim();
  const current = byName.get(key);
  if (!current) {
    byName.set(key, product);
    continue;
  }
  current.stock += product.stock;
  current.sourceCodes.push(product.sourceCode);
  if (product.sourceName.length > current.sourceName.length) current.sourceName = product.sourceName;
}

const usedSkus = new Set();
const products = Array.from(byName.values())
  .map((product) => {
    const classification = classify(product.sourceName);
    const name = standardizeName(product.sourceName);
    const sourceCodes = [...new Set(product.sourceCodes)].sort();
    return {
      name,
      description: `Codigos de origen: ${sourceCodes.join(", ")}. Nombre en archivo: ${product.sourceName}.`,
      sku: buildSku(classification.code, name, sourceCodes[0], usedSkus),
      barcode: sourceCodes[0],
      category: classification.category,
      unit: inferUnit(product.sourceName),
      salePrice: 0,
      costPrice: 0,
      stock: product.stock,
      minStock: 0,
      isActive: true,
    };
  })
  .sort((a, b) => a.category.localeCompare(b.category, "es-MX") || a.name.localeCompare(b.name, "es-MX"));

const summary = products.reduce((map, product) => {
  map[product.category] = (map[product.category] || 0) + 1;
  return map;
}, {});

await fs.mkdir(path.dirname(outputPath), { recursive: true });
await fs.writeFile(outputPath, `${JSON.stringify(products, null, 2)}\n`, "utf8");

console.log(JSON.stringify({
  sourceRows: parsed.length,
  duplicateRowsRemoved: parsed.length - byCode.size,
  duplicateNamesMerged: byCode.size - products.length,
  products: products.length,
  totalStock: products.reduce((sum, product) => sum + product.stock, 0),
  zeroStock: products.filter((product) => product.stock === 0).length,
  categories: summary,
}, null, 2));
