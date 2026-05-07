import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';
// @ts-expect-error — xlsx-populate has no type declarations
import XlsxPopulate from 'xlsx-populate';

interface Ticket {
  ticketId: number;
  time: string;
  tags: string[];
}

interface TagCount {
  category: string;
  quantity: number;
}

async function main() {
  const currentDir = import.meta.dirname;
  const baseDir = path.resolve(currentDir, '..');
  const inputFile = path.join(baseDir, 'logs', 'trend_analysis.jsonl');

  // Current time in UTC
  const current_time = new Date();

  const dd = String(current_time.getUTCDate()).padStart(2, '0');
  const mm = String(current_time.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = current_time.getUTCFullYear();
  
  const reportsDir = path.join(currentDir, 'reports');
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }
  const outputFile = path.join(reportsDir, `report_${dd}_${mm}_${yyyy}.xlsx`);

  // Calculate 7 days ago
  const sevenDaysAgo = new Date(current_time.getTime() - 7 * 24 * 60 * 60 * 1000);

  const tagCountsMap: Record<string, number> = {};

  // Read JSONL data
  const fileStream = fs.createReadStream(inputFile);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  for await (const line of rl) {
    if (!line.trim()) continue;
    try {
      const item = JSON.parse(line) as Ticket;
      if (item.time) {
        const itemTime = new Date(item.time);
        if (itemTime >= sevenDaysAgo) {
          const tags = item.tags || [];
          for (const tag of tags) {
            tagCountsMap[tag] = (tagCountsMap[tag] || 0) + 1;
          }
        }
      }
    } catch (err) {
      console.error('Error parsing line:', err);
    }
  }

  // Convert object to array and sort descending
  let dataArray: TagCount[] = Object.entries(tagCountsMap).map(([category, quantity]) => ({ category, quantity }));
  dataArray.sort((a, b) => b.quantity - a.quantity);

  // Group errors with <= 5 occurrences into 'Others'
  let othersCount = 0;
  const filteredData: TagCount[] = [];
  for (const item of dataArray) {
    if (item.quantity <= 5) {
      othersCount += item.quantity;
    } else {
      filteredData.push(item);
    }
  }

  if (othersCount > 0) {
    filteredData.push({ category: 'Others', quantity: othersCount });
  }

  // Final sort after grouping
  filteredData.sort((a, b) => b.quantity - a.quantity);

  // Read Excel template using xlsx-populate (to preserve charts)
  const templateFile = path.join(currentDir, 'template.xlsx');

  const workbook = await XlsxPopulate.fromFileAsync(templateFile);
  const worksheet = workbook.sheet(0);

  // Fill data starting from row 2
  let startRow = 2;
  for (const item of filteredData) {
    worksheet.cell(`A${startRow}`).value(item.category);
    worksheet.cell(`B${startRow}`).value(item.quantity);
    startRow++;
  }

  // Clear old data (if any) from previous runs to prevent trailing data in charts
  for (let r = startRow; r <= 100; r++) {
    worksheet.cell(`A${r}`).value(null);
    worksheet.cell(`B${r}`).value(null);
  }

  // Save as new Excel file
  await workbook.toFileAsync(outputFile);

  console.log(`Successfully created the report: ${outputFile}`);
  console.log(`Report was generated using xlsx-populate to preserve the template.xlsx chart!`);
}

main().catch(err => {
  console.error("Error running script:", err);
});
