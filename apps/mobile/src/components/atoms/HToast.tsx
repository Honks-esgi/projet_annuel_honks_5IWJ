import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, typography } from '../../design/tokens';
import type { ToastType } from '../../lib/toast';

type ToastEntry = { id: string; type: ToastType; message: string };

type HToastHandle = { show: (type: ToastType, message: string) => void };

const BG: Record<ToastType, string> = {
  success: colors.online,
  error:   colors.error,
  info:    colors.accent,
};

const TEXT_COLOR: Record<ToastType, string> = {
  success: '#12131a',
  error:   '#ffffff',
  info:    colors.textOnAccent,
};

function AnimatedToastItem({ item, onHide }: { item: ToastEntry; onHide: (id: string) => void }) {
  const opacity    = useSharedValue(0);
  const translateY = useSharedValue(-16);

  const hide = useCallback(() => { onHide(item.id); }, [item.id, onHide]);

  const animStyle = useAnimatedStyle(() => ({
    opacity:   opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability
    opacity.value = withSequence(
      withTiming(1, { duration: 220 }),
      withDelay(2800, withTiming(0, { duration: 220 }, (done) => { if (done) runOnJS(hide)(); })),
    );
    // eslint-disable-next-line react-hooks/immutability
    translateY.value = withTiming(0, { duration: 220 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View style={[styles.toast, { backgroundColor: BG[item.type] }, animStyle]}>
      <Animated.Text
        style={[typography.bodySmall, { color: TEXT_COLOR[item.type], flexShrink: 1 }]}
        numberOfLines={2}
      >
        {item.message}
      </Animated.Text>
    </Animated.View>
  );
}

export const HToast = forwardRef<HToastHandle>(function HToast(_props, ref) {
  const [items, setItems] = useState<ToastEntry[]>([]);
  const counter = useRef(0);
  const insets = useSafeAreaInsets();

  const hide = useCallback((id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useImperativeHandle(ref, () => ({
    show(type, message) {
      const id = String(++counter.current);
      setItems((prev) => [...prev.slice(-2), { id, type, message }]);
    },
  }));

  if (items.length === 0) return null;

  return (
    <View style={[styles.container, { top: insets.top + spacing.sm }]} pointerEvents="none">
      {items.map((item) => (
        <AnimatedToastItem key={item.id} item={item} onHide={hide} />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left:     spacing.lg,
    right:    spacing.lg,
    zIndex:   9999,
    gap:      spacing.sm,
  },
  toast: {
    borderRadius:      8,
    paddingHorizontal: spacing.lg,
    paddingVertical:   spacing.md,
    shadowColor:       '#000',
    shadowOpacity:     0.25,
    shadowRadius:      8,
    elevation:         6,
  },
});
