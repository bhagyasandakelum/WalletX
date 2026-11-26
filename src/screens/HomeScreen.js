import React, { useState, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  TextInput,
  Modal,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
  ToastAndroid
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useWallet } from '../context/WalletContext';

import {
  addAccount as addAccountService,
  deleteAccount as deleteAccountService,
  updateAccount as updateAccountService,
  addExpense as addExpenseService,
  deleteExpense as deleteExpenseService,
  updateExpense as updateExpenseService,
} from '../services/expenseService';

import ScreenWrapper from '../components/ScreenWrapper';
import Card from '../components/Card';
import AppButton from '../components/AppButton';
import ExpenseItem from '../components/ExpenseItem';
import Footer from '../components/Footer';

const CATEGORIES = [
  'Food',
  'Transport',
  'Shopping',
  'Bills',
  'Entertainment',
  'Health',
  'Education',
  'Salary',
  'Investment',
  'Freelance',
  'Others'
];

export default function HomeScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const {
    accounts,
    selectedAccount,
    expenses,
    totalBalance,
    setSelectedAccount,
    reloadData,
    weeklyBudget,
    isDarkMode,
    accentColor,
    currency,
    widgetsConfig,
    triggerHaptic
  } = useWallet();

  /* ---------------- BACK HANDLER TO EXIT ---------------- */
  const backPressCount = useRef(0);

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (backPressCount.current === 1) {
          BackHandler.exitApp();
          return true;
        }

        backPressCount.current = 1;
        if (Platform.OS === 'android') {
          ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
        }

        setTimeout(() => {
          backPressCount.current = 0;
        }, 2000);

        return true;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => subscription.remove();
    }, [])
  );

  /* ---------------- MODAL STATES ---------------- */
  const [showAccounts, setShowAccounts] = useState(false);
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [isEditingAccount, setIsEditingAccount] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [transactionType, setTransactionType] = useState('expense'); // 'expense' | 'income'

  /* ---------------- SEARCH, FILTER & SORT ---------------- */
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilterCategory, setSelectedFilterCategory] = useState('All');
  const [selectedFilterType, setSelectedFilterType] = useState('All'); // 'All' | 'expense' | 'income'
  const [sortBy, setSortBy] = useState('date-desc'); // 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'
  const [showSortModal, setShowSortModal] = useState(false);

  /* ---------------- FORM STATE ---------------- */
  const [newAccountName, setNewAccountName] = useState('');
  const [newAccountBalance, setNewAccountBalance] = useState('');

  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Others');
  const [editingExpense, setEditingExpense] = useState(null);

  /* ---------------- THEME COLORS ---------------- */
  const theme = isDarkMode ? {
    bg: '#111827',
    cardBg: '#1f2937',
    text: '#f9fafb',
    subText: '#9ca3af',
    border: '#374151',
    inputBg: '#2d3748',
    chipBg: '#2d3748',
  } : {
    bg: '#fdfbfb',
    cardBg: '#ffffff',
    text: '#111827',
    subText: '#6b7280',
    border: '#f3f4f6',
    inputBg: '#f9fafb',
    chipBg: '#f3f4f6',
  };

  /* ---------------- MONTHLY SPENDING OVERVIEW ---------------- */
  const monthlyStats = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    let income = 0;
    let expense = 0;

    expenses.forEach(e => {
      const d = new Date(e.date);
      if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
        if (e.type === 'income') {
          income += e.amount;
        } else {
          expense += e.amount;
        }
      }
    });

    const net = income - expense;
    return { income, expense, net };
  }, [expenses]);

  /* ---------------- WEEKLY BUDGET PROGRESS ---------------- */
  const weeklyBudgetStats = useMemo(() => {
    if (!weeklyBudget || weeklyBudget <= 0) return null;

    const now = new Date();
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());

    const spent = expenses.reduce((sum, exp) => {
      if (exp.type === 'income') return sum;
      const d = new Date(exp.date);
      if (d >= startOfWeek) {
        return sum + exp.amount;
      }
      return sum;
    }, 0);

    const left = Math.max(0, weeklyBudget - spent);
    const progress = Math.min(1, spent / weeklyBudget);
    const percent = Math.round(progress * 100);

    return { spent, left, limit: weeklyBudget, progress, percent };
  }, [expenses, weeklyBudget]);

  /* ---------------- FILTERED & GROUPED TRANSACTIONS ---------------- */
  const filteredTransactions = useMemo(() => {
    let list = [...expenses];

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(item => item.title && item.title.toLowerCase().includes(q));
    }

    // Type filter
    if (selectedFilterType !== 'All') {
      list = list.filter(item => (item.type || 'expense') === selectedFilterType);
    }

    // Category filter
    if (selectedFilterCategory !== 'All') {
      list = list.filter(item => item.category === selectedFilterCategory);
    }

    // Sort
    list.sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      if (sortBy === 'date-desc') return dateB - dateA;
      if (sortBy === 'date-asc') return dateA - dateB;
      if (sortBy === 'amount-desc') return b.amount - a.amount;
      if (sortBy === 'amount-asc') return a.amount - b.amount;
      return 0;
    });

    return list;
  }, [expenses, searchQuery, selectedFilterType, selectedFilterCategory, sortBy]);

  // Group by date
  const groupedData = useMemo(() => {
    const groups = {};
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    filteredTransactions.forEach(item => {
      const itemDate = new Date(item.date);
      let dateKey = itemDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

      if (
        itemDate.getDate() === today.getDate() &&
        itemDate.getMonth() === today.getMonth() &&
        itemDate.getFullYear() === today.getFullYear()
      ) {
        dateKey = 'Today';
      } else if (
        itemDate.getDate() === yesterday.getDate() &&
        itemDate.getMonth() === yesterday.getMonth() &&
        itemDate.getFullYear() === yesterday.getFullYear()
      ) {
        dateKey = 'Yesterday';
      }

      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(item);
    });

    // Flatten to list with headers
    const flattened = [];
    Object.keys(groups).forEach(dateHeader => {
      flattened.push({ type: 'header', title: dateHeader, id: `header-${dateHeader}` });
      groups[dateHeader].forEach(item => {
        flattened.push({ type: 'item', ...item });
      });
    });

    return flattened;
  }, [filteredTransactions]);

  /* ---------------- HANDLERS ---------------- */
  const handleSaveAccount = async () => {
    if (!newAccountName || !newAccountBalance) return;
    try {
      triggerHaptic();
      if (isEditingAccount && selectedAccount) {
        await updateAccountService(selectedAccount.id, newAccountName, Number(newAccountBalance));
      } else {
        await addAccountService(newAccountName, Number(newAccountBalance));
      }
      await reloadData();
      setNewAccountName('');
      setNewAccountBalance('');
      setShowAddAccount(false);
      setIsEditingAccount(false);
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Could not save account');
    }
  };

  const openEditAccount = () => {
    if (!selectedAccount) return;
    triggerHaptic();
    setNewAccountName(selectedAccount.name);
    setNewAccountBalance(selectedAccount.balance.toString());
    setIsEditingAccount(true);
    setShowAddAccount(true);
  };

  const openAddAccount = () => {
    triggerHaptic();
    setNewAccountName('');
    setNewAccountBalance('');
    setIsEditingAccount(false);
    setShowAddAccount(true);
  };

  const openAddTransaction = (type = 'expense') => {
    triggerHaptic();
    setTransactionType(type);
    setExpenseTitle('');
    setExpenseAmount('');
    setExpenseCategory(type === 'income' ? 'Income' : 'Others');
    setEditingExpense(null);
    setShowAddModal(true);
  };

  const openEditExpense = (expense) => {
    triggerHaptic();
    const type = expense.type || (expense.category === 'Income' ? 'income' : 'expense');
    setTransactionType(type);
    setExpenseTitle(expense.title);
    setExpenseAmount(expense.amount.toString());
    setExpenseCategory(type === 'income' ? 'Income' : (expense.category || 'Others'));
    setEditingExpense(expense);
    setShowAddModal(true);
  };

  const handleSaveExpense = async () => {
    if (!expenseTitle || !expenseAmount || !selectedAccount) return;
    try {
      triggerHaptic();
      const amountNum = Number(expenseAmount);

      // Check weekly budget limit warning for expenses
      if (transactionType === 'expense' && weeklyBudget && weeklyBudget > 0) {
        const now = new Date();
        const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());

        const thisWeekTotal = expenses.reduce((sum, exp) => {
          if (exp.type === 'income') return sum;
          if (editingExpense && exp.id === editingExpense.id) return sum;
          const expDate = new Date(exp.date);
          if (expDate >= startOfWeek) {
            return sum + exp.amount;
          }
          return sum;
        }, 0);

        if (thisWeekTotal + amountNum > weeklyBudget) {
          Alert.alert(
            'Budget Exceeded! ⚠️',
            `You have exceeded your weekly budget of රු ${weeklyBudget.toFixed(2)}.`
          );
        }
      }

      const categoryToSave = transactionType === 'income' ? 'Income' : (expenseCategory || 'Others');

      if (editingExpense) {
        await updateExpenseService(
          editingExpense.id,
          expenseTitle,
          amountNum,
          categoryToSave,
          transactionType
        );
      } else {
        await addExpenseService(
          expenseTitle,
          amountNum,
          categoryToSave,
          selectedAccount.id,
          transactionType
        );
      }

      await reloadData();
      setExpenseTitle('');
      setExpenseAmount('');
      setExpenseCategory('Others');
      setEditingExpense(null);
      setShowAddModal(false);
    } catch (e) {
      console.error(e);
      Alert.alert('Error', editingExpense ? 'Could not update expense' : 'Could not add expense');
    }
  };

  const handleDeleteAccount = (acc) => {
    triggerHaptic();
    Alert.alert(
      'Delete Account',
      'This will delete the account and ALL associated expenses permanently.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAccountService(acc.id);
              await reloadData();
            } catch (e) {
              console.error(e);
              Alert.alert('Error', 'Could not delete account');
            }
          },
        },
      ]
    );
  };

  const handleDeleteExpense = async (id) => {
    try {
      triggerHaptic();
      await deleteExpenseService(id);
      await reloadData();
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Could not delete expense');
    }
  };

  /* ---------------- RENDER HEADER COMPONENT FOR FLATLIST ---------------- */
  const renderListHeader = () => (
    <View>
      {/* 1. TOTAL BALANCE ACROSS ALL ACCOUNTS (WIDGET) */}
      {widgetsConfig?.totalBalance !== false && accounts.length > 0 && (
        <View style={[styles.netBalanceBanner, { backgroundColor: isDarkMode ? '#1e293b' : '#f0fdf4' }]}>
          <View style={styles.netBalanceLeft}>
            <Text style={[styles.netBalanceLabel, { color: isDarkMode ? '#94a3b8' : '#166534' }]}>
              Total Balance (All Accounts)
            </Text>
            <Text style={[styles.netBalanceValue, { color: isDarkMode ? '#f8fafc' : '#14532d' }]}>
              Total: {currency} {Math.round(totalBalance).toLocaleString()}
            </Text>
          </View>
          <View style={[styles.netBalanceIcon, { backgroundColor: accentColor + '20' }]}>
            <Feather name="shield" size={18} color={accentColor} />
          </View>
        </View>
      )}

      {/* 2. SELECTED ACCOUNT CARD */}
      <Card style={styles.accountCard}>
        <View style={styles.accountHeader}>
          <Pressable onPress={() => { triggerHaptic(); setShowAccounts(!showAccounts); }} style={styles.accountSelector}>
            <Text style={styles.accountLabel}>Current Balance</Text>
            <View style={styles.accountNameRow}>
              <Text style={styles.accountName}>
                {selectedAccount ? selectedAccount.name : 'No Account'}
              </Text>
              <Text style={styles.arrow}>▼</Text>
            </View>
          </Pressable>
          {selectedAccount && (
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Pressable
                style={styles.iconActionBtn}
                onPress={openEditAccount}
                hitSlop={15}
                accessibilityLabel="Edit Account"
              >
                <Text style={styles.trashIcon}>✏️</Text>
              </Pressable>
              <Pressable
                style={styles.iconActionBtn}
                onPress={() => handleDeleteAccount(selectedAccount)}
                hitSlop={15}
                accessibilityLabel="Delete Account"
              >
                <Text style={styles.trashIcon}>🗑️</Text>
              </Pressable>
            </View>
          )}
        </View>

        <Text style={styles.balance}>
          {currency} {selectedAccount ? selectedAccount.balance.toFixed(2) : '0.00'}
        </Text>

        {showAccounts && (
          <View style={styles.accountDropdown}>
            <Text style={styles.dropdownTitle}>Switch Account</Text>
            {accounts.map(acc => (
              <Pressable
                key={acc.id}
                style={[styles.dropdownItem, acc.id === selectedAccount?.id && styles.dropdownItemActive]}
                onPress={() => {
                  triggerHaptic();
                  setSelectedAccount(acc);
                  setShowAccounts(false);
                }}
              >
                <Text style={styles.dropdownItemText}>{acc.name}</Text>
                <Text style={styles.dropdownItemBalance}>{currency} {acc.balance.toFixed(2)}</Text>
              </Pressable>
            ))}
            <AppButton
              title="+ New Account"
              onPress={() => { setShowAccounts(false); openAddAccount(); }}
              style={{ marginTop: 10 }}
              color={[accentColor, accentColor]}
            />
          </View>
        )}
      </Card>

      {/* 3. QUICK ACTION BUTTONS */}
      {widgetsConfig?.quickActions !== false && (
        <View style={styles.quickActionsContainer}>
          <Pressable
            style={[styles.quickActionBtn, { backgroundColor: '#fee2e2' }]}
            onPress={() => selectedAccount ? openAddTransaction('expense') : Alert.alert('Error', 'Please create an account first')}
          >
            <View style={[styles.quickActionIconBg, { backgroundColor: '#ef4444' }]}>
              <Feather name="arrow-up-right" size={18} color="#fff" />
            </View>
            <Text style={[styles.quickActionText, { color: '#991b1b' }]}>Outflow</Text>
          </Pressable>

          <Pressable
            style={[styles.quickActionBtn, { backgroundColor: '#ecfdf5' }]}
            onPress={() => selectedAccount ? openAddTransaction('income') : Alert.alert('Error', 'Please create an account first')}
          >
            <View style={[styles.quickActionIconBg, { backgroundColor: '#10b981' }]}>
              <Feather name="arrow-down-left" size={18} color="#fff" />
            </View>
            <Text style={[styles.quickActionText, { color: '#065f46' }]}>+ Income</Text>
          </Pressable>

          <Pressable
            style={[styles.quickActionBtn, { backgroundColor: '#eff6ff' }]}
            onPress={() => navigation.navigate('Stats')}
          >
            <View style={[styles.quickActionIconBg, { backgroundColor: '#3b82f6' }]}>
              <Feather name="bar-chart-2" size={18} color="#fff" />
            </View>
            <Text style={[styles.quickActionText, { color: '#1e40af' }]}>Analytics</Text>
          </Pressable>

          <Pressable
            style={[styles.quickActionBtn, { backgroundColor: '#f5f3ff' }]}
            onPress={() => navigation.navigate('Budget')}
          >
            <View style={[styles.quickActionIconBg, { backgroundColor: '#8b5cf6' }]}>
              <Feather name="target" size={18} color="#fff" />
            </View>
            <Text style={[styles.quickActionText, { color: '#5b21b6' }]}>Budgets</Text>
          </Pressable>
        </View>
      )}

      {/* 4. MONTHLY SPENDING OVERVIEW (WIDGET) */}
      {widgetsConfig?.monthlyOverview !== false && selectedAccount && (
        <View style={[styles.monthlyOverviewCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <View style={styles.monthlyHeader}>
            <Text style={[styles.monthlyTitle, { color: theme.text }]}>Monthly Overview</Text>
            <Text style={[styles.monthlySub, { color: theme.subText }]}>
              Net: <Text style={{ color: monthlyStats.net >= 0 ? '#10b981' : '#ef4444', fontWeight: '700' }}>
                {monthlyStats.net >= 0 ? '+' : ''}{currency} {Math.round(monthlyStats.net).toLocaleString()}
              </Text>
            </Text>
          </View>
          <View style={styles.monthlyRow}>
            <View style={styles.monthlyCol}>
              <Text style={[styles.monthlyColLabel, { color: theme.subText }]}>Income</Text>
              <Text style={[styles.monthlyColValue, { color: '#10b981' }]}>
                +{currency} {Math.round(monthlyStats.income).toLocaleString()}
              </Text>
            </View>
            <View style={[styles.monthlyDivider, { backgroundColor: theme.border }]} />
            <View style={styles.monthlyCol}>
              <Text style={[styles.monthlyColLabel, { color: theme.subText }]}>Expenses</Text>
              <Text style={[styles.monthlyColValue, { color: '#ef4444' }]}>
                -{currency} {Math.round(monthlyStats.expense).toLocaleString()}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* 5. WEEKLY BUDGET PROGRESS (WIDGET) */}
      {widgetsConfig?.weeklyBudget !== false && weeklyBudgetStats && (
        <Pressable
          onPress={() => navigation.navigate('Budget')}
          style={[styles.weeklyBudgetCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
        >
          <View style={styles.weeklyBudgetHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Feather name="pie-chart" size={16} color={accentColor} />
              <Text style={[styles.weeklyBudgetTitle, { color: theme.text }]}>Weekly Budget Progress</Text>
            </View>
            <Text style={[styles.weeklyBudgetPercent, { color: weeklyBudgetStats.progress > 0.9 ? '#ef4444' : accentColor }]}>
              {weeklyBudgetStats.percent}%
            </Text>
          </View>

          <View style={[styles.progressBarBg, { backgroundColor: isDarkMode ? '#374151' : '#e5e7eb' }]}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${weeklyBudgetStats.percent}%`,
                  backgroundColor: weeklyBudgetStats.progress > 0.9 ? '#ef4444' : weeklyBudgetStats.progress > 0.7 ? '#f59e0b' : accentColor
                }
              ]}
            />
          </View>

          <View style={styles.weeklyBudgetFooter}>
            <Text style={[styles.weeklyBudgetFootText, { color: theme.subText }]}>
              Spent: {currency} {weeklyBudgetStats.spent.toFixed(2)}
            </Text>
            <Text style={[styles.weeklyBudgetFootText, { color: weeklyBudgetStats.progress > 0.9 ? '#ef4444' : '#10b981' }]}>
              Left: {currency} {weeklyBudgetStats.left.toFixed(2)}
            </Text>
          </View>
        </Pressable>
      )}

      {/* 6. TRANSACTIONS SEARCH & FILTERS BAR */}
      <View style={styles.searchSection}>
        <View style={[styles.searchBar, { backgroundColor: theme.inputBg, borderColor: theme.border }]}>
          <Feather name="search" size={16} color={theme.subText} style={{ marginRight: 8 }} />
          <TextInput
            placeholder="Search expenses..."
            placeholderTextColor={theme.subText}
            style={[styles.searchInput, { color: theme.text }]}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={10}>
              <Feather name="x" size={16} color={theme.subText} />
            </Pressable>
          )}
        </View>

        <Pressable
          style={[styles.sortBtn, { backgroundColor: theme.inputBg, borderColor: theme.border }]}
          onPress={() => setShowSortModal(true)}
        >
          <Feather name="sliders" size={16} color={accentColor} />
        </Pressable>
      </View>

      {/* FILTER PILLS (Type: All, Expense, Income) */}
      <View style={styles.filterPillsRow}>
        {['All', 'expense', 'income'].map(type => (
          <Pressable
            key={type}
            style={[
              styles.filterPill,
              selectedFilterType === type && { backgroundColor: accentColor, borderColor: accentColor }
            ]}
            onPress={() => { triggerHaptic(); setSelectedFilterType(type); }}
          >
            <Text style={[
              styles.filterPillText,
              selectedFilterType === type && { color: '#ffffff', fontWeight: '700' }
            ]}>
              {type === 'All' ? 'All' : type === 'expense' ? 'Expenses' : 'Income'}
            </Text>
          </Pressable>
        ))}

        {selectedFilterCategory !== 'All' && (
          <Pressable
            style={[styles.filterPill, { backgroundColor: '#e0f2fe', borderColor: '#38bdf8' }]}
            onPress={() => setSelectedFilterCategory('All')}
          >
            <Text style={{ color: '#0369a1', fontSize: 12, fontWeight: '600' }}>
              {selectedFilterCategory} ✕
            </Text>
          </Pressable>
        )}
      </View>

      {/* SECTION TITLE */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Recent Transactions</Text>
        <Pressable onPress={() => navigation.navigate('Stats')}>
          <Text style={[styles.seeAll, { color: accentColor }]}>Stats ➔</Text>
        </Pressable>
      </View>
    </View>
  );

  /* ---------------- UI RENDER ---------------- */
  return (
    <ScreenWrapper>
      {/* APP HEADER */}
      <View style={styles.header}>
        <View style={styles.headerTitleContainer}>
          <Text style={[styles.appName, { color: theme.text }]}>WalletX</Text>
        </View>
      </View>

      {/* MAIN FLATLIST */}
      <FlatList
        data={groupedData}
        keyExtractor={item => item.id.toString()}
        ListHeaderComponent={renderListHeader}
        contentContainerStyle={{ paddingBottom: 160, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={[styles.emptyText, { color: theme.text }]}>No expenses yet.</Text>
            <Text style={[styles.emptySub, { color: theme.subText }]}>Add one to get started!</Text>
          </View>
        }
        renderItem={({ item }) => {
          if (item.type === 'header') {
            return (
              <View style={styles.dateHeaderRow}>
                <Text style={[styles.dateHeaderText, { color: theme.subText }]}>{item.title}</Text>
              </View>
            );
          }
          return (
            <ExpenseItem item={item} onEdit={openEditExpense} onDelete={handleDeleteExpense} />
          );
        }}
      />

      {/* FOOTER */}
      <Footer />

      {/* FLOATING ACTION BUTTON */}
      <View style={[styles.fabContainer, { bottom: 125 + insets.bottom }]}>
        <AppButton
          title="+ Expense"
          onPress={() => selectedAccount ? openAddTransaction('expense') : Alert.alert('Error', 'Please create an account first')}
          style={styles.fab}
          color={[accentColor, accentColor]}
        />
      </View>

      {/* ADD / EDIT ACCOUNT MODAL */}
      <Modal visible={showAddAccount} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: theme.cardBg }]}>
              <Text style={[styles.modalHeader, { color: theme.text }]}>
                {isEditingAccount ? 'Edit Account' : 'New Account'}
              </Text>
              <TextInput
                placeholder="Account Name (e.g., Bank)"
                placeholderTextColor={theme.subText}
                style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
                value={newAccountName}
                onChangeText={setNewAccountName}
              />
              <TextInput
                placeholder="Balance"
                placeholderTextColor={theme.subText}
                style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
                keyboardType="numeric"
                value={newAccountBalance}
                onChangeText={setNewAccountBalance}
              />
              <View style={styles.modalButtons}>
                <Pressable
                  style={[styles.cancelButton, { borderColor: theme.border }]}
                  onPress={() => setShowAddAccount(false)}
                >
                  <Text style={[styles.cancelText, { color: theme.text }]}>Cancel</Text>
                </Pressable>
                <AppButton
                  title={isEditingAccount ? 'Save Changes' : 'Create Account'}
                  onPress={handleSaveAccount}
                  style={{ flex: 1 }}
                  color={[accentColor, accentColor]}
                />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ADD / EDIT TRANSACTION MODAL */}
      <Modal visible={showAddModal} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: theme.cardBg, paddingBottom: Math.max(insets.bottom, 20) + 20 }]}>
              <Text style={[styles.modalHeader, { color: theme.text }]}>
                {editingExpense
                  ? (transactionType === 'income' ? 'Edit Income' : 'Edit Expense')
                  : (transactionType === 'income' ? 'New Income' : 'New Expense')}
              </Text>

              {/* Type Switcher */}
              <View style={[styles.modalTypeRow, { backgroundColor: theme.inputBg }]}>
                <Pressable
                  style={[
                    styles.modalTypeBtn,
                    transactionType === 'expense' && { backgroundColor: '#ef4444' }
                  ]}
                  onPress={() => { triggerHaptic(); setTransactionType('expense'); }}
                >
                  <Text style={[
                    styles.modalTypeBtnText,
                    transactionType === 'expense' && { color: '#ffffff', fontWeight: '700' }
                  ]}>Expense</Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.modalTypeBtn,
                    transactionType === 'income' && { backgroundColor: '#10b981' }
                  ]}
                  onPress={() => { triggerHaptic(); setTransactionType('income'); }}
                >
                  <Text style={[
                    styles.modalTypeBtnText,
                    transactionType === 'income' && { color: '#ffffff', fontWeight: '700' }
                  ]}>Income</Text>
                </Pressable>
              </View>

              <Text style={[styles.label, { color: theme.text }]}>
                {transactionType === 'income' ? 'Income Source' : 'Description'}
              </Text>
              <TextInput
                placeholder={transactionType === 'income' ? 'Income source' : 'What did you buy?'}
                placeholderTextColor={theme.subText}
                style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
                value={expenseTitle}
                onChangeText={setExpenseTitle}
              />
              <TextInput
                placeholder="Amount"
                placeholderTextColor={theme.subText}
                style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
                keyboardType="numeric"
                value={expenseAmount}
                onChangeText={setExpenseAmount}
              />

              {transactionType === 'expense' && (
                <>
                  <Text style={[styles.label, { color: theme.text }]}>Category</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
                    {CATEGORIES.map(cat => (
                      <Pressable
                        key={cat}
                        onPress={() => { triggerHaptic(); setExpenseCategory(cat); }}
                        style={[
                          styles.categoryChip,
                          { backgroundColor: theme.chipBg },
                          expenseCategory === cat && { backgroundColor: accentColor + '20', borderColor: accentColor }
                        ]}
                      >
                        <Text style={[
                          styles.categoryChipText,
                          { color: theme.subText },
                          expenseCategory === cat && { color: accentColor, fontWeight: '700' }
                        ]}>
                          {cat}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </>
              )}

              <View style={styles.modalButtons}>
                <Pressable
                  style={[styles.cancelButton, { borderColor: theme.border }]}
                  onPress={() => { setShowAddModal(false); setEditingExpense(null); }}
                >
                  <Text style={[styles.cancelText, { color: theme.text }]}>Cancel</Text>
                </Pressable>
                <AppButton
                  title={editingExpense ? 'Save Changes' : (transactionType === 'income' ? 'Add Income' : 'Add Expense')}
                  onPress={handleSaveExpense}
                  style={{ flex: 1 }}
                  color={
                    editingExpense
                      ? ['#3b82f6', '#2563eb']
                      : (transactionType === 'income' ? ['#10b981', '#059669'] : ['#ef4444', '#dc2626'])
                  }
                />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* SORT MODAL */}
      <Modal visible={showSortModal} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setShowSortModal(false)}>
          <View style={[styles.sortModalBox, { backgroundColor: theme.cardBg }]}>
            <Text style={[styles.sortModalTitle, { color: theme.text }]}>Sort Transactions</Text>
            {[
              { id: 'date-desc', label: 'Date: Newest First' },
              { id: 'date-asc', label: 'Date: Oldest First' },
              { id: 'amount-desc', label: 'Amount: Highest First' },
              { id: 'amount-asc', label: 'Amount: Lowest First' },
            ].map(opt => (
              <Pressable
                key={opt.id}
                style={[styles.sortOption, sortBy === opt.id && { backgroundColor: accentColor + '15' }]}
                onPress={() => {
                  triggerHaptic();
                  setSortBy(opt.id);
                  setShowSortModal(false);
                }}
              >
                <Text style={[
                  styles.sortOptionText,
                  { color: theme.text },
                  sortBy === opt.id && { color: accentColor, fontWeight: '700' }
                ]}>
                  {opt.label}
                </Text>
                {sortBy === opt.id && <Feather name="check" size={16} color={accentColor} />}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleContainer: {
    alignItems: 'center',
  },
  appName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
  },

  netBalanceBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 12,
  },
  netBalanceLeft: {
    flex: 1,
  },
  netBalanceLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  netBalanceValue: {
    fontSize: 20,
    fontWeight: '800',
    marginTop: 2,
  },
  netBalanceIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },

  accountCard: {
    marginBottom: 14,
    padding: 22,
  },
  accountHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  accountSelector: {
    flex: 1,
    marginRight: 10,
  },
  accountLabel: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 3,
  },
  accountNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  accountName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#374151',
  },
  arrow: { fontSize: 12, color: '#9ca3af' },
  iconActionBtn: {
    padding: 6,
  },
  trashIcon: { fontSize: 16 },
  balance: {
    fontSize: 34,
    fontWeight: '800',
    color: '#111827',
    marginTop: 6,
  },

  accountDropdown: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  dropdownTitle: {
    fontSize: 13,
    color: '#9ca3af',
    marginBottom: 8,
    fontWeight: '600',
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  dropdownItemActive: {
    backgroundColor: '#f3f4f6',
  },
  dropdownItemText: {
    fontSize: 15,
    color: '#374151',
    fontWeight: '600',
  },
  dropdownItemBalance: {
    fontSize: 15,
    color: '#6b7280',
  },

  quickActionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  quickActionBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 14,
    alignItems: 'center',
    gap: 6,
  },
  quickActionIconBg: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickActionText: {
    fontSize: 11,
    fontWeight: '700',
  },

  monthlyOverviewCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  monthlyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  monthlyTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  monthlySub: {
    fontSize: 12,
  },
  monthlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  monthlyCol: {
    flex: 1,
  },
  monthlyColLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  monthlyColValue: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  monthlyDivider: {
    width: 1,
    height: 32,
    marginHorizontal: 16,
  },

  weeklyBudgetCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  weeklyBudgetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  weeklyBudgetTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  weeklyBudgetPercent: {
    fontSize: 13,
    fontWeight: '800',
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  weeklyBudgetFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weeklyBudgetFootText: {
    fontSize: 11,
    fontWeight: '600',
  },

  searchSection: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  sortBtn: {
    width: 44,
    borderWidth: 1,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  filterPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#fff',
  },
  filterPillText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '600',
  },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  seeAll: {
    fontWeight: '600',
    fontSize: 13,
  },

  dateHeaderRow: {
    paddingVertical: 6,
    marginTop: 6,
    marginBottom: 4,
  },
  dateHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  emptyState: {
    marginTop: 30,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#374151',
  },
  emptySub: {
    color: '#9ca3af',
    marginTop: 4,
    fontSize: 13,
  },

  fabContainer: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 10,
    shadowColor: '#00D09C',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  fab: {
    width: 160,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
  },
  modalHeader: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 16,
  },
  modalTypeRow: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  modalTypeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalTypeBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  input: {
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    marginBottom: 14,
    color: '#111827',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  categoryScroll: {
    marginBottom: 18,
    maxHeight: 46,
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: '#f3f4f6',
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  categoryChipText: {
    color: '#6b7280',
    fontWeight: '500',
    fontSize: 13,
  },
  modalButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  cancelButton: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  cancelText: {
    fontWeight: '600',
    color: '#374151',
  },

  sortModalBox: {
    margin: 20,
    borderRadius: 20,
    padding: 20,
    alignSelf: 'stretch',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  sortModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 14,
  },
  sortOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 4,
  },
  sortOptionText: {
    fontSize: 15,
    fontWeight: '500',
  },
});
