import ExcelJS from "exceljs";
import { BadRequestException } from "../../common/exceptions/application.exception.js";

type ImportedSet = { setNumber: number; reps?: number; repsText?: string; weightKg?: number; weightText?: string };
type ImportedExercise = { historySets: ImportedSet[]; exerciseName: string; sets: number; reps: number | null; repsGuidance: string; rir: string; warmupSets: string; restGuidance: string; notes: string };
type ImportedDay = { name: string; weekNumber: number; exercises: ImportedExercise[] };

// Check the central directory before ExcelJS decompresses the uploaded ZIP.
function checkArchive(buffer: Buffer) {
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0 || end + 22 > buffer.length) throw new BadRequestException("Invalid Excel file");
  const count = buffer.readUInt16LE(end + 10), size = buffer.readUInt32LE(end + 12), start = buffer.readUInt32LE(end + 16);
  if (!count || count > 2000 || start + size > end) throw new BadRequestException("Unsupported Excel archive");
  let offset = start, total = 0;
  for (let index = 0; index < count; index++) {
    if (offset + 46 > end || buffer.readUInt32LE(offset) !== 0x02014b50) throw new BadRequestException("Invalid Excel archive");
    const flags = buffer.readUInt16LE(offset + 8), expanded = buffer.readUInt32LE(offset + 24);
    if (flags & 1 || expanded === 0xffffffff) throw new BadRequestException("Encrypted or ZIP64 files are not supported");
    total += expanded;
    if (expanded > 10_000_000 || total > 30_000_000) throw new BadRequestException("Excel file expands beyond the allowed size");
    offset += 46 + buffer.readUInt16LE(offset + 28) + buffer.readUInt16LE(offset + 30) + buffer.readUInt16LE(offset + 32);
  }
  if (offset !== start + size) throw new BadRequestException("Invalid Excel archive");
}
function historySet(row: ExcelJS.Row, setNumber: number, weightColumn: number, repsColumn: number): ImportedSet | null {
  const weightText = row.getCell(weightColumn).text.trim().slice(0, 80);
  const repsText = row.getCell(repsColumn).text.trim();
  if (!weightText && !repsText) return null;
  const parsedReps = /^\d+$/.test(repsText) ? Number(repsText) : NaN;
  const reps = Number.isInteger(parsedReps) && parsedReps >= 1 && parsedReps <= 1000 ? parsedReps : undefined;
  const match = weightText.match(/^\s*(\d+(?:\.\d+)?)\s*(kg|kgs|كجم|lb|lbs)?\s*$/i);
  const number = match ? Number(match[1]) : NaN;
  const converted = match && /^lbs?$/i.test(match[2] ?? "") ? Math.round(number * 0.45359237 * 100) / 100 : number;
  const weightKg = Number.isFinite(converted) && converted >= 0 && converted <= 2000 ? converted : undefined;
  return { setNumber, ...(reps !== undefined ? { reps } : repsText ? { repsText: repsText.slice(0, 80) } : {}), ...(weightKg !== undefined ? { weightKg } : {}), ...(weightText && (weightKg === undefined || /lbs?/i.test(weightText)) ? { weightText } : {}) };
}
export async function previewWorkbook(base64: string) {
  const buffer = Buffer.from(base64, "base64");
  if (!buffer.length || buffer.length > 1_500_000 || buffer.toString("base64") !== base64) throw new BadRequestException("Upload an Excel file up to 1.5 MB");
  checkArchive(buffer);
  const workbook = new ExcelJS.Workbook();
  try { await workbook.xlsx.load(buffer as never); } catch { throw new BadRequestException("Could not read the Excel workbook"); }
  const days: ImportedDay[] = [], warnings: string[] = [];
  for (let week = 1; week <= 4; week++) {
    const sheet = workbook.getWorksheet(`Week ${week}`);
    if (!sheet) { warnings.push(`لم يتم العثور على Week ${week}`); continue; }
    let day: ImportedDay | undefined;
    for (let i = 5; i <= Math.min(sheet.rowCount, 500); i++) {
      const row = sheet.getRow(i), name = row.getCell(2).text.trim();
      if (!name) continue;
      if (/^weekly training volu/i.test(name)) break;
      const setsRaw = row.getCell(3).value, sets = typeof setsRaw === "number" ? setsRaw : Number(row.getCell(3).text);
      if (!row.getCell(3).text.trim()) {
        if (name.length > 80) { warnings.push(`اسم اليوم طويل في الأسبوع ${week}، الصف ${i}`); day = undefined; continue; }
        day = { name, weekNumber: week, exercises: [] }; days.push(day); continue;
      }
      if (!day || !Number.isInteger(sets) || sets < 1 || sets > 100 || name.length > 120) { warnings.push(`تعذر قراءة تمرين في الأسبوع ${week}، الصف ${i}`); continue; }
      const guidance = row.getCell(5).text.trim().slice(0, 80), match = guidance.match(/\d+/), reps = match ? Number(match[0]) : null;
      if (!reps || reps > 1000) warnings.push(`حدد التكرارات المستهدفة للتمرين ${name} في الأسبوع ${week}`);
      const historySets = [historySet(row, 1, 7, 8), historySet(row, 2, 9, 10)].filter((item): item is ImportedSet => item !== null);
      day.exercises.push({ historySets, exerciseName: name, sets, reps: reps && reps <= 1000 ? reps : null, repsGuidance: guidance, rir: row.getCell(4).text.trim().slice(0,80), warmupSets: row.getCell(6).text.trim().slice(0,80), restGuidance: row.getCell(11).text.trim().slice(0,200), notes: row.getCell(14).text.trim().slice(0,1000) });
    }
  }
  const nonempty = days.filter((day) => day.exercises.length);
  if (!nonempty.length || nonempty.length > 28 || nonempty.some((day) => day.exercises.length > 50)) throw new BadRequestException("No supported training days found or plan exceeds limits");
  warnings.push("أهداف الأسابيع والقياسات والملاحظات خارج أعمدة الخطة لن تُستورد تلقائياً. بيانات الأداء السابقة المستوردة لا تتضمن تواريخ للحصص.");
  return { days: nonempty, warnings };
}
