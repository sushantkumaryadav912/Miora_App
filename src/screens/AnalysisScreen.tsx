import { useState, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions, Platform, type ViewStyle } from 'react-native';
import Svg, { G, Circle } from 'react-native-svg';
import {
  ChevronLeft,
  PieChart as PieIcon,
  TrendingUp,
  CreditCard,
  Calendar,
  Award,
  ArrowDownLeft,
  ArrowUpRight,
  Users,
} from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { formatMoney } from '@/lib/currencies';
import { getCategoryIcon } from '@/lib/categories';
import { Card } from '@/components/ui/Card';

type TimeRange = 'this_week' | 'this_month' | 'last_month' | '3_months' | 'year' | 'all';

const TIME_RANGES: { key: TimeRange; label: string }[] = [
  { key: 'this_week', label: 'This Week' },
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: '3_months', label: '3 Months' },
  { key: 'year', label: 'This Year' },
  { key: 'all', label: 'All Time' },
];

export function AnalysisScreen({ onBack }: { onBack: () => void }) {
  const { profile } = useAuth();
  const { transactions, categories } = useWorkspaceData();
  const [timeRange, setTimeRange] = useState<TimeRange>('this_month');
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);

  const currency = profile?.currency ?? 'USD';

  // Filter transactions by selected date range
  const filteredTxns = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    return transactions.filter((t) => {
      if (t.type !== 'expense') return false;
      const tDate = new Date(t.date);

      switch (timeRange) {
        case 'this_week': {
          const weekAgo = new Date();
          weekAgo.setHours(0, 0, 0, 0);
          weekAgo.setDate(now.getDate() - 6);
          return tDate >= weekAgo;
        }
        case 'this_month':
          return tDate.getFullYear() === currentYear && tDate.getMonth() === currentMonth;
        case 'last_month': {
          const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1;
          const lastMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;
          return tDate.getFullYear() === lastMonthYear && tDate.getMonth() === lastMonth;
        }
        case '3_months': {
          const threeMonthsAgo = new Date();
          threeMonthsAgo.setMonth(now.getMonth() - 3);
          return tDate >= threeMonthsAgo;
        }
        case 'year':
          return tDate.getFullYear() === currentYear;
        case 'all':
        default:
          return true;
      }
    });
  }, [transactions, timeRange]);

  // Filter income transactions by selected date range
  const filteredIncomeTxns = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    return transactions.filter((t) => {
      if (t.type !== 'income') return false;
      const tDate = new Date(t.date);

      switch (timeRange) {
        case 'this_week': {
          const weekAgo = new Date();
          weekAgo.setHours(0, 0, 0, 0);
          weekAgo.setDate(now.getDate() - 6);
          return tDate >= weekAgo;
        }
        case 'this_month':
          return tDate.getFullYear() === currentYear && tDate.getMonth() === currentMonth;
        case 'last_month': {
          const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1;
          const lastMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;
          return tDate.getFullYear() === lastMonthYear && tDate.getMonth() === lastMonth;
        }
        case '3_months': {
          const threeMonthsAgo = new Date();
          threeMonthsAgo.setMonth(now.getMonth() - 3);
          return tDate >= threeMonthsAgo;
        }
        case 'year':
          return tDate.getFullYear() === currentYear;
        case 'all':
        default:
          return true;
      }
    });
  }, [transactions, timeRange]);

  const totalIncome = useMemo(() => {
    return filteredIncomeTxns.reduce((sum, t) => sum + t.amount, 0);
  }, [filteredIncomeTxns]);

  // Aggregate Category Spending (using net user share for split transactions)
  const categoryStats = useMemo(() => {
    const map: Record<string, { total: number; count: number; name: string; color: string; icon: string }> = {};

    categories.forEach((cat) => {
      map[cat.id] = {
        total: 0,
        count: 0,
        name: cat.name,
        color: cat.color || '#007AFF',
        icon: cat.icon || 'circle',
      };
    });

    let uncategorizedTotal = 0;
    let uncategorizedCount = 0;

    filteredTxns.forEach((t) => {
      const amount = (t.is_split && typeof t.user_share === 'number') ? t.user_share : t.amount;
      if (t.category_id && map[t.category_id]) {
        map[t.category_id].total += amount;
        map[t.category_id].count += 1;
      } else {
        uncategorizedTotal += amount;
        uncategorizedCount += 1;
      }
    });

    if (uncategorizedTotal > 0) {
      map['uncategorized'] = {
        total: uncategorizedTotal,
        count: uncategorizedCount,
        name: 'Other / Uncategorized',
        color: '#8E8E93',
        icon: 'circle',
      };
    }

    const totalExpense = filteredTxns.reduce(
      (sum, t) => sum + ((t.is_split && typeof t.user_share === 'number') ? t.user_share : t.amount),
      0
    );

    const list = Object.entries(map)
      .map(([id, data]) => ({
        id,
        ...data,
        percentage: totalExpense > 0 ? (data.total / totalExpense) * 100 : 0,
      }))
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total);

    return { list, totalExpense };
  }, [categories, filteredTxns]);

  // Count split transactions in active period
  const splitTxns = useMemo(() => {
    return filteredTxns.filter((t) => t.is_split);
  }, [filteredTxns]);

  // Payment Method Breakdown
  const paymentStats = useMemo(() => {
    const counts: Record<string, { total: number; count: number }> = {
      upi: { total: 0, count: 0 },
      card: { total: 0, count: 0 },
      cash: { total: 0, count: 0 },
      bank: { total: 0, count: 0 },
    };

    filteredTxns.forEach((t) => {
      const pm = (t.payment_method?.toLowerCase() || 'upi') as keyof typeof counts;
      const amount = (t.is_split && typeof t.user_share === 'number') ? t.user_share : t.amount;
      if (counts[pm]) {
        counts[pm].total += amount;
        counts[pm].count += 1;
      }
    });

    const total = categoryStats.totalExpense || 1;
    return [
      { key: 'upi', label: 'UPI Payments', total: counts.upi.total, count: counts.upi.count, pct: (counts.upi.total / total) * 100, color: '#5856D6' },
      { key: 'card', label: 'Cards (Debit/Credit)', total: counts.card.total, count: counts.card.count, pct: (counts.card.total / total) * 100, color: '#007AFF' },
      { key: 'cash', label: 'Cash', total: counts.cash.total, count: counts.cash.count, pct: (counts.cash.total / total) * 100, color: '#34C759' },
      { key: 'bank', label: 'Net Banking / Transfer', total: counts.bank.total, count: counts.bank.count, pct: (counts.bank.total / total) * 100, color: '#FF9500' },
    ].filter((p) => p.total > 0);
  }, [filteredTxns, categoryStats.totalExpense]);

  // Monthly Spending Trends (Last 6 Months)
  const monthlyTrends = useMemo(() => {
    const months: { label: string; year: number; month: number; total: number }[] = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        label: d.toLocaleDateString('en-US', { month: 'short' }),
        year: d.getFullYear(),
        month: d.getMonth(),
        total: 0,
      });
    }

    transactions.forEach((t) => {
      if (t.type !== 'expense') return false;
      const tDate = new Date(t.date);
      const mIdx = months.findIndex((m) => m.year === tDate.getFullYear() && m.month === tDate.getMonth());
      if (mIdx !== -1) {
        months[mIdx].total += (t.is_split && typeof t.user_share === 'number') ? t.user_share : t.amount;
      }
    });

    const maxTotal = Math.max(...months.map((m) => m.total), 1);
    return { months, maxTotal };
  }, [transactions]);

  // Day of week spending distribution
  const dayOfWeekStats = useMemo(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const totals = [0, 0, 0, 0, 0, 0, 0];

    filteredTxns.forEach((t) => {
      const d = new Date(t.date).getDay();
      totals[d] += (t.is_split && typeof t.user_share === 'number') ? t.user_share : t.amount;
    });

    const max = Math.max(...totals, 1);
    return days.map((day, i) => ({
      day,
      total: totals[i],
      heightPct: (totals[i] / max) * 100,
      isWeekend: i === 0 || i === 6,
    }));
  }, [filteredTxns]);

  // Top Merchants Leaderboard
  const topMerchants = useMemo(() => {
    const map: Record<string, { total: number; count: number }> = {};

    filteredTxns.forEach((t) => {
      const name = t.merchant?.trim() || t.description?.trim() || 'General Expense';
      if (!map[name]) map[name] = { total: 0, count: 0 };
      map[name].total += (t.is_split && typeof t.user_share === 'number') ? t.user_share : t.amount;
      map[name].count += 1;
    });

    return Object.entries(map)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [filteredTxns]);

  // Key Ratios
  const daysInFilter = useMemo(() => {
    switch (timeRange) {
      case 'this_week':
        return 7;
      case 'this_month':
        return new Date().getDate();
      case 'last_month':
        return 30;
      case '3_months':
        return 90;
      case 'year':
        return 365;
      default:
        return Math.max(1, filteredTxns.length);
    }
  }, [timeRange, filteredTxns]);

  const dailyAvg = categoryStats.totalExpense / Math.max(1, daysInFilter);
  const avgTxnSize = filteredTxns.length > 0 ? categoryStats.totalExpense / filteredTxns.length : 0;
  const topCategory = categoryStats.list[0];

  return (
    <View style={styles.container}>
      {/* Mobile Top Header Navigation Bar */}
      <View style={styles.topHeaderBar}>
        <Pressable
          onPress={onBack}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
        >
          <ChevronLeft size={22} color="#007AFF" strokeWidth={2.6} />
          <Text style={styles.backButtonText}>Profile</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Expense Analysis</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Time Period Filter Carousel Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterPillScroll}
        >
          {TIME_RANGES.map((r) => {
            const active = timeRange === r.key;
            return (
              <Pressable
                key={r.key}
                onPress={() => {
                  setTimeRange(r.key);
                  setSelectedCatId(null);
                }}
                style={({ pressed }) => [
                  styles.filterPill,
                  active && styles.filterPillActive,
                  pressed && styles.filterPillPressed,
                ]}
              >
                <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                  {r.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Hero Summary Card */}
        <View style={styles.heroSummaryCard}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroSummaryLabel}>
              Total Spent ({TIME_RANGES.find((r) => r.key === timeRange)?.label})
            </Text>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>{filteredTxns.length} txns</Text>
            </View>
          </View>
          <Text style={styles.heroSummaryAmount}>
            {formatMoney(categoryStats.totalExpense, currency)}
          </Text>

          <View style={styles.heroStatsGrid}>
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatSub}>Daily Avg</Text>
              <Text style={styles.heroStatVal}>{formatMoney(Math.round(dailyAvg), currency)}</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatSub}>Avg Txn</Text>
              <Text style={styles.heroStatVal}>{formatMoney(Math.round(avgTxnSize), currency)}</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatSub}>Top Category</Text>
              <Text style={styles.heroStatVal} numberOfLines={1}>
                {topCategory ? topCategory.name : 'None'}
              </Text>
            </View>
          </View>
        </View>

        {/* Split Bills Indicator */}
        {splitTxns.length > 0 && (
          <View style={styles.splitNotice}>
            <Users size={14} color="#5856D6" />
            <Text style={styles.splitNoticeText}>
              Includes {splitTxns.length} split {splitTxns.length === 1 ? 'bill' : 'bills'} (reflecting your personal share)
            </Text>
          </View>
        )}

        {/* Cash Flow Summary Card (when income transactions exist) */}
        {totalIncome > 0 && (
          <View style={styles.cashFlowCard}>
            <View style={styles.cashFlowHeader}>
              <View style={styles.cashFlowTitleRow}>
                <TrendingUp size={16} color="#1C1C1E" />
                <Text style={styles.cashFlowTitle}>Cash Flow</Text>
              </View>
              <View
                style={[
                  styles.cashFlowBadge,
                  {
                    backgroundColor:
                      totalIncome >= categoryStats.totalExpense ? '#34C75920' : '#FF950020',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.cashFlowBadgeText,
                    {
                      color:
                        totalIncome >= categoryStats.totalExpense ? '#34C759' : '#FF9500',
                    },
                  ]}
                >
                  {totalIncome >= categoryStats.totalExpense ? 'Net Surplus' : 'Net Deficit'}
                </Text>
              </View>
            </View>

            <View style={styles.cashFlowGrid}>
              <View style={styles.cashFlowCol}>
                <View style={styles.cashFlowLabelRow}>
                  <ArrowDownLeft size={13} color="#34C759" />
                  <Text style={styles.cashFlowLabel}>Inflows</Text>
                </View>
                <Text style={[styles.cashFlowValue, { color: '#34C759' }]}>
                  +{formatMoney(totalIncome, currency)}
                </Text>
              </View>
              <View style={styles.cashFlowDivider} />
              <View style={styles.cashFlowCol}>
                <View style={styles.cashFlowLabelRow}>
                  <ArrowUpRight size={13} color="#FF3B30" />
                  <Text style={styles.cashFlowLabel}>Outflows</Text>
                </View>
                <Text style={[styles.cashFlowValue, { color: '#FF3B30' }]}>
                  -{formatMoney(categoryStats.totalExpense, currency)}
                </Text>
              </View>
              <View style={styles.cashFlowDivider} />
              <View style={styles.cashFlowCol}>
                <Text style={styles.cashFlowLabel}>Net</Text>
                <Text
                  style={[
                    styles.cashFlowValue,
                    {
                      color:
                        totalIncome >= categoryStats.totalExpense ? '#34C759' : '#FF3B30',
                    },
                  ]}
                >
                  {totalIncome >= categoryStats.totalExpense ? '+' : ''}
                  {formatMoney(totalIncome - categoryStats.totalExpense, currency)}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* SECTION 1: Category Breakdown Donut Chart */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <PieIcon size={18} color="#007AFF" />
            <Text style={styles.sectionTitle}>Category Breakdown</Text>
          </View>

          <Card padding="md">
            {categoryStats.list.length === 0 ? (
              <View style={styles.emptyCardContent}>
                <Text style={styles.emptyText}>No expenses recorded for this period.</Text>
              </View>
            ) : (
              <>
                {/* Responsive SVG Donut Chart */}
                <View style={styles.donutContainer}>
                  <DonutChart
                    data={categoryStats.list}
                    total={categoryStats.totalExpense}
                    currency={currency}
                    selectedId={selectedCatId}
                  />
                </View>

                {/* Categories Breakdown List */}
                <View style={styles.categoryBreakdownList}>
                  {categoryStats.list.map((cat) => {
                    const Icon = getCategoryIcon(cat.icon);
                    const isSelected = selectedCatId === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => setSelectedCatId(isSelected ? null : cat.id)}
                        style={({ pressed }) => [
                          styles.catRowItem,
                          isSelected && styles.catRowItemSelected,
                          pressed && styles.catRowItemPressed,
                        ]}
                      >
                        <View style={[styles.catIconCircle, { backgroundColor: cat.color + '20' }]}>
                          <Icon size={16} color={cat.color} />
                        </View>
                        <View style={styles.catInfoCol}>
                          <View style={styles.catNameRow}>
                            <Text style={styles.catNameText}>{cat.name}</Text>
                            <Text style={styles.catAmountText}>{formatMoney(cat.total, currency)}</Text>
                          </View>
                          <View style={styles.catProgressTrack}>
                            <View
                              style={[
                                styles.catProgressFill,
                                { width: `${cat.percentage}%`, backgroundColor: cat.color },
                              ]}
                            />
                          </View>
                        </View>
                        <Text style={[styles.catPctText, { color: cat.color }]}>
                          {Math.round(cat.percentage)}%
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </Card>
        </View>

        {/* SECTION 2: 6-Month Spending Trend Bar Chart */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <TrendingUp size={18} color="#007AFF" />
            <Text style={styles.sectionTitle}>6-Month Spending Trend</Text>
          </View>

          <Card padding="md">
            <View style={styles.trendChartContainer}>
              <MonthlyBarChart
                months={monthlyTrends.months}
                maxTotal={monthlyTrends.maxTotal}
              />
            </View>
          </Card>
        </View>

        {/* SECTION 3: Payment Method Distribution */}
        {paymentStats.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <CreditCard size={18} color="#007AFF" />
              <Text style={styles.sectionTitle}>Payment Channels</Text>
            </View>

            <Card padding="md">
              <View style={styles.paymentMethodsList}>
                {paymentStats.map((pm) => (
                  <View key={pm.key} style={styles.pmRow}>
                    <View style={styles.pmHeaderRow}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={[styles.pmDot, { backgroundColor: pm.color }]} />
                        <Text style={styles.pmTitle}>{pm.label}</Text>
                        <Text style={styles.pmCountText}>({pm.count}x)</Text>
                      </View>
                      <Text style={styles.pmAmountText}>{formatMoney(pm.total, currency)}</Text>
                    </View>
                    <View style={styles.pmProgressTrack}>
                      <View style={[styles.pmProgressFill, { width: `${pm.pct}%`, backgroundColor: pm.color }]} />
                    </View>
                  </View>
                ))}
              </View>
            </Card>
          </View>
        ) : null}

        {/* SECTION 4: Day of Week Spending Habits */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Calendar size={18} color="#007AFF" />
            <Text style={styles.sectionTitle}>Weekly Spending Pattern</Text>
          </View>

          <Card padding="md">
            <View style={styles.dowChartRow}>
              {dayOfWeekStats.map((item) => (
                <View key={item.day} style={styles.dowCol}>
                  <View style={styles.dowBarTrack}>
                    <View
                      style={[
                        styles.dowBarFill,
                        {
                          height: `${Math.max(8, item.heightPct)}%`,
                          backgroundColor: item.isWeekend ? '#FF9500' : '#007AFF',
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.dowDayLabel, item.isWeekend && { color: '#FF9500', fontWeight: '700' }]}>
                    {item.day}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
        </View>

        {/* SECTION 5: Top Merchants / Places Leaderboard */}
        {topMerchants.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Award size={18} color="#FF9500" />
              <Text style={styles.sectionTitle}>Top Spending Destinations</Text>
            </View>

            <Card padding="none">
              {topMerchants.map((m, idx) => (
                <View key={m.name} style={[styles.merchantRow, idx > 0 && styles.merchantBorder]}>
                  <View style={[
                    styles.rankBadge,
                    idx === 0 && { backgroundColor: '#FFD700' },
                    idx === 1 && { backgroundColor: '#C0C0C0' },
                    idx === 2 && { backgroundColor: '#CD7F32' },
                  ]}>
                    <Text style={[styles.rankText, idx < 3 && { color: '#FFFFFF', fontWeight: '800' }]}>
                      #{idx + 1}
                    </Text>
                  </View>
                  <View style={styles.merchantInfo}>
                    <Text style={styles.merchantName} numberOfLines={1}>{m.name}</Text>
                    <Text style={styles.merchantCount}>{m.count} transactions</Text>
                  </View>
                  <Text style={styles.merchantAmount}>{formatMoney(m.total, currency)}</Text>
                </View>
              ))}
            </Card>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

// -------------------------------------------------------------
// Responsive SVG Donut Chart
// -------------------------------------------------------------
function DonutChart({
  data,
  total,
  currency,
  selectedId,
}: {
  data: { id: string; name: string; total: number; percentage: number; color: string }[];
  total: number;
  currency: string;
  selectedId: string | null;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const size = Math.min(210, screenWidth - 100);
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;

  const selectedItem = data.find((d) => d.id === selectedId);

  let accumulatedPercent = 0;

  return (
    <View style={[styles.donutWrapper, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${center}, ${center}`}>
          {/* Background track circle */}
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke="#E5E5EA"
            strokeWidth={strokeWidth}
            fill="none"
          />

          {/* Slices */}
          {data.map((slice) => {
            const strokeDashoffset = circumference - (slice.percentage / 100) * circumference;
            const rotation = accumulatedPercent * 3.6;
            accumulatedPercent += slice.percentage;

            return (
              <Circle
                key={slice.id}
                cx={center}
                cy={center}
                r={radius}
                stroke={slice.color}
                strokeWidth={selectedId === slice.id ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={`${circumference} ${circumference}`}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="butt"
                rotation={rotation}
                origin={`${center}, ${center}`}
                fill="none"
                opacity={selectedId && selectedId !== slice.id ? 0.35 : 1}
              />
            );
          })}
        </G>
      </Svg>

      {/* Center text badge */}
      <View style={styles.donutCenter}>
        {selectedItem ? (
          <>
            <Text style={styles.donutCenterSub} numberOfLines={1}>{selectedItem.name}</Text>
            <Text style={styles.donutCenterVal}>{formatMoney(selectedItem.total, currency)}</Text>
            <Text style={[styles.donutCenterPct, { color: selectedItem.color }]}>
              {Math.round(selectedItem.percentage)}%
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.donutCenterSub}>Total Expenses</Text>
            <Text style={styles.donutCenterVal}>{formatMoney(total, currency)}</Text>
            <Text style={styles.donutCenterHint}>{data.length} categories</Text>
          </>
        )}
      </View>
    </View>
  );
}

// -------------------------------------------------------------
// Mobile Monthly Bar Chart Component
// -------------------------------------------------------------
function MonthlyBarChart({
  months,
  maxTotal,
}: {
  months: { label: string; total: number }[];
  maxTotal: number;
}) {
  const chartHeight = 130;

  return (
    <View style={styles.barChartContainer}>
      <View style={styles.barsRow}>
        {months.map((m, i) => {
          const heightPct = maxTotal > 0 ? (m.total / maxTotal) * (chartHeight - 34) : 0;
          const isLatest = i === months.length - 1;

          return (
            <View key={m.label} style={styles.barCol}>
              <Text style={styles.barAmountText}>
                {m.total > 0 ? (m.total >= 1000 ? `${Math.round(m.total / 1000)}k` : Math.round(m.total)) : ''}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      height: Math.max(4, heightPct),
                      backgroundColor: isLatest ? '#007AFF' : '#A0C4FF',
                    },
                  ]}
                />
              </View>
              <Text style={[styles.barLabel, isLatest && { color: '#007AFF', fontWeight: '700' }]}>
                {m.label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 110, // Generous padding to clear the floating bottom pill navigation bar on mobile
    gap: 16,
  },
  topHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 12 : 14,
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15, 23, 42, 0.06)',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingRight: 8,
  },
  backButtonPressed: {
    opacity: 0.6,
  },
  backButtonText: {
    fontSize: 15,
    color: '#007AFF',
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
    letterSpacing: -0.2,
  },
  headerSpacer: {
    width: 60,
  },
  filterPillScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  filterPillActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  filterPillPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  heroSummaryCard: {
    backgroundColor: Platform.OS === 'web' ? 'rgba(0, 122, 255, 0.88)' : '#007AFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Platform.OS === 'web' ? 'rgba(255, 255, 255, 0.35)' : '#007AFF',
    padding: 24,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        } as ViewStyle)
      : {}),
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 16,
    elevation: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroSummaryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
  },
  heroBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  heroBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  heroSummaryAmount: {
    fontSize: 40,
    fontWeight: '800',
    color: '#FFFFFF',
    marginVertical: 12,
    letterSpacing: -0.8,
  },
  heroStatsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 14,
    padding: 12,
    marginTop: 4,
  },
  heroStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  heroStatDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  heroStatSub: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 4,
  },
  heroStatVal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  splitNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F4F3FF',
    borderWidth: 1,
    borderColor: '#E0DEFF',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  splitNoticeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5856D6',
    flex: 1,
  },
  cashFlowCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    gap: 12,
  },
  cashFlowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cashFlowTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cashFlowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  cashFlowBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  cashFlowBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  cashFlowGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F9F9FB',
    borderRadius: 12,
    padding: 12,
  },
  cashFlowCol: {
    flex: 1,
    alignItems: 'center',
  },
  cashFlowLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  cashFlowLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
    marginBottom: 4,
  },
  cashFlowValue: {
    fontSize: 12,
    fontWeight: '700',
  },
  cashFlowDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E5E5EA',
  },
  section: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
    letterSpacing: -0.3,
  },
  emptyCardContent: {
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 15,
    color: '#8E8E93',
    fontStyle: 'italic',
  },
  donutWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    alignSelf: 'center',
  },
  donutContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    width: 110,
  },
  donutCenterSub: {
    fontSize: 12,
    color: '#8E8E93',
    fontWeight: '600',
    textAlign: 'center',
  },
  donutCenterVal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1C1C1E',
    textAlign: 'center',
    marginTop: 4,
  },
  donutCenterPct: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 0,
  },
  donutCenterHint: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 0,
  },
  categoryBreakdownList: {
    gap: 8,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F2F2F7',
    paddingTop: 16,
  },
  catRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
    gap: 8,
  },
  catRowItemSelected: {
    backgroundColor: '#EAF3FF',
  },
  catRowItemPressed: {
    opacity: 0.75,
  },
  catIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catInfoCol: {
    flex: 1,
    gap: 8,
  },
  catNameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catNameText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  catAmountText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  catProgressTrack: {
    height: 5,
    backgroundColor: '#F2F2F7',
    borderRadius: 3,
    overflow: 'hidden',
  },
  catProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  catPctText: {
    fontSize: 12,
    fontWeight: '700',
    minWidth: 36,
    textAlign: 'right',
  },
  trendChartContainer: {
    paddingVertical: 4,
  },
  barChartContainer: {
    height: 130,
    justifyContent: 'flex-end',
  },
  barsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: '100%',
    paddingHorizontal: 8,
  },
  barCol: {
    alignItems: 'center',
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
  },
  barAmountText: {
    fontSize: 12,
    color: '#8E8E93',
    fontWeight: '600',
    marginBottom: 4,
  },
  barTrack: {
    width: 22,
    height: 80,
    backgroundColor: '#F2F2F7',
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 6,
  },
  barLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
    marginTop: 8,
  },
  paymentMethodsList: {
    gap: 12,
  },
  pmRow: {
    gap: 8,
  },
  pmHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pmDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pmTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  pmCountText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  pmAmountText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  pmProgressTrack: {
    height: 5,
    backgroundColor: '#F2F2F7',
    borderRadius: 3,
    overflow: 'hidden',
  },
  pmProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  dowChartRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 100,
    paddingHorizontal: 8,
  },
  dowCol: {
    alignItems: 'center',
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
  },
  dowBarTrack: {
    width: 14,
    height: 70,
    backgroundColor: '#F2F2F7',
    borderRadius: 4,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  dowBarFill: {
    width: '100%',
    borderRadius: 4,
  },
  dowDayLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
    marginTop: 8,
  },
  merchantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  merchantBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F2F2F7',
  },
  rankBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#E5E5EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  merchantInfo: {
    flex: 1,
  },
  merchantName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  merchantCount: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
  },
  merchantAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
});
