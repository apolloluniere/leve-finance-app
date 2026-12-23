import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, brl, dueBills, fromKey, monthOf, occurrences, parcelNumber, type Bill, type DueItem } from '../../core/calc';
import { useData } from '../../store/data';
import { font, themed, tints, useTheme } from '../../theme';
import { Card, dayLabel, IconBadge, monthName, Segmented, SectionLabel, Separator, TAB_H, Tap } from '../../ui/kit';

export default function Contas() {
  const insets = useSafeAreaInsets();
  const { data, summary: sum, today, payBill, unpayBill } = useData();
  const { c, scheme } = useTheme();
  const s = useStyles();
  const [tab, setTab] = useState<'open' | 'paid'>('open');

  const month = monthOf(today);
  const open = useMemo(() => (data ? dueBills(data, today, addDays(today, 35)) : []), [data, today]);
  const paid = useMemo(
    () =>
      data
        ? data.payments
            .filter((p) => p.month === month)
            .map((p) => ({ p, bill: data.bills.find((b) => b.id === p.billId) }))
            .filter((x): x is { p: (typeof data.payments)[number]; bill: Bill } => !!x.bill)
            .sort((a, b) => b.p.at - a.p.at)
        : [],
    [data, month],
  );

  // Dias do mês com vencimento (para os pontinhos do calendário)
  const dots = useMemo(() => {
    const map = new Map<string, string>();
    if (!data) return map;
    const first = `${month}-01`;
    const last = addDays(`${monthOf(addDays(first, 32))}-01`, -1);
    for (const b of data.bills) for (const o of occurrences(b, first, last)) if (!map.has(o.date)) map.set(o.date, tints[scheme][b.icon][1]);
    return map;
  }, [data, month, scheme]);

  if (!data || !sum) return null;

  const pay = (d: DueItem) => {
    if (d.bill.variable) {
      router.push({ pathname: '/conta', params: { id: d.bill.id, pay: d.month } });
      return;
    }
    payBill(d.bill, d.month, d.bill.amount);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  // Agrupa: atrasadas, depois por dia
  const groups: { label: string; color?: string; items: DueItem[] }[] = [];
  for (const d of open) {
    const label = d.overdue ? 'Atrasadas' : dayLabel(d.date, today);
    const g = groups[groups.length - 1];
    if (g && g.label === label) g.items.push(d);
    else groups.push({ label, color: d.overdue ? c.red : label === 'Amanhã' || label === 'Hoje' ? c.orange : undefined, items: [d] });
  }

  const untilLabel = sum.kind === 'daily' || sum.kind === 'variable' ? 'Contas dos próximos 30 dias' : 'Falta pagar até o próximo dinheiro';

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: TAB_H + insets.bottom + 28 }}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.kicker}>{monthName(fromKey(today).getMonth())}</Text>
          <Text style={s.h1}>Contas</Text>
        </View>
        <Tap haptic onPress={() => router.push('/conta')} style={s.add} accessibilityRole="button" accessibilityLabel="Nova conta">
          <Ionicons name="add" size={22} color={c.onInk} />
        </Tap>
      </View>

      <View style={s.mx}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { key: 'open', label: `A pagar · ${open.length}` },
            { key: 'paid', label: `Pagas · ${paid.length}` },
          ]}
        />
      </View>

      <Calendar today={today} dots={dots} />

      {tab === 'open' ? (
        open.length === 0 ? (
          <Card style={s.emptyCard}>
            <Ionicons name={data.bills.length ? 'checkmark-circle' : 'calendar-outline'} size={26} color={data.bills.length ? c.green : c.text3} />
            <Text style={s.emptyTxt}>{data.bills.length ? 'Tudo pago por enquanto.' : 'Nenhuma conta ainda. Toque no + para cadastrar a primeira.'}</Text>
          </Card>
        ) : (
          groups.map((g) => (
            <View key={g.label}>
              <SectionLabel color={g.color}>{g.label}</SectionLabel>
              <Card style={s.mx}>
                {g.items.map((d, i) => (
                  <View key={`${d.bill.id}_${d.month}`}>
                    {i > 0 && <Separator inset={66} />}
                    <View style={s.row}>
                      <Pressable onPress={() => pay(d)} hitSlop={10} style={s.check} accessibilityRole="button" accessibilityLabel={`Marcar ${d.bill.name} como paga`} />
                      <Pressable style={s.rowMain} onPress={() => router.push({ pathname: '/conta', params: { id: d.bill.id } })}>
                        <IconBadge kind={d.bill.icon} size={34} />
                        <View style={{ flex: 1 }}>
                          <Text style={s.rowTitle} numberOfLines={1}>
                            {d.bill.name}
                          </Text>
                          <Text style={s.rowSub} numberOfLines={1}>
                            {d.bill.parcels
                              ? parcelNumber(d.bill, d.month) === d.bill.parcels.total
                                ? `Última parcela (${d.bill.parcels.total} de ${d.bill.parcels.total})`
                                : `Parcela ${parcelNumber(d.bill, d.month)} de ${d.bill.parcels.total}`
                              : d.bill.repeat
                                ? d.bill.variable
                                  ? `Dia ${d.bill.day} · valor varia`
                                  : `Todo mês, dia ${d.bill.day}`
                                : 'Só este mês'}
                          </Text>
                        </View>
                        <Text style={s.rowVal}>{brl(d.bill.amount)}</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </Card>
            </View>
          ))
        )
      ) : paid.length === 0 ? (
        <Card style={s.emptyCard}>
          <Ionicons name="time-outline" size={26} color={c.text3} />
          <Text style={s.emptyTxt}>Nenhuma conta paga este mês ainda.</Text>
        </Card>
      ) : (
        <>
          <SectionLabel>Pagas em {monthName(fromKey(today).getMonth())}</SectionLabel>
          <Card style={s.mx}>
            {paid.map(({ p, bill }, i) => (
              <View key={`${p.billId}_${p.month}`}>
                {i > 0 && <Separator inset={66} />}
                <View style={s.row}>
                  <Pressable
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Desmarcar ${bill.name}`}
                    onPress={() =>
                      Alert.alert('Desmarcar como paga?', `${bill.name} volta para "A pagar" e o valor volta para o saldo.`, [
                        { text: 'Cancelar', style: 'cancel' },
                        { text: 'Desmarcar', onPress: () => unpayBill(p.billId, p.month) },
                      ])
                    }
                  >
                    <Ionicons name="checkmark-circle" size={28} color={c.green} />
                  </Pressable>
                  <View style={s.rowMain}>
                    <IconBadge kind={bill.icon} size={34} />
                    <View style={{ flex: 1 }}>
                      <Text style={[s.rowTitle, { color: c.text2 }]} numberOfLines={1}>
                        {bill.name}
                      </Text>
                      <Text style={s.rowSub}>Paga {dayLabel(p.date, today).toLowerCase()}</Text>
                    </View>
                    <Text style={[s.rowVal, { color: c.text2 }]}>{brl(p.amount)}</Text>
                  </View>
                </View>
              </View>
            ))}
          </Card>
        </>
      )}

      {tab === 'open' && sum.dueTotal > 0 && (
        <View style={[s.total, { backgroundColor: sum.level === 'negative' ? c.redSoft : c.greenSoft }]}>
          <Text style={[s.totalLbl, { color: sum.level === 'negative' ? c.red : c.greenText }]}>{untilLabel}</Text>
          <Text style={[s.totalVal, { color: sum.level === 'negative' ? c.red : c.greenText }]}>{brl(sum.dueTotal)}</Text>
        </View>
      )}
      {tab === 'open' && open.length > 0 && <Text style={s.hint}>Toque no círculo quando pagar. Toque na conta para editar.</Text>}
    </ScrollView>
  );
}

/** Calendário do mês, com um pontinho colorido nos dias de vencimento. */
function Calendar({ today, dots }: { today: string; dots: Map<string, string> }) {
  const s = useStyles();
  const month = monthOf(today);
  const first = fromKey(`${month}-01`);
  const offset = (first.getDay() + 6) % 7; // semana começa na segunda
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const t = Number(today.slice(8, 10));
  return (
    <Card style={s.cal}>
      <View style={s.calRow}>
        {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, i) => (
          <Text key={i} style={s.calHead}>
            {d}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, w) => (
        <View key={w} style={s.calRow}>
          {cells.slice(w * 7, w * 7 + 7).map((d, i) => {
            const key = d ? `${month}-${d < 10 ? `0${d}` : d}` : '';
            const dot = d ? dots.get(key) : undefined;
            const isToday = d === t;
            return (
              <View key={i} style={s.calCell}>
                {d ? (
                  <>
                    <View style={[s.calDay, isToday && s.calToday]}>
                      <Text style={[s.calNum, d < t && s.calPast, !!dot && s.calBold, isToday && s.calTodayTxt]}>{d}</Text>
                    </View>
                    <View style={[s.dot, { backgroundColor: dot ?? 'transparent' }]} />
                  </>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </Card>
  );
}

const useStyles = themed('contas', (c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  head: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 20, marginBottom: 14 },
  kicker: { fontFamily: font.semibold, fontSize: 13, letterSpacing: 0.4, textTransform: 'uppercase', color: c.text2 },
  h1: { fontFamily: font.bold, fontSize: 34, letterSpacing: -0.8, color: c.text, marginTop: 2 },
  add: { width: 38, height: 38, borderRadius: 19, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  mx: { marginHorizontal: 16 },
  cal: { marginHorizontal: 16, marginTop: 14, paddingVertical: 10, paddingHorizontal: 6 },
  calRow: { flexDirection: 'row' },
  calHead: { flex: 1, textAlign: 'center', fontFamily: font.semibold, fontSize: 11, color: c.text3, marginBottom: 4 },
  calCell: { flex: 1, alignItems: 'center', height: 42 },
  calDay: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  calToday: { backgroundColor: c.ink },
  calNum: { fontFamily: font.regular, fontSize: 15, color: c.text },
  calPast: { color: c.text3 },
  calBold: { fontFamily: font.semibold },
  calTodayTxt: { color: c.onInk, fontFamily: font.semibold },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: c.text3 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: 12, paddingRight: 16 },
  rowTitle: { fontFamily: font.medium, fontSize: 16, color: c.text },
  rowSub: { fontFamily: font.regular, fontSize: 13, color: c.text2, marginTop: 1 },
  rowVal: { fontFamily: font.semibold, fontSize: 16, color: c.text, fontVariant: ['tabular-nums'] },
  emptyCard: { marginHorizontal: 16, marginTop: 18, padding: 20, alignItems: 'center', gap: 8 },
  emptyTxt: { fontFamily: font.medium, fontSize: 15, color: c.text2, textAlign: 'center' },
  total: { marginHorizontal: 16, marginTop: 14, padding: 16, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  totalLbl: { flex: 1, fontFamily: font.regular, fontSize: 14.5 },
  totalVal: { fontFamily: font.bold, fontSize: 17, fontVariant: ['tabular-nums'] },
  hint: { fontFamily: font.regular, fontSize: 12.5, color: c.text3, marginHorizontal: 20, marginTop: 8 },
}));
