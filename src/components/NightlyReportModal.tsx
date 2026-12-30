import { View, Text, StyleSheet } from 'react-native';
import { TrendingDown, TrendingUp, Flame, AlertTriangle, Sparkles } from 'lucide-react-native';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { formatMoney } from '@/lib/currencies';
import type { DailyReport } from '@/lib/report';

type NightlyReportModalProps = {
  open: boolean;
  onClose: () => void;
  report: DailyReport;
  currency: string;
};

export function NightlyReportModal({ open, onClose, report, currency }: NightlyReportModalProps) {
  const isOver = report.isOverspent;
  const deltaAbs = Math.abs(report.delta);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Daily Report"
      heightPercent="78%"
      footer={
        <Button onPress={onClose} fullWidth size="md">
          Done
        </Button>
      }
    >
      <View style={styles.container}>
        {/* Verdict Hero */}
        <View style={[styles.hero, isOver ? styles.heroOver : styles.heroUnder]}>
          <View style={styles.heroHeaderRow}>
            <View style={[styles.badge, isOver ? styles.badgeOver : styles.badgeUnder]}>
              {isOver ? (
                <TrendingDown size={14} color="#D93025" />
              ) : (
                <TrendingUp size={14} color="#1E8E3E" />
              )}
              <Text style={[styles.badgeText, isOver ? styles.badgeTextOver : styles.badgeTextUnder]}>
                {isOver ? `Overspent ${formatMoney(deltaAbs, currency)}` : `Saved ${formatMoney(deltaAbs, currency)}`}
              </Text>
            </View>
            <View style={styles.streakPill}>
              <Flame size={13} color="#FF9500" />
              <Text style={styles.streakText}>{report.streak}d streak</Text>
            </View>
          </View>

          <Text style={styles.heroSpent}>{formatMoney(report.spent, currency)}</Text>
          <Text style={styles.heroCap}>
            of {formatMoney(report.dailyBudget, currency)} daily budget
          </Text>
          <Text style={styles.verdict}>{report.verdict}</Text>
        </View>

        {/* Recalculated Daily Budget Callout */}
        {isOver && report.daysRemainingAfterToday > 0 ? (
          <View style={styles.recalcCard}>
            <AlertTriangle size={16} color="#C77000" />
            <Text style={styles.recalcText}>
              Tomorrow&apos;s daily budget has been recalculated to{' '}
              <Text style={styles.recalcStrong}>
                {formatMoney(report.tomorrowDailyBudget, currency)}/day
              </Text>{' '}
              for the remaining {report.daysRemainingAfterToday} days.
            </Text>
          </View>
        ) : null}

        {/* Top Leak & Mood Purchases */}
        {(report.topLeak || report.moodCount > 0) ? (
          <View style={styles.highlightRow}>
            {report.topLeak ? (
              <View style={styles.highlightCard}>
                <Text style={styles.highlightLabel}>Top leak today</Text>
                <Text style={styles.highlightTitle} numberOfLines={1}>
                  {report.topLeak.name}
                </Text>
                <Text style={styles.highlightValue}>
                  {formatMoney(report.topLeak.amount, currency)} ({report.topLeak.percentage}%)
                </Text>
              </View>
            ) : null}

            {report.moodCount > 0 ? (
              <View style={styles.highlightCard}>
                <View style={styles.moodLabelRow}>
                  <Sparkles size={12} color="#FF9500" />
                  <Text style={styles.highlightLabel}>Mood purchases</Text>
                </View>
                <Text style={styles.highlightTitle}>
                  {report.moodCount} {report.moodCount === 1 ? 'item' : 'items'}
                </Text>
                <Text style={styles.highlightValue}>
                  {formatMoney(report.moodTotal, currency)}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Category Breakdown */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Breakdown by category</Text>
          {report.categories.length === 0 ? (
            <Text style={styles.emptyText}>No expenses logged today.</Text>
          ) : (
            <View style={styles.list}>
              {report.categories.map((cat) => (
                <View key={cat.id} style={styles.catRow}>
                  <View style={styles.catHeader}>
                    <View style={styles.catNameRow}>
                      <View style={[styles.catDot, { backgroundColor: cat.color }]} />
                      <Text style={styles.catName} numberOfLines={1}>{cat.name}</Text>
                    </View>
                    <Text style={styles.catAmount}>
                      {formatMoney(cat.amount, currency)} · {cat.percentage}%
                    </Text>
                  </View>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${Math.min(100, cat.percentage)}%` as `${number}%`, backgroundColor: cat.color },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  hero: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
  },
  heroUnder: {
    backgroundColor: '#F2FBF5',
    borderColor: '#C6EDD2',
  },
  heroOver: {
    backgroundColor: '#FFF5F5',
    borderColor: '#FFD6D2',
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeUnder: {
    backgroundColor: '#DFF5E6',
  },
  badgeOver: {
    backgroundColor: '#FFE4E1',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  badgeTextUnder: {
    color: '#1E8E3E',
  },
  badgeTextOver: {
    color: '#D93025',
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF4E5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#C77000',
  },
  heroSpent: {
    fontSize: 40,
    fontWeight: '800',
    color: '#1C1C1E',
    letterSpacing: -0.8,
  },
  heroCap: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6E6E73',
    marginTop: 4,
  },
  verdict: {
    fontSize: 12,
    color: '#3A3A3C',
    marginTop: 8,
    lineHeight: 20,
  },
  recalcCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFF8EC',
    borderWidth: 1,
    borderColor: '#FFE1A8',
    borderRadius: 12,
    padding: 16,
  },
  recalcText: {
    flex: 1,
    fontSize: 12,
    color: '#7A4B00',
    lineHeight: 18,
  },
  recalcStrong: {
    fontWeight: '700',
    color: '#5C3800',
  },
  highlightRow: {
    flexDirection: 'row',
    gap: 8,
  },
  highlightCard: {
    flex: 1,
    backgroundColor: '#F2F2F7',
    borderRadius: 16,
    padding: 16,
  },
  moodLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  highlightLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  highlightTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
    marginTop: 4,
  },
  highlightValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6E6E73',
    marginTop: 4,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  emptyText: {
    fontSize: 12,
    color: '#8E8E93',
  },
  list: {
    gap: 8,
  },
  catRow: {
    gap: 8,
  },
  catHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  catDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  catName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
  },
  catAmount: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6E6E73',
  },
  track: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#F2F2F7',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
