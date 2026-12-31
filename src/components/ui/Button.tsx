import { type ReactNode } from 'react';
import { Pressable, Text, ActivityIndicator, StyleSheet, type ViewStyle, type TextStyle, type StyleProp } from 'react-native';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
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
  primary: { backgroundColor: '#007AFF' },
  secondary: { backgroundColor: '#E5E5EA' },
  ghost: { backgroundColor: 'transparent' },
  danger: { backgroundColor: '#FF3B30' },
  outline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#007AFF' },
};

const sizeStyles: Record<Size, ViewStyle> = {
  sm: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  md: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12 },
  lg: { paddingHorizontal: 20, paddingVertical: 16, borderRadius: 14 },
};

const textVariantStyles: Record<Variant, TextStyle> = {
  primary: { color: '#FFFFFF', fontWeight: '600' },
  secondary: { color: '#1C1C1E', fontWeight: '600' },
  ghost: { color: '#007AFF', fontWeight: '600' },
  danger: { color: '#FFFFFF', fontWeight: '600' },
  outline: { color: '#007AFF', fontWeight: '600' },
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
  const isTextOnly =
    typeof children === 'string' ||
    typeof children === 'number' ||
    (Array.isArray(children) &&
      children.every(
        (child) =>
          typeof child === 'string' ||
          typeof child === 'number' ||
          child === null ||
          child === undefined
      ));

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
        <ActivityIndicator color={variant === 'primary' || variant === 'danger' ? '#FFFFFF' : '#007AFF'} />
      ) : isTextOnly ? (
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
    fontSize: 15,
  },
});
