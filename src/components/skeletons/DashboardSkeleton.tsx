import { View, StyleSheet, ScrollView } from 'react-native';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';

export function DashboardSkeleton() {
  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Skeleton */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Skeleton width={90} height={14} style={{ marginBottom: 6 }} />
            <Skeleton width={150} height={26} borderRadius={6} />
          </View>
          <Skeleton width={44} height={44} borderRadius={22} />
        </View>

        {/* Hero Card Skeleton */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <Skeleton width={110} height={14} style={{ backgroundColor: 'rgba(255, 255, 255, 0.4)' }} />
            <Skeleton width={80} height={22} borderRadius={11} style={{ backgroundColor: 'rgba(255, 255, 255, 0.3)' }} />
          </View>
          <Skeleton width={190} height={38} borderRadius={8} style={{ marginVertical: 12, backgroundColor: 'rgba(255, 255, 255, 0.5)' }} />
          <View style={styles.heroMetaRow}>
            <Skeleton width={130} height={14} style={{ backgroundColor: 'rgba(255, 255, 255, 0.4)' }} />
          </View>
        </View>

        {/* Financial Breakdown Grid (2x2) */}
        <View style={styles.grid}>
          {[1, 2, 3, 4].map((key) => (
            <Card key={key} padding="sm" style={styles.gridItem}>
              <View style={styles.statHeader}>
                <Skeleton width={28} height={28} borderRadius={8} />
                <Skeleton width={60} height={12} style={{ marginLeft: 8 }} />
              </View>
              <Skeleton width={80} height={20} borderRadius={6} style={{ marginTop: 8 }} />
            </Card>
          ))}
        </View>

        {/* Monthly Progress Card Skeleton */}
        <Card padding="md">
          <View style={styles.progressHeader}>
            <Skeleton width={120} height={16} />
            <Skeleton width={40} height={16} />
          </View>
          <Skeleton width="100%" height={8} borderRadius={4} style={{ marginVertical: 12 }} />
          <View style={styles.progressFooter}>
            <Skeleton width={90} height={13} />
            <Skeleton width={90} height={13} />
          </View>
        </Card>

        {/* Categories Section Skeleton */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Skeleton width={90} height={18} />
            <Skeleton width={50} height={14} />
          </View>
          <View style={styles.categoriesList}>
            {[1, 2, 3].map((key) => (
              <Card key={key} padding="sm" style={styles.categoryCard}>
                <View style={styles.categoryRow}>
                  <Skeleton width={36} height={36} borderRadius={10} />
                  <View style={styles.categoryDetails}>
                    <View style={styles.categoryHeader}>
                      <Skeleton width={100} height={15} />
                      <Skeleton width={70} height={15} />
                    </View>
                    <Skeleton width="100%" height={5} borderRadius={3} style={{ marginTop: 8 }} />
                  </View>
                </View>
              </Card>
            ))}
          </View>
        </View>

        {/* Recent Activity Skeleton */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Skeleton width={110} height={18} />
            <Skeleton width={50} height={14} />
          </View>
          <Card padding="none">
            {[1, 2, 3].map((key, i) => (
              <View key={key} style={[styles.txnRow, i > 0 && styles.txnBorder]}>
                <Skeleton width={36} height={36} borderRadius={10} />
                <View style={styles.txnDetails}>
                  <Skeleton width={120} height={15} style={{ marginBottom: 6 }} />
                  <Skeleton width={80} height={12} />
                </View>
                <Skeleton width={60} height={16} />
              </View>
            ))}
          </Card>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  headerLeft: {
    justifyContent: 'center',
  },
  heroCard: {
    backgroundColor: '#007AFF',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridItem: {
    flex: 1,
    minWidth: '47%',
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoriesList: {
    gap: 8,
  },
  categoryCard: {
    marginBottom: 2,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  categoryDetails: {
    flex: 1,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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

