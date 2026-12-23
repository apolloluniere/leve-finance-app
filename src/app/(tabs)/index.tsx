import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brl, diffDays, fromKey, monthOf, monthReport, parcelNumber, payAmount, pendingPayday, prevMonth, type Summary } from '../../core/calc';
import { useData } from '../../store/data';
import { font, themed, useTheme } from '../../theme';
import { Card, category, dayLabel, IconBadge, longDate, monthName, SectionLabel, Separator, TAB_H, Tap } from '../../ui/kit';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const { data, summary: sum, today, addIncome, removeExpense } = useData();
  const { c } = useTheme();
  const s = useStyles();
  const [hidePay, setHidePay] = useState<string | null>(null);

  if (!data || !sum) return null;

  const payday = pendingPayday(data, today);
  const showPay = payday && payday !== hidePay;
  const expected = payday ? payAmount(data.income, payday) : 0;
  const todayExpenses = data.expenses.filter((e) => e.date === today).sort((a, b) => b.at - a.at);

  // Resumo do mês anterior, nos 5 primeiros dias do mês
  const dayOfMonth = Number(today.slice(8, 10));
  const lastMonth = prevMonth(monthOf(today));
  const report = dayOfMonth <= 5 && lastMonth >= monthOf(data.startDate) ? monthReport(data, lastMonth) : null;

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: TAB_H + insets.bottom + 28 }}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.date}>{longDate(today)}</Text>
          <Text style={s.h1}>{greeting()}</Text>
        </View>
        <Tap onPress={() => router.push('/ajustes')} style={s.gear} accessibilityRole="button" accessibilityLabel="Ajustes">
          <Ionicons name="settings-outline" size={20} color={c.text} />
        </Tap>
      </View>

      {showPay && (
        <Card style={s.payCard}>
          <View style={s.payTop}>
            <View style={s.payIcon}>
              <Ionicons name="cash-outline" size={20} color={c.greenText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.payTitle}>Seu dinheiro caiu?</Text>
              <Text style={s.payText}>
                {expected > 0
                  ? `Previsto para ${dayLabel(payday, today).toLowerCase()}: ${brl(expected)}`
                  : `Pagamento previsto para ${dayLabel(payday, today).toLowerCase()}. Quanto caiu?`}
              </Text>
            </View>
          </View>
          <View style={s.payBtns}>
            {expected > 0 ? (
              <>
                <Tap
                  haptic
                  style={[s.payBtn, s.payBtnMain]}
                  onPress={() => {
                    addIncome(expected, payday);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                  }}
                >
                  <Text style={s.payBtnMainTxt}>Caiu</Text>
                </Tap>
                <Tap haptic style={s.payBtn} onPress={() => router.push({ pathname: '/entrada', params: { payday } })}>
                  <Text style={s.payBtnTxt}>Outro valor</Text>
                </Tap>
              </>
            ) : (
              <Tap haptic style={[s.payBtn, s.payBtnMain, { flex: 2 }]} onPress={() => router.push({ pathname: '/entrada', params: { payday } })}>
                <Text style={s.payBtnMainTxt}>Dizer quanto caiu</Text>
              </Tap>
            )}
            <Tap style={s.payBtn} onPress={() => setHidePay(payday)}>
              <Text style={s.payBtnTxt}>Ainda não</Text>
            </Tap>
          </View>
        </Card>
      )}

      <Hero sum={sum} today={today} />

      {sum.level === 'negative' && sum.atRisk.length > 0 && (
        <Card style={s.risk}>
          <View style={s.riskHead}>
            <Ionicons name="alert-circle" size={20} color={c.red} />
            <Text style={s.riskTitle}>Faltam {brl(sum.shortfall)} para pagar todas as contas</Text>
          </View>
          {sum.atRisk.map((d) => (
            <View key={`${d.bill.id}_${d.month}`} style={s.riskRow}>
              <Text style={s.riskName} numberOfLines={1}>
                {d.bill.name}
              </Text>
              <Text style={s.riskDate}>{d.overdue ? 'atrasada' : dayLabel(d.date, today).toLowerCase()}</Text>
              <Text style={s.riskVal}>{brl(d.bill.amount)}</Text>
            </View>
          ))}
          <Text style={s.riskTip}>Dá para pagar uma parte, negociar a data ou adiar um gasto. Comece pela conta que vence primeiro.</Text>
        </Card>
      )}

      <SectionLabel
        right={
          data.bills.length > 0 ? (
            <Pressable onPress={() => router.navigate('/(tabs)/contas')} hitSlop={8}>
              <Text style={s.link}>Ver todas</Text>
            </Pressable>
          ) : undefined
        }
      >
        Próximas contas
      </SectionLabel>
      {data.bills.length === 0 ? (
        <Card style={s.empty}>
          <Text style={s.emptyTitle}>Cadastre suas contas fixas</Text>
          <Text style={s.emptyText}>Aluguel, luz, internet, cartão... O Leve separa o dinheiro delas antes de dizer quanto você pode gastar.</Text>
          <Tap haptic onPress={() => router.push('/conta')} style={s.emptyBtn}>
            <Ionicons name="add" size={18} color={c.onInk} />
            <Text style={s.emptyBtnTxt}>Adicionar conta</Text>
          </Tap>
        </Card>
      ) : sum.due.length === 0 ? (
        <Card style={s.allPaid}>
          <Ionicons name="checkmark-circle" size={22} color={c.green} />
          <Text style={s.allPaidTxt}>Nada para pagar até o próximo dinheiro.</Text>
        </Card>
      ) : (
        <Card style={s.mx}>
          {sum.due.slice(0, 3).map((d, i) => {
            const soon = !d.overdue && diffDays(today, d.date) <= 1;
            return (
              <View key={`${d.bill.id}_${d.month}`}>
                {i > 0 && <Separator />}
                <Pressable style={s.row} onPress={() => router.navigate('/(tabs)/contas')}>
                  <IconBadge kind={d.bill.icon} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.rowTitle} numberOfLines={1}>
                      {d.bill.name}
                    </Text>
                    <Text style={[s.rowSub, d.overdue && { color: c.red, fontFamily: font.semibold }, soon && { color: c.orange, fontFamily: font.semibold }]}>
                      {d.overdue ? 'Atrasada' : soon ? `Vence ${dayLabel(d.date, today).toLowerCase()}` : dayLabel(d.date, today)}
                      {d.bill.parcels ? ` · ${parcelNumber(d.bill, d.month)}/${d.bill.parcels.total}` : ''}
                    </Text>
                  </View>
                  <Text style={s.rowVal}>{brl(d.bill.amount)}</Text>
                </Pressable>
              </View>
            );
          })}
        </Card>
      )}

      {todayExpenses.length > 0 && (
        <>
          <SectionLabel>Gastos de hoje</SectionLabel>
          <Card style={s.mx}>
            {todayExpenses.map((e, i) => {
              const cat = category(e.cat);
              return (
                <View key={e.id}>
                  {i > 0 && <Separator inset={58} />}
                  <Pressable
                    style={s.row}
                    onLongPress={() =>
                      Alert.alert('Apagar gasto?', `${cat.label}: ${brl(e.amount)}`, [
                        { text: 'Cancelar', style: 'cancel' },
                        { text: 'Apagar', style: 'destructive', onPress: () => removeExpense(e.id) },
                      ])
                    }
                  >
                    <View style={s.catIcon}>
                      <Ionicons name={cat.icon} size={17} color={c.text} />
                    </View>
                    <Text style={[s.rowTitle, { flex: 1 }]}>{e.note || cat.label}</Text>
                    <Text style={s.rowVal}>{brl(e.amount)}</Text>
                  </Pressable>
                </View>
              );
            })}
          </Card>
          <Text style={s.hint}>Toque e segure um gasto para apagar.</Text>
        </>
      )}

      {report && (report.spent > 0 || report.negDays > 0) && (
        <>
          <SectionLabel>Resumo de {monthName(fromKey(`${report.month}-01`).getMonth())}</SectionLabel>
          <Card style={[s.mx, { padding: 16, gap: 6 }]}>
            <Text style={s.repLine}>
              Você gastou <Text style={s.repStrong}>{brl(report.spent)}</Text> fora das contas.
            </Text>
            {report.byCat[0] && (
              <Text style={s.repLine}>
                Maior gasto: <Text style={s.repStrong}>{category(report.byCat[0].cat).label}</Text> ({brl(report.byCat[0].total)}).
              </Text>
            )}
            <Text style={s.repLine}>
              {report.negDays === 0 ? (
                'Nenhum dia no vermelho. Muito bem.'
              ) : (
                <>
                  Você ficou <Text style={[s.repStrong, { color: c.red }]}>{report.negDays} {report.negDays === 1 ? 'dia' : 'dias'} no vermelho</Text>.
                </>
              )}
            </Text>
          </Card>
        </>
      )}
    </ScrollView>
  );
}

/** O cartão principal: o número do dia, conforme a forma de receber e a situação. */
function Hero({ sum, today }: { sum: Summary; today: string }) {
  const { c } = useTheme();
  const s = useStyles();
  const footer = (
    <View style={s.heroFoot}>
      <Pressable onPress={() => router.push('/ajustes')} hitSlop={6}>
        <Text style={s.footTxt}>
          Saldo agora <Text style={s.footStrong}>{brl(sum.balance)}</Text>
        </Text>
      </Pressable>
      <Text style={s.footTxt}>
        Contas <Text style={s.footStrong}>{brl(sum.dueTotal)}</Text>
      </Text>
    </View>
  );

  // Não dá para pagar todas as contas: número vermelho e negativo, sem esconder
  if (sum.level === 'negative') {
    return (
      <Card style={s.hero}>
        <Text style={s.heroLabel}>Dinheiro livre</Text>
        <View style={s.bigRow}>
          <Text style={[s.bigNum, { color: c.red }]} adjustsFontSizeToFit numberOfLines={1}>
            {brl(sum.free, { noCents: true })}
          </Text>
        </View>
        <Text style={s.heroText}>
          Você gastou {brl(sum.shortfall)} a mais do que podia.{' '}
          {sum.kind === 'daily' || sum.kind === 'variable' ? 'O ideal é não ter gastos extras até entrar mais dinheiro.' : 'Até o próximo pagamento, o ideal é não ter gastos extras.'}
        </Text>
        {footer}
      </Card>
    );
  }

  // Quem recebe todo dia: quanto separar hoje
  if (sum.kind === 'daily') {
    const need = sum.reserveToday > 0 && sum.reserveFor;
    return (
      <Card style={s.hero}>
        <Text style={s.heroLabel}>{need ? 'Separe hoje para as contas' : 'Suas contas estão cobertas'}</Text>
        <View style={s.bigRow}>
          <Text style={s.cur}>R$</Text>
          <Text style={s.bigNum} adjustsFontSizeToFit numberOfLines={1}>
            {need ? Math.ceil(sum.reserveToday) : Math.floor(Math.max(0, sum.free))}
          </Text>
          {!need && <Text style={[s.unit, { color: c.green }]}>livres</Text>}
        </View>
        <Text style={s.heroText}>
          {need && sum.reserveFor
            ? `${sum.reserveFor.bill.name} (${brl(sum.reserveFor.bill.amount)}) ${sum.reserveFor.overdue ? 'está atrasada' : `vence ${dayLabel(sum.reserveFor.date, today).toLowerCase()}`}. O que passar disso hoje é livre.`
            : 'Tudo que entrar hoje é livre. Registre as entradas para o Leve acompanhar.'}
        </Text>
        <Tap haptic onPress={() => router.push('/entrada')} style={s.entryBtn}>
          <Ionicons name="add-circle" size={18} color={c.greenText} />
          <Text style={s.entryTxt}>Registrar dinheiro que entrou</Text>
        </Tap>
        {footer}
      </Card>
    );
  }

  const until =
    sum.kind === 'variable' ? 'nos próximos 30 dias, com as contas pagas.' : sum.kind === 'weekly' ? 'até o próximo pagamento, sem apertar nenhuma conta.' : 'até o salário, sem apertar nenhuma conta.';
  const progress = sum.nextPay ? Math.min(1, Math.max(0.04, 1 - sum.daysLeft / (sum.kind === 'weekly' ? 7 : sum.kind === 'twice' ? 15 : 30))) : 0;

  return (
    <Card style={s.hero}>
      <Text style={s.heroLabel}>Você pode gastar</Text>
      <View style={s.bigRow}>
        <Text style={s.cur}>R$</Text>
        <Text style={s.bigNum} adjustsFontSizeToFit numberOfLines={1}>
          {Math.floor(sum.perDay)}
        </Text>
        <Text style={[s.unit, { color: c.green }]}>por dia</Text>
      </View>
      <Text style={s.heroText}>{until}</Text>

      {sum.level === 'overToday' ? (
        <View style={[s.todayBox, { backgroundColor: c.orangeSoft }]}>
          <Text style={[s.todayTxt, { color: c.orange }]}>
            Hoje você gastou {brl(-sum.todayLeft)} a mais. A partir de amanhã: <Text style={{ fontFamily: font.bold }}>{brl(sum.tomorrowPerDay, { noCents: true })} por dia</Text>.
          </Text>
        </View>
      ) : sum.spentToday > 0 ? (
        <View style={[s.todayBox, { backgroundColor: c.greenSoft }]}>
          <Text style={[s.todayTxt, { color: c.greenText }]}>
            Hoje ainda dá para gastar <Text style={{ fontFamily: font.bold }}>{brl(sum.todayLeft)}</Text>.
          </Text>
        </View>
      ) : null}

      {sum.nextPay && (
        <>
          <View style={s.bar}>
            <View style={[s.barFill, { width: `${progress * 100}%` }]} />
          </View>
          <View style={s.barLabels}>
            <Text style={s.barTxt}>Hoje</Text>
            <Text style={[s.barTxt, { fontFamily: font.semibold, color: c.text }]}>
              Faltam {sum.daysLeft} {sum.daysLeft === 1 ? 'dia' : 'dias'} · {dayLabel(sum.nextPay, today).toLowerCase()}
            </Text>
          </View>
        </>
      )}
      {sum.kind === 'variable' && (
        <Tap haptic onPress={() => router.push('/entrada')} style={s.entryBtn}>
          <Ionicons name="add-circle" size={18} color={c.greenText} />
          <Text style={s.entryTxt}>Registrar dinheiro que entrou</Text>
        </Tap>
      )}
      {footer}
    </Card>
  );
}

const useStyles = themed('home', (c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  head: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 20 },
  date: { fontFamily: font.semibold, fontSize: 13, letterSpacing: 0.4, textTransform: 'uppercase', color: c.text2 },
  h1: { fontFamily: font.bold, fontSize: 34, letterSpacing: -0.8, color: c.text, marginTop: 2 },
  gear: { width: 38, height: 38, borderRadius: 19, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  mx: { marginHorizontal: 16 },
  payCard: { marginHorizontal: 16, marginTop: 16, padding: 16 },
  payTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  payIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: c.greenSoft, alignItems: 'center', justifyContent: 'center' },
  payTitle: { fontFamily: font.semibold, fontSize: 16, color: c.text },
  payText: { fontFamily: font.regular, fontSize: 13.5, color: c.text2, marginTop: 1 },
  payBtns: { flexDirection: 'row', gap: 8, marginTop: 14 },
  payBtn: { flex: 1, height: 40, borderRadius: 12, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' },
  payBtnMain: { backgroundColor: c.ink },
  payBtnTxt: { fontFamily: font.semibold, fontSize: 14.5, color: c.text },
  payBtnMainTxt: { fontFamily: font.semibold, fontSize: 14.5, color: c.onInk },
  hero: { marginHorizontal: 16, marginTop: 16, paddingHorizontal: 22, paddingTop: 24, paddingBottom: 18, borderRadius: 22 },
  heroLabel: { fontFamily: font.medium, fontSize: 15, color: c.text2 },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 2 },
  cur: { fontFamily: font.light, fontSize: 26, color: c.text },
  bigNum: { fontFamily: font.thin, fontSize: 76, letterSpacing: -3, color: c.text, includeFontPadding: false, flexShrink: 1 },
  unit: { fontFamily: font.medium, fontSize: 17, marginLeft: 4 },
  heroText: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: c.text2, marginTop: 6 },
  todayBox: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginTop: 14 },
  todayTxt: { fontFamily: font.medium, fontSize: 14, lineHeight: 20 },
  bar: { height: 6, borderRadius: 3, backgroundColor: c.line, overflow: 'hidden', marginTop: 18 },
  barFill: { height: 6, borderRadius: 3, backgroundColor: c.greenBar },
  barLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  barTxt: { fontFamily: font.regular, fontSize: 12.5, color: c.text2 },
  heroFoot: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: c.line, marginTop: 16, paddingTop: 12 },
  footTxt: { fontFamily: font.regular, fontSize: 13, color: c.text2 },
  footStrong: { fontFamily: font.semibold, color: c.text },
  entryBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 14, paddingHorizontal: 12, height: 36, borderRadius: 18, backgroundColor: c.greenSoft },
  entryTxt: { fontFamily: font.semibold, fontSize: 14, color: c.greenText },
  risk: { marginHorizontal: 16, marginTop: 12, padding: 16, backgroundColor: c.redSoft },
  riskHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  riskTitle: { flex: 1, fontFamily: font.semibold, fontSize: 15, color: c.red },
  riskRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 8 },
  riskName: { flex: 1, fontFamily: font.medium, fontSize: 15, color: c.text },
  riskDate: { fontFamily: font.regular, fontSize: 13, color: c.text2 },
  riskVal: { fontFamily: font.semibold, fontSize: 15, color: c.text, minWidth: 92, textAlign: 'right' },
  riskTip: { fontFamily: font.regular, fontSize: 13.5, lineHeight: 19, color: c.text2, marginTop: 8 },
  link: { fontFamily: font.medium, fontSize: 15, color: c.green, textTransform: 'none' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  rowTitle: { fontFamily: font.medium, fontSize: 16, color: c.text },
  rowSub: { fontFamily: font.regular, fontSize: 13, color: c.text2, marginTop: 1 },
  rowVal: { fontFamily: font.semibold, fontSize: 16, color: c.text, fontVariant: ['tabular-nums'] },
  catIcon: { width: 30, height: 30, borderRadius: 9, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' },
  hint: { fontFamily: font.regular, fontSize: 12.5, color: c.text3, marginHorizontal: 20, marginTop: 6 },
  empty: { marginHorizontal: 16, padding: 18 },
  emptyTitle: { fontFamily: font.semibold, fontSize: 16, color: c.text },
  emptyText: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: c.text2, marginTop: 4 },
  emptyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 14, paddingHorizontal: 14, height: 40, borderRadius: 20, backgroundColor: c.ink },
  emptyBtnTxt: { fontFamily: font.semibold, fontSize: 14.5, color: c.onInk },
  allPaid: { marginHorizontal: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  allPaidTxt: { flex: 1, fontFamily: font.medium, fontSize: 15, color: c.text },
  repLine: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: c.text2 },
  repStrong: { fontFamily: font.semibold, color: c.text },
}));
