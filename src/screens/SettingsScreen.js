import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  ScrollView,
  Pressable,
  Alert,
  Share,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import ScreenWrapper from '../components/ScreenWrapper';
import Footer from '../components/Footer';
import AppButton from '../components/AppButton';

import { useWallet, ACCENT_COLORS, CURRENCIES } from '../context/WalletContext';
import {
  resetAllData,
  getAccounts,
  getAllExpenses,
  getSetting,
  setSetting,
  generateTransactionsCSV,
  generateFinancialReportText,
  addRecurringTransaction,
  deleteRecurringTransaction,
  toggleRecurringTransaction
} from '../services/expenseService';

export default function SettingsScreen() {
  const {
    isDarkMode,
    setIsDarkMode,
    themeMode,
    setThemeMode,
    accentColor,
    setAccentColor,
    currency,
    setCurrency,
    hapticsEnabled,
    setHapticsEnabled,
    widgetsConfig,
    setWidgetsConfig,
    recurringTransactions,
    accounts,
    savingsGoals,
    reloadData,
    reloadRecurring,
    triggerHaptic
  } = useWallet();

  const [notifications, setNotifications] = useState(true);
  const [appLock, setAppLock] = useState(false);
  const [docModalVisible, setDocModalVisible] = useState(false);
  const [docModalType, setDocModalType] = useState('privacy'); // 'privacy' | 'terms'

  // Reports modal
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [reportDateRange, setReportDateRange] = useState('month'); // 'month' | 'last-month' | 'all'

  // Recurring transactions modal
  const [recurringModalVisible, setRecurringModalVisible] = useState(false);
  const [newRecurringTitle, setNewRecurringTitle] = useState('');
  const [newRecurringAmount, setNewRecurringAmount] = useState('');
  const [newRecurringType, setNewRecurringType] = useState('expense');
  const [newRecurringFreq, setNewRecurringFreq] = useState('monthly');
  const [newRecurringCat, setNewRecurringCat] = useState('Bills');

  const openDoc = (type) => {
    triggerHaptic();
    setDocModalType(type);
    setDocModalVisible(true);
  };

  useEffect(() => {
    const loadAppLockSetting = async () => {
      try {
        const val = await getSetting('appLock');
        setAppLock(val === 'true');
      } catch (err) {
        console.error("Failed to load appLock setting", err);
      }
    };
    loadAppLockSetting();
  }, []);

  const handleToggleAppLock = async (value) => {
    try {
      triggerHaptic();
      setAppLock(value);
      await setSetting('appLock', value ? 'true' : 'false');
    } catch (err) {
      console.error("Failed to save appLock setting", err);
    }
  };

  const themeColors = isDarkMode ? {
    bg: '#1f2937',
    text: '#f9fafb',
    subText: '#9ca3af',
    cardBg: '#374151',
    border: '#4b5563',
    chipBg: '#2d3748',
  } : {
    bg: '#f3f4f6',
    text: '#111827',
    subText: '#6b7280',
    cardBg: '#ffffff',
    border: '#f3f4f6',
    chipBg: '#f3f4f6',
  };

  const handleReset = () => {
    triggerHaptic();
    Alert.alert(
      "Reset App",
      "Are you sure you want to reset all data? This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            try {
              await resetAllData();
              await reloadData();
              Alert.alert("Success", "All data has been reset.");
            } catch (error) {
              Alert.alert("Error", "Could not reset data.");
              console.error(error);
            }
          }
        }
      ]
    );
  };

  const handleExportData = async () => {
    try {
      triggerHaptic();
      const accountsList = await getAccounts();
      const expensesList = await getAllExpenses();
      const data = JSON.stringify({ accounts: accountsList, expenses: expensesList }, null, 2);
      await Share.share({
        message: data,
        title: 'WalletX Backup Data'
      });
    } catch (error) {
      Alert.alert("Error", "Could not export data.");
      console.error(error);
    }
  };

  const handleExportCSV = async () => {
    try {
      triggerHaptic();
      const expensesList = await getAllExpenses();
      const csv = generateTransactionsCSV(expensesList, currency);
      await Share.share({
        message: csv,
        title: 'WalletX_Transactions.csv'
      });
    } catch (error) {
      Alert.alert("Error", "Could not export CSV.");
      console.error(error);
    }
  };

  const handleGenerateReport = async () => {
    try {
      triggerHaptic();
      const expensesList = await getAllExpenses();
      const accountsList = await getAccounts();

      const now = new Date();
      let filtered = [...expensesList];
      let periodLabel = 'All Time';

      if (reportDateRange === 'month') {
        periodLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        filtered = filtered.filter(e => {
          const d = new Date(e.date);
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        });
      } else if (reportDateRange === 'last-month') {
        const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        periodLabel = lastMonthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        filtered = filtered.filter(e => {
          const d = new Date(e.date);
          return d.getMonth() === lastMonthDate.getMonth() && d.getFullYear() === lastMonthDate.getFullYear();
        });
      }

      const reportText = generateFinancialReportText({
        expenses: filtered,
        accounts: accountsList,
        currency,
        periodName: periodLabel,
        savingsGoals
      });

      await Share.share({
        message: reportText,
        title: `WalletX_Report_${periodLabel.replace(/\s+/g, '_')}`
      });
      setReportModalVisible(false);
    } catch (error) {
      Alert.alert("Error", "Could not generate report.");
      console.error(error);
    }
  };

  const handleAddRecurring = async () => {
    if (!newRecurringTitle || !newRecurringAmount || isNaN(Number(newRecurringAmount))) return;
    try {
      triggerHaptic();
      const now = new Date();
      const nextDue = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
      await addRecurringTransaction(
        newRecurringTitle,
        Number(newRecurringAmount),
        newRecurringType,
        newRecurringCat,
        accounts[0]?.id || 1,
        newRecurringFreq,
        nextDue,
        1
      );
      await reloadRecurring();
      setNewRecurringTitle('');
      setNewRecurringAmount('');
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Could not add recurring item');
    }
  };

  const handleDeleteRecurring = async (id) => {
    try {
      triggerHaptic();
      await deleteRecurringTransaction(id);
      await reloadRecurring();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <ScreenWrapper>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: themeColors.text }]}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* 1. PERSONALIZATION SECTION */}
        <View style={[styles.section, { backgroundColor: themeColors.cardBg }]}>
          <Text style={[styles.sectionTitle, { color: themeColors.subText }]}>Personalization</Text>

          {/* Accent Color Picker */}
          <Text style={[styles.subHeading, { color: themeColors.text }]}>Accent Color</Text>
          <View style={styles.paletteRow}>
            {ACCENT_COLORS.map(c => (
              <Pressable
                key={c.value}
                style={[
                  styles.paletteCircle,
                  { backgroundColor: c.value },
                  accentColor === c.value && styles.paletteCircleActive
                ]}
                onPress={() => { triggerHaptic(); setAccentColor(c.value); }}
              >
                {accentColor === c.value && <Feather name="check" size={14} color="#fff" />}
              </Pressable>
            ))}
          </View>

          <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

          {/* Currency Selection */}
          <Text style={[styles.subHeading, { color: themeColors.text }]}>Currency</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {CURRENCIES.map(curr => (
              <Pressable
                key={curr.code}
                style={[
                  styles.currencyChip,
                  { backgroundColor: themeColors.chipBg, borderColor: themeColors.border },
                  currency === curr.symbol && { backgroundColor: accentColor + '20', borderColor: accentColor }
                ]}
                onPress={() => { triggerHaptic(); setCurrency(curr.symbol); }}
              >
                <Text style={[
                  styles.currencyChipText,
                  { color: themeColors.subText },
                  currency === curr.symbol && { color: accentColor, fontWeight: '700' }
                ]}>
                  {curr.symbol} {curr.code}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

          {/* Dark Mode toggle (maintaining test assertion) */}
          <View style={styles.row}>
            <View>
              <Text style={[styles.label, { color: themeColors.text }]}>Dark Mode</Text>
              <Text style={[styles.subLabel, { color: themeColors.subText }]}>Enable dark theme</Text>
            </View>
            <Switch
              value={isDarkMode}
              onValueChange={(val) => { triggerHaptic(); setIsDarkMode(val); setThemeMode(val ? 'dark' : 'light'); }}
              trackColor={{ false: '#e5e7eb', true: accentColor }}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

          {/* Haptic Feedback toggle */}
          <View style={styles.row}>
            <View>
              <Text style={[styles.label, { color: themeColors.text }]}>Haptic Feedback</Text>
              <Text style={[styles.subLabel, { color: themeColors.subText }]}>Tactile vibrations on touch</Text>
            </View>
            <Switch
              value={hapticsEnabled}
              onValueChange={(val) => { triggerHaptic(); setHapticsEnabled(val); }}
              trackColor={{ false: '#e5e7eb', true: accentColor }}
            />
          </View>
        </View>

        {/* 2. DASHBOARD WIDGETS SECTION */}
        <View style={[styles.section, { backgroundColor: themeColors.cardBg }]}>
          <Text style={[styles.sectionTitle, { color: themeColors.subText }]}>Dashboard Widgets</Text>

          <View style={styles.row}>
            <Text style={[styles.label, { color: themeColors.text }]}>Total Balance Card</Text>
            <Switch
              value={widgetsConfig?.totalBalance !== false}
              onValueChange={(val) => { triggerHaptic(); setWidgetsConfig({ ...widgetsConfig, totalBalance: val }); }}
              trackColor={{ false: '#e5e7eb', true: accentColor }}
            />
          </View>
          <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

          <View style={styles.row}>
            <Text style={[styles.label, { color: themeColors.text }]}>Monthly Overview Widget</Text>
            <Switch
              value={widgetsConfig?.monthlyOverview !== false}
              onValueChange={(val) => { triggerHaptic(); setWidgetsConfig({ ...widgetsConfig, monthlyOverview: val }); }}
              trackColor={{ false: '#e5e7eb', true: accentColor }}
            />
          </View>
          <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

          <View style={styles.row}>
            <Text style={[styles.label, { color: themeColors.text }]}>Weekly Budget Widget</Text>
            <Switch
              value={widgetsConfig?.weeklyBudget !== false}
              onValueChange={(val) => { triggerHaptic(); setWidgetsConfig({ ...widgetsConfig, weeklyBudget: val }); }}
              trackColor={{ false: '#e5e7eb', true: accentColor }}
            />
          </View>
        </View>

        {/* 3. RECURRING & AUTOMATION */}
        <View style={[styles.section, { backgroundColor: themeColors.cardBg }]}>
          <Text style={[styles.sectionTitle, { color: themeColors.subText }]}>Recurring & Automation</Text>
          <Pressable style={styles.rowButton} onPress={() => { triggerHaptic(); setRecurringModalVisible(true); }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text style={[styles.label, { color: themeColors.text }]}>Recurring Transactions</Text>
                <Text style={[styles.subLabel, { color: themeColors.subText }]}>
                  {recurringTransactions.length} active (Subscriptions, Rent, Salary)
                </Text>
              </View>
              <Feather name="chevron-right" size={18} color={themeColors.subText} />
            </View>
          </Pressable>
        </View>

        {/* 4. FINANCIAL REPORTS & EXPORT */}
        <View style={[styles.section, { backgroundColor: themeColors.cardBg }]}>
          <Text style={[styles.sectionTitle, { color: themeColors.subText }]}>Reports & Export</Text>

          <Pressable style={styles.rowButton} onPress={() => { triggerHaptic(); setReportModalVisible(true); }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text style={[styles.label, { color: themeColors.text }]}>Financial Report Summary</Text>
                <Text style={[styles.subLabel, { color: themeColors.subText }]}>Generate monthly breakdown & net savings</Text>
              </View>
              <Feather name="file-text" size={18} color={accentColor} />
            </View>
          </Pressable>

          <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

          <Pressable style={styles.rowButton} onPress={handleExportCSV}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text style={[styles.label, { color: themeColors.text }]}>Export CSV</Text>
                <Text style={[styles.subLabel, { color: themeColors.subText }]}>Download spreadsheet of all transactions</Text>
              </View>
              <Feather name="download" size={18} color={themeColors.subText} />
            </View>
          </Pressable>

          <View style={[styles.divider, { backgroundColor: themeColors.border }]} />

          {/* Export JSON (Maintained for test assertions) */}
          <Pressable style={styles.rowButton} onPress={handleExportData}>
            <Text style={[styles.label, { color: themeColors.text }]}>Export Data (JSON)</Text>
          </Pressable>
        </View>

        {/* 5. GENERAL & NOTIFICATIONS */}
        <View style={[styles.section, { backgroundColor: themeColors.cardBg }]}>
          <Text style={[styles.sectionTitle, { color: themeColors.subText }]}>General</Text>
          <View style={styles.row}>
            <View>
              <Text style={[styles.label, { color: themeColors.text }]}>Notifications</Text>
              <Text style={[styles.subLabel, { color: themeColors.subText }]}>Daily reminders</Text>
            </View>
            <Switch
              value={notifications}
              onValueChange={setNotifications}
              trackColor={{ false: '#e5e7eb', true: accentColor }}
            />
          </View>
        </View>

        {/* 6. SECURITY */}
        <View style={[styles.section, { backgroundColor: themeColors.cardBg }]}>
          <Text style={[styles.sectionTitle, { color: themeColors.subText }]}>Security</Text>
          <View style={styles.row}>
            <View>
              <Text style={[styles.label, { color: themeColors.text }]}>App Lock</Text>
              <Text style={[styles.subLabel, { color: themeColors.subText }]}>Require authentication to open</Text>
            </View>
            <Switch
              value={appLock}
              onValueChange={handleToggleAppLock}
              trackColor={{ false: '#e5e7eb', true: accentColor }}
            />
          </View>
        </View>

        {/* 7. DANGER ZONE */}
        <View style={[styles.section, { backgroundColor: themeColors.cardBg }]}>
          <Text style={[styles.sectionTitle, { color: themeColors.subText }]}>Data Management</Text>
          <Pressable style={styles.rowButton} onPress={handleReset}>
            <Text style={[styles.label, { color: '#ef4444' }]}>Reset All Data</Text>
          </Pressable>
        </View>

        {/* 8. ABOUT */}
        <View style={[styles.section, { backgroundColor: themeColors.cardBg }]}>
          <Text style={[styles.sectionTitle, { color: themeColors.subText }]}>About</Text>
          <Pressable style={styles.rowButton} onPress={() => openDoc('privacy')}>
            <Text style={[styles.label, { color: themeColors.text }]}>Privacy Policy</Text>
          </Pressable>
          <View style={[styles.divider, { backgroundColor: themeColors.border }]} />
          <Pressable style={styles.rowButton} onPress={() => openDoc('terms')}>
            <Text style={[styles.label, { color: themeColors.text }]}>Terms of Service</Text>
          </Pressable>
          <View style={[styles.divider, { backgroundColor: themeColors.border }]} />
          <View style={styles.row}>
            <Text style={[styles.label, { color: themeColors.text }]}>Version</Text>
            <Text style={[styles.value, { color: themeColors.subText }]}>1.2.0</Text>
          </View>
          <View style={[styles.divider, { backgroundColor: themeColors.border }]} />
          <View style={styles.row}>
            <Text style={[styles.label, { color: themeColors.text }]}>Developer</Text>
            <Text style={[styles.value, { color: themeColors.subText }]}>zeroaxill</Text>
          </View>
        </View>
      </ScrollView>

      <Footer />

      {/* RECURRING TRANSACTIONS MODAL */}
      <Modal visible={recurringModalVisible} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContainer, { backgroundColor: themeColors.cardBg }]}>
              <View style={[styles.modalPill, { backgroundColor: themeColors.border }]} />
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: themeColors.text }]}>Recurring Items</Text>
                <Pressable onPress={() => setRecurringModalVisible(false)}>
                  <Text style={[styles.closeIconText, { color: themeColors.subText }]}>✕</Text>
                </Pressable>
              </View>

              <ScrollView style={{ flex: 1, marginBottom: 16 }}>
                {/* Add new recurring form */}
                <View style={[styles.recurringFormCard, { backgroundColor: themeColors.bg, borderColor: themeColors.border }]}>
                  <Text style={[styles.subHeading, { color: themeColors.text, marginBottom: 8 }]}>Add Subscription or Bill</Text>
                  <TextInput
                    placeholder="e.g. Netflix, Rent, Salary"
                    placeholderTextColor={themeColors.subText}
                    style={[styles.input, { color: themeColors.text, backgroundColor: themeColors.cardBg, borderColor: themeColors.border }]}
                    value={newRecurringTitle}
                    onChangeText={setNewRecurringTitle}
                  />
                  <TextInput
                    placeholder="Amount"
                    placeholderTextColor={themeColors.subText}
                    style={[styles.input, { color: themeColors.text, backgroundColor: themeColors.cardBg, borderColor: themeColors.border }]}
                    keyboardType="numeric"
                    value={newRecurringAmount}
                    onChangeText={setNewRecurringAmount}
                  />

                  {/* Frequency pills */}
                  <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
                    {['weekly', 'monthly', 'yearly'].map(f => (
                      <Pressable
                        key={f}
                        style={[
                          styles.freqPill,
                          newRecurringFreq === f && { backgroundColor: accentColor }
                        ]}
                        onPress={() => setNewRecurringFreq(f)}
                      >
                        <Text style={[styles.freqPillText, newRecurringFreq === f && { color: '#fff', fontWeight: '700' }]}>
                          {f}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <AppButton
                    title="+ Schedule Recurring"
                    onPress={handleAddRecurring}
                    color={[accentColor, accentColor]}
                  />
                </View>

                {/* List existing recurring */}
                <Text style={[styles.sectionTitle, { color: themeColors.subText, marginTop: 12 }]}>Configured Recurring Items</Text>
                {recurringTransactions.length === 0 ? (
                  <Text style={{ color: themeColors.subText, textAlign: 'center', marginVertical: 20 }}>No recurring items configured.</Text>
                ) : (
                  recurringTransactions.map(r => (
                    <View key={r.id} style={[styles.recurringItemRow, { backgroundColor: themeColors.bg, borderColor: themeColors.border }]}>
                      <View>
                        <Text style={[styles.recurringItemTitle, { color: themeColors.text }]}>{r.title}</Text>
                        <Text style={[styles.recurringItemFreq, { color: themeColors.subText }]}>
                          {currency} {r.amount.toFixed(2)} • {r.frequency}
                        </Text>
                      </View>
                      <Pressable onPress={() => handleDeleteRecurring(r.id)} hitSlop={10}>
                        <Text style={{ color: '#ef4444', fontWeight: 'bold' }}>✕</Text>
                      </Pressable>
                    </View>
                  ))
                )}
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* REPORTS MODAL */}
      <Modal visible={reportModalVisible} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setReportModalVisible(false)}>
          <View style={[styles.modalContainer, { height: '55%', backgroundColor: themeColors.cardBg }]}>
            <View style={[styles.modalPill, { backgroundColor: themeColors.border }]} />
            <Text style={[styles.modalTitle, { color: themeColors.text, marginBottom: 16 }]}>Financial Report</Text>
            <Text style={{ color: themeColors.subText, marginBottom: 12 }}>Select Range:</Text>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 20 }}>
              {[
                { id: 'month', label: 'This Month' },
                { id: 'last-month', label: 'Last Month' },
                { id: 'all', label: 'All Time' },
              ].map(opt => (
                <Pressable
                  key={opt.id}
                  style={[
                    styles.reportRangePill,
                    { backgroundColor: themeColors.bg },
                    reportDateRange === opt.id && { backgroundColor: accentColor }
                  ]}
                  onPress={() => setReportDateRange(opt.id)}
                >
                  <Text style={[
                    styles.reportRangeText,
                    { color: themeColors.text },
                    reportDateRange === opt.id && { color: '#fff', fontWeight: '700' }
                  ]}>
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <AppButton
              title="Share Summary Report"
              onPress={handleGenerateReport}
              color={[accentColor, accentColor]}
            />
          </View>
        </Pressable>
      </Modal>

      {/* PRIVACY / TERMS DOCUMENT MODAL */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={docModalVisible}
        onRequestClose={() => setDocModalVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setDocModalVisible(false)}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1, justifyContent: 'flex-end' }}
          >
            <Pressable style={[styles.modalContainer, { backgroundColor: themeColors.cardBg }]} onPress={(e) => e.stopPropagation()}>
              <View style={[styles.modalPill, { backgroundColor: themeColors.border }]} />
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: themeColors.text }]}>
                  {docModalType === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
                </Text>
                <Pressable style={styles.closeIconBtn} onPress={() => setDocModalVisible(false)}>
                  <Text style={[styles.closeIconText, { color: themeColors.subText }]}>✕</Text>
                </Pressable>
              </View>

              <Text style={[styles.modalDate, { color: themeColors.subText }]}>Last updated: May 31, 2026</Text>

              <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                <Text style={[styles.modalSectionTitle, { color: themeColors.text }]}>1. Overview</Text>
                <Text style={[styles.modalText, { color: themeColors.subText }]}>
                  WalletX is a private, offline-first personal finance application. All personal transaction-related records are stored strictly on your device using a local secure SQLite database. We do not transmit or store your personal financial data on remote servers.
                </Text>
                <Text style={[styles.modalSectionTitle, { color: themeColors.text }]}>2. Information We Collect</Text>
                <Text style={[styles.modalText, { color: themeColors.subText }]}>
                  • User Provided Data: Accounts, categories, budgets, savings goals, and transaction entries are saved locally.
                </Text>
              </ScrollView>

              <View style={[styles.modalFooter, { borderTopColor: themeColors.border }]}>
                <Pressable style={[styles.modalCloseBtn, { backgroundColor: accentColor }]} onPress={() => setDocModalVisible(false)}>
                  <Text style={styles.modalCloseBtnText}>Got It</Text>
                </Pressable>
              </View>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#111827',
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9ca3af',
    marginBottom: 16,
    textTransform: 'uppercase',
  },
  subHeading: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
  },
  paletteRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  paletteCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  paletteCircleActive: {
    borderWidth: 3,
    borderColor: '#ffffff',
    elevation: 4,
  },
  currencyChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginRight: 8,
  },
  currencyChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  rowButton: {
    paddingVertical: 8,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    color: '#374151',
  },
  subLabel: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  value: {
    fontSize: 16,
    color: '#6b7280',
  },
  divider: {
    height: 1,
    backgroundColor: '#f3f4f6',
    marginVertical: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    height: '80%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 10,
  },
  modalPill: {
    width: 40,
    height: 5,
    borderRadius: 2.5,
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  closeIconBtn: {
    padding: 6,
  },
  closeIconText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalDate: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 20,
  },
  modalBody: {
    flex: 1,
    marginBottom: 20,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 18,
    marginBottom: 8,
  },
  modalText: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 12,
  },
  modalFooter: {
    paddingTop: 16,
    borderTopWidth: 1,
    alignItems: 'center',
  },
  modalCloseBtn: {
    backgroundColor: '#00D09C',
    width: '100%',
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  modalCloseBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },

  recurringFormCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    marginBottom: 10,
  },
  freqPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#e5e7eb',
  },
  freqPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
    textTransform: 'capitalize',
  },
  recurringItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
  },
  recurringItemTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  recurringItemFreq: {
    fontSize: 12,
    marginTop: 2,
    textTransform: 'capitalize',
  },

  reportRangePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  reportRangeText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
