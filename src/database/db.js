import { Platform } from 'react-native';
import * as SQLite from 'expo-sqlite';

let dbInstance = null;

export const getDBConnection = async () => {
  if (dbInstance) {
    return dbInstance;
  }
  dbInstance = await SQLite.openDatabaseAsync('walletx.db');
  return dbInstance;
};

export const initDB = async () => {
  const db = await getDBConnection();
  if (Platform.OS !== 'web') {
    await db.execAsync('PRAGMA journal_mode = WAL;');
  }
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      balance REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      date TEXT NOT NULL,
      category TEXT,
      accountId INTEGER,
      type TEXT DEFAULT 'expense',
      FOREIGN KEY(accountId) REFERENCES accounts(id)
    );
    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      period TEXT NOT NULL,
      amount REAL NOT NULL,
      category TEXT,
      accountId INTEGER
    );
    CREATE TABLE IF NOT EXISTS savings_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      targetAmount REAL NOT NULL,
      currentAmount REAL DEFAULT 0,
      targetDate TEXT,
      category TEXT,
      color TEXT,
      icon TEXT
    );
    CREATE TABLE IF NOT EXISTS recurring_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      type TEXT NOT NULL,
      category TEXT,
      accountId INTEGER,
      frequency TEXT NOT NULL,
      nextDueDate TEXT NOT NULL,
      lastProcessedDate TEXT,
      active INTEGER DEFAULT 1,
      FOREIGN KEY(accountId) REFERENCES accounts(id)
    );
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      icon TEXT,
      color TEXT,
      budget REAL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Migration for existing users (lazy migration)
  try {
    await db.execAsync('ALTER TABLE expenses ADD COLUMN category TEXT;');
  } catch (e) {
    // Column likely already exists
  }
  try {
    await db.execAsync("ALTER TABLE expenses ADD COLUMN type TEXT DEFAULT 'expense';");
  } catch (e) {
    // Column likely already exists
  }
};
