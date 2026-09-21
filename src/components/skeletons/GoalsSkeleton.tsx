import { View, StyleSheet, ScrollView } from 'react-native';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';

export function GoalsSkeleton() {
  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Skeleton width={160} height={32} />
          <Skeleton width={80} height={32} borderRadius={8} />
        </View>

        {/* Segmented Control Skeleton */}
        <View style={styles.segmentContainer}>
          <Skeleton width="48%" height={32} borderRadius={9} />
          <Skeleton width="48%" height={32} borderRadius={9} />
        </View>

        {/* Goals Cards Skeletons */}
        {[1, 2].map((key) => (
          <Card key={key} padding="md">
            <View style={styles.goalTopRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Skeleton width={38} height={38} borderRadius={10} />
                <View>
                  <Skeleton width={120} height={16} style={{ marginBottom: 4 }} />
                  <Skeleton width={80} height={12} />
                </View>
              </View>
              <Skeleton width={20} height={20} borderRadius={6} />
            </View>

            <View style={{ marginVertical: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                <Skeleton width={90} height={20} />
                <Skeleton width={100} height={14} />
              </View>
              <Skeleton width="100%" height={8} borderRadius={4} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                <Skeleton width={80} height={12} />
                <Skeleton width={80} height={12} />
              </View>
            </View>

            <Skeleton width="100%" height={36} borderRadius={10} />
          </Card>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  segmentContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#E5E5EA',
    borderRadius: 12,
    padding: 3,
  },
  goalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});

