import { google } from 'googleapis';

export const SPREADSHEET_ID = process.env.GOOGLE_SHEETS_SPREADSHEET_ID!;
const INPUT_SHEET_NAME = 'Nowe umowy';
const PRODUCTS_SHEET_NAME = 'Produkty';

export function getSheetsClient() {
  let serviceAccountKey: Record<string, unknown>;
  try {
    serviceAccountKey = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_KEY || '{}');
  } catch {
    throw new Error('Invalid GOOGLE_SERVICE_ACCOUNT_KEY JSON');
  }

  const auth = new google.auth.GoogleAuth({
    credentials: serviceAccountKey,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  return google.sheets({ version: 'v4', auth });
}

export interface ContractRowData {
  id: string;
  clientName: string;
  eventName: string;
  amount: number;
  dateStart: string;
  dateEnd: string;
  timeStart: string | null;
  timeEnd: string | null;
  clientAddress: string | null;
  clientNip: string | null;
  deliveryAddress: string | null;
  salespersonName: string | null;
  status: string;
  reviewLink: string;
  signLink: string | null;
  createdAt: string;
  signedAt: string | null;
}

export async function appendContractRow(data: ContractRowData): Promise<void> {
  try {
    const sheets = getSheetsClient();

    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: 'A:Q',
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [[
          data.id,
          data.clientName,
          data.eventName,
          data.amount,
          data.dateStart,
          data.dateEnd,
          data.clientAddress || '',
          data.clientNip || '',
          data.salespersonName || '',
          data.status,
          data.reviewLink,
          data.signLink || '',
          data.createdAt,
          data.signedAt || '',
          data.timeStart || '',
          data.timeEnd || '',
          data.deliveryAddress || '',
        ]],
      },
    });
  } catch (error) {
    console.error('Google Sheets append error:', error);
  }
}

export async function updateContractRow(
  contractId: string,
  updates: Partial<Pick<ContractRowData, 'status' | 'signLink' | 'signedAt'>>
): Promise<void> {
  try {
    const sheets = getSheetsClient();

    // Find the row by contract ID in column A
    const { data: searchResult } = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: 'A:A',
    });

    const rows = searchResult.values || [];
    let rowIndex = -1;
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === contractId) {
        rowIndex = i + 1; // Sheets rows are 1-indexed
        break;
      }
    }

    if (rowIndex === -1) {
      console.error(`Google Sheets: row not found for contract ${contractId}`);
      return;
    }

    // Build batch update data
    const updateData: { range: string; values: string[][] }[] = [];

    if (updates.status !== undefined) {
      updateData.push({ range: `J${rowIndex}`, values: [[updates.status ?? '']] });
    }
    if (updates.signLink !== undefined) {
      updateData.push({ range: `L${rowIndex}`, values: [[updates.signLink ?? '']] });
    }
    if (updates.signedAt !== undefined) {
      updateData.push({ range: `N${rowIndex}`, values: [[updates.signedAt ?? '']] });
    }

    if (updateData.length > 0) {
      await sheets.spreadsheets.values.batchUpdate({
        spreadsheetId: SPREADSHEET_ID,
        requestBody: {
          valueInputOption: 'USER_ENTERED',
          data: updateData,
        },
      });
    }
  } catch (error) {
    console.error('Google Sheets update error:', error);
  }
}

// --- Input sheet functions ---

export interface InputRow {
  rowIndex: number; // 1-indexed sheet row number
  clientName: string;
  eventName: string;
  dateStart: string;
  dateEnd: string;
  timeStart: string | null;
  timeEnd: string | null;
  amount: number | null;
  clientAddress: string | null;
  clientNip: string | null;
  deliveryAddress: string | null;
  salespersonName: string | null;
  clientPhone: string | null;
  status: string | null; // column M — if filled, row is already processed
}

export async function readInputRows(): Promise<InputRow[]> {
  const sheets = getSheetsClient();

  const { data: result } = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `'${INPUT_SHEET_NAME}'!A:O`,
  });

  const rows = result.values || [];
  const inputRows: InputRow[] = [];

  // Skip header row (index 0), process data rows
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    const clientName = (row[0] || '').trim();
    const eventName = (row[1] || '').trim();
    const dateStart = (row[2] || '').trim();
    const dateEnd = (row[3] || '').trim();

    // Skip empty rows (no required fields)
    if (!clientName && !eventName && !dateStart && !dateEnd) continue;

    inputRows.push({
      rowIndex: i + 1, // 1-indexed
      clientName,
      eventName,
      dateStart,
      dateEnd,
      timeStart: (row[4] || '').trim() || null,
      timeEnd: (row[5] || '').trim() || null,
      amount: row[6] ? parseFloat(String(row[6]).replace(',', '.')) || null : null,
      clientAddress: (row[7] || '').trim() || null,
      clientNip: (row[8] || '').trim() || null,
      deliveryAddress: (row[9] || '').trim() || null,
      salespersonName: (row[10] || '').trim() || null,
      clientPhone: (row[11] || '').trim() || null,
      status: (row[12] || '').trim() || null,
    });
  }

  return inputRows;
}

export async function writeImportResult(
  rowIndex: number,
  status: string,
  contractId: string | null,
  reviewLink: string | null,
): Promise<void> {
  const sheets = getSheetsClient();

  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    requestBody: {
      valueInputOption: 'USER_ENTERED',
      data: [
        { range: `'${INPUT_SHEET_NAME}'!M${rowIndex}`, values: [[status]] },
        { range: `'${INPUT_SHEET_NAME}'!N${rowIndex}`, values: [[contractId || '']] },
        { range: `'${INPUT_SHEET_NAME}'!O${rowIndex}`, values: [[reviewLink || '']] },
      ],
    },
  });
}

// --- Product catalog functions ---

export interface ProductRow {
  name: string;
  category: string;
  type: string;
  unitPrice: number;
  weightKg: number | null;
}

export async function readProductRows(): Promise<ProductRow[]> {
  const sheets = getSheetsClient();

  const { data: result } = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `'${PRODUCTS_SHEET_NAME}'!A:E`,
  });

  const rows = result.values || [];
  const products: ProductRow[] = [];

  // Skip header row (index 0)
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    const name = (row[0] || '').trim();
    if (!name) continue;

    products.push({
      name,
      category: (row[1] || '').trim(),
      type: (row[2] || 'Rental').trim(),
      unitPrice: parseFloat(String(row[3] || '0').replace(',', '.')) || 0,
      weightKg: row[4] ? parseFloat(String(row[4]).replace(',', '.')) || null : null,
    });
  }

  return products;
}
