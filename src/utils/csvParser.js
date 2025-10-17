const fs = require('fs');
const { deepSet } = require('./helpers');

// RFC 4180 style CSV parser (no external libs), supports:
// - Quoted fields with embedded commas
// - Escaped quotes within quoted fields ("")
// - CRLF or LF newlines
// - Empty lines are ignored
function parseCSVLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"') {
        const next = line[i + 1];
        if (next === '"') {
          current += '"';
          i++; // skip escaped quote
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else {
      if (char === ',') {
        fields.push(current);
        current = '';
      } else if (char === '"') {
        inQuotes = true;
      } else {
        current += char;
      }
    }
  }
  fields.push(current);
  return fields.map(f => f.trim());
}

function splitLines(csvText) {
  // Normalize Windows CRLF to LF, then split
  return csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
}

function parseCSVtoJSON(filePath) {
  const data = fs.readFileSync(filePath, 'utf-8');
  const lines = splitLines(data).filter(l => l.trim().length > 0);
  if (lines.length === 0) return [];

  const headers = parseCSVLine(lines[0]).map(h => h.trim());
  const records = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    const obj = {};
    for (let index = 0; index < headers.length; index++) {
      const key = headers[index];
      const value = values[index] !== undefined ? values[index] : '';
      deepSet(obj, key, value);
    }
    records.push(obj);
  }

  return records;
}

module.exports = parseCSVtoJSON;
