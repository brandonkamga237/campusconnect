import { AlertCircle, Check, CheckCircle2, Eye, EyeOff, Info, Search, X } from 'lucide-react-native';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet,
  Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '../api/errors';
import type { RecordStatus, Role, UserStatus } from '../api/types';
import { colors, fonts } from '../theme';
import { ROLE_LABELS } from './format';
import { Seats } from './Seats';

// --- textes -----------------------------------------------------------------------------------

export const Title = (p: TextProps) => <Text accessibilityRole="header" {...p} style={[s.title, p.style]} />;
export const Heading = (p: TextProps) => <Text accessibilityRole="header" {...p} style={[s.heading, p.style]} />;
export const Body = (p: TextProps) => <Text {...p} style={[s.body, p.style]} />;
export const Strong = (p: TextProps) => <Text {...p} style={[s.body, s.strong, p.style]} />;
export const Muted = (p: TextProps) => <Text {...p} style={[s.body, s.muted, p.style]} />;

// --- boutons ----------------------------------------------------------------------------------

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
export function Button({ title, onPress, variant = 'primary', busy, disabled, icon, style }: {
  title: string; onPress: () => void; variant?: Variant; busy?: boolean; disabled?: boolean;
  icon?: (color: string) => ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const color = variant === 'primary' || variant === 'danger' ? '#fff' : variant === 'ghost' ? colors.brand : colors.ink;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [s.btn, s[`btn_${variant}`], pressed && s.pressed, (disabled || busy) && s.disabled, style]}
    >
      {busy ? <ActivityIndicator color={color} /> : icon?.(color)}
      <Text style={[s.btnText, { color }]}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ label, onPress, children, style }: {
  label: string; onPress: () => void; children: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={onPress} style={({ pressed }) => [s.iconBtn, pressed && s.pressed, style]}>
      {children}
    </Pressable>
  );
}

export function TextLink({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} hitSlop={8} onPress={onPress}>
      <Text style={s.link}>{title}</Text>
    </Pressable>
  );
}

// --- champs -----------------------------------------------------------------------------------

interface FieldProps extends TextInputProps { label: string; hint?: string; error?: string; trailing?: ReactNode }

export function TextField({ label, hint, error, trailing, style, ...input }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.inputBox, focused && s.inputFocused, !!error && s.inputInvalid]}>
        <TextInput
          accessibilityLabel={label} placeholderTextColor={colors.inkSoft} {...input}
          onFocus={(e) => { setFocused(true); input.onFocus?.(e); }} onBlur={(e) => { setFocused(false); input.onBlur?.(e); }}
          style={[s.input, input.multiline && s.multiline, style]}
        />
        {trailing}
      </View>
      {error ? <Text style={s.fieldError} accessibilityRole="alert">{error}</Text> : hint ? <Text style={s.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

export function EmailField(props: Partial<FieldProps>) {
  return <TextField label="Email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" {...props} />;
}

export function PasswordField(props: FieldProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <TextField
      autoCapitalize="none" autoCorrect={false} {...props} secureTextEntry={!visible}
      trailing={<IconButton label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onPress={() => setVisible(!visible)}><Icon color={colors.inkSoft} size={20} /></IconButton>}
    />
  );
}

export function SearchField({ value, onChangeText, placeholder }: { value: string; onChangeText: (v: string) => void; placeholder: string }) {
  return (
    <View style={[s.inputBox, s.search]}>
      <Search color={colors.inkSoft} size={19} />
      <TextInput accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor={colors.inkSoft} value={value} onChangeText={onChangeText} autoCapitalize="none" autoCorrect={false} style={s.input} />
      {value !== '' && <IconButton label="Effacer la recherche" onPress={() => onChangeText('')}><X color={colors.inkSoft} size={18} /></IconButton>}
    </View>
  );
}

/** Choix parmi quelques valeurs, sous forme de pastilles. */
export function Chips<T extends string>({ options, selected, onToggle, scroll, label }: {
  options: { value: T; label: string }[]; selected: T[]; onToggle: (value: T) => void; scroll?: boolean; label?: string;
}) {
  const chips = options.map((o) => {
    const on = selected.includes(o.value);
    return (
      <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={o.label} onPress={() => onToggle(o.value)} style={[s.chip, on && s.chipOn]}>
        {on && <Check color="#fff" size={15} strokeWidth={3} />}
        <Text style={[s.chipText, on && s.chipTextOn]}>{o.label}</Text>
      </Pressable>
    );
  });
  return (
    <View style={s.field}>
      {label && <Text style={s.label}>{label}</Text>}
      {scroll
        ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} keyboardShouldPersistTaps="handled">{chips}</ScrollView>
        : <View style={[s.chips, s.wrap]}>{chips}</View>}
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string; icon?: (color: string) => ReactNode }[]; value: T; onChange: (value: T) => void;
}) {
  return (
    <View style={s.segmented}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="button" accessibilityLabel={o.label} accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} style={[s.segment, on && s.segmentOn]}>
            {o.icon?.(on ? colors.ink : colors.inkSoft)}
            <Text style={[s.segmentText, on && { color: colors.ink }]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// --- messages ---------------------------------------------------------------------------------

export function Note({ tone = 'error', children, action }: { tone?: 'error' | 'info' | 'success'; children: ReactNode; action?: ReactNode }) {
  const color = { error: colors.dangerInk, info: '#5f3c00', success: colors.brandStrong }[tone];
  const backgroundColor = { error: colors.dangerTint, info: colors.sunTint, success: colors.brandTint }[tone];
  const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info;
  return (
    <View accessibilityRole="alert" style={[s.note, { backgroundColor }]}>
      <Icon color={color} size={20} />
      <View style={s.flex}><Text style={[s.body, { color, fontSize: 15 }]}>{children}</Text>{action}</View>
    </View>
  );
}

export function ErrorNote({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (!error) return null;
  return <Note action={onRetry && <TextLink title="Réessayer" onPress={onRetry} />}>{errorMessage(error)}</Note>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View style={s.empty}>
      <Seats width={190} rows={5} lit={1} color={colors.lineStrong} />
      <Heading style={s.center}>{title}</Heading>
      {children && <Muted style={s.center}>{children}</Muted>}
    </View>
  );
}

export const Loading = () => <View style={s.loading}><ActivityIndicator color={colors.brand} size="large" accessibilityLabel="Chargement" /></View>;

const ToastContext = createContext<(text: string) => void>(() => undefined);
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((value: string) => {
    clearTimeout(timer.current);
    setText(value);
    timer.current = setTimeout(() => setText(null), 3500);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {text && (
        <View pointerEvents="none" accessibilityLiveRegion="polite" style={[s.toast, { top: insets.top + 64 }]}>
          <CheckCircle2 color={colors.sun} size={20} />
          <Text style={[s.body, s.flex, { color: colors.onNight }]}>{text}</Text>
        </View>
      )}
    </ToastContext.Provider>
  );
}

// --- badges -----------------------------------------------------------------------------------

export function Badge({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return <View style={[s.badge, { backgroundColor: bg }]}><Text style={[s.badgeText, { color: fg }]}>{label}</Text></View>;
}

export function StatusBadge({ status }: { status: RecordStatus | UserStatus }) {
  if (status === 'ACTIVE') return <Badge label="Actif" bg={colors.brandTint} fg={colors.brandStrong} />;
  if (status === 'DISABLED') return <Badge label="Désactivé" bg={colors.dangerTint} fg={colors.dangerInk} />;
  return <Badge label="Inactif" bg="#e7ecea" fg="#43534e" />;
}

export function RoleBadge({ role }: { role: Role }) {
  const [bg, fg] = { STUDENT: [colors.brandTint, colors.brandStrong], LECTURER: [colors.skyTint, colors.skyInk], ADMIN: [colors.sunTint, colors.sunInk] }[role];
  return <Badge label={ROLE_LABELS[role]} bg={bg} fg={fg} />;
}

export const Code = ({ children }: { children: string }) => <View style={s.code}><Text style={s.codeText}>{children}</Text></View>;
export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.row, style]}>{children}</View>;
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;

// --- écrans et fenêtres -----------------------------------------------------------------------

export function Screen({ children, refreshing, onRefresh }: { children: ReactNode; refreshing?: boolean; onRefresh?: () => void }) {
  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={s.screenContent} keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh && <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} colors={[colors.brand]} tintColor={colors.brand} />}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Feuille qui monte du bas : formulaires, actions, confirmations. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={s.sheetWrap} behavior="padding">
        <Pressable accessibilityLabel="Fermer" style={s.backdrop} onPress={onClose} />
        <View style={[s.sheet, { paddingBottom: insets.bottom + 16 }]} accessibilityViewIsModal>
          <Row style={s.sheetHeader}>
            <Heading style={[s.flex, { fontSize: 21 }]}>{title}</Heading>
            <IconButton label="Fermer la fenêtre" onPress={onClose}><X color={colors.inkSoft} size={22} /></IconButton>
          </Row>
          <ScrollView contentContainerStyle={s.sheetBody} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ConfirmSheet({ title, message, confirmLabel, onConfirm, onClose }: {
  title: string; message: string; confirmLabel: string; onConfirm: () => Promise<void>; onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }
  return (
    <Sheet title={title} onClose={onClose}>
      <Body>{message}</Body>
      <ErrorNote error={error} />
      <Button title={confirmLabel} variant="danger" busy={busy} onPress={confirm} />
      <Button title="Annuler" variant="secondary" onPress={onClose} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  wrap: { flexWrap: 'wrap' },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.55 },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, letterSpacing: -0.6, color: colors.ink },
  heading: { fontFamily: fonts.display, fontSize: 19, lineHeight: 24, letterSpacing: -0.2, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.ink },
  strong: { fontFamily: fonts.bold },
  muted: { color: colors.inkSoft, fontSize: 15, lineHeight: 21 },
  btn: { minHeight: 50, paddingHorizontal: 18, borderRadius: 12, borderWidth: 1, borderColor: 'transparent', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  btn_primary: { backgroundColor: colors.brand },
  btn_secondary: { backgroundColor: colors.surface, borderColor: colors.lineStrong },
  btn_ghost: { backgroundColor: 'transparent' },
  btn_danger: { backgroundColor: colors.danger },
  btnText: { fontFamily: fonts.bold, fontSize: 16 },
  iconBtn: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  link: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 24, color: colors.brand, textDecorationLine: 'underline' },
  field: { gap: 6 },
  label: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  inputBox: { minHeight: 50, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.lineStrong, borderRadius: 12, backgroundColor: colors.surface, paddingRight: 4 },
  inputFocused: { borderColor: colors.brand, borderWidth: 2 },
  inputInvalid: { borderColor: colors.danger },
  input: { flex: 1, minWidth: 0, paddingHorizontal: 14, paddingVertical: 11, fontFamily: fonts.body, fontSize: 16, color: colors.ink },
  multiline: { minHeight: 84, textAlignVertical: 'top' },
  search: { paddingLeft: 14 },
  fieldHint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.inkSoft },
  fieldError: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.danger },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 21, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.night, borderColor: colors.night },
  chipText: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  chipTextOn: { color: '#fff' },
  segmented: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, backgroundColor: '#e1e9e6' },
  segment: { flex: 1, minHeight: 42, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  segmentOn: { backgroundColor: colors.surface, boxShadow: '0 1px 3px rgba(13,43,38,0.18)' },
  segmentText: { fontFamily: fonts.bold, fontSize: 15, color: colors.inkSoft },
  note: { flexDirection: 'row', gap: 10, padding: 13, borderRadius: 12 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 36, paddingHorizontal: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.lineStrong, borderRadius: 18 },
  loading: { paddingVertical: 48 },
  toast: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 12, backgroundColor: colors.night },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  badgeText: { fontFamily: fonts.bold, fontSize: 13 },
  code: { paddingHorizontal: 7, paddingVertical: 2, borderWidth: 1, borderColor: colors.line, borderRadius: 6, backgroundColor: colors.page },
  codeText: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 13, fontWeight: '600', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: { gap: 12, padding: 18, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.surface },
  screen: { flex: 1, backgroundColor: colors.page },
  screenContent: { padding: 18, paddingBottom: 40, gap: 16 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(13,43,38,0.55)' },
  sheet: { maxHeight: '88%', borderTopLeftRadius: 22, borderTopRightRadius: 22, backgroundColor: colors.surface },
  sheetHeader: { paddingLeft: 20, paddingRight: 12, paddingTop: 14, paddingBottom: 4 },
  sheetBody: { paddingHorizontal: 20, paddingVertical: 12, gap: 16 },
});
