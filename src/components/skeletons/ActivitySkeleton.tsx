import { View, StyleSheet, ScrollView } from 'react-native';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';

export function ActivitySkeleton() {
  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Skeleton width={120} height={32} style={{ marginBottom: 4 }} />
        <Skeleton width="100%" height={48} borderRadius={12} style={{ marginBottom: 6 }} />

        {/* Filter pills skeleton */}
        <View style={styles.pillsRow}>
          <Skeleton width={50} height={34} borderRadius={20} />
          <Skeleton width={80} height={34} borderRadius={20} />
          <Skeleton width={70} height={34} borderRadius={20} />
          <Skeleton width={90} height={34} borderRadius={20} />
        </View>

        {/* Groups */}
        {[1, 2].map((groupKey) => (
          <View key={groupKey} style={styles.groupItem}>
            <Skeleton width={100} height={14} style={{ marginBottom: 8 }} />
            <Card padding="none">
              {[1, 2, 3].map((itemKey, i) => (
                <View key={itemKey} style={[styles.txnRow, i > 0 && styles.txnBorder]}>
                  <Skeleton width={38} height={38} borderRadius={10} />
                  <View style={styles.txnDetails}>
                    <Skeleton width={130} height={15} style={{ marginBottom: 6 }} />
                    <Skeleton width={80} height={12} />
                  </View>
                  <Skeleton width={60} height={16} />
                </View>
              ))}
            </Card>
          </View>
        ))}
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
  pillsRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 4,
  },
  groupItem: {
    gap: 6,
  },
  txnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 12,
  },
  txnBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F2F2F7',
  },
  txnDetails: {
    flex: 1,
  },
});

