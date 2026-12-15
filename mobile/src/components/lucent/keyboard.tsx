import { ReactNode, useCallback, useEffect, useRef } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Scroll view that keeps the focused input visible above the keyboard.
 * Pair with a `KeyboardAvoidingView behavior="padding"` ancestor (both platforms).
 */
export function KeyboardAwareScrollView({
  onScroll,
  onFocus,
  keyboardShouldPersistTaps,
  keyboardDismissMode,
  scrollEventThrottle,
  ...rest
}: ScrollViewProps) {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollFocusedIntoView = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    const sv = scrollRef.current;
    const node = sv?.getNativeScrollRef();
    if (!input || !sv || !node) return;

    input.measureInWindow((_ix, iy, _iw, ih) => {
      node.measureInWindow((_sx, sy, _sw, sh) => {
        const margin = 16;
        const visibleTop = sy;
        const visibleBottom = sy + sh;
        const inputTop = iy;
        const inputBottom = iy + ih;
        let delta = 0;
        if (inputBottom + margin > visibleBottom) {
          delta = inputBottom + margin - visibleBottom;
        } else if (inputTop < visibleTop + margin) {
          delta = inputTop - (visibleTop + margin);
        }
        if (Math.abs(delta) > 1) {
          sv.scrollTo({ x: 0, y: Math.max(0, scrollY.current + delta), animated: true });
        }
      });
    });
  }, []);

  const scheduleScroll = useCallback(
    (delay: number) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        scrollFocusedIntoView();
      }, delay);
    },
    [scrollFocusedIntoView],
  );

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => scheduleScroll(120));
    return () => {
      sub.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [scheduleScroll]);

  return (
    <ScrollView
      ref={scrollRef}
      {...rest}
      scrollEventThrottle={scrollEventThrottle ?? 16}
      onScroll={(e) => {
        scrollY.current = e.nativeEvent.contentOffset.y;
        onScroll?.(e);
      }}
      onFocus={(e) => {
        scheduleScroll(300);
        onFocus?.(e);
      }}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps ?? 'handled'}
      keyboardDismissMode={keyboardDismissMode ?? (Platform.OS === 'ios' ? 'interactive' : 'on-drag')}
    />
  );
}

/**
 * Bottom-sheet modal that lifts above the keyboard on iOS and Android and
 * shrinks/scrolls instead of pushing its content off small screens.
 */
export function BottomSheetModal({
  visible,
  onClose,
  children,
  contentStyle,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={s.overlay} behavior="padding">
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close sheet"
        />
        <View style={[s.sheet, { paddingBottom: insets.bottom + 16 }, contentStyle]}>{children}</View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 20,
    flexShrink: 1,
    maxHeight: '92%',
  },
});
