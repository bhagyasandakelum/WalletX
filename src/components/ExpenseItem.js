import React from 'react';
import { View, Text, StyleSheet, Pressable, Alert } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useWallet } from '../context/WalletContext';

const CATEGORY_FEATHER_ICONS = {
  Food: 'coffee',
  Transportation: 'navigation',
  Transport: 'navigation',
  Shopping: 'shopping-bag',
  Education: 'book-open',
  Entertainment: 'film',
  Healthcare: 'activity',
  Health: 'activity',
  Bills: 'file-text',
  Salary: 'briefcase',
  Investment: 'trending-up',
  Freelance: 'code',
  Others: 'credit-card',
};

export default function ExpenseItem({ item, onEdit, onDelete }) {
  const wallet = useWallet();
  const currency = wallet?.currency || 'රු';
  const isDarkMode = wallet?.isDarkMode || false;
  const isIncome = item.type === 'income';

  const handleDelete = () => {
    Alert.alert(
      "Delete Expense",
      "Are you sure you want to delete this expense?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => onDelete(item.id) }
      ]
    );
  };

  const formatDate = (date) => {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleDateString();
  };

  const iconName = CATEGORY_FEATHER_ICONS[item.category] || (isIncome ? 'arrow-down-left' : 'arrow-up-right');

  const themeColors = isDarkMode ? {
    cardBg: '#2d3748',
    text: '#f9fafb',
    subText: '#9ca3af',
    iconBg: '#374151',
    border: '#4a5568'
  } : {
    cardBg: '#ffffff',
    text: '#1f2937',
    subText: '#9ca3af',
    iconBg: '#f3f4f6',
    border: 'rgba(0,0,0,0.04)'
  };

  const currencySpacing = currency === 'රු' ? '' : ' ';

  return (
    <View style={[styles.container, { backgroundColor: themeColors.cardBg, borderColor: themeColors.border }]}>
      <View style={styles.left}>
        <View style={[styles.iconBox, { backgroundColor: isIncome ? '#ecfdf5' : themeColors.iconBg }]}>
          <Feather name={iconName} size={18} color={isIncome ? '#10b981' : '#6b7280'} />
        </View>
        <View style={styles.titleCol}>
          <Text style={[styles.title, { color: themeColors.text }]} numberOfLines={1}>
            {item.title}
          </Text>
          <View style={styles.subRow}>
            {item.category ? (
              <View style={[styles.categoryBadge, isIncome && styles.incomeBadge]}>
                <Text style={[styles.categoryBadgeText, isIncome && styles.incomeBadgeText]}>
                  {item.category}
                </Text>
              </View>
            ) : null}
            <Text style={[styles.date, { color: themeColors.subText }]}>{formatDate(item.date)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.right}>
        <Text style={[styles.amount, { color: isIncome ? '#10b981' : '#ef4444' }]}>
          {isIncome ? `+${currency} ` : `-${currency} `}{item.amount.toFixed(2)}
        </Text>
        <View style={styles.actionRow}>
          <Pressable
            hitSlop={10}
            onPress={() => onEdit && onEdit(item)}
            style={styles.editBtn}
            accessibilityLabel="Edit Transaction"
          >
            <Text style={styles.editText}>✏️</Text>
          </Pressable>
          <Pressable
            hitSlop={10}
            onPress={handleDelete}
            style={styles.deleteBtn}
            accessibilityLabel="Delete Transaction"
          >
            <Text style={styles.deleteText}>✕</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 16,
    marginBottom: 10,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 8,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 22,
  },
  titleCol: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 3,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  categoryBadge: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  incomeBadge: {
    backgroundColor: '#ecfdf5',
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#6b7280',
  },
  incomeBadgeText: {
    color: '#10b981',
  },
  date: {
    fontSize: 11,
    color: '#9ca3af',
  },
  right: {
    alignItems: 'flex-end',
    gap: 4,
  },
  amount: {
    fontSize: 15,
    fontWeight: '800',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  editBtn: {
    padding: 4,
    backgroundColor: '#e0f2fe',
    borderRadius: 8,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: {
    fontSize: 11,
    color: '#0284c7',
    fontWeight: 'bold',
  },
  deleteBtn: {
    padding: 4,
    backgroundColor: '#fee2e2',
    borderRadius: 8,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    fontSize: 11,
    color: '#ef4444',
    fontWeight: 'bold',
  },
});
