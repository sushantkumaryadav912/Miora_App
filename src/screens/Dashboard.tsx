import { useMemo, useState, useEffect } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { TrendingDown, TrendingUp, PiggyBank, Calendar, ChevronRight, Receipt, ArrowDownLeft, Users, Flame, AlertTriangle, FileText, Banknote, Landmark, CreditCard, Wallet, Wifi } from 'lucide-react-native';
import Svg, { Circle, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { Avatar } from '@/components/ui/Avatar';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceData } from '@/hooks/useWorkspaceData';
import { calculateBudgetSummary, calculateCategorySpending, calculateDailyHistory } from '@/lib/budget';
import { calculateAccountBalances, calculateSecondaryCurrencyBalances } from '@/lib/accounts';
import { buildDailyReport, buildNightlyNotificationContent } from '@/lib/report';
import { generateSmartNudges } from '@/lib/nudges';
import { scheduleNightlyBehaviorReport } from '@/lib/notifications';
import { formatMoney, formatMoneyShort } from '@/lib/currencies';
import { getGreeting, formatTime } from '@/lib/format';
import { getCategoryIcon } from '@/lib/categories';
import { Card } from '@/components/ui/Card';
import { NightlyReportModal } from '@/components/NightlyReportModal';
import { DashboardSkeleton } from '@/components/skeletons/DashboardSkeleton';

type DashboardProps = {
  onNavigate: (tab: 'activity' | 'budget' | 'goals' | 'profile') => void;
};

export function Dashboard({ onNavigate }: DashboardProps) {
  const { profile } = useAuth();
  const { transactions, recurring, categories, debts, loading } = useWorkspaceData();
  const [reportOpen, setReportOpen] = useState(false);
  const [showCardDetails, setShowCardDetails] = useState(false);
  const [showSecondary, setShowSecondary] = useState(false);

  const secondarySummaries = useMemo(
    () =>
      profile && (profile.secondary_currencies?.length ?? 0) > 0
        ? (profile.secondary_currencies ?? []).map((code) =>
            calculateSecondaryCurrencyBalances(profile, code, transactions)
          )
        : [],
    [profile, transactions]
  );

  const summary = useMemo(
    () => (profile ? calculateBudgetSummary(profile, recurring, transactions, debts) : null),
    [profile, recurring, transactions, debts]
  );

  const accountBalances = useMemo(
    () => (profile ? calculateAccountBalances(profile, transactions, categories) : null),
    [profile, transactions, categories]
  );

  const dailyHistory = useMemo(
    () => (profile ? calculateDailyHistory(profile, recurring, transactions) : []),
    [profile, recurring, transactions]
  );

  const last7Days = useMemo(() => dailyHistory.slice(-7), [dailyHistory]);

  const dailyReport = useMemo(
    () => (profile && summary ? buildDailyReport(summary, transactions, categories, profile.currency) : null),
    [profile, summary, transactions, categories]
  );

  const smartNudges = useMemo(
    () => (profile && summary ? generateSmartNudges(summary, transactions, categories, profile.currency) : []),
    [profile, summary, transactions, categories]
  );

  // Keep the 11 PM (or user-selected hour) local notification synced with today's live numbers
  useEffect(() => {
    if (!profile || !dailyReport) return;
    if (profile.nightly_report_enabled === false) return;
    const { title, body } = buildNightlyNotificationContent(dailyReport, profile.currency);
    scheduleNightlyBehaviorReport({
      hour: profile.nightly_report_hour ?? 23,
      minute: 0,
      title,
      body,
    });
  }, [profile?.nightly_report_enabled, profile?.nightly_report_hour, profile?.currency, dailyReport?.spent, dailyReport?.dailyBudget, dailyReport?.transactionCount]);

  const activeDebts = useMemo(() => debts.filter((d) => d.status !== 'settled'), [debts]);
  const lentTotal = useMemo(
    () => activeDebts.filter((d) => d.type === 'lent').reduce((s, d) => s + (d.remaining_amount != null ? d.remaining_amount : d.amount), 0),
    [activeDebts]
  );
  const borrowedTotal = useMemo(
    () => activeDebts.filter((d) => d.type === 'borrowed').reduce((s, d) => s + (d.remaining_amount != null ? d.remaining_amount : d.amount), 0),
    [activeDebts]
  );

  const categorySpending = useMemo(
    () => calculateCategorySpending(categories, transactions),
    [categories, transactions]
  );

  const recentTxns = transactions.slice(0, 5);

  if (loading || !profile || !summary) {
    return <DashboardSkeleton />;
  }

  const isBalanceBasedMode = summary.salaryAmount <= 0;
  const effectiveMonthlyCap = isBalanceBasedMode
    ? summary.safeToSpend + summary.spent
    : summary.monthlyTotal - summary.protectedMoney - summary.committedMoney;
  const spentPercentage = effectiveMonthlyCap > 0
    ? Math.min(100, (summary.spent / effectiveMonthlyCap) * 100)
    : 0;
  const overBudget = effectiveMonthlyCap > 0 && summary.spent > effectiveMonthlyCap;

  const avatarBg = (profile.photo_url && profile.photo_url.startsWith('#'))
    ? profile.photo_url
    : '#007AFF';

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header with Profile Icon beside Greeting */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.greeting}>{getGreeting()},</Text>
            <Text style={styles.name}>{profile.display_name}</Text>
          </View>
          <Pressable
            onPress={() => onNavigate('profile')}
            style={({ pressed }) => [
              styles.profileAvatar,
              pressed && styles.profileAvatarPressed,
            ]}
          >
            <Avatar photoUrl={profile.photo_url} name={profile.display_name} size={40} fallbackColor={avatarBg} />
          </Pressable>
        </View>

        {/* Primary Hero Card: Debit / Credit Card Design */}
        <View style={[styles.heroCard, summary.isOverspentToday && styles.heroCardOver]}>
          {/* Subtle metallic diagonal card sheen & arcs */}
          <View pointerEvents="none" style={styles.heroCardBackdrop}>
            <Svg width="100%" height="100%" viewBox="0 0 360 220" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="cardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <Stop offset="0%" stopColor={summary.isOverspentToday ? '#DC2626' : '#0A66D8'} stopOpacity="1" />
                  <Stop offset="55%" stopColor={summary.isOverspentToday ? '#B91C1C' : '#084DA8'} stopOpacity="1" />
                  <Stop offset="100%" stopColor={summary.isOverspentToday ? '#7F1D1D' : '#1E3A8A'} stopOpacity="1" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="360" height="220" fill="url(#cardGrad)" />
              <Circle cx="330" cy="20" r="110" fill="rgba(255, 255, 255, 0.08)" />
              <Circle cx="360" cy="195" r="95" fill="rgba(110, 231, 183, 0.10)" />
              <Circle cx="40" cy="210" r="70" fill="rgba(255, 255, 255, 0.05)" />
            </Svg>
          </View>

          {/* Card Top Row: EMV Chip + Contactless + Status Badge */}
          <View style={styles.cardTopRow}>
            <View style={styles.cardChipGroup}>
              <View style={styles.emvChip}>
                <View style={styles.emvChipLineH} />
                <View style={styles.emvChipLineV} />
              </View>
              <View style={styles.nfcIconWrap}>
                <Wifi size={18} color="rgba(255, 255, 255, 0.78)" strokeWidth={2.2} />
              </View>
              <Text style={styles.cardBrandText}>MIORA</Text>
            </View>
            <View style={[styles.heroBadge, !isBalanceBasedMode && !summary.isSalaryCredited && styles.heroBadgePending]}>
              <Text style={styles.heroBadgeText}>
                {isBalanceBasedMode || summary.isSalaryCredited
                  ? `${Math.round(summary.todayPercentUsed)}% used`
                  : `Salary in ${summary.daysUntilSalary}d`}
              </Text>
            </View>
          </View>

          <Text style={styles.heroLabel}>
            {summary.isOverspentToday
              ? 'OVER TODAY’S BUDGET'
              : 'LEFT TO SPEND TODAY'}
          </Text>

          <Text style={styles.heroAmount}>
            {summary.isOverspentToday
              ? `-${formatMoney(summary.overspentTodayAmount, profile.currency)}`
              : formatMoney(Math.max(0, summary.remainingToday), profile.currency)}
          </Text>

          <Text style={styles.heroSubLine}>
            {formatMoney(summary.spentToday, profile.currency)} spent of {formatMoney(summary.todayDailyBudget, profile.currency)} daily cap · {formatTime(new Date())}
          </Text>

          <View style={styles.heroProgressTrack}>
            <View
              style={[
                styles.heroProgressFill,
                { width: `${Math.min(100, summary.todayPercentUsed)}%` as `${number}%` },
                summary.todayPercentUsed >= 80 && !summary.isOverspentToday && { backgroundColor: '#FFD60A' },
              ]}
            />
          </View>

          {summary.isOverspentToday && (summary.daysRemaining > 1 || (!summary.isSalaryCredited && summary.daysUntilSalary > 1)) ? (
            <View style={styles.heroSalaryNotice}>
              <AlertTriangle size={13} color="#FFFFFF" />
              <Text style={styles.heroSalaryNoticeText}>
                New daily cap from tomorrow: {formatMoney(summary.tomorrowDailyBudget, profile.currency)}/day
              </Text>
            </View>
          ) : isBalanceBasedMode ? (
            <View style={styles.heroSalaryNotice}>
              <Wallet size={13} color="#EAF3FF" />
              <Text style={styles.heroSalaryNoticeText}>
                Balance mode · no monthly salary set yet
              </Text>
            </View>
          ) : !summary.isSalaryCredited ? (
            <View style={styles.heroSalaryNotice}>
              <Calendar size={13} color="#EAF3FF" />
              <Text style={styles.heroSalaryNoticeText}>
                Salary of {formatMoney(summary.salaryAmount, profile.currency)} arrives on the {summary.salaryDay === 1 ? '1st' : `${summary.salaryDay}th`}
              </Text>
            </View>
          ) : summary.rolloverAmount && summary.rolloverAmount > 0 ? (
            <View style={styles.heroRolloverBadge}>
              <Text style={styles.heroRolloverText}>
                +{formatMoney(summary.rolloverAmount, profile.currency)} surplus rolled over
              </Text>
            </View>
          ) : null}

          <View style={styles.heroBottomRow}>
            <View style={styles.heroBalanceGroup}>
              <Text style={styles.heroMetaText}>
                Balance: {formatMoney(summary.currentBalance, profile.currency)}
              </Text>
              <Text style={styles.heroMetaDot}>•</Text>
              <Text style={styles.heroMetaText}>
                Month left: {formatMoneyShort(summary.safeToSpend, profile.currency)}
              </Text>
            </View>
            <Pressable onPress={() => setReportOpen(true)} style={styles.heroReportBtn}>
              <FileText size={12} color="#FFFFFF" />
              <Text style={styles.heroReportText}>Report</Text>
            </Pressable>
          </View>
        </View>

        {/* Financial Breakdown Grid */}
        <View style={styles.grid}>
          <MiniStat
            icon={<TrendingUp size={16} color="#007AFF" />}
            label="Monthly"
            value={formatMoneyShort(summary.monthlyTotal, profile.currency)}
            color="#007AFF"
            bg="#EAF3FF"
          />
          <MiniStat
            icon={<PiggyBank size={16} color="#34C759" />}
            label="Protected"
            value={formatMoneyShort(summary.protectedMoney, profile.currency)}
            color="#34C759"
            bg="#E7F9ED"
          />
          <MiniStat
            icon={<Calendar size={16} color="#FF9500" />}
            label="Committed"
            value={formatMoneyShort(summary.committedMoney, profile.currency)}
            color="#FF9500"
            bg="#FFF3E0"
          />
          <MiniStat
            icon={<TrendingDown size={16} color={overBudget ? '#FF3B30' : '#8E8E93'} />}
            label="Spent"
            value={formatMoneyShort(summary.spent, profile.currency)}
            color={overBudget ? '#FF3B30' : '#1C1C1E'}
            bg="#F2F2F7"
          />
        </View>

        {/* Streak & Bad Decisions Fund */}
        <View style={styles.dualStatRow}>
          <Card padding="md" style={styles.dualStatCard}>
            <View style={styles.dualStatHeader}>
              <View style={[styles.dualIconCircle, { backgroundColor: '#FFF4E5' }]}>
                <Flame size={16} color="#FF9500" />
              </View>
              <Text style={styles.dualStatLabel}>Streak</Text>
            </View>
            <Text style={styles.dualStatValue}>{summary.currentStreak} days</Text>
            <Text style={styles.dualStatSub}>under daily budget</Text>
          </Card>

          <Card padding="md" style={styles.dualStatCard}>
            <View style={styles.dualStatHeader}>
              <View style={[styles.dualIconCircle, { backgroundColor: '#FFECEB' }]}>
                <TrendingDown size={16} color="#FF3B30" />
              </View>
              <Text style={styles.dualStatLabel}>Bad Decisions</Text>
            </View>
            <Text style={styles.dualStatValue}>
              {formatMoneyShort(summary.badDecisionsFund, profile.currency)}
            </Text>
            <Text style={styles.dualStatSub}>
              {summary.moodPurchaseCount > 0
                ? `${summary.moodPurchaseCount} mood ${summary.moodPurchaseCount === 1 ? 'buy' : 'buys'}`
                : 'overspend this month'}
            </Text>
          </Card>
        </View>

        {/* 7-Day Spend Strip */}
        {last7Days.length > 0 ? (
          <Card padding="md">
            <View style={styles.progressHeader}>
              <Text style={styles.progressTitle}>Last {last7Days.length} days</Text>
              <Pressable onPress={() => onNavigate('activity')} style={styles.viewAllBtn}>
                <Text style={styles.viewAllText}>Activity</Text>
                <ChevronRight size={13} color="#007AFF" />
              </Pressable>
            </View>
            <View style={styles.weekBarsRow}>
              {(() => {
                const maxVal = Math.max(
                  ...last7Days.map((d) => Math.max(d.spent, d.dailyBudget)),
                  1
                );
                return last7Days.map((entry) => {
                  const heightPct = Math.max(6, Math.round((entry.spent / maxVal) * 100));
                  const barColor = entry.isUnder ? '#34C759' : '#FF3B30';
                  return (
                    <View key={entry.date} style={styles.weekBarCol}>
                      <View style={styles.weekBarTrack}>
                        <View
                          style={[
                            styles.weekBarFill,
                            { height: `${heightPct}%` as `${number}%`, backgroundColor: entry.spent > 0 ? barColor : '#E5E5EA' },
                          ]}
                        />
                      </View>
                      <Text style={[styles.weekBarDay, entry.isToday && styles.weekBarDayToday]}>
                        {entry.isToday ? 'Today' : entry.day}
                      </Text>
                    </View>
                  );
                });
              })()}
            </View>
          </Card>
        ) : null}

        {/* Accounts & Balance Breakdown */}
        {accountBalances ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Accounts & Balances</Text>
              <Pressable onPress={() => onNavigate('profile')} style={styles.viewAllBtn}>
                <Text style={styles.viewAllText}>Manage</Text>
                <ChevronRight size={14} color="#007AFF" />
              </Pressable>
            </View>

            <Card padding="none">
              <View style={styles.txnRow}>
                <View style={[styles.txnIconCircle, { backgroundColor: '#E7F9ED' }]}>
                  <Banknote size={18} color="#34C759" />
                </View>
                <View style={styles.txnDetails}>
                  <Text style={styles.txnTitle}>Cash in hand</Text>
                  <Text style={styles.txnMeta}>Physical cash balance</Text>
                </View>
                <Text style={styles.txnAmount}>
                  {formatMoney(accountBalances.cash, profile.currency)}
                </Text>
              </View>

              <View style={[styles.txnRow, styles.txnBorder]}>
                <View style={[styles.txnIconCircle, { backgroundColor: '#EAF3FF' }]}>
                  <Landmark size={18} color="#007AFF" />
                </View>
                <View style={styles.txnDetails}>
                  <Text style={styles.txnTitle}>Bank & UPI</Text>
                  <Text style={styles.txnMeta}>Combined — UPI deducts from bank</Text>
                </View>
                <Text style={styles.txnAmount}>
                  {formatMoney(accountBalances.bankUpi, profile.currency)}
                </Text>
              </View>

              {accountBalances.wallets.map((w) => (
                <View key={w.id} style={[styles.txnRow, styles.txnBorder]}>
                  <View style={[styles.txnIconCircle, { backgroundColor: '#FFF3E0' }]}>
                    <Wallet size={18} color="#FF9500" />
                  </View>
                  <View style={styles.txnDetails}>
                    <Text style={styles.txnTitle} numberOfLines={1}>{w.name}</Text>
                    <Text style={styles.txnMeta}>
                      {w.isForeignCurrency ? `Foreign account · ${w.currency}` : 'App wallet balance'}
                    </Text>
                  </View>
                  <Text style={styles.txnAmount}>
                    {formatMoney(w.currentBalance, w.currency)}
                  </Text>
                </View>
              ))}
            </Card>

            {accountBalances.creditCard.limit > 0 ? (
              <Card
                padding="md"
                onPress={() => setShowCardDetails((v) => !v)}
                style={accountBalances.creditCard.isOverSafeCap ? styles.todayCardOver : undefined}
              >
                <View style={styles.progressHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <View style={[styles.txnIconCircle, { backgroundColor: accountBalances.creditCard.isOverSafeCap ? '#FFECEB' : '#F5F5FF' }]}>
                      <CreditCard size={18} color={accountBalances.creditCard.isOverSafeCap ? '#FF3B30' : '#5856D6'} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.categoryName}>Credit Card Usage</Text>
                      <Text style={styles.txnMeta}>
                        {formatMoney(accountBalances.creditCard.used, profile.currency)} of {formatMoney(accountBalances.creditCard.limit, profile.currency)} limit
                      </Text>
                    </View>
                  </View>
                  <Text style={[
                    styles.txnAmount,
                    accountBalances.creditCard.isOverSafeCap && { color: '#D93025' },
                  ]}>
                    {Math.round(accountBalances.creditCard.percentUsed)}%
                  </Text>
                </View>

                <View style={[styles.catProgressTrack, { marginTop: 8, position: 'relative', overflow: 'visible' }]}>
                  <View
                    style={[
                      styles.catProgressFill,
                      {
                        width: `${Math.min(100, accountBalances.creditCard.percentUsed)}%` as `${number}%`,
                        backgroundColor: accountBalances.creditCard.isOverLimit
                          ? '#D93025'
                          : accountBalances.creditCard.isOverSafeCap
                          ? '#FF9500'
                          : '#5856D6',
                      },
                    ]}
                  />
                  {/* Safe utilization cap marker (default 30%) */}
                  <View
                    style={{
                      position: 'absolute',
                      top: -2,
                      bottom: -2,
                      left: `${accountBalances.creditCard.capPercent}%` as `${number}%`,
                      width: 2,
                      backgroundColor: '#1C1C1E',
                    }}
                  />
                </View>

                <View style={[styles.progressFooter, { marginTop: 8 }]}>
                  <Text style={[styles.progressFooterText, accountBalances.creditCard.isOverSafeCap && { color: '#D93025', fontWeight: '600' }]}>
                    {accountBalances.creditCard.isOverSafeCap
                      ? `Over ${accountBalances.creditCard.capPercent}% cap by ${formatMoney(Math.abs(accountBalances.creditCard.remainingSafe), profile.currency)}`
                      : `${formatMoney(Math.max(0, accountBalances.creditCard.remainingSafe), profile.currency)} left in ${accountBalances.creditCard.capPercent}% safe cap`}
                  </Text>
                  <Text style={styles.viewAllText}>
                    {showCardDetails ? 'Hide' : 'Where spent'}
                  </Text>
                </View>

                {showCardDetails ? (
                  <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E5E5EA', gap: 8 }}>
                    {accountBalances.creditCard.categoryBreakdown.length === 0 ? (
                      <Text style={styles.txnMeta}>No credit card transactions logged yet.</Text>
                    ) : (
                      <>
                        {accountBalances.creditCard.categoryBreakdown.map((item) => (
                          <View key={item.id} style={styles.categoryHeader}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: item.color }} />
                              <Text style={styles.txnMeta}>{item.name}</Text>
                            </View>
                            <Text style={styles.categoryAmount}>
                              {formatMoney(item.amount, profile.currency)} ({item.percentage}%)
                            </Text>
                          </View>
                        ))}
                        {accountBalances.creditCard.recentTxns.slice(0, 3).map((t) => (
                          <View key={t.id} style={styles.categoryHeader}>
                            <Text style={styles.txnMeta} numberOfLines={1}>
                              {t.merchant || t.description || 'Card expense'}
                            </Text>
                            <Text style={styles.txnMeta}>
                              {formatMoney(t.is_split && typeof t.user_share === 'number' ? t.user_share : t.amount, profile.currency)}
                            </Text>
                          </View>
                        ))}
                      </>
                    )}
                  </View>
                ) : null}
              </Card>
            ) : null}

            {/* Subtle collapsible Secondary Currencies section */}
            {secondarySummaries.length > 0 ? (
              <Card padding="md" onPress={() => setShowSecondary((v) => !v)}>
                <View style={styles.progressHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.categoryName}>Secondary Currencies</Text>
                    <Text style={styles.txnMeta}>
                      {secondarySummaries.map((s) => s.currency).join(' · ')}
                    </Text>
                  </View>
                  <Text style={styles.viewAllText}>
                    {showSecondary ? 'Hide' : 'Show'}
                  </Text>
                </View>

                {showSecondary ? (
                  <View style={{ marginTop: 12, gap: 12 }}>
                    {secondarySummaries.map((sec) => (
                      <View
                        key={sec.currency}
                        style={{
                          paddingTop: 12,
                          borderTopWidth: 1,
                          borderTopColor: '#E5E5EA',
                          gap: 4,
                        }}
                      >
                        <View style={styles.categoryHeader}>
                          <Text style={styles.txnTitle}>{sec.currency} Liquid Balance</Text>
                          <Text style={styles.txnAmount}>
                            {formatMoney(sec.totalLiquid, sec.currency)}
                          </Text>
                        </View>
                        <Text style={styles.txnMeta}>
                          Cash: {formatMoney(sec.cash, sec.currency)} · Bank & UPI: {formatMoney(sec.bankUpi, sec.currency)}
                        </Text>
                        {sec.wallets.map((w) => (
                          <Text key={w.id} style={styles.txnMeta}>
                            {w.name}: {formatMoney(w.currentBalance, sec.currency)}
                          </Text>
                        ))}
                        {sec.creditLimit > 0 ? (
                          <Text style={styles.txnMeta}>
                            Card: {formatMoney(sec.creditUsed, sec.currency)} / {formatMoney(sec.creditLimit, sec.currency)} ({Math.round(sec.creditPercentUsed)}%)
                          </Text>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ) : null}
              </Card>
            ) : null}
          </View>
        ) : null}

        {/* Smart Nudges */}
        {smartNudges.length > 0 ? (
          <Card padding="md" style={styles.insightCard}>
            <Text style={styles.insightText}>💡 {smartNudges[0].message}</Text>
          </Card>
        ) : null}

        {/* Monthly Progress */}
        <Card padding="md">
          <View style={styles.progressHeader}>
            <Text style={styles.progressTitle}>Monthly spending</Text>
            <Text style={styles.progressPercent}>{Math.round(spentPercentage)}%</Text>
          </View>
          <View style={styles.progressBarTrack}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${spentPercentage}%` as `${number}%` },
                overBudget && { backgroundColor: '#FF3B30' },
              ]}
            />
          </View>
          <View style={styles.progressFooter}>
            <Text style={styles.progressFooterText}>{formatMoney(summary.spent, profile.currency)} spent</Text>
            <Text style={styles.progressFooterText}>
              {formatMoney(Math.max(0, summary.monthlyTotal - summary.protectedMoney - summary.committedMoney - summary.spent), profile.currency)} left
            </Text>
          </View>
        </Card>

        {/* Categories */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Categories</Text>
            <Pressable onPress={() => onNavigate('budget')} style={styles.viewAllBtn}>
              <Text style={styles.viewAllText}>View all</Text>
              <ChevronRight size={14} color="#007AFF" />
            </Pressable>
          </View>

          <View style={styles.categoriesList}>
            {categorySpending.slice(0, 4).map(({ category, spent, limit, percentage }) => {
              const Icon = getCategoryIcon(category.icon);
              const over = limit > 0 && spent > limit;
              return (
                <Card key={category.id} padding="sm" onPress={() => onNavigate('budget')} style={styles.categoryCard}>
                  <View style={styles.categoryRow}>
                    <View style={[styles.categoryIconCircle, { backgroundColor: category.color + '20' }]}>
                      <Icon size={18} color={category.color} />
                    </View>
                    <View style={styles.categoryDetails}>
                      <View style={styles.categoryHeader}>
                        <Text style={styles.categoryName}>{category.name}</Text>
                        <Text style={[styles.categoryAmount, over && styles.overBudgetAmount]}>
                          {formatMoney(spent, profile.currency)}
                          {limit > 0 ? ` / ${formatMoney(limit, profile.currency)}` : ''}
                        </Text>
                      </View>
                      {limit > 0 ? (
                        <View style={styles.catProgressTrack}>
                          <View
                            style={[
                              styles.catProgressFill,
                              { width: `${Math.min(100, percentage)}%` as `${number}%` },
                              { backgroundColor: over ? '#FF3B30' : category.color },
                            ]}
                          />
                        </View>
                      ) : null}
                    </View>
                  </View>
                </Card>
              );
            })}
          </View>
        </View>

        {/* Friends & Family Dues Card (from Split / Lend / Borrow) */}
        {activeDebts.length > 0 ? (
          <Card padding="md" onPress={() => onNavigate('budget')} style={styles.duesCard}>
            <View style={styles.duesRow}>
              <View style={styles.duesIconCircle}>
                <Users size={18} color="#5856D6" />
              </View>
              <View style={styles.duesInfoCol}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.duesTitle}>Peer Debts & Dues</Text>
                  <View style={styles.duesBadge}>
                    <Text style={styles.duesBadgeText}>{activeDebts.length} active</Text>
                  </View>
                </View>
                <Text style={styles.duesSub} numberOfLines={1}>
                  {lentTotal > 0 ? `Owed to you: ${formatMoney(lentTotal, profile.currency)}` : ''}
                  {lentTotal > 0 && borrowedTotal > 0 ? ' • ' : ''}
                  {borrowedTotal > 0 ? `You owe: ${formatMoney(borrowedTotal, profile.currency)}` : ''}
                </Text>
              </View>
              <ChevronRight size={18} color="#8E8E93" />
            </View>
          </Card>
        ) : null}

        {/* Recent activity */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent activity</Text>
            <Pressable onPress={() => onNavigate('activity')} style={styles.viewAllBtn}>
              <Text style={styles.viewAllText}>View all</Text>
              <ChevronRight size={14} color="#007AFF" />
            </Pressable>
          </View>

          <Card padding="none">
            {recentTxns.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No transactions yet. Tap + to log your first one.</Text>
              </View>
            ) : (
              recentTxns.map((txn, i) => {
                const isIncome = txn.type === 'income';
                const Icon = txn.category
                  ? getCategoryIcon(txn.category.icon)
                  : isIncome
                  ? ArrowDownLeft
                  : txn.is_split
                  ? Users
                  : Receipt;
                const iconColor = txn.category?.color || (isIncome ? '#34C759' : txn.is_split ? '#5856D6' : '#007AFF');
                return (
                  <View key={txn.id} style={[styles.txnRow, i > 0 && styles.txnBorder]}>
                    <View style={[styles.txnIconCircle, { backgroundColor: iconColor + '20' }]}>
                      <Icon size={18} color={iconColor} />
                    </View>
                    <View style={styles.txnDetails}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={styles.txnTitle} numberOfLines={1}>
                          {txn.merchant || txn.description || (isIncome ? 'Income' : 'Expense')}
                        </Text>
                        {txn.is_split ? (
                          <View style={styles.splitBadge}>
                            <Text style={styles.splitBadgeText}>Split</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.txnMeta}>
                        {txn.is_split && txn.user_share != null
                          ? `Your share: ${formatMoney(txn.user_share, profile.currency)} • `
                          : ''}
                        {txn.category?.name ?? (isIncome ? 'Income' : 'General')} • {new Date(txn.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </Text>
                    </View>
                    <Text style={[styles.txnAmount, isIncome && styles.incomeText]}>
                      {isIncome ? '+' : '-'}{formatMoney(txn.amount, profile.currency)}
                    </Text>
                  </View>
                );
              })
            )}
          </Card>
        </View>
      </ScrollView>

      {dailyReport ? (
        <NightlyReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          report={dailyReport}
          currency={profile.currency}
        />
      ) : null}
    </View>
  );
}

function MiniStat({ icon, label, value, color, bg }: { icon: React.ReactNode; label: string; value: string; color: string; bg: string }) {
  return (
    <Card padding="sm" style={styles.gridItem}>
      <View style={styles.statHeader}>
        <View style={[styles.statIconCircle, { backgroundColor: bg }]}>
          {icon}
        </View>
        <Text style={styles.statLabel}>{label}</Text>
      </View>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 16,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F2F2F7',
  },
  loadingText: {
    color: '#8E8E93',
    fontSize: 15,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  headerLeft: {
    flex: 1,
  },
  greeting: {
    fontSize: 12,
    color: '#8E8E93',
    fontWeight: '500',
  },
  name: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1C1C1E',
    letterSpacing: -0.4,
  },
  profileAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  profileAvatarPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.95 }],
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  heroCard: {
    backgroundColor: '#0A5CC7',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 20,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#0A4DA8',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 24,
    elevation: 8,
  },
  heroCardBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  cardChipGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emvChip: {
    width: 34,
    height: 24,
    borderRadius: 5,
    backgroundColor: '#F3D27A',
    borderWidth: 1,
    borderColor: 'rgba(180, 130, 30, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  emvChipLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(130, 92, 16, 0.45)',
  },
  emvChipLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(130, 92, 16, 0.45)',
  },
  nfcIconWrap: {
    transform: [{ rotate: '90deg' }],
  },
  cardBrandText: {
    fontSize: 12,
    fontWeight: '800',
    color: 'rgba(255, 255, 255, 0.85)',
    letterSpacing: 2.2,
    marginLeft: 4,
  },
  heroCardOver: {
    backgroundColor: '#B91C1C',
    borderColor: 'rgba(255, 255, 255, 0.25)',
    shadowColor: '#991B1B',
  },
  heroSubLine: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.88)',
    marginTop: 4,
  },
  heroProgressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.26)',
    overflow: 'hidden',
    marginTop: 16,
  },
  heroProgressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  heroBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  heroBalanceGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    flexWrap: 'wrap',
  },
  heroReportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroReportText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  heroLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#EAF3FF',
  },
  heroBalanceText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 4,
  },
  heroBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  heroBadgePending: {
    backgroundColor: 'rgba(255, 149, 0, 0.35)',
    borderColor: 'rgba(255, 255, 255, 0.4)',
    borderWidth: 1,
  },
  heroBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  heroSalaryNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 8,
    marginBottom: 4,
  },
  heroSalaryNoticeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#EAF3FF',
  },
  heroAmount: {
    fontSize: 40,
    lineHeight: 48,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1.2,
    marginTop: 4,
  },
  heroRolloverBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 8,
    marginBottom: 4,
  },
  heroRolloverText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#EAF3FF',
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  heroMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroMetaText: {
    fontSize: 12,
    color: '#EAF3FF',
    fontWeight: '500',
  },
  heroMetaDot: {
    color: '#B8D9FF',
    marginHorizontal: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gridItem: {
    width: '48%',
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  statIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#8E8E93',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  progressPercent: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: '#E5E5EA',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 4,
  },
  progressFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  progressFooterText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  insightCard: {
    backgroundColor: '#FFF9E6',
    borderColor: '#FFE082',
  },
  insightText: {
    fontSize: 12,
    color: '#7A5200',
  },
  section: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
    letterSpacing: -0.3,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
  },
  categoriesList: {
    gap: 8,
  },
  categoryCard: {
    marginBottom: 0,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  categoryIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryDetails: {
    flex: 1,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  categoryName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  categoryAmount: {
    fontSize: 12,
    color: '#8E8E93',
  },
  overBudgetAmount: {
    color: '#FF3B30',
    fontWeight: '600',
  },
  catProgressTrack: {
    height: 6,
    backgroundColor: '#E5E5EA',
    borderRadius: 3,
    overflow: 'hidden',
  },
  catProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  emptyContainer: {
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    color: '#8E8E93',
    fontSize: 12,
    textAlign: 'center',
  },
  txnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  txnBorder: {
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
  },
  txnIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txnDetails: {
    flex: 1,
  },
  txnTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  txnMeta: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
  },
  txnAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  incomeText: {
    color: '#34C759',
  },
  splitBadge: {
    paddingHorizontal: 8,
    paddingVertical: 0,
    borderRadius: 6,
    backgroundColor: '#F5F5FF',
    borderWidth: 1,
    borderColor: '#D8D6FF',
  },
  splitBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5856D6',
  },
  duesCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E5EA',
  },
  duesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  duesIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F5F5FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  duesInfoCol: {
    flex: 1,
  },
  duesTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  duesBadge: {
    backgroundColor: '#EAF3FF',
    paddingHorizontal: 8,
    paddingVertical: 0,
    borderRadius: 6,
  },
  duesBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
  },
  duesSub: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
    fontWeight: '500',
  },
  todayCard: {
    borderColor: '#E5E5EA',
  },
  todayCardOver: {
    borderColor: '#FFD6D2',
    backgroundColor: '#FFFAF9',
  },
  todaySub: {
    fontSize: 12,
    color: '#6E6E73',
    marginTop: 4,
  },
  todayOverText: {
    color: '#D93025',
    fontWeight: '600',
  },
  reportLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reportLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
  },
  recalcBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    backgroundColor: '#FFF4E5',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  recalcBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#9A5700',
  },
  dualStatRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dualStatCard: {
    flex: 1,
  },
  dualStatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  dualIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dualStatLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6E6E73',
  },
  dualStatValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1C1C1E',
    letterSpacing: -0.4,
  },
  dualStatSub: {
    fontSize: 12,
    color: '#8E8E93',
    marginTop: 4,
  },
  weekBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
    height: 80,
  },
  weekBarCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    height: '100%',
  },
  weekBarTrack: {
    flex: 1,
    width: '100%',
    maxWidth: 28,
    backgroundColor: '#F2F2F7',
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  weekBarFill: {
    width: '100%',
    borderRadius: 8,
  },
  weekBarDay: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  weekBarDayToday: {
    color: '#007AFF',
    fontWeight: '700',
  },
});
