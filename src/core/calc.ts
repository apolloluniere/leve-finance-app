/**
 * O "cérebro" do Leve: todas as contas de dinheiro ficam aqui.
 * Este arquivo não sabe nada de telas: recebe os dados e devolve números.
 * Por isso dá para testar sozinho (pasta tests/).
 *
 * Datas são texto no formato "AAAA-MM-DD" (ex.: "2026-12-23"), no horário local.
 */

// ------------------------------------------------------------------ tipos

/** Como a pessoa recebe dinheiro. */
export type IncomeKind = 'monthly' | 'twice' | 'weekly' | 'daily' | 'variable';

export type Income = {
  kind: IncomeKind;
  /** Quanto cai em cada pagamento (mensal, 2x, semanal). Diária/variável: 0 se não souber. */
  amount: number;
  /** Duas vezes por mês com valores diferentes: [valor do 1º dia, valor do 2º dia]. Sem isso, usa `amount` nos dois. */
  amounts?: number[];
  /** Dias do mês em que recebe: [5] (mensal) ou [5, 20] (2x por mês). */
  days: number[];
  /** Dia da semana em que recebe (semanal): 0 = domingo ... 6 = sábado. */
  weekday: number;
};

export type BillIcon = 'home' | 'flash' | 'water' | 'wifi' | 'card' | 'phone' | 'car' | 'school' | 'health' | 'other';

export type Bill = {
  id: string;
  name: string;
  amount: number;
  /** Dia do mês em que vence (1–31; em meses curtos, vira o último dia). */
  day: number;
  icon: BillIcon;
  /** true = repete todo mês. false = só uma vez, no mês `month`. */
  repeat: boolean;
  /** Para conta de uma vez só: "AAAA-MM". */
  month?: string;
  /** Valor muda todo mês (ex.: cartão). Só muda o texto mostrado. */
  variable?: boolean;
  /** Conta parcelada: quantas parcelas no total e o mês da 1ª ("AAAA-MM"). Depois da última, para de aparecer. */
  parcels?: { total: number; first: string };
};

export type Category = 'food' | 'transport' | 'market' | 'health' | 'fun' | 'other';

export type Expense = { id: string; amount: number; cat: Category; date: string; at: number; note?: string };
export type IncomeEntry = { id: string; amount: number; date: string; at: number; payday?: string };
/**
 * Uma conta paga: qual conta, de qual mês, quanto, quando.
 * `prepaid`: já estava paga antes de ser cadastrada. Conta como paga, mas não mexe no saldo
 * (o saldo que a pessoa informou já estava sem esse dinheiro). Nesses, `at` é 0.
 */
export type Payment = { billId: string; month: string; amount: number; date: string; at: number; prepaid?: boolean };

export type Data = {
  income: Income;
  /** Quanto a pessoa disse que tinha, e quando (timestamp). Tudo depois disso mexe no saldo. */
  startBalance: number;
  startAt: number;
  startDate: string;
  bills: Bill[];
  payments: Payment[];
  expenses: Expense[];
  incomes: IncomeEntry[];
  /** Dias de pagamento já respondidos ("caiu" ou "não caiu"). */
  handledPaydays: string[];
  /** Dias em que o app abriu com o saldo livre negativo (para o resumo do mês). */
  negDays: string[];
};

// ------------------------------------------------------------------ datas

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

export function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Meio-dia local: evita erro de um dia por causa de horário de verão. */
export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(key: string, n: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

/** Quantos dias de `a` até `b` (b - a). */
export function diffDays(a: string, b: string): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86400000);
}

export const monthOf = (key: string) => key.slice(0, 7);

function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate();
}

/** Dia `day` do mês "AAAA-MM", sem passar do último dia (31 em fevereiro vira 28/29). */
export function dateInMonth(month: string, day: number): string {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${pad(Math.min(Math.max(1, day), daysInMonth(y, m - 1)))}`;
}

/** Quantos meses de `a` até `b` ("AAAA-MM"). */
export function monthsBetween(a: string, b: string): number {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma);
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1, 12);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

// ------------------------------------------------------------------ dinheiro

/** Arredonda para centavos (evita 0,1 + 0,2 = 0,30000000004). */
export const cents = (n: number) => Math.round(n * 100) / 100;

/** 1234.5 → "R$ 1.234,50". */
export function brl(n: number, opts: { noCents?: boolean; sign?: boolean } = {}): string {
  const neg = n < 0;
  const abs = Math.abs(opts.noCents ? Math.round(n) : cents(n));
  const [int, dec] = abs.toFixed(opts.noCents ? 0 : 2).split('.');
  const withDots = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const body = `R$ ${withDots}${dec !== undefined ? `,${dec}` : ''}`;
  return neg ? `−${body}` : opts.sign && n > 0 ? `+${body}` : body;
}

// ------------------------------------------------------------------ recebimentos

/** Dias de pagamento entre `from` e `to` (os dois incluídos). Diária e variável não têm. */
export function paydaysBetween(income: Income, from: string, to: string): string[] {
  const out: string[] = [];
  if (from > to) return out;
  if (income.kind === 'monthly' || income.kind === 'twice') {
    const days = income.kind === 'monthly' ? income.days.slice(0, 1) : income.days.slice(0, 2);
    for (let m = monthOf(from); m <= monthOf(to); m = addMonths(m, 1)) {
      for (const d of days) {
        const k = dateInMonth(m, d);
        if (k >= from && k <= to && !out.includes(k)) out.push(k);
      }
    }
  } else if (income.kind === 'weekly') {
    let k = from;
    const wd = fromKey(k).getDay();
    k = addDays(k, (income.weekday - wd + 7) % 7);
    for (; k <= to; k = addDays(k, 7)) out.push(k);
  }
  return out.sort();
}

/** Próximo dia em que o dinheiro cai, depois de hoje. Diária: amanhã. Variável: não tem (null). */
export function nextPayday(income: Income, today: string): string | null {
  if (income.kind === 'variable') return null;
  if (income.kind === 'daily') return addDays(today, 1);
  const list = paydaysBetween(income, addDays(today, 1), addDays(today, 62));
  return list[0] ?? null;
}

/** Quanto deve cair num dia de pagamento (2x por mês pode ter um valor para cada dia). */
export function payAmount(income: Income, payday: string): number {
  if (income.kind === 'twice' && income.amounts && income.amounts.length === 2) {
    const month = monthOf(payday);
    const i = income.days.findIndex((d) => dateInMonth(month, d) === payday);
    if (i >= 0 && i < 2) return income.amounts[i];
  }
  return income.amount;
}

/** Pagamento previsto que já chegou e a pessoa ainda não confirmou (mostra "Seu salário caiu?"). */
export function pendingPayday(data: Data, today: string): string | null {
  if (data.income.kind === 'daily' || data.income.kind === 'variable') return null;
  // pagamento no próprio dia em que começou a usar o app já está no saldo informado
  const list = paydaysBetween(data.income, addDays(data.startDate, 1), today);
  const open = list.filter((k) => !data.handledPaydays.includes(k));
  return open.length ? open[open.length - 1] : null;
}

// ------------------------------------------------------------------ contas

export type DueItem = { bill: Bill; date: string; month: string; overdue: boolean };

export function isPaid(data: Data, billId: string, month: string): boolean {
  return data.payments.some((p) => p.billId === billId && p.month === month);
}

/** Vencimentos de uma conta entre `from` e `to` (incluídos). */
export function occurrences(bill: Bill, from: string, to: string): { date: string; month: string }[] {
  if (!bill.repeat) {
    if (!bill.month) return [];
    const date = dateInMonth(bill.month, bill.day);
    return date >= from && date <= to ? [{ date, month: bill.month }] : [];
  }
  const out: { date: string; month: string }[] = [];
  for (let m = monthOf(from); m <= monthOf(to); m = addMonths(m, 1)) {
    if (bill.parcels) {
      const n = monthsBetween(bill.parcels.first, m);
      if (n < 0 || n >= bill.parcels.total) continue; // antes da 1ª ou depois da última parcela
    }
    const date = dateInMonth(m, bill.day);
    if (date >= from && date <= to) out.push({ date, month: m });
  }
  return out;
}

/** Número da parcela daquele mês (1 = primeira), ou null se a conta não é parcelada. */
export function parcelNumber(bill: Bill, month: string): number | null {
  if (!bill.parcels) return null;
  return monthsBetween(bill.parcels.first, month) + 1;
}

/**
 * Monta as parcelas a partir do que a pessoa sabe: "são 10 parcelas e faltam 7".
 * A próxima a vencer (a partir de hoje) é a primeira das que faltam.
 */
export function parcelsFrom(total: number, remaining: number, day: number, today: string, paidThisMonth = false): { total: number; first: string } {
  // a próxima parcela vence este mês se o dia ainda não passou (e não foi paga antes); senão, no mês que vem
  const nextMonth = !paidThisMonth && dateInMonth(monthOf(today), day) >= today ? monthOf(today) : addMonths(monthOf(today), 1);
  const paidAlready = Math.max(0, total - remaining);
  return { total, first: addMonths(nextMonth, -paidAlready) };
}

/**
 * Contas que ainda faltam pagar até `until` (incluído), em ordem de vencimento.
 * Inclui as atrasadas (venceram e não foram pagas), mas só desde o dia em que a pessoa começou a usar o app:
 * o que venceu antes disso a gente considera resolvido.
 */
export function dueBills(data: Data, today: string, until: string): DueItem[] {
  const from = data.startDate;
  const items: DueItem[] = [];
  for (const bill of data.bills) {
    for (const o of occurrences(bill, from, until)) {
      if (isPaid(data, bill.id, o.month)) continue;
      items.push({ bill, date: o.date, month: o.month, overdue: o.date < today });
    }
  }
  return items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.bill.name.localeCompare(b.bill.name)));
}

// ------------------------------------------------------------------ saldo e gastos

/** Quanto a pessoa tem agora: o que disse que tinha + entradas − gastos − contas pagas, depois daquele momento. */
export function balance(data: Data): number {
  const after = (x: { at: number }) => x.at > data.startAt;
  let b = data.startBalance;
  for (const i of data.incomes) if (after(i)) b += i.amount;
  for (const e of data.expenses) if (after(e)) b -= e.amount;
  for (const p of data.payments) if (!p.prepaid && after(p)) b -= p.amount;
  return cents(b);
}

export function spentOn(data: Data, day: string): number {
  return cents(data.expenses.filter((e) => e.date === day).reduce((s, e) => s + e.amount, 0));
}

// ------------------------------------------------------------------ o resumo da tela inicial

export type Level = 'ok' | 'overToday' | 'negative';

export type Summary = {
  kind: IncomeKind;
  balance: number;
  /** Contas a pagar até o próximo dinheiro (ou nos próximos 30 dias, em diária/variável). */
  due: DueItem[];
  dueTotal: number;
  /** Saldo − contas. Negativo = não dá para pagar tudo. */
  free: number;
  /** Dias até o próximo dinheiro (mínimo 1). */
  daysLeft: number;
  nextPay: string | null;
  /** Quanto pode gastar por dia (calculado com o saldo do começo do dia, então não muda a cada gasto). */
  perDay: number;
  spentToday: number;
  /** Quanto ainda dá para gastar hoje (negativo = passou do limite do dia). */
  todayLeft: number;
  /** O novo "por dia" a partir de amanhã. */
  tomorrowPerDay: number;
  level: Level;
  /** Contas que o saldo não cobre, começando pela que vence primeiro. */
  atRisk: DueItem[];
  /** Quanto falta para cobrir todas as contas (0 se cobre). */
  shortfall: number;
  /** Só para quem recebe todo dia: quanto separar hoje para as contas. */
  reserveToday: number;
  /** A conta que mais aperta (a que define o "separe hoje"). */
  reserveFor: DueItem | null;
};

export function summarize(data: Data, today: string): Summary {
  const kind = data.income.kind;
  const bal = balance(data);
  const spentToday = spentOn(data, today);
  const nextPay = nextPayday(data.income, today);

  // Até quando olhar as contas: até a véspera do próximo dinheiro; diária/variável: 30 dias
  const horizon = kind === 'daily' || kind === 'variable' || !nextPay ? addDays(today, 29) : addDays(nextPay, -1);
  const daysLeft = kind === 'daily' || kind === 'variable' || !nextPay ? 30 : Math.max(1, diffDays(today, nextPay));

  const due = dueBills(data, today, horizon);
  const dueTotal = cents(due.reduce((s, d) => s + d.bill.amount, 0));
  const free = cents(bal - dueTotal);

  // "Por dia" fixo no dia: usa o saldo como estava antes dos gastos de hoje
  const freeStartOfDay = free + spentToday;
  const perDay = cents(Math.max(0, freeStartOfDay) / daysLeft);
  const todayLeft = cents(perDay - spentToday);
  const tomorrowPerDay = cents(Math.max(0, free) / Math.max(1, daysLeft - 1));

  // Quais contas o saldo não cobre
  const atRisk: DueItem[] = [];
  let acc = 0;
  for (const d of due) {
    acc += d.bill.amount;
    if (acc > bal + 0.001) atRisk.push(d);
  }
  const shortfall = free < 0 ? cents(-free) : 0;

  // Quem recebe todo dia: quanto guardar hoje para chegar em cada conta a tempo
  let reserveToday = 0;
  let reserveFor: DueItem | null = null;
  if (kind === 'daily') {
    let cum = 0;
    for (const d of due) {
      cum += d.bill.amount;
      // dias para juntar o dinheiro até o vencimento (atrasada ou vence hoje: 1 dia)
      const days = Math.max(1, diffDays(today, d.date));
      const need = (cum - bal) / days;
      if (need > reserveToday) {
        reserveToday = need;
        reserveFor = d;
      }
    }
    reserveToday = cents(Math.max(0, reserveToday));
  }

  const level: Level = free < 0 ? 'negative' : todayLeft < 0 ? 'overToday' : 'ok';

  return { kind, balance: bal, due, dueTotal, free, daysLeft, nextPay, perDay, spentToday, todayLeft, tomorrowPerDay, level, atRisk, shortfall, reserveToday, reserveFor };
}

// ------------------------------------------------------------------ resumo do mês

export type MonthReport = { month: string; spent: number; byCat: { cat: Category; total: number }[]; negDays: number; billsPaid: number };

export function monthReport(data: Data, month: string): MonthReport {
  const exp = data.expenses.filter((e) => monthOf(e.date) === month);
  const map = new Map<Category, number>();
  for (const e of exp) map.set(e.cat, (map.get(e.cat) ?? 0) + e.amount);
  const byCat = [...map.entries()].map(([cat, total]) => ({ cat, total: cents(total) })).sort((a, b) => b.total - a.total);
  return {
    month,
    spent: cents(exp.reduce((s, e) => s + e.amount, 0)),
    byCat,
    negDays: data.negDays.filter((k) => monthOf(k) === month).length,
    billsPaid: cents(data.payments.filter((p) => p.month === month).reduce((s, p) => s + p.amount, 0)),
  };
}

export const prevMonth = (month: string) => addMonths(month, -1);
