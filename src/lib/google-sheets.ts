import { google } from 'googleapis';

const SPREADSHEET_ID = process.env.GOOGLE_SHEETS_SPREADSHEET_ID!;

function getSheetsClient() {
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
  product: string;
  amount: number;
  dateStart: string;
  dateEnd: string;
  clientAddress: string | null;
  clientNip: string | null;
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
      range: 'A:N',
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [[
          data.id,
          data.clientName,
          data.product,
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
