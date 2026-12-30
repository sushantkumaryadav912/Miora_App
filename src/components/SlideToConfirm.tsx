import { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  Animated,
  PanResponder,
  StyleSheet,
  ActivityIndicator,
  type LayoutChangeEvent,
} from 'react-native';
import { ChevronsRight } from 'lucide-react-native';

type SlideToConfirmProps = {
  label: string;
  onConfirm: () => void;
  disabled?: boolean;
  loading?: boolean;
};

const THUMB_SIZE = 48;
const TRACK_PADDING = 4;
const COMPLETE_THRESHOLD = 0.92;

export function SlideToConfirm({
  label,
  onConfirm,
  disabled = false,
  loading = false,
}: SlideToConfirmProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const maxSlideRef = useRef(0);
  const disabledRef = useRef(disabled);
  const loadingRef = useRef(loading);
  const onConfirmRef = useRef(onConfirm);
  const confirmedRef = useRef(false);

  disabledRef.current = disabled;
  loadingRef.current = loading;
  onConfirmRef.current = onConfirm;

  const maxSlide = Math.max(0, trackWidth - THUMB_SIZE - TRACK_PADDING * 2);
  maxSlideRef.current = maxSlide;

  // Reset thumb back to start whenever disabled/loading clears (e.g. error or cancel)
  useEffect(() => {
    if (!loading) {
      confirmedRef.current = false;
      Animated.spring(translateX, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 6,
      }).start();
    }
  }, [disabled, loading, translateX]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () =>
        !disabledRef.current && !loadingRef.current && !confirmedRef.current,
      onMoveShouldSetPanResponder: (_, gesture) =>
        !disabledRef.current &&
        !loadingRef.current &&
        !confirmedRef.current &&
        Math.abs(gesture.dx) > 4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, gesture) => {
        if (disabledRef.current || loadingRef.current || confirmedRef.current) return;
        const limit = maxSlideRef.current;
        if (limit <= 0) return;
        const clamped = Math.max(0, Math.min(gesture.dx, limit));
        translateX.setValue(clamped);
      },
      onPanResponderRelease: (_, gesture) => {
        if (disabledRef.current || loadingRef.current || confirmedRef.current) return;
        const limit = maxSlideRef.current;
        if (limit > 0 && gesture.dx >= limit * COMPLETE_THRESHOLD) {
          confirmedRef.current = true;
          Animated.timing(translateX, {
            toValue: limit,
            duration: 120,
            useNativeDriver: true,
          }).start(() => {
            onConfirmRef.current();
          });
        } else {
          // Released before the end — cancel deletion and spring back
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 8,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        if (confirmedRef.current) return;
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 8,
        }).start();
      },
    })
  ).current;

  const handleLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  const labelOpacity = maxSlide > 0
    ? translateX.interpolate({
        inputRange: [0, maxSlide * 0.65],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      })
    : 1;

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.track,
        disabled && styles.trackDisabled,
      ]}
    >
      <Animated.Text
        numberOfLines={1}
        style={[
          styles.label,
          disabled && styles.labelDisabled,
          { opacity: labelOpacity },
        ]}
      >
        {loading ? 'Deleting account...' : label}
      </Animated.Text>

      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.thumb,
          disabled && styles.thumbDisabled,
          { transform: [{ translateX }] },
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color="#FF3B30" />
        ) : (
          <ChevronsRight size={22} color={disabled ? '#AEAEB2' : '#FF3B30'} strokeWidth={2.6} />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: THUMB_SIZE + TRACK_PADDING * 2,
    borderRadius: 999,
    backgroundColor: '#FF3B30',
    justifyContent: 'center',
    alignItems: 'center',
    padding: TRACK_PADDING,
    overflow: 'hidden',
    position: 'relative',
  },
  trackDisabled: {
    backgroundColor: '#FFD6D2',
  },
  label: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    paddingLeft: THUMB_SIZE + 8,
    paddingRight: 16,
    letterSpacing: -0.2,
  },
  labelDisabled: {
    color: 'rgba(255, 255, 255, 0.9)',
  },
  thumb: {
    position: 'absolute',
    left: TRACK_PADDING,
    top: TRACK_PADDING,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
  },
  thumbDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
});
