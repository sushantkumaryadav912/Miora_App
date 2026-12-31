import { type ReactNode, type ComponentRef, forwardRef } from 'react';
import { View, Text, TextInput, StyleSheet, type TextInputProps, type StyleProp, type ViewStyle } from 'react-native';

type InputProps = Omit<TextInputProps, 'onChangeText'> & {
  label?: string;
  error?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  hint?: string;
  containerStyle?: StyleProp<ViewStyle>;
  onChangeText?: (text: string) => void;
  // Add value and type compatibility
  type?: string;
};

export const Input = forwardRef<ComponentRef<typeof TextInput>, InputProps>(
  ({ label, error, leftIcon, rightIcon, hint, containerStyle, style, onChangeText, onChange, type, placeholderTextColor = '#8E8E93', ...props }, ref) => {
    // Map HTML input types to React Native keyboard types
    let inferredKeyboard: TextInputProps['keyboardType'] = 'default';
    if (type === 'number') {
      inferredKeyboard = 'numeric';
    } else if (type === 'email') {
      inferredKeyboard = 'email-address';
    }
    const keyboardType = props.keyboardType || inferredKeyboard;
    const secureTextEntry = props.secureTextEntry || type === 'password';

    let helperNode: ReactNode = null;
    if (error) {
      helperNode = <Text style={styles.errorText}>{error}</Text>;
    } else if (hint) {
      helperNode = <Text style={styles.hintText}>{hint}</Text>;
    }

    const handleTextChange = (text: string) => {
      if (onChangeText) {
        onChangeText(text);
      }
      if (onChange) {
        onChange({ target: { value: text } } as any);
      }
    };

    return (
      <View style={[styles.container, containerStyle]}>
        {label ? <Text style={styles.label}>{label}</Text> : null}
        <View style={[styles.inputWrapper, error ? styles.inputError : null]}>
          {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
          <TextInput
            ref={ref}
            style={[
              styles.input,
              leftIcon ? styles.inputWithLeftIcon : null,
              rightIcon ? styles.inputWithRightIcon : null,
              style,
            ]}
            placeholderTextColor={placeholderTextColor}
            keyboardType={keyboardType}
            secureTextEntry={secureTextEntry}
            onChangeText={handleTextChange}
            {...props}
          />
          {rightIcon ? <View style={styles.rightIcon}>{rightIcon}</View> : null}
        </View>
        {helperNode}
      </View>
    );
  }
);

Input.displayName = 'Input';

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3C3C43',
    marginBottom: 8,
    letterSpacing: -0.1,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    overflow: 'hidden',
  },
  inputError: {
    borderColor: '#FF3B30',
  },
  leftIcon: {
    paddingLeft: 12,
  },
  rightIcon: {
    paddingRight: 12,
  },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1C1C1E',
  },
  inputWithLeftIcon: {
    paddingLeft: 8,
  },
  inputWithRightIcon: {
    paddingRight: 8,
  },
  errorText: {
    fontSize: 12,
    color: '#FF3B30',
    marginTop: 4,
  },
  hintText: {
    fontSize: 12,
    color: '#6E6E73',
    marginTop: 4,
  },
});
