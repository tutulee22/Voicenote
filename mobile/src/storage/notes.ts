import * as SQLite from "expo-sqlite";

export type Note = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  titleIsCustom: number;
};

const dbPromise = SQLite.openDatabaseAsync("voicenote.db");

export async function initialiseNotes() {
  const db = await dbPromise;
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      title_is_custom INTEGER NOT NULL DEFAULT 0
    );
  `);
}

export async function listNotes(): Promise<Note[]> {
  const db = await dbPromise;
  await initialiseNotes();
  return db.getAllAsync<Note>(
    `SELECT id, title, content, created_at AS createdAt,
      updated_at AS updatedAt, title_is_custom AS titleIsCustom
     FROM notes ORDER BY updated_at DESC`
  );
}

export async function getNote(id: string): Promise<Note | null> {
  const db = await dbPromise;
  await initialiseNotes();
  return db.getFirstAsync<Note>(
    `SELECT id, title, content, created_at AS createdAt,
      updated_at AS updatedAt, title_is_custom AS titleIsCustom
     FROM notes WHERE id = ?`,
    id
  );
}

export async function createNote(): Promise<string> {
  const db = await dbPromise;
  await initialiseNotes();
  const id = `note-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  await db.runAsync(
    "INSERT INTO notes (id, title, content, created_at, updated_at) VALUES (?, ?, '', ?, ?)",
    id,
    "New note",
    now,
    now
  );
  return id;
}

export async function saveNoteContent(id: string, content: string, suggestedTitle?: string) {
  const db = await dbPromise;
  const now = new Date().toISOString();
  if (suggestedTitle) {
    await db.runAsync(
      `UPDATE notes SET content = ?, title = CASE
        WHEN title_is_custom = 0 THEN ? ELSE title END, updated_at = ?
       WHERE id = ?`,
      content,
      suggestedTitle,
      now,
      id
    );
  } else {
    await db.runAsync(
      "UPDATE notes SET content = ?, updated_at = ? WHERE id = ?",
      content,
      now,
      id
    );
  }
}

export async function saveNoteTitle(id: string, title: string) {
  const db = await dbPromise;
  await db.runAsync(
    "UPDATE notes SET title = ?, title_is_custom = 1, updated_at = ? WHERE id = ?",
    title,
    new Date().toISOString(),
    id
  );
}
