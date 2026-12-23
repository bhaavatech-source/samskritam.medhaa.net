// ═══════════════════════════════════════════════════════════════
//  i18n/formOrder.ts — when a verb form has alternatives, show the one the tradition teaches first.
//  Used by every verb table (धातुकोशः, उपसर्गाः, रूपनिर्माणम्, रूपसूची / रूपसारणी, क्रीडाङ्गणम्).
//  The rules (each only reorders; nothing correct is dropped except pausal spellings):
//    · pausal -द् / -ग् / -ड् / -ब् beside -त् / -क् / -ट् / -प् (अभवद् beside अभवत्) — left out
//    · लोट्: the तातङ् form after the plain one (भवतु / भवतात्, 7.1.35)
//    · लुङ्: the vṛddhi form first where it is optional (अपाठीत् / अपठीत्, अतो हलादेर्लघोः 7.2.7)
//    · उ-vikaraṇa before म् / व्: the full form first (सुनुवः / सुन्वः, लोपश्चास्यान्यतरस्यां म्वोः 6.4.107)
//    · चुरादि roots with optional णिच्: the णिच् form first (चिन्तयति / चिन्तति, आधृषाद्वा)
//    · optional श्यन् (वा भ्राशभ्लाश… 3.1.70): the root's own gaṇa first (क्रामति / क्राम्यति)
//    · अक्ष् (3.1.75): अक्षति / अक्ष्णोति · स्तम्भ् etc. (3.1.82): स्तभ्नाति / स्तभ्नोति
//    · तु, रु, स्तु, शम्, अम् (7.3.95): without ईट् first (स्तौति / स्तवीति)
//    · ऊर्णु (7.3.90): ऊर्णोति / ऊर्णौति · भी (6.4.115): बिभीतः / बिभितः
// ═══════════════════════════════════════════════════════════════

export type FormCtx = { lakara?: string; gana?: number | string; root?: string; passive?: boolean };   // passive: कर्मणि / भावे forms

const PAUSAL: Record<string, string> = { "द्": "त्", "ग्": "क्", "ड्": "ट्", "ब्": "प्" };
const SHYAN_OPTIONAL = new Set(["क्रम्", "भ्रम्", "भ्लाश्", "भ्राश्", "त्रुट्", "लष्", "क्लम्", "त्रस्"]);
const IT_OPTIONAL = new Set(["तु", "रु", "स्तु", "शम्", "अम्"]);
const SHNU_OPTIONAL = new Set(["स्तम्भ्", "स्तुम्भ्", "स्कम्भ्", "स्कुम्भ्", "स्कु"]);

/** the root's last part: "प्र + हृ" → "हृ", "भास् (णिजन्तः)" → "भास्" */
const bareRoot = (r?: string) => (r ?? "").split("+").pop()!.replace(/\(.*\)/, "").trim();
const GANA_NAMES = ["भ्वादि", "अदादि", "जुहोत्यादि", "दिवादि", "स्वादि", "तुदादि", "रुधादि", "तनादि", "क्र्यादि", "चुरादि"];
/** 1–10 from 4, "4", "01.0001" (a Dhātupāṭha code), "दिवादिः" or "दिवादिगणः" */
const ganaNum = (g?: number | string): number => {
  if (typeof g === "number") return g;
  const t = String(g ?? ""); const k = GANA_NAMES.findIndex(n => t.startsWith(n));
  if (k >= 0) return k + 1;
  const m = t.match(/\d+/); return m ? parseInt(m[0], 10) : 0;
};

export function orderForms(input: string[], ctx: FormCtx = {}): string[] {
  let fs = [...new Set(input.map(s => s.trim()).filter(Boolean))];
  if (fs.length < 2) return fs;
  fs = fs.filter(f => { const p = PAUSAL[f.slice(-2)]; return !(p && fs.includes(f.slice(0, -2) + p)); });
  if (fs.length < 2) return fs;
  const L = ctx.lakara ?? ""; const g = ganaNum(ctx.gana); const root = bareRoot(ctx.root);
  const has = (x: string) => fs.includes(x);
  const score = (f: string): number => {
    let s = 0;
    if (L === "lot" && f.endsWith("तात्")) s += 10;
    if (L === "lun") {                                   // अपाठीत् before अपठीत्
      for (let k = 1; k < f.length; k++) if (f[k] === "ा" && has(f.slice(0, k) + f.slice(k + 1))) { s -= 2; break; }
      if (g === 10 && !ctx.passive && /ीत्$|िष्ट|ीष्ट|िषत|िषु/.test(f) && fs.some(o => !/ीत्$|िष्ट|ीष्ट|िषत|िषु/.test(o))) s += 2;
    }
    if (/[नण]ुव/.test(f) && has(f.replace(/([नण])ुव/, "$1्व"))) s -= 2;      // सुनुवः before सुन्वः
    if (g === 10 && !ctx.passive && L !== "lun" && f.includes("य") && fs.some(o => !o.includes("य"))) s -= 2;
    if (SHYAN_OPTIONAL.has(root) && !ctx.passive && f.includes("्य") && has(f.replace("्य", ""))) s += g === 4 ? -2 : 2;
    if (root === "अक्ष्" && f.includes("क्ष्ण")) s += 2;
    if (SHNU_OPTIONAL.has(root) && /भ्नो|भ्नु/.test(f) && fs.some(o => /भ्ना|भ्नी/.test(o))) s += 2;
    if (IT_OPTIONAL.has(root) && /वी|मी/.test(f) && fs.some(o => o.length < f.length)) s += 2;
    if (root === "ऊर्णु" && f.indexOf("ौ", 1) > 0 && fs.some(o => o.indexOf("ौ", 1) < 0)) s += 2;
    if (root === "भी" && f.includes("बिभि") && fs.some(o => o.includes("बिभी"))) s += 2;
    return s;
  };
  return fs.map((f, i) => [f, score(f), i] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]);
}

/** the same for a cell written "a / b" */
export const orderCell = (cell: string, ctx: FormCtx = {}) => orderForms(cell.split(" / "), ctx).join(" / ");
