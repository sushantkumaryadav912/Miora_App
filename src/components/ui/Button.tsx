import { type ReactNode } from 'react';
import { Pressable, Text, ActivityIndicator, StyleSheet, type ViewStyle, type TextStyle, type StyleProp } from 'react-native';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

type ButtonProps = {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  disabled?: boolean;
  loading?: boolean;
  onPress?: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
};

// Defined before the component to avoid Hermes/Metro TDZ ReferenceError
const variantStyles: Record<Variant, ViewStyle> = {
  primary: { backgroundColor: '#0284c7' },
  secondary: { backgroundColor: '#334155' },
  ghost: { backgroundColor: 'transparent' },
  danger: { backgroundColor: '#ef4444' },
};

const sizeStyles: Record<Size, ViewStyle> = {
  sm: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  md: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12 },
  lg: { paddingHorizontal: 20, paddingVertical: 16, borderRadius: 16 },
};

const textVariantStyles: Record<Variant, TextStyle> = {
  primary: { color: '#ffffff' },
  secondary: { color: '#f8fafc' },
  ghost: { color: '#94a3b8' },
  danger: { color: '#ffffff' },
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  loading = false,
  onPress,
  children,
  style,
  textStyle,
}: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        variantStyles[variant],
        sizeStyles[size],
        fullWidth ? styles.fullWidth : undefined,
        disabled ? styles.disabled : undefined,
        pressed ? styles.pressed : undefined,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' || variant === 'danger' ? '#ffffff' : '#38bdf8'} />
      ) : typeof children === 'string' || typeof children === 'number' ? (
        <Text style={[styles.text, textVariantStyles[variant], textStyle]}>
          {children}
        </Text>
      ) : (
        children
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.8,
  },
  text: {
    fontWeight: '600',
    fontSize: 14,
  },
});
