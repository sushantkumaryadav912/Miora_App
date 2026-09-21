import { View, StyleSheet, ScrollView } from 'react-native';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';

export function BudgetSkeleton() {
  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Skeleton width={110} height={32} style={{ marginBottom: 4 }} />

        {/* Safe to spend stat card skeleton */}
        <Card padding="md">
          <View style={styles.statRow}>
            <View>
              <Skeleton width={90} height={13} style={{ marginBottom: 6 }} />
              <Skeleton width={140} height={28} borderRadius={6} />
            </View>
            <Skeleton width={44} height={44} borderRadius={12} />
          </View>
        </Card>

        {/* Section: Recurring Payments */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Skeleton width={140} height={18} />
            <Skeleton width={60} height={28} borderRadius={8} />
          </View>
          <Card padding="none">
            {[1, 2, 3].map((key, i) => (
              <View key={key} style={[styles.row, i > 0 && styles.border]}>
                <Skeleton width={36} height={36} borderRadius={10} />
                <View style={styles.details}>
                  <Skeleton width={120} height={15} style={{ marginBottom: 6 }} />
                  <Skeleton width={80} height={12} />
                </View>
                <Skeleton width={60} height={16} />
              </View>
            ))}
          </Card>
        </View>

        {/* Section: Categories */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Skeleton width={120} height={18} />
            <Skeleton width={60} height={28} borderRadius={8} />
          </View>
          {[1, 2, 3].map((key) => (
            <Card key={key} padding="md">
              <View style={styles.catHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Skeleton width={32} height={32} borderRadius={8} />
                  <Skeleton width={100} height={16} />
                </View>
                <Skeleton width={80} height={16} />
              </View>
              <Skeleton width="100%" height={6} borderRadius={3} style={{ marginVertical: 10 }} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Skeleton width={70} height={12} />
                <Skeleton width={70} height={12} />
              </View>
            </Card>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 14,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 12,
  },
  border: {
    borderTopWidth: 1,
    borderTopColor: '#F2F2F7',
  },
  details: {
    flex: 1,
  },
  catHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});

