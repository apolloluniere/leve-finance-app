// Testes do "cérebro" do Leve. Rode com: npm test
// Cada teste monta uma situação e confere se o número calculado é o esperado.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  brl,
  dateInMonth,
  fromKey,
  monthReport,
  nextPayday,
  parcelNumber,
  parcelsFrom,
  payAmount,
  occurrences,
  pendingPayday,
  summarize,
  type Bill,
  type Data,
} from '../src/core/calc.ts';

const T0 = 1_000; // "momento" em que a pessoa informou o saldo
const bill = (id: string, name: string, amount: number, day: number, extra: Partial<Bill> = {}): Bill => ({
  id, name, amount, day, icon: 'other', repeat: true, ...extra,
});

function base(over: Partial<Data> = {}): Data {
  return {
    income: { kind: 'monthly', amount: 2500, days: [5], weekday: 5 },
    startBalance: 1429,
    startAt: T0,
    startDate: '2026-12-20',
    bills: [
      bill('luz', 'Luz', 180, 24),
      bill('net', 'Internet', 99.9, 27),
      bill('card', 'Cartão', 512.5, 30, { variable: true }),
      bill('rent', 'Aluguel', 850, 5),
    ],
    payments: [],
    expenses: [],
    incomes: [],
    handledPaydays: [],
    negDays: [],
    ...over,
  };
}

test('cenário da prévia: R$ 49 por dia, 13 dias até o salário', () => {
  const s = summarize(base(), '2026-12-23');
  assert.equal(s.nextPay, '2027-01-05');
  assert.equal(s.daysLeft, 13);
  // aluguel vence no dia do salário: fica fora (o salário cobre)
  assert.deepEqual(s.due.map((d) => d.bill.id), ['luz', 'net', 'card']);
  assert.equal(s.dueTotal, 792.4);
  assert.equal(s.free, 636.6);
  assert.equal(s.perDay, 48.97);
  assert.equal(s.level, 'ok');
});

test('gastou mais que o limite do dia: nível 1, e o "por dia" de amanhã cai', () => {
  const d = base({ expenses: [{ id: 'e1', amount: 100, cat: 'food', date: '2026-12-23', at: T0 + 5 }] });
  const s = summarize(d, '2026-12-23');
  assert.equal(s.perDay, 48.97); // o número do dia não muda a cada gasto
  assert.equal(s.spentToday, 100);
  assert.equal(s.todayLeft, -51.03);
  assert.equal(s.level, 'overToday');
  assert.equal(s.tomorrowPerDay, 44.72); // 536,60 ÷ 12 dias
});

test('dinheiro não cobre as contas: nível negativo, mostra quais estão em risco', () => {
  const s = summarize(base({ startBalance: 600 }), '2026-12-23');
  assert.equal(s.level, 'negative');
  assert.equal(s.free, -192.4);
  assert.equal(s.shortfall, 192.4);
  assert.equal(s.perDay, 0);
  assert.deepEqual(s.atRisk.map((d) => d.bill.id), ['card']);
});

test('conta paga sai da lista e o dinheiro sai do saldo', () => {
  const d = base({ payments: [{ billId: 'luz', month: '2026-12', amount: 180, date: '2026-12-23', at: T0 + 1 }] });
  const s = summarize(d, '2026-12-23');
  assert.equal(s.balance, 1249);
  assert.deepEqual(s.due.map((x) => x.bill.id), ['net', 'card']);
  assert.equal(s.free, 636.6); // pagar uma conta não muda o dinheiro livre
});

test('conta atrasada continua aparecendo, marcada como atrasada', () => {
  const s = summarize(base(), '2026-12-26');
  const luz = s.due.find((x) => x.bill.id === 'luz');
  assert.ok(luz);
  assert.equal(luz.overdue, true);
});

test('conta que venceu antes de começar a usar o app não conta como atrasada', () => {
  const s = summarize(base({ bills: [bill('agua', 'Água', 64, 10)] }), '2026-12-23');
  assert.deepEqual(s.due, []);
});

test('duas vezes por mês: próximo pagamento é o mais perto', () => {
  const inc = { kind: 'twice' as const, amount: 1250, days: [5, 20], weekday: 5 };
  assert.equal(nextPayday(inc, '2026-12-10'), '2026-12-20');
  assert.equal(nextPayday(inc, '2026-12-23'), '2027-01-05');
  assert.equal(nextPayday(inc, '2026-12-20'), '2027-01-05'); // no dia do pagamento, olha o próximo
});

test('semanal: próximo pagamento cai no dia da semana escolhido, em até 7 dias', () => {
  const inc = { kind: 'weekly' as const, amount: 600, days: [], weekday: 5 }; // sexta
  const next = nextPayday(inc, '2026-12-23')!;
  assert.equal(fromKey(next).getDay(), 5);
  assert.ok(next > '2026-12-23' && next <= '2026-12-30');
});

test('diária: quanto separar hoje para chegar na conta a tempo', () => {
  const d = base({
    income: { kind: 'daily', amount: 0, days: [], weekday: 5 },
    startBalance: 50,
    bills: [bill('luz', 'Luz', 180, 28)],
  });
  const s = summarize(d, '2026-12-23');
  // faltam R$ 130 em 5 dias → R$ 26 por dia
  assert.equal(s.reserveToday, 26);
  assert.equal(s.reserveFor?.bill.id, 'luz');
});

test('diária com as contas cobertas: não precisa separar nada', () => {
  const d = base({ income: { kind: 'daily', amount: 0, days: [], weekday: 5 }, startBalance: 5000 });
  assert.equal(summarize(d, '2026-12-23').reserveToday, 0);
});

test('variável: olha 30 dias à frente', () => {
  const d = base({ income: { kind: 'variable', amount: 0, days: [], weekday: 5 } });
  const s = summarize(d, '2026-12-23');
  assert.equal(s.nextPay, null);
  assert.equal(s.daysLeft, 30);
  assert.ok(s.due.some((x) => x.bill.id === 'rent')); // aluguel de 5/jan entra nos 30 dias
});

test('dia 31 em fevereiro vira o último dia do mês', () => {
  assert.equal(dateInMonth('2027-02', 31), '2027-02-28');
  assert.equal(dateInMonth('2028-02', 31), '2028-02-29');
});

test('pagamento previsto que chegou aparece para confirmar; depois de responder, some', () => {
  const d = base({ startDate: '2026-12-01' });
  assert.equal(pendingPayday(d, '2026-12-06'), '2026-12-05');
  assert.equal(pendingPayday({ ...d, handledPaydays: ['2026-12-05'] }, '2026-12-06'), null);
  // pagamento no mesmo dia em que começou já está no saldo informado
  assert.equal(pendingPayday(base({ startDate: '2026-12-05' }), '2026-12-06'), null);
});

test('salário confirmado entra no saldo', () => {
  const d = base({ incomes: [{ id: 'i1', amount: 2500, date: '2027-01-05', at: T0 + 9, payday: '2027-01-05' }] });
  assert.equal(summarize(d, '2026-12-23').balance, 3929);
});

test('resumo do mês: total gasto, maior categoria e dias no vermelho', () => {
  const d = base({
    expenses: [
      { id: 'a', amount: 40, cat: 'food', date: '2026-12-21', at: T0 + 1 },
      { id: 'b', amount: 15, cat: 'transport', date: '2026-12-22', at: T0 + 2 },
      { id: 'c', amount: 30, cat: 'food', date: '2026-12-23', at: T0 + 3 },
    ],
    negDays: ['2026-12-22', '2026-12-23', '2027-01-02'],
  });
  const r = monthReport(d, '2026-12');
  assert.equal(r.spent, 85);
  assert.equal(r.byCat[0].cat, 'food');
  assert.equal(r.byCat[0].total, 70);
  assert.equal(r.negDays, 2);
});

test('formato de dinheiro brasileiro', () => {
  assert.equal(brl(1234.5), 'R$ 1.234,50');
  assert.equal(brl(-30), '−R$ 30,00');
  assert.equal(brl(48.97, { noCents: true }), 'R$ 49');
  assert.equal(brl(0.1 + 0.2), 'R$ 0,30');
});

test('duas vezes por mês com valores diferentes: cada dia sugere o seu valor', () => {
  const inc = { kind: 'twice' as const, amount: 1000, amounts: [1500, 1000], days: [5, 20], weekday: 5 };
  assert.equal(payAmount(inc, '2027-01-05'), 1500);
  assert.equal(payAmount(inc, '2027-01-20'), 1000);
  // sem a lista de valores (versão antiga dos dados), usa o mesmo valor nos dois
  assert.equal(payAmount({ ...inc, amounts: undefined }, '2027-01-05'), 1000);
});

test('parcelado: "10 parcelas, faltam 7" — a próxima é a 4ª e a última vence no mês certo', () => {
  // hoje 23/12, vence dia 10 → a próxima é em janeiro
  const p = parcelsFrom(10, 7, 10, '2026-12-23');
  assert.deepEqual(p, { total: 10, first: '2026-10' });
  const b = bill('cel', 'Celular', 150, 10, { parcels: p });
  assert.equal(parcelNumber(b, '2027-01'), 4);
  const occ = occurrences(b, '2026-12-23', '2027-12-31').map((o) => o.month);
  assert.deepEqual(occ, ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06', '2027-07']);
});

test('parcelado: se o dia ainda não passou, a próxima parcela é deste mês', () => {
  assert.deepEqual(parcelsFrom(3, 3, 28, '2026-12-23'), { total: 3, first: '2026-12' });
});

test('conta parcelada some das contas a pagar depois da última parcela', () => {
  const d = base({ bills: [bill('cel', 'Celular', 150, 24, { parcels: { total: 2, first: '2026-11' } })] });
  // novembro e dezembro: a de dezembro (24) ainda aparece; janeiro já não existe
  assert.deepEqual(summarize(d, '2026-12-23').due.map((x) => x.month), ['2026-12']);
  const s = summarize({ ...d, income: { kind: 'variable', amount: 0, days: [], weekday: 5 } }, '2026-12-25');
  assert.deepEqual(s.due.map((x) => x.month), ['2026-12']); // atrasada de dezembro, nada de janeiro
});

test('parcela deste mês já paga antes de cadastrar: não aparece a pagar e não sai do saldo de novo', () => {
  // parcelado em 12x, vence dia 25, a deste mês já foi paga no dia 21
  const parcels = parcelsFrom(12, 11, 25, '2026-12-22', true);
  assert.deepEqual(parcels, { total: 12, first: '2026-12' });
  const d = base({
    bills: [bill('tv', 'TV', 200, 25, { parcels })],
    payments: [{ billId: 'tv', month: '2026-12', amount: 200, date: '2026-12-22', at: 0, prepaid: true }],
  });
  const s = summarize(d, '2026-12-22');
  assert.deepEqual(s.due, []); // dezembro está paga; janeiro vence depois do salário
  assert.equal(s.balance, 1429); // o saldo informado não muda
  assert.equal(parcelNumber(d.bills[0], '2027-01'), 2);
});
