import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { router, Tabs } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, themed, useTheme } from '../../theme';
import { TAB_H, Tap } from '../../ui/kit';

/** Abas de baixo: Início · [+] · Contas. O + abre "Novo gasto". */
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(p) => <TabBar active={p.state.index} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="contas" />
    </Tabs>
  );
}

function TabBar({ active }: { active: number }) {
  const insets = useSafeAreaInsets();
  const { c, scheme } = useTheme();
  const s = useStyles();
  const item = (i: number, label: string, on: keyof typeof Ionicons.glyphMap, off: keyof typeof Ionicons.glyphMap, to: '/(tabs)' | '/(tabs)/contas') => {
    const sel = active === i;
    return (
      <Pressable style={s.item} onPress={() => router.navigate(to)} accessibilityRole="tab" accessibilityState={{ selected: sel }} accessibilityLabel={label}>
        <Ionicons name={sel ? on : off} size={25} color={sel ? c.text : c.text3} />
        <Text style={[s.label, { color: sel ? c.text : c.text3 }, sel && { fontFamily: font.semibold }]}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[s.wrap, { height: TAB_H + insets.bottom, paddingBottom: insets.bottom }]}>
      <BlurView intensity={60} tint={scheme === 'dark' ? 'dark' : 'light'} style={[s.blur, { backgroundColor: c.tab }]} />
      {item(0, 'Início', 'home', 'home-outline', '/(tabs)')}
      <Tap haptic scale={0.92} onPress={() => router.push('/gasto')} style={s.plus} accessibilityRole="button" accessibilityLabel="Adicionar gasto">
        <Ionicons name="add" size={28} color={c.onInk} />
      </Tap>
      {item(1, 'Contas', 'calendar', 'calendar-outline', '/(tabs)/contas')}
    </View>
  );
}

const useStyles = themed('tabbar', (c) => ({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', borderTopWidth: 1, borderTopColor: c.tabLine, overflow: 'hidden' },
  blur: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  item: { width: 96, height: TAB_H, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontFamily: font.medium, fontSize: 11 },
  plus: { width: 54, height: 54, borderRadius: 27, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', shadowColor: c.shadow, shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
}));
