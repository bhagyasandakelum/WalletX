import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { Vibration, useColorScheme } from 'react-native';
import {
  getAccounts,
  getExpensesByAccount,
  getAllExpenses,
  getBudgets,
  getSavingsGoals,
  getRecurringTransactions,
  getCategories,
  getSetting,
  setSetting,
  processDueRecurringTransactions
} from '../services/expenseService';
import { generateFinancialInsights, triggerSystemNotification } from '../services/insightService';

const WalletContext = createContext();

export const ACCENT_COLORS = [
  { name: 'Mint Emerald', value: '#00D09C' },
  { name: 'Ocean Blue', value: '#3b82f6' },
  { name: 'Royal Purple', value: '#8b5cf6' },
  { name: 'Amber Gold', value: '#f59e0b' },
  { name: 'Rose Red', value: '#f43f5e' },
  { name: 'Cyan Wave', value: '#06b6d4' },
];

export const CURRENCIES = [
  { symbol: 'රු', code: 'LKR', label: 'Sri Lankan Rupee (රු)' },
  { symbol: '$', code: 'USD', label: 'US Dollar ($)' },
  { symbol: '€', code: 'EUR', label: 'Euro (€)' },
  { symbol: '£', code: 'GBP', label: 'British Pound (£)' },
  { symbol: '₹', code: 'INR', label: 'Indian Rupee (₹)' },
  { symbol: 'A$', code: 'AUD', label: 'Australian Dollar (A$)' },
  { symbol: 'C$', code: 'CAD', label: 'Canadian Dollar (C$)' },
  { symbol: '¥', code: 'JPY', label: 'Japanese Yen (¥)' },
];

export const WalletProvider = ({ children }) => {
  const systemColorScheme = useColorScheme();

  const [accounts, setAccounts] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [allTransactions, setAllTransactions] = useState([]);
  const [loading, setLoading] = useState(false);

  // Personalization State
  const [themeMode, setThemeMode] = useState('system'); // 'light' | 'dark' | 'system'
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [accentColor, setAccentColor] = useState('#00D09C');
  const [currency, setCurrency] = useState('රු');
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [widgetsConfig, setWidgetsConfig] = useState({
    totalBalance: true,
    monthlyOverview: true,
    weeklyBudget: true,
    quickActions: true
  });

  // Functional State
  const [weeklyBudget, setWeeklyBudget] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [savingsGoals, setSavingsGoals] = useState([]);
  const [recurringTransactions, setRecurringTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [notifications, setNotifications] = useState([]);

  // Calculate isDarkMode based on themeMode & systemColorScheme
  useEffect(() => {
    if (themeMode === 'system') {
      setIsDarkMode(systemColorScheme === 'dark');
    } else {
      setIsDarkMode(themeMode === 'dark');
    }
  }, [themeMode, systemColorScheme]);

  // Haptic feedback helper
  const triggerHaptic = useCallback(() => {
    if (hapticsEnabled) {
      try {
        Vibration.vibrate(15);
      } catch (e) {
        // Fallback gracefully
      }
    }
  }, [hapticsEnabled]);

  // Load all accounts
  const loadAccounts = useCallback(async () => {
    try {
      const data = await getAccounts();
      setAccounts(data);

      if (data.length > 0) {
        if (selectedAccount) {
          const exists = data.find(a => a.id === selectedAccount.id);
          if (exists) {
            setSelectedAccount(exists);
          } else {
            setSelectedAccount(data[0]);
          }
        } else {
          setSelectedAccount(data[0]);
        }
      } else {
        setSelectedAccount(null);
      }
    } catch (error) {
      console.error('Context: Failed to load accounts', error);
    }
  }, [selectedAccount]);

  // Load expenses for selectedAccount and all transactions
  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      if (selectedAccount) {
        const data = await getExpensesByAccount(selectedAccount.id);
        const parsed = data.map(e => ({
          ...e,
          type: e.type || 'expense',
          date: new Date(e.date)
        }));
        setExpenses(parsed);
      } else {
        setExpenses([]);
      }

      const allData = await getAllExpenses();
      setAllTransactions(allData.map(e => ({
        ...e,
        type: e.type || 'expense',
        date: new Date(e.date)
      })));
    } catch (error) {
      console.error('Context: Failed to load expenses', error);
    } finally {
      setLoading(false);
    }
  }, [selectedAccount]);

  const loadBudgets = async () => {
    try {
      const data = await getBudgets();
      setBudgets(data);
    } catch (e) {
      console.error('Context: Failed to load budgets', e);
    }
  };

  const loadSavingsGoals = async () => {
    try {
      const data = await getSavingsGoals();
      setSavingsGoals(data);
    } catch (e) {
      console.error('Context: Failed to load savings goals', e);
    }
  };

  const loadRecurring = async () => {
    try {
      const data = await getRecurringTransactions();
      setRecurringTransactions(data);
    } catch (e) {
      console.error('Context: Failed to load recurring transactions', e);
    }
  };

  const loadCategories = async () => {
    try {
      const data = await getCategories();
      setCategories(data);
    } catch (e) {
      console.error('Context: Failed to load categories', e);
    }
  };

  const loadSettings = async () => {
    try {
      const budget = await getSetting('weeklyBudget');
      setWeeklyBudget(budget ? Number(budget) : null);

      const savedTheme = await getSetting('themeMode');
      if (savedTheme) {
        setThemeMode(savedTheme);
      }

      const savedAccent = await getSetting('accentColor');
      if (savedAccent) {
        setAccentColor(savedAccent);
      }

      const savedCurrency = await getSetting('currency');
      if (savedCurrency) {
        setCurrency(savedCurrency);
      }

      const savedHaptics = await getSetting('hapticsEnabled');
      if (savedHaptics !== null) {
        setHapticsEnabled(savedHaptics === 'true');
      }

      const savedWidgets = await getSetting('widgetsConfig');
      if (savedWidgets) {
        try {
          setWidgetsConfig(JSON.parse(savedWidgets));
        } catch (e) {}
      }

      const clearedStr = await getSetting('clearedNotificationIds');
      const clearedIds = clearedStr ? JSON.parse(clearedStr) : [];

      const loadedNotifications = await getSetting('notifications');
      if (loadedNotifications) {
        const parsed = JSON.parse(loadedNotifications);
        const filtered = parsed.filter(n => !clearedIds.includes(n.id));
        setNotifications(filtered);
      } else {
        // No dummy data in notifications
        setNotifications([]);
        await setSetting('notifications', JSON.stringify([]));
      }
    } catch (error) {
      console.error('Context: Failed to load settings', error);
    }
  };

  const updateWeeklyBudget = async (amount) => {
    try {
      await setSetting('weeklyBudget', amount.toString());
      setWeeklyBudget(Number(amount));
    } catch (error) {
      console.error('Context: Failed to update weekly budget', error);
    }
  };

  const updateThemeMode = async (mode) => {
    try {
      setThemeMode(mode);
      await setSetting('themeMode', mode);
    } catch (e) {
      console.error('Failed to save theme mode', e);
    }
  };

  const updateAccentColor = async (color) => {
    try {
      setAccentColor(color);
      await setSetting('accentColor', color);
    } catch (e) {
      console.error('Failed to save accent color', e);
    }
  };

  const updateCurrency = async (curr) => {
    try {
      setCurrency(curr);
      await setSetting('currency', curr);
    } catch (e) {
      console.error('Failed to save currency', e);
    }
  };

  const updateHaptics = async (enabled) => {
    try {
      setHapticsEnabled(enabled);
      await setSetting('hapticsEnabled', enabled ? 'true' : 'false');
    } catch (e) {
      console.error('Failed to save haptics', e);
    }
  };

  const updateWidgets = async (config) => {
    try {
      setWidgetsConfig(config);
      await setSetting('widgetsConfig', JSON.stringify(config));
    } catch (e) {
      console.error('Failed to save widgets config', e);
    }
  };

  const triggerInsightGeneration = async () => {
    try {
      const currentBudget = weeklyBudget;
      const generated = generateFinancialInsights(expenses, currentBudget);

      const clearedStr = await getSetting('clearedNotificationIds');
      const clearedIds = clearedStr ? JSON.parse(clearedStr) : [];

      const filtered = generated.filter(n => !clearedIds.includes(n.id));

      setNotifications(filtered);
      await setSetting('notifications', JSON.stringify(filtered));

      const alertNotification = filtered.find(n => !n.read) || filtered[0];
      if (alertNotification) {
        await triggerSystemNotification(
          alertNotification.title,
          alertNotification.description.split('\n')[0]
        );
      }
    } catch (error) {
      console.error('Context: Failed to generate insights', error);
    }
  };

  const markNotificationAsRead = async (id) => {
    try {
      setNotifications(prev => {
        const updated = prev.map(n => n.id === id ? { ...n, read: true } : n);
        setSetting('notifications', JSON.stringify(updated));
        return updated;
      });
    } catch (error) {
      console.error('Context: Failed to mark notification as read', error);
    }
  };

  const clearAllNotifications = async () => {
    try {
      const currentIds = notifications.map(n => n.id);
      const clearedStr = await getSetting('clearedNotificationIds');
      const clearedIds = clearedStr ? JSON.parse(clearedStr) : [];
      const updatedClearedIds = Array.from(new Set([...clearedIds, ...currentIds]));

      await setSetting('clearedNotificationIds', JSON.stringify(updatedClearedIds));

      setNotifications([]);
      await setSetting('notifications', JSON.stringify([]));
    } catch (error) {
      console.error('Context: Failed to clear notifications', error);
    }
  };

  // Reload everything
  const reloadData = async () => {
    await loadAccounts();
    await loadSettings();
    await loadBudgets();
    await loadSavingsGoals();
    await loadRecurring();
    await loadCategories();
    // Also process any recurring transactions due
    await processDueRecurringTransactions();
  };

  // On mount
  useEffect(() => {
    loadAccounts();
    loadSettings();
    loadBudgets();
    loadSavingsGoals();
    loadRecurring();
    loadCategories();
    processDueRecurringTransactions();
  }, []);

  // When selectedAccount changes
  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  // When expenses or weeklyBudget changes, regenerate insights
  useEffect(() => {
    if (selectedAccount) {
      triggerInsightGeneration();
    }
  }, [expenses, weeklyBudget]);

  // Total balance across all accounts
  const totalBalance = accounts.reduce((sum, acc) => sum + (acc.balance || 0), 0);

  const value = {
    accounts,
    selectedAccount,
    expenses,
    allTransactions,
    totalBalance,
    loading,
    isDarkMode,
    themeMode,
    accentColor,
    currency,
    hapticsEnabled,
    widgetsConfig,
    weeklyBudget,
    budgets,
    savingsGoals,
    recurringTransactions,
    categories,
    notifications,
    setSelectedAccount,
    setIsDarkMode,
    setThemeMode: updateThemeMode,
    setAccentColor: updateAccentColor,
    setCurrency: updateCurrency,
    setHapticsEnabled: updateHaptics,
    setWidgetsConfig: updateWidgets,
    triggerHaptic,
    updateWeeklyBudget,
    reloadData,
    reloadBudgets: loadBudgets,
    reloadSavingsGoals: loadSavingsGoals,
    reloadRecurring: loadRecurring,
    reloadCategories: loadCategories,
    triggerInsightGeneration,
    markNotificationAsRead,
    clearAllNotifications,
  };

  return (
    <WalletContext.Provider value={value}>
      {children}
    </WalletContext.Provider>
  );
};

export const useWallet = () => useContext(WalletContext);
