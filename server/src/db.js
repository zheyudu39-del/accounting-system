import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.join(__dirname, '..', 'data');
const dbFile = path.join(dataDir, 'db.json');

const defaultData = {
  users: [],
  contacts: [],
  jobs: [],
  payments: [],
  expenses: []
};

const adapter = new JSONFile(dbFile);
export const db = new Low(adapter, defaultData);

export async function initDb() {
  await fs.mkdir(dataDir, { recursive: true });

  await db.read();

  if (!db.data) {
    db.data = defaultData;
    await db.write();
  }
}
