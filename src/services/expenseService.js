import { getDBConnection } from '../database/db';
import { triggerSystemNotification } from './insightService';

/* ---------------- PREDEFINED CATEGORIES ---------------- */
export const DEFAULT_CATEGORIES = [
  { id: 'cat-1', name: 'Food', type: 'expense', icon: 'coffee', color: '#f59e0b', budget: 0 },
  { id: 'cat-2', name: 'Transportation', type: 'expense', icon: 'navigation', color: '#3b82f6', budget: 0 },
  { id: 'cat-3', name: 'Shopping', type: 'expense', icon: 'shopping-bag', color: '#ec4899', budget: 0 },
  { id: 'cat-4', name: 'Education', type: 'expense', icon: 'book-open', color: '#8b5cf6', budget: 0 },
  { id: 'cat-5', name: 'Entertainment', type: 'expense', icon: 'film', color: '#06b6d4', budget: 0 },
  { id: 'cat-6', name: 'Healthcare', type: 'expense', icon: 'activity', color: '#ef4444', budget: 0 },
  { id: 'cat-7', name: 'Bills', type: 'expense', icon: 'file-text', color: '#eab308', budget: 0 },
  { id: 'cat-8', name: 'Salary', type: 'income', icon: 'briefcase', color: '#10b981', budget: 0 },
  { id: 'cat-9', name: 'Investment', type: 'income', icon: 'trending-up', color: '#14b8a6', budget: 0 },
  { id: 'cat-10', name: 'Freelance', type: 'income', icon: 'code', color: '#6366f1', budget: 0 },
  { id: 'cat-11', name: 'Others', type: 'both', icon: 'credit-card', color: '#6b7280', budget: 0 },
];

/* ---------------- ACCOUNTS ---------------- */

export const getAccounts = async () => {
  const db = await getDBConnection();
  return await db.getAllAsync('SELECT * FROM accounts');
};

export const addAccount = async (name, balance) => {
  const db = await getDBConnection();
  const result = await db.runAsync(
    'INSERT INTO accounts (name, balance) VALUES (?, ?)',
    name,
    balance
  );
  return result.lastInsertRowId;
};

export const deleteAccount = async (id) => {
  const db = await getDBConnection();
  await db.runAsync('DELETE FROM expenses WHERE accountId = ?', id);
  await db.runAsync('DELETE FROM accounts WHERE id = ?', id);
};

export const updateAccount = async (id, name, balance) => {
  const db = await getDBConnection();
  await db.runAsync(
    'UPDATE accounts SET name = ?, balance = ? WHERE id = ?',
    name,
    balance,
    id
  );
};

export const getTotalBalance = async () => {
  const accounts = await getAccounts();
  return accounts.reduce((sum, acc) => sum + (acc.balance || 0), 0);
};

/* ---------------- TRANSACTIONS (EXPENSES & INCOMES) ---------------- */

export const addExpense = async (title, amount, category, accountId, type = 'expense', customDate = null) => {
  const db = await getDBConnection();
  const date = customDate || new Date().toISOString();
  const txType = type || 'expense';

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO expenses (title, amount, date, category, accountId, type) VALUES (?, ?, ?, ?, ?, ?)',
      title,
      amount,
      date,
      category,
      accountId,
      txType
    );

    if (txType === 'income') {
      await db.runAsync(
        'UPDATE accounts SET balance = balance + ? WHERE id = ?',
        amount,
        accountId
      );
    } else {
      await db.runAsync(
        'UPDATE accounts SET balance = balance - ? WHERE id = ?',
        amount,
        accountId
      );
    }
  });
};

export const addIncome = async (title, amount, category, accountId, customDate = null) => {
  return await addExpense(title, amount, category, accountId, 'income', customDate);
};

export const deleteExpense = async (id) => {
  const db = await getDBConnection();
  await db.withTransactionAsync(async () => {
    const expense = await db.getFirstAsync('SELECT * FROM expenses WHERE id = ?', id);
    if (!expense) return;

    const isIncome = expense.type === 'income';
    if (isIncome) {
      // Revert income by deducting from account balance
      await db.runAsync(
        'UPDATE accounts SET balance = balance - ? WHERE id = ?',
        expense.amount,
        expense.accountId
      );
    } else {
      // Revert expense by refunding to account balance
      await db.runAsync(
        'UPDATE accounts SET balance = balance + ? WHERE id = ?',
        expense.amount,
        expense.accountId
      );
    }

    await db.runAsync('DELETE FROM expenses WHERE id = ?', id);
  });
};

export const updateExpense = async (id, title, amount, category, type = 'expense') => {
  const db = await getDBConnection();
  await db.withTransactionAsync(async () => {
    const expense = await db.getFirstAsync('SELECT * FROM expenses WHERE id = ?', id);
    if (!expense) return;

    const oldIsIncome = expense.type === 'income';
    const newIsIncome = type === 'income';

    // Step 1: Revert old transaction effect on account balance
    if (oldIsIncome) {
      await db.runAsync(
        'UPDATE accounts SET balance = balance - ? WHERE id = ?',
        expense.amount,
        expense.accountId
      );
    } else {
      await db.runAsync(
        'UPDATE accounts SET balance = balance + ? WHERE id = ?',
        expense.amount,
        expense.accountId
      );
    }

    // Step 2: Apply new transaction effect on account balance
    if (newIsIncome) {
      await db.runAsync(
        'UPDATE accounts SET balance = balance + ? WHERE id = ?',
        amount,
        expense.accountId
      );
    } else {
      await db.runAsync(
        'UPDATE accounts SET balance = balance - ? WHERE id = ?',
        amount,
        expense.accountId
      );
    }

    // Step 3: Update expense row
    await db.runAsync(
      'UPDATE expenses SET title = ?, amount = ?, category = ?, type = ? WHERE id = ?',
      title,
      amount,
      category,
      type,
      id
    );
  });
};

export const getExpensesByAccount = async (accountId) => {
  const db = await getDBConnection();
  return await db.getAllAsync(
    'SELECT * FROM expenses WHERE accountId = ? ORDER BY date DESC',
    accountId
  );
};

export const getAllExpenses = async () => {
  const db = await getDBConnection();
  return await db.getAllAsync('SELECT * FROM expenses ORDER BY date DESC');
};

/* ---------------- BUDGETS ---------------- */

export const getBudgets = async () => {
  const db = await getDBConnection();
  return await db.getAllAsync('SELECT * FROM budgets');
};

export const addBudget = async (name, period, amount, category = null, accountId = null) => {
  const db = await getDBConnection();
  const result = await db.runAsync(
    'INSERT INTO budgets (name, period, amount, category, accountId) VALUES (?, ?, ?, ?, ?)',
    name,
    period,
    amount,
    category,
    accountId
  );
  return result.lastInsertRowId;
};

export const updateBudget = async (id, name, period, amount, category = null) => {
  const db = await getDBConnection();
  await db.runAsync(
    'UPDATE budgets SET name = ?, period = ?, amount = ?, category = ? WHERE id = ?',
    name,
    period,
    amount,
    category,
    id
  );
};

export const deleteBudget = async (id) => {
  const db = await getDBConnection();
  await db.runAsync('DELETE FROM budgets WHERE id = ?', id);
};

/* ---------------- SAVINGS GOALS ---------------- */

export const getSavingsGoals = async () => {
  const db = await getDBConnection();
  return await db.getAllAsync('SELECT * FROM savings_goals');
};

export const addSavingsGoal = async (title, targetAmount, currentAmount = 0, targetDate = null, category = null, color = '#00D09C', icon = '🎯') => {
  const db = await getDBConnection();
  const result = await db.runAsync(
    'INSERT INTO savings_goals (title, targetAmount, currentAmount, targetDate, category, color, icon) VALUES (?, ?, ?, ?, ?, ?, ?)',
    title,
    targetAmount,
    currentAmount || 0,
    targetDate,
    category,
    color,
    icon
  );
  return result.lastInsertRowId;
};

export const updateSavingsGoal = async (id, title, targetAmount, currentAmount, targetDate, category, color, icon) => {
  const db = await getDBConnection();
  await db.runAsync(
    'UPDATE savings_goals SET title = ?, targetAmount = ?, currentAmount = ?, targetDate = ?, category = ?, color = ?, icon = ? WHERE id = ?',
    title,
    targetAmount,
    currentAmount,
    targetDate,
    category,
    color,
    icon,
    id
  );
};

export const adjustSavingsGoal = async (id, deltaAmount, accountId = null) => {
  const db = await getDBConnection();
  await db.withTransactionAsync(async () => {
    const goal = await db.getFirstAsync('SELECT * FROM savings_goals WHERE id = ?', id);
    if (!goal) return;

    const newAmount = Math.max(0, goal.currentAmount + deltaAmount);
    await db.runAsync(
      'UPDATE savings_goals SET currentAmount = ? WHERE id = ?',
      newAmount,
      id
    );

    // If an account was designated for this savings deposit/withdrawal
    if (accountId) {
      if (deltaAmount > 0) {
        // Deposited into savings from account: deduct from account balance
        await db.runAsync(
          'UPDATE accounts SET balance = balance - ? WHERE id = ?',
          deltaAmount,
          accountId
        );
      } else if (deltaAmount < 0) {
        // Withdrew from savings back into account: refund to account balance
        await db.runAsync(
          'UPDATE accounts SET balance = balance + ? WHERE id = ?',
          Math.abs(deltaAmount),
          accountId
        );
      }
    }
  });
};

export const deleteSavingsGoal = async (id) => {
  const db = await getDBConnection();
  await db.runAsync('DELETE FROM savings_goals WHERE id = ?', id);
};

/* ---------------- RECURRING TRANSACTIONS ---------------- */

export const getRecurringTransactions = async () => {
  const db = await getDBConnection();
  return await db.getAllAsync('SELECT * FROM recurring_transactions');
};

export const addRecurringTransaction = async (
  title,
  amount,
  type,
  category,
  accountId,
  frequency,
  nextDueDate,
  active = 1
) => {
  const db = await getDBConnection();
  const result = await db.runAsync(
    'INSERT INTO recurring_transactions (title, amount, type, category, accountId, frequency, nextDueDate, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    title,
    amount,
    type,
    category,
    accountId,
    frequency,
    nextDueDate,
    active
  );
  return result.lastInsertRowId;
};

export const toggleRecurringTransaction = async (id, active) => {
  const db = await getDBConnection();
  await db.runAsync('UPDATE recurring_transactions SET active = ? WHERE id = ?', active ? 1 : 0, id);
};

export const deleteRecurringTransaction = async (id) => {
  const db = await getDBConnection();
  await db.runAsync('DELETE FROM recurring_transactions WHERE id = ?', id);
};

export const calculateNextDate = (currentDateStr, frequency) => {
  const date = new Date(currentDateStr);
  if (isNaN(date.getTime())) return new Date().toISOString();

  switch (frequency?.toLowerCase()) {
    case 'daily':
      date.setDate(date.getDate() + 1);
      break;
    case 'weekly':
      date.setDate(date.getDate() + 7);
      break;
    case 'yearly':
      date.setFullYear(date.getFullYear() + 1);
      break;
    case 'monthly':
    default:
      date.setMonth(date.getMonth() + 1);
      break;
  }
  return date.toISOString();
};

export const processDueRecurringTransactions = async () => {
  try {
    const db = await getDBConnection();
    const recurringList = await db.getAllAsync('SELECT * FROM recurring_transactions WHERE active = 1');
    const now = new Date();
    let processedCount = 0;

    for (const rec of recurringList) {
      const dueDate = new Date(rec.nextDueDate);
      if (dueDate <= now) {
        // Due! Add the transaction automatically
        await addExpense(
          rec.title,
          rec.amount,
          rec.category || 'Bills',
          rec.accountId,
          rec.type || 'expense',
          now.toISOString()
        );

        const nextDate = calculateNextDate(rec.nextDueDate, rec.frequency);
        await db.runAsync(
          'UPDATE recurring_transactions SET nextDueDate = ?, lastProcessedDate = ? WHERE id = ?',
          nextDate,
          now.toISOString(),
          rec.id
        );

        processedCount++;

        // Trigger notification
        await triggerSystemNotification(
          `Recurring ${rec.type === 'income' ? 'Income Received' : 'Payment Processed'}`,
          `${rec.title}: ${rec.amount.toFixed(2)} (${rec.frequency})`
        );
      }
    }
    return processedCount;
  } catch (error) {
    console.error('Error processing recurring transactions:', error);
    return 0;
  }
};

/* ---------------- CATEGORIES ---------------- */

export const getCategories = async () => {
  const db = await getDBConnection();
  const custom = await db.getAllAsync('SELECT * FROM categories');
  return [...DEFAULT_CATEGORIES, ...custom];
};

export const addCategory = async (name, type, icon, color, budget = 0) => {
  const db = await getDBConnection();
  const result = await db.runAsync(
    'INSERT INTO categories (name, type, icon, color, budget) VALUES (?, ?, ?, ?, ?)',
    name,
    type,
    icon,
    color,
    budget
  );
  return result.lastInsertRowId;
};

export const deleteCategory = async (id) => {
  const db = await getDBConnection();
  await db.runAsync('DELETE FROM categories WHERE id = ?', id);
};

/* ---------------- FINANCIAL REPORTS & EXPORT ---------------- */

export const generateTransactionsCSV = (transactions = [], currency = 'රු') => {
  const headers = ['ID', 'Date', 'Type', 'Title', 'Category', 'Amount', 'Account ID', 'Currency'];
  const rows = transactions.map(t => {
    const formattedDate = new Date(t.date).toISOString().split('T')[0];
    const safeTitle = `"${(t.title || '').replace(/"/g, '""')}"`;
    const safeCategory = `"${(t.category || 'Others').replace(/"/g, '""')}"`;
    return [
      t.id,
      formattedDate,
      t.type || 'expense',
      safeTitle,
      safeCategory,
      t.amount.toFixed(2),
      t.accountId,
      currency
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
};

export const generateFinancialReportText = ({
  expenses = [],
  accounts = [],
  currency = 'රු',
  periodName = 'Monthly Report',
  savingsGoals = []
}) => {
  const totalIncome = expenses
    .filter(e => e.type === 'income')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalExpense = expenses
    .filter(e => e.type !== 'income')
    .reduce((sum, e) => sum + e.amount, 0);

  const netSavings = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? ((netSavings / totalIncome) * 100).toFixed(1) : '0.0';

  // Category breakdown
  const categoryMap = {};
  expenses
    .filter(e => e.type !== 'income')
    .forEach(e => {
      const cat = e.category || 'Others';
      categoryMap[cat] = (categoryMap[cat] || 0) + e.amount;
    });

  const topCategories = Object.entries(categoryMap)
    .sort((a, b) => b[1] - a[1])
    .map(([cat, amt]) => `  • ${cat}: ${currency} ${amt.toFixed(2)} (${totalExpense > 0 ? ((amt / totalExpense) * 100).toFixed(1) : 0}%)`)
    .join('\n');

  // Account balances
  const accountsText = accounts
    .map(a => `  • ${a.name}: ${currency} ${a.balance.toFixed(2)}`)
    .join('\n');

  // Savings goals
  const goalsText = savingsGoals.length > 0
    ? savingsGoals.map(g => `  • ${g.title}: ${currency} ${g.currentAmount.toFixed(2)} / ${currency} ${g.targetAmount.toFixed(2)} (${Math.round((g.currentAmount / g.targetAmount) * 100)}%)`).join('\n')
    : '  None configured.';

  return `WalletX Financial Report — ${periodName}
Generated: ${new Date().toLocaleDateString()}

========================================
FINANCIAL OVERVIEW
========================================
Total Inflow (Income):    ${currency} ${totalIncome.toFixed(2)}
Total Outflow (Expenses): ${currency} ${totalExpense.toFixed(2)}
Net Savings:              ${currency} ${netSavings.toFixed(2)}
Savings Rate:             ${savingsRate}%

========================================
TOP SPENDING BY CATEGORY
========================================
${topCategories || '  No expenses recorded for this period.'}

========================================
ACCOUNT BALANCES
========================================
${accountsText || '  No accounts found.'}

========================================
SAVINGS GOALS PROGRESS
========================================
${goalsText}

----------------------------------------
Generated securely with WalletX Personal Finance
`;
};

/* ---------------- RESET ---------------- */

export const resetAllData = async () => {
  const db = await getDBConnection();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM expenses');
    await db.runAsync('DELETE FROM accounts');
    await db.runAsync('DELETE FROM budgets');
    await db.runAsync('DELETE FROM savings_goals');
    await db.runAsync('DELETE FROM recurring_transactions');
  });
};

/* ---------------- SETTINGS ---------------- */

export const getSetting = async (key) => {
  const db = await getDBConnection();
  const row = await db.getFirstAsync('SELECT value FROM settings WHERE key = ?', key);
  return row ? row.value : null;
};

export const setSetting = async (key, value) => {
  const db = await getDBConnection();
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
};
