import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Svg, { G, Circle } from 'react-native-svg';
import { Feather } from '@expo/vector-icons';
import { useWallet } from '../context/WalletContext';

import ScreenWrapper from '../components/ScreenWrapper';
import Card from '../components/Card';
import Footer from '../components/Footer';

const RADIUS = 80;
const STROKE = 22;

const COLORS = [
  '#f472b6', // pink
  '#22d3ee', // cyan
  '#a78bfa', // purple
  '#34d399', // emerald
  '#fbbf24', // amber
  '#f87171', // red
  '#60a5fa', // blue
  '#f97316', // orange
];

export default function StatsScreen() {
  const navigation = useNavigation();
  const {
    accounts,
    selectedAccount,
    expenses,
    setSelectedAccount,
    isDarkMode,
    accentColor,
    currency,
    triggerHaptic
  } = useWallet();

  /* ---------------- STATE ---------------- */
  const [showAccounts, setShowAccounts] = useState(false);
  const [range, setRange] = useState('MONTH'); // 'DAY' | 'WEEK' | 'MONTH' | 'YEAR'

  const theme = isDarkMode ? {
    cardBg: '#1f2937',
    text: '#f9fafb',
    subText: '#9ca3af',
    border: '#374151',
    cardInner: '#2d3748',
  } : {
    cardBg: '#ffffff',
    text: '#111827',
    subText: '#6b7280',
    border: '#f3f4f6',
    cardInner: '#f9fafb',
  };

  /* ---------------- CALCULATIONS ---------------- */
  const filteredTransactions = useMemo(() => {
    if (!expenses || expenses.length === 0) return [];

    const now = new Date();
    return expenses.filter(e => {
      const d = e.date instanceof Date ? e.date : new Date(e.date);
      if (!(d instanceof Date) || isNaN(d)) return false;

      if (range === 'DAY') {
        return d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      }
      if (range === 'WEEK') {
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(now.getDate() - 7);
        return d >= oneWeekAgo;
      }
      if (range === 'MONTH') {
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      }
      if (range === 'YEAR') {
        return d.getFullYear() === now.getFullYear();
      }
      return true;
    });
  }, [expenses, range]);

  // Expenses only for category donut
  const expensesToShow = useMemo(() => {
    return filteredTransactions.filter(e => e.type !== 'income');
  }, [filteredTransactions]);

  const total = expensesToShow.reduce((sum, e) => sum + e.amount, 0);

  // Income vs Expenses
  const totalIncome = useMemo(() => {
    return filteredTransactions
      .filter(e => e.type === 'income')
      .reduce((sum, e) => sum + e.amount, 0);
  }, [filteredTransactions]);

  const netSavings = totalIncome - total;
  const savingsRate = totalIncome > 0 ? Math.max(0, Math.round((netSavings / totalIncome) * 100)) : 0;

  // Group by category
  const categoryData = useMemo(() => {
    const map = {};
    expensesToShow.forEach(e => {
      const cat = e.category || 'Uncategorized';
      if (!map[cat]) map[cat] = 0;
      map[cat] += e.amount;
    });

    return Object.keys(map).map(cat => ({
      name: cat,
      amount: map[cat],
    })).sort((a, b) => b.amount - a.amount);
  }, [expensesToShow]);

  let cumulativeAngle = 0;
  const slices = categoryData.map((item, index) => {
    const percent = total === 0 ? 0 : item.amount / total;
    const angle = percent * 360;
    const slice = {
      angle,
      color: COLORS[index % COLORS.length],
      startAngle: cumulativeAngle,
      amount: item.amount,
      name: item.name,
      percent: Math.round(percent * 100)
    };
    cumulativeAngle += angle;
    return slice;
  });

  return (
    <ScreenWrapper>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerTitle, { color: theme.text }]}>Overview</Text>
            <Text style={[styles.headerSub, { color: theme.subText }]}>Analysis by Category</Text>
          </View>
        </View>

        {/* FILTER TABS */}
        <View style={styles.rangeContainer}>
          {['DAY', 'WEEK', 'MONTH', 'YEAR'].map(r => (
            <Pressable
              key={r}
              onPress={() => { triggerHaptic(); setRange(r); }}
              style={[
                styles.rangeBtn,
                { backgroundColor: theme.cardBg, borderColor: theme.border },
                range === r && { backgroundColor: accentColor, borderColor: accentColor }
              ]}
            >
              <Text style={[
                styles.rangeText,
                { color: theme.subText },
                range === r && { color: '#ffffff', fontWeight: '700' }
              ]}>
                {r}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* ACCOUNT CARD */}
        <Pressable onPress={() => { triggerHaptic(); setShowAccounts(!showAccounts); }}>
          <Card style={styles.accountCard}>
            <View style={styles.row}>
              <Text style={styles.accountLabel}>Selected Account</Text>
              <Text style={styles.arrow}>▼</Text>
            </View>
            <Text style={[styles.accountName, { color: theme.text }]}>
              {selectedAccount ? selectedAccount.name : 'No Account'}
            </Text>

            {showAccounts && (
              <View style={styles.accountDropdown}>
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
                    <Text style={[styles.dropdownItemText, { color: theme.text }]}>{acc.name}</Text>
                    <Text style={styles.dropdownItemBalance}>{currency} {acc.balance.toFixed(2)}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </Card>
        </Pressable>

        {/* INCOME VERSUS EXPENSES SUMMARY CARD */}
        <View style={[styles.summaryCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <Text style={[styles.summaryCardTitle, { color: theme.text }]}>Income vs Outflow</Text>
          <View style={styles.summaryStatsRow}>
            <View style={styles.summaryStatItem}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Feather name="arrow-down-left" size={14} color="#10b981" />
                <Text style={[styles.statItemLabel, { color: theme.subText }]}>Inflow</Text>
              </View>
              <Text style={[styles.statItemValue, { color: '#10b981' }]}>
                +{currency} {totalIncome.toFixed(2)}
              </Text>
            </View>

            <View style={[styles.summaryDivider, { backgroundColor: theme.border }]} />

            <View style={styles.summaryStatItem}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Feather name="arrow-up-right" size={14} color="#ef4444" />
                <Text style={[styles.statItemLabel, { color: theme.subText }]}>Outflow</Text>
              </View>
              <Text style={[styles.statItemValue, { color: '#ef4444' }]}>
                -{currency} {total.toFixed(2)}
              </Text>
            </View>

            <View style={[styles.summaryDivider, { backgroundColor: theme.border }]} />

            <View style={styles.summaryStatItem}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Feather name="trending-up" size={14} color={accentColor} />
                <Text style={[styles.statItemLabel, { color: theme.subText }]}>Savings</Text>
              </View>
              <Text style={[styles.statItemValue, { color: netSavings >= 0 ? '#10b981' : '#ef4444' }]}>
                {netSavings >= 0 ? '+' : ''}{currency} {netSavings.toFixed(2)}
              </Text>
            </View>
          </View>
        </View>

        {/* CHART SECTION */}
        <View style={styles.chartContainer}>
          <View style={styles.chartWrap}>
            <Svg width={240} height={240}>
              <G rotation="-90" origin="120, 120">
                {slices.length > 0 ? slices.map((slice, index) => (
                  <Circle
                    key={index}
                    cx="120"
                    cy="120"
                    r={RADIUS}
                    stroke={slice.color}
                    strokeWidth={STROKE}
                    strokeDasharray={`${slice.angle * 2.5} ${360 * 2.5}`}
                    strokeDashoffset={slice.startAngle * -2.5}
                    fill="none"
                    strokeLinecap="round"
                  />
                )) : (
                  <Circle
                    cx="120" cy="120" r={RADIUS} stroke={isDarkMode ? '#374151' : '#e5e7eb'} strokeWidth={STROKE} fill="none"
                  />
                )}
              </G>
            </Svg>

            <View style={styles.center}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={[styles.totalValue, { color: theme.text }]}>රු {total.toFixed(2)}</Text>
            </View>
          </View>
        </View>

        {/* CATEGORY LEGEND */}
        <View style={styles.legendContainer}>
          <Text style={[styles.legendSectionTitle, { color: theme.text }]}>Category Breakdown</Text>
          {slices.length > 0 ? slices.map((slice, i) => (
            <View key={i} style={[styles.legendItem, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
              <View style={[styles.dot, { backgroundColor: slice.color }]} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.legendName, { color: theme.text }]}>{slice.name}</Text>
                <Text style={[styles.legendPercent, { color: theme.subText }]}>{slice.percent}% of total</Text>
              </View>
              <Text style={[styles.legendAmount, { color: theme.text }]}>රු {slice.amount.toFixed(2)}</Text>
            </View>
          )) : (
            <View style={{ alignItems: 'center', paddingVertical: 20 }}>
              <Text style={{ color: theme.subText }}>No expenses in this period.</Text>
            </View>
          )}
        </View>

        {/* ACCOUNT-WISE FINANCIAL SUMMARIES */}
        <View style={styles.accountsSection}>
          <Text style={[styles.legendSectionTitle, { color: theme.text }]}>Account Breakdown</Text>
          {accounts.map(acc => (
            <View key={acc.id} style={[styles.accountSummaryRow, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
              <View style={styles.accountSummaryLeft}>
                <View style={[styles.accountIconBg, { backgroundColor: accentColor + '20' }]}>
                  <Feather name="credit-card" size={16} color={accentColor} />
                </View>
                <View>
                  <Text style={[styles.accountSummaryName, { color: theme.text }]}>{acc.name}</Text>
                  <Text style={[styles.accountSummarySub, { color: theme.subText }]}>Active Balance</Text>
                </View>
              </View>
              <Text style={[styles.accountSummaryBalance, { color: theme.text }]}>
                {currency} {acc.balance.toFixed(2)}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* FOOTER */}
      <Footer />
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#111827',
  },
  headerSub: {
    fontSize: 15,
    color: '#6b7280',
    fontWeight: '500',
  },

  rangeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  rangeBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rangeText: {
    fontWeight: '600',
    color: '#6b7280',
    fontSize: 12,
  },

  accountCard: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 18,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  accountLabel: {
    fontSize: 11,
    color: '#9ca3af',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  arrow: { fontSize: 12, color: '#9ca3af' },
  accountName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#374151',
  },
  accountDropdown: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  dropdownItemActive: {
    backgroundColor: '#f3f4f6',
  },
  dropdownItemText: {
    fontSize: 15,
    color: '#374151',
    fontWeight: '500',
  },
  dropdownItemBalance: {
    color: '#6b7280',
  },

  summaryCard: {
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  summaryCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
  },
  summaryStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  statItemLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  statItemValue: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 4,
  },
  summaryDivider: {
    width: 1,
    height: 32,
  },

  chartContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 10,
  },
  chartWrap: {
    position: 'relative',
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    position: 'absolute',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 13,
    color: '#9ca3af',
    marginBottom: 2,
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
  },

  legendContainer: {
    paddingHorizontal: 20,
    marginTop: 10,
    marginBottom: 16,
  },
  legendSectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  legendName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
  },
  legendPercent: {
    fontSize: 11,
    marginTop: 2,
  },
  legendAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },

  accountsSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  accountSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    marginBottom: 8,
    borderWidth: 1,
  },
  accountSummaryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  accountIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  accountSummaryName: {
    fontSize: 15,
    fontWeight: '700',
  },
  accountSummarySub: {
    fontSize: 11,
  },
  accountSummaryBalance: {
    fontSize: 16,
    fontWeight: '800',
  },
});
