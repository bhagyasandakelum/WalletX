import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import ScreenWrapper from '../components/ScreenWrapper';
import Footer from '../components/Footer';
import ExpenseItem from '../components/ExpenseItem';
import AppButton from '../components/AppButton';
import { useWallet } from '../context/WalletContext';
import {
  deleteExpense as deleteExpenseService,
  addSavingsGoal,
  updateSavingsGoal,
  deleteSavingsGoal,
  adjustSavingsGoal,
  addBudget,
  deleteBudget
} from '../services/expenseService';

export default function BudgetScreen() {
  const {
    isDarkMode,
    expenses,
    weeklyBudget,
    budgets,
    savingsGoals,
    accounts,
    currency,
    accentColor,
    triggerHaptic,
    updateWeeklyBudget,
    reloadData,
    reloadBudgets,
    reloadSavingsGoals
  } = useWallet();

  const [activeTab, setActiveTab] = useState('budgets'); // 'budgets' | 'goals'

  // Weekly Budget modal state
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  // Category/Custom Budget modal state
  const [showAddBudgetModal, setShowAddBudgetModal] = useState(false);
  const [budgetName, setBudgetName] = useState('');
  const [budgetPeriod, setBudgetPeriod] = useState('monthly'); // 'daily' | 'weekly' | 'monthly'
  const [budgetCategory, setBudgetCategory] = useState('Food');
  const [budgetLimitAmount, setBudgetLimitAmount] = useState('');

  // Savings Goal modal state
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTargetAmount, setGoalTargetAmount] = useState('');
  const [goalCurrentAmount, setGoalCurrentAmount] = useState('');
  const [goalTargetDate, setGoalTargetDate] = useState('');
  const [goalIcon, setGoalIcon] = useState('💻');
  const [editingGoal, setEditingGoal] = useState(null);

  // Deposit/Withdraw Modal
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [adjustTargetGoal, setAdjustTargetGoal] = useState(null);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustType, setAdjustType] = useState('deposit'); // 'deposit' | 'withdraw'
  const [adjustAccountId, setAdjustAccountId] = useState(accounts[0]?.id || null);

  const themeColors = isDarkMode ? {
    bg: '#1f2937',
    text: '#f9fafb',
    subText: '#9ca3af',
    cardBg: '#374151',
    border: '#4b5563',
    inputBg: '#2d3748',
  } : {
    bg: '#f3f4f6',
    text: '#111827',
    subText: '#6b7280',
    cardBg: '#ffffff',
    border: '#f3f4f6',
    inputBg: '#f9fafb',
  };

  // Calculate current week range
  const now = new Date();
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);

  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };
  const weekString = `${formatDate(startOfWeek)} - ${formatDate(endOfWeek)}`;

  // Filter this week's expenses
  const thisWeekExpenses = useMemo(() => {
    return expenses.filter(exp => {
      if (exp.type === 'income') return false;
      const expDate = new Date(exp.date);
      return expDate >= startOfWeek;
    });
  }, [expenses]);

  const thisWeekTotal = thisWeekExpenses.reduce((sum, exp) => sum + exp.amount, 0);
  const budgetValue = weeklyBudget || 0;
  const progress = budgetValue > 0 ? Math.min(thisWeekTotal / budgetValue, 1) : 0;
  const leftAmount = budgetValue > 0 ? Math.max(budgetValue - thisWeekTotal, 0) : 0;

  const handleSaveBudget = async () => {
    if (!budgetInput || isNaN(Number(budgetInput))) {
      return;
    }
    triggerHaptic();
    await updateWeeklyBudget(budgetInput);
    setShowBudgetModal(false);
    setBudgetInput('');
  };

  const handleSaveCustomBudget = async () => {
    if (!budgetName || !budgetLimitAmount || isNaN(Number(budgetLimitAmount))) return;
    try {
      triggerHaptic();
      await addBudget(
        budgetName,
        budgetPeriod,
        Number(budgetLimitAmount),
        budgetCategory,
        accounts[0]?.id || null
      );
      await reloadBudgets();
      setShowAddBudgetModal(false);
      setBudgetName('');
      setBudgetLimitAmount('');
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Could not save budget');
    }
  };

  const handleDeleteCustomBudget = async (id) => {
    try {
      triggerHaptic();
      await deleteBudget(id);
      await reloadBudgets();
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteExpense = async (id) => {
    try {
      triggerHaptic();
      await deleteExpenseService(id);
      await reloadData();
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveGoal = async () => {
    if (!goalTitle || !goalTargetAmount || isNaN(Number(goalTargetAmount))) return;
    try {
      triggerHaptic();
      if (editingGoal) {
        await updateSavingsGoal(
          editingGoal.id,
          goalTitle,
          Number(goalTargetAmount),
          Number(goalCurrentAmount || 0),
          goalTargetDate || '2026-12-31',
          'Savings',
          accentColor,
          goalIcon
        );
      } else {
        await addSavingsGoal(
          goalTitle,
          Number(goalTargetAmount),
          Number(goalCurrentAmount || 0),
          goalTargetDate || '2026-12-31',
          'Savings',
          accentColor,
          goalIcon
        );
      }
      await reloadSavingsGoals();
      setShowGoalModal(false);
      setEditingGoal(null);
      setGoalTitle('');
      setGoalTargetAmount('');
      setGoalCurrentAmount('');
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Could not save savings goal');
    }
  };

  const handleDeleteGoal = (goal) => {
    triggerHaptic();
    Alert.alert(
      'Delete Savings Goal',
      `Delete "${goal.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteSavingsGoal(goal.id);
            await reloadSavingsGoals();
          }
        }
      ]
    );
  };

  const handleAdjustGoalAmount = async () => {
    if (!adjustTargetGoal || !adjustAmount || isNaN(Number(adjustAmount))) return;
    try {
      triggerHaptic();
      const num = Number(adjustAmount);
      const delta = adjustType === 'deposit' ? num : -num;
      await adjustSavingsGoal(adjustTargetGoal.id, delta, adjustAccountId);
      await reloadSavingsGoals();
      await reloadData();
      setShowAdjustModal(false);
      setAdjustAmount('');
      setAdjustTargetGoal(null);
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Could not adjust savings goal');
    }
  };

  const openDepositModal = (goal) => {
    triggerHaptic();
    setAdjustTargetGoal(goal);
    setAdjustType('deposit');
    setAdjustAmount('');
    setAdjustAccountId(accounts[0]?.id || null);
    setShowAdjustModal(true);
  };

  return (
    <ScreenWrapper>
      {/* HEADER */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: themeColors.text }]}>Weekly Budget</Text>
      </View>

      {/* TOP TABS: Budgets vs Savings Goals */}
      <View style={styles.topTabsContainer}>
        <Pressable
          style={[
            styles.topTabBtn,
            activeTab === 'budgets' && { backgroundColor: accentColor }
          ]}
          onPress={() => { triggerHaptic(); setActiveTab('budgets'); }}
        >
          <Text style={[
            styles.topTabText,
            { color: themeColors.subText },
            activeTab === 'budgets' && { color: '#ffffff', fontWeight: '700' }
          ]}>
            Budgets
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.topTabBtn,
            activeTab === 'goals' && { backgroundColor: accentColor }
          ]}
          onPress={() => { triggerHaptic(); setActiveTab('goals'); }}
        >
          <Text style={[
            styles.topTabText,
            { color: themeColors.subText },
            activeTab === 'goals' && { color: '#ffffff', fontWeight: '700' }
          ]}>
            Savings Goals ({savingsGoals.length})
          </Text>
        </Pressable>
      </View>

      {/* TAB CONTENT */}
      {activeTab === 'budgets' ? (
        <View style={{ paddingHorizontal: 20, paddingBottom: 0, flex: 1 }}>
          {/* WEEKLY BUDGET CARD */}
          <View style={[styles.card, { backgroundColor: themeColors.cardBg }]}>
            <Text style={[styles.weekText, { color: themeColors.subText }]}>{weekString}</Text>

            {budgetValue > 0 ? (
              <>
                <View style={styles.budgetStatsRow}>
                  <View>
                    <Text style={[styles.statLabel, { color: themeColors.subText }]}>Spent</Text>
                    <Text style={[styles.statValue, { color: themeColors.text }]}>රු {thisWeekTotal.toFixed(2)}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.statLabel, { color: themeColors.subText }]}>Left</Text>
                    <Text style={[styles.statValue, { color: progress > 0.9 ? '#ef4444' : '#00D09C' }]}>
                      රු {leftAmount.toFixed(2)}
                    </Text>
                  </View>
                </View>

                <View style={[styles.progressBarBg, { backgroundColor: themeColors.border }]}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${progress * 100}%`,
                        backgroundColor: progress > 0.9 ? '#ef4444' : progress > 0.7 ? '#f59e0b' : '#00D09C'
                      }
                    ]}
                  />
                </View>
                <Pressable
                  style={styles.editButton}
                  onPress={() => {
                    triggerHaptic();
                    setBudgetInput(budgetValue.toString());
                    setShowBudgetModal(true);
                  }}
                >
                  <Text style={styles.editButtonText}>Edit Budget</Text>
                </Pressable>
              </>
            ) : (
              <View style={{ alignItems: 'center', marginVertical: 20 }}>
                <Text style={{ color: themeColors.subText, marginBottom: 16 }}>No budget set for this week.</Text>
                <AppButton
                  title="Set Weekly Budget"
                  onPress={() => { triggerHaptic(); setShowBudgetModal(true); }}
                  color={['#00D09C', '#00dfa8']}
                />
              </View>
            )}
          </View>

          {/* CATEGORY & CUSTOM BUDGETS LIST */}
          {budgets.length > 0 && (
            <View style={{ marginBottom: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Text style={[styles.sectionTitle, { color: themeColors.text, marginBottom: 0 }]}>Custom & Category Budgets</Text>
                <Pressable onPress={() => setShowAddBudgetModal(true)}>
                  <Text style={{ color: accentColor, fontWeight: '700', fontSize: 13 }}>+ Add</Text>
                </Pressable>
              </View>
              {budgets.map(b => (
                <View key={b.id} style={[styles.customBudgetItem, { backgroundColor: themeColors.cardBg, borderColor: themeColors.border }]}>
                  <View>
                    <Text style={[styles.customBudgetTitle, { color: themeColors.text }]}>{b.name} ({b.period})</Text>
                    <Text style={[styles.customBudgetCategory, { color: themeColors.subText }]}>Category: {b.category || 'General'}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Text style={[styles.customBudgetLimit, { color: accentColor }]}>Limit: {currency} {b.amount.toFixed(2)}</Text>
                    <Pressable onPress={() => handleDeleteCustomBudget(b.id)} hitSlop={10}>
                      <Text style={{ color: '#ef4444' }}>✕</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          )}

          <Text style={[styles.sectionTitle, { color: themeColors.text }]}>This Week's Expenses</Text>

          <FlatList
            data={thisWeekExpenses}
            keyExtractor={item => item.id.toString()}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 140 }}
            ListEmptyComponent={
              <View style={{ alignItems: 'center', marginTop: 40 }}>
                <Text style={{ color: themeColors.subText }}>No expenses this week yet.</Text>
              </View>
            }
            renderItem={({ item }) => (
              <ExpenseItem item={item} onDelete={handleDeleteExpense} />
            )}
          />
        </View>
      ) : (
        /* SAVINGS GOALS TAB */
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140 }}>
          <View style={styles.goalsHeaderRow}>
            <View>
              <Text style={[styles.goalsSectionTitle, { color: themeColors.text }]}>Savings Goals</Text>
              <Text style={[styles.goalsSectionSub, { color: themeColors.subText }]}>Track your dreams & milestones</Text>
            </View>
            <Pressable
              style={[styles.addGoalBtn, { backgroundColor: accentColor }]}
              onPress={() => {
                triggerHaptic();
                setEditingGoal(null);
                setGoalTitle('');
                setGoalTargetAmount('');
                setGoalCurrentAmount('');
                setShowGoalModal(true);
              }}
            >
              <Text style={styles.addGoalBtnText}>+ New Goal</Text>
            </Pressable>
          </View>

          {savingsGoals.length === 0 ? (
            <View style={[styles.emptyGoalsCard, { backgroundColor: themeColors.cardBg, borderColor: themeColors.border }]}>
              <View style={[styles.emptyGoalsIconContainer, { backgroundColor: accentColor + '15' }]}>
                <Feather name="target" size={32} color={accentColor} />
              </View>
              <Text style={[styles.emptyGoalsTitle, { color: themeColors.text }]}>No Savings Goals Yet</Text>
              <Text style={[styles.emptyGoalsDesc, { color: themeColors.subText }]}>
                Create goals for milestones like Emergency Fund, Vacation, or New Equipment.
              </Text>
              <AppButton
                title="+ Create First Goal"
                onPress={() => setShowGoalModal(true)}
                style={{ marginTop: 16 }}
                color={[accentColor, accentColor]}
              />
            </View>
          ) : (
            savingsGoals.map(goal => {
              const target = goal.targetAmount || 1;
              const current = goal.currentAmount || 0;
              const pct = Math.min(100, Math.round((current / target) * 100));
              const remaining = Math.max(0, target - current);

              return (
                <View key={goal.id} style={[styles.goalCard, { backgroundColor: themeColors.cardBg, borderColor: themeColors.border }]}>
                  <View style={styles.goalHeaderRow}>
                    <View style={styles.goalTitleLeft}>
                      <View style={[styles.goalIconBadge, { backgroundColor: accentColor + '20' }]}>
                        <Feather name="target" size={18} color={accentColor} />
                      </View>
                      <View>
                        <Text style={[styles.goalTitle, { color: themeColors.text }]}>{goal.title}</Text>
                        <Text style={[styles.goalDeadline, { color: themeColors.subText }]}>
                          Target: {goal.targetDate ? new Date(goal.targetDate).toLocaleDateString() : 'Ongoing'}
                        </Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Pressable
                        style={styles.goalActionIcon}
                        onPress={() => openDepositModal(goal)}
                        hitSlop={10}
                        accessibilityLabel="Deposit or Withdraw"
                      >
                        <Feather name="plus-circle" size={18} color={accentColor} />
                      </Pressable>
                      <Pressable
                        style={styles.goalActionIcon}
                        onPress={() => handleDeleteGoal(goal)}
                        hitSlop={10}
                        accessibilityLabel="Delete Goal"
                      >
                        <Feather name="trash-2" size={16} color="#ef4444" />
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.goalAmountRow}>
                    <View>
                      <Text style={[styles.goalStatLabel, { color: themeColors.subText }]}>Saved</Text>
                      <Text style={[styles.goalSavedAmount, { color: accentColor }]}>
                        {currency} {current.toFixed(2)}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.goalStatLabel, { color: themeColors.subText }]}>Goal / Remaining</Text>
                      <Text style={[styles.goalTargetText, { color: themeColors.text }]}>
                        {currency} {target.toFixed(2)} ({currency} {remaining.toFixed(2)} left)
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.goalProgressBg, { backgroundColor: isDarkMode ? '#374151' : '#e5e7eb' }]}>
                    <View
                      style={[
                        styles.goalProgressFill,
                        {
                          width: `${pct}%`,
                          backgroundColor: pct >= 100 ? '#10b981' : accentColor
                        }
                      ]}
                    />
                  </View>

                  <View style={styles.goalFooterRow}>
                    <Text style={[styles.goalPercentText, { color: pct >= 100 ? '#10b981' : accentColor }]}>
                      {pct}% Completed
                    </Text>
                    <Pressable
                      style={styles.depositBtn}
                      onPress={() => openDepositModal(goal)}
                    >
                      <Text style={[styles.depositBtnText, { color: accentColor }]}>+ Deposit / Withdraw</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* FOOTER */}
      <Footer />

      {/* SET WEEKLY BUDGET MODAL */}
      <Modal visible={showBudgetModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: themeColors.cardBg }]}>
              <Text style={[styles.modalHeader, { color: themeColors.text }]}>Set Weekly Budget</Text>
              <TextInput
                placeholder="Amount (e.g. 5000)"
                placeholderTextColor={themeColors.subText}
                style={[styles.input, { color: themeColors.text, backgroundColor: themeColors.bg, borderColor: themeColors.border }]}
                keyboardType="numeric"
                value={budgetInput}
                onChangeText={setBudgetInput}
              />
              <View style={styles.modalButtons}>
                <Pressable
                  style={[styles.cancelButton, { borderColor: themeColors.border }]}
                  onPress={() => setShowBudgetModal(false)}
                >
                  <Text style={[styles.cancelText, { color: themeColors.text }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.saveButton, { backgroundColor: '#00D09C' }]}
                  onPress={handleSaveBudget}
                >
                  <Text style={styles.saveButtonText}>Save Budget</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ADD CUSTOM/CATEGORY BUDGET MODAL */}
      <Modal visible={showAddBudgetModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: themeColors.cardBg }]}>
              <Text style={[styles.modalHeader, { color: themeColors.text }]}>New Budget Limit</Text>
              <TextInput
                placeholder="Budget Name (e.g. Food & Dining)"
                placeholderTextColor={themeColors.subText}
                style={[styles.input, { color: themeColors.text, backgroundColor: themeColors.bg, borderColor: themeColors.border }]}
                value={budgetName}
                onChangeText={setBudgetName}
              />
              <TextInput
                placeholder="Limit Amount (e.g. 15000)"
                placeholderTextColor={themeColors.subText}
                style={[styles.input, { color: themeColors.text, backgroundColor: themeColors.bg, borderColor: themeColors.border }]}
                keyboardType="numeric"
                value={budgetLimitAmount}
                onChangeText={setBudgetLimitAmount}
              />
              <View style={styles.modalButtons}>
                <Pressable
                  style={[styles.cancelButton, { borderColor: themeColors.border }]}
                  onPress={() => setShowAddBudgetModal(false)}
                >
                  <Text style={[styles.cancelText, { color: themeColors.text }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.saveButton, { backgroundColor: accentColor }]}
                  onPress={handleSaveCustomBudget}
                >
                  <Text style={styles.saveButtonText}>Create Limit</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* CREATE SAVINGS GOAL MODAL */}
      <Modal visible={showGoalModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: themeColors.cardBg }]}>
              <Text style={[styles.modalHeader, { color: themeColors.text }]}>
                {editingGoal ? 'Edit Savings Goal' : 'New Savings Goal'}
              </Text>
              <TextInput
                placeholder="Goal Title (e.g. New Laptop, Vacation)"
                placeholderTextColor={themeColors.subText}
                style={[styles.input, { color: themeColors.text, backgroundColor: themeColors.bg, borderColor: themeColors.border }]}
                value={goalTitle}
                onChangeText={setGoalTitle}
              />
              <TextInput
                placeholder="Target Amount (e.g. 200000)"
                placeholderTextColor={themeColors.subText}
                style={[styles.input, { color: themeColors.text, backgroundColor: themeColors.bg, borderColor: themeColors.border }]}
                keyboardType="numeric"
                value={goalTargetAmount}
                onChangeText={setGoalTargetAmount}
              />
              <TextInput
                placeholder="Initial Saved Amount (Optional)"
                placeholderTextColor={themeColors.subText}
                style={[styles.input, { color: themeColors.text, backgroundColor: themeColors.bg, borderColor: themeColors.border }]}
                keyboardType="numeric"
                value={goalCurrentAmount}
                onChangeText={setGoalCurrentAmount}
              />
              <View style={styles.modalButtons}>
                <Pressable
                  style={[styles.cancelButton, { borderColor: themeColors.border }]}
                  onPress={() => setShowGoalModal(false)}
                >
                  <Text style={[styles.cancelText, { color: themeColors.text }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.saveButton, { backgroundColor: accentColor }]}
                  onPress={handleSaveGoal}
                >
                  <Text style={styles.saveButtonText}>Save Goal</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* DEPOSIT / WITHDRAW MODAL */}
      <Modal visible={showAdjustModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: themeColors.cardBg }]}>
              <Text style={[styles.modalHeader, { color: themeColors.text }]}>
                {adjustType === 'deposit' ? 'Deposit Funds' : 'Withdraw Funds'} — {adjustTargetGoal?.title}
              </Text>

              <View style={[styles.typeToggleRow, { backgroundColor: themeColors.bg }]}>
                <Pressable
                  style={[styles.typeToggleBtn, adjustType === 'deposit' && { backgroundColor: '#10b981' }]}
                  onPress={() => setAdjustType('deposit')}
                >
                  <Text style={[styles.typeToggleText, adjustType === 'deposit' && { color: '#fff', fontWeight: '700' }]}>Deposit</Text>
                </Pressable>
                <Pressable
                  style={[styles.typeToggleBtn, adjustType === 'withdraw' && { backgroundColor: '#ef4444' }]}
                  onPress={() => setAdjustType('withdraw')}
                >
                  <Text style={[styles.typeToggleText, adjustType === 'withdraw' && { color: '#fff', fontWeight: '700' }]}>Withdraw</Text>
                </Pressable>
              </View>

              <TextInput
                placeholder={`Amount to ${adjustType}`}
                placeholderTextColor={themeColors.subText}
                style={[styles.input, { color: themeColors.text, backgroundColor: themeColors.bg, borderColor: themeColors.border }]}
                keyboardType="numeric"
                value={adjustAmount}
                onChangeText={setAdjustAmount}
              />

              <View style={styles.modalButtons}>
                <Pressable
                  style={[styles.cancelButton, { borderColor: themeColors.border }]}
                  onPress={() => setShowAdjustModal(false)}
                >
                  <Text style={[styles.cancelText, { color: themeColors.text }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.saveButton, { backgroundColor: adjustType === 'deposit' ? '#10b981' : '#ef4444' }]}
                  onPress={handleAdjustGoalAmount}
                >
                  <Text style={styles.saveButtonText}>Confirm {adjustType === 'deposit' ? 'Deposit' : 'Withdraw'}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12 },
  headerTitle: { fontSize: 28, fontWeight: '800' },

  topTabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 16,
  },
  topTabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#fff',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  topTabText: {
    fontSize: 13,
    fontWeight: '600',
  },

  card: {
    borderRadius: 20,
    padding: 24,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  weekText: { fontSize: 14, fontWeight: '600', textTransform: 'uppercase', marginBottom: 20, textAlign: 'center' },
  budgetStatsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  statLabel: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', marginBottom: 4 },
  statValue: { fontSize: 24, fontWeight: '800' },
  progressBarBg: { height: 12, borderRadius: 6, width: '100%', overflow: 'hidden', marginBottom: 16 },
  progressBarFill: { height: '100%', borderRadius: 6 },
  editButton: { alignSelf: 'center', marginTop: 8 },
  editButtonText: { color: '#00D09C', fontWeight: '600', fontSize: 14 },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12, paddingHorizontal: 4 },

  customBudgetItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    marginBottom: 8,
    borderWidth: 1,
  },
  customBudgetTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  customBudgetCategory: {
    fontSize: 11,
    marginTop: 2,
  },
  customBudgetLimit: {
    fontSize: 13,
    fontWeight: '700',
  },

  // Goals
  goalsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  goalsSectionTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  goalsSectionSub: {
    fontSize: 12,
    marginTop: 2,
  },
  addGoalBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addGoalBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  emptyGoalsCard: {
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    marginTop: 20,
  },
  emptyGoalsIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyGoalsTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptyGoalsDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },

  goalCard: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  goalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  goalTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  goalIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  goalTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  goalDeadline: {
    fontSize: 11,
    marginTop: 2,
  },
  goalActionIcon: {
    padding: 6,
  },
  goalAmountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  goalStatLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  goalSavedAmount: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
  },
  goalTargetText: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  goalProgressBg: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 10,
  },
  goalProgressFill: {
    height: '100%',
    borderRadius: 5,
  },
  goalFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  goalPercentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  depositBtn: {
    paddingVertical: 4,
  },
  depositBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },

  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { fontSize: 20, fontWeight: '700', marginBottom: 20 },
  typeToggleRow: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    marginBottom: 16,
  },
  typeToggleBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  typeToggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  input: { borderWidth: 1, borderRadius: 12, padding: 16, fontSize: 16, marginBottom: 16 },
  modalButtons: { flexDirection: 'row', gap: 12 },
  cancelButton: { flex: 1, paddingVertical: 14, borderRadius: 14, borderWidth: 1, alignItems: 'center' },
  cancelText: { fontWeight: '600' },
  saveButton: { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  saveButtonText: { color: '#fff', fontWeight: '700', fontSize: 16 }
});
