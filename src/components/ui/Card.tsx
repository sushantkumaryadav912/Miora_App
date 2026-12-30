import { type ReactNode } from 'react';
import { View, Pressable, Platform, StyleSheet, type ViewStyle, type StyleProp } from 'react-native';

type CardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padding?: 'none' | 'sm' | 'md' | 'lg';
};

const paddingValues = {
  none: 0,
  sm: 8,
  md: 16,
  lg: 24,
};

const webGlassStyle =
  Platform.OS === 'web'
    ? ({
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
      } as ViewStyle)
    : undefined;

export function Card({ children, style, onPress, padding = 'md' }: CardProps) {
  const paddingStyle = { padding: paddingValues[padding] };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          webGlassStyle,
          paddingStyle,
          style,
          pressed && styles.pressed,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View style={[styles.card, webGlassStyle, paddingStyle, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Platform.OS === 'web' ? 'rgba(255, 255, 255, 0.72)' : '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Platform.OS === 'web' ? 'rgba(255, 255, 255, 0.85)' : '#E6ECF5',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: Platform.OS === 'web' ? 0.06 : 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
});
