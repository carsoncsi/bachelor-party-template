"use client";

import { useMemo, useState } from "react";
import { resetLocal, useTrip } from "@/lib/store";
import { formatMoney, ledgerFor, participantsOf } from "@/lib/money";
import type { Expense, ExpenseStatus, Payment } from "@/lib/types";
import { Pill } from "./Button";
import { Sheet } from "./Sheet";
import { Segmented } from "./Segmented";
import { Row } from "./Group";
import { FieldRow, SelectField, TextField } from "./Field";
import { IconCheck, IconPlus } from "./Icons";
import { useToast } from "./Toast";
import { firstNight } from "@/lib/trip-time";

/**
 * Admin renders INLINE in the Money tab once unlocked. Same layout, more
 * affordances — not a separate admin screen.
 *
 * MOCK PASS: these mutate the local store. The unlock itself is already
 * verified server-side (app/api/admin), which is the piece that has to be
 * right from day one.
 */

const STATUS: { value: ExpenseStatus; label: string }[] = [
  { value: "confirmed", label: "Final" }, // "Confirmed" doesn't fit a third of a phone in the wide face
  { value: "estimated", label: "Estimate" },
  { value: "tbd", label: "TBD" },
];

export function AdminBar({ onAdd }: { onAdd: () => void }) {
  const { lockAdmin } = useTrip();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pt-5">
      <Pill size="sm" onClick={onAdd}>
        <IconPlus size={15} /> Add expense
      </Pill>
      <button type="button" onClick={lockAdmin} className="btn-tertiary">
        Lock
      </button>
      {/* Clears this device's cache and re-reads the server. It cannot roll
          the trip back — Postgres is the truth. */}
      <button type="button" onClick={resetLocal} className="btn-tertiary ml-auto text-text-2">
        Refetch
      </button>
    </div>
  );
}

/** Discreet, but there for anyone locked — including the organizer, whoever this phone says it is. */
export function AdminUnlock() {
  const { payload } = useTrip();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex justify-center pt-10">
        <button type="button" onClick={() => setOpen(true)} className="btn-tertiary text-text-2">
          {payload!.people.find((p) => p.isPayer)?.name ?? "Organizer"}? Unlock
        </button>
      </div>
      <UnlockSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/**
 * The passcode sheet. `onUnlocked` lets the caller carry on into whatever
 * the organizer tapped for — "Add expense" from his phone unlocks and then opens
 * the add sheet in one motion instead of making him find the button twice.
 */
export function UnlockSheet({
  open, onClose, onUnlocked,
}: { open: boolean; onClose: () => void; onUnlocked?: () => void }) {
  const { unlockAdmin } = useTrip();
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const submit = async () => {
    setBusy(true);
    const ok = await unlockAdmin(code);
    setBusy(false);
    if (ok) { setCode(""); setError(false); onClose(); toast("Unlocked"); onUnlocked?.(); }
    else setError(true);
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title="Unlock"
        footer={<Pill className="w-full" onClick={submit} disabled={busy || !code}>Unlock</Pill>}
      >
        <div className="group">
          <FieldRow label="Passcode">
            <TextField
              type="password"
              autoFocus
              value={code}
              onChange={(e) => { setCode(e.target.value); setError(false); }}
              onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
              placeholder="••••"
            />
          </FieldRow>
        </div>
        <p className="t-caption px-1 pt-2" style={{ color: error ? "var(--unpaid)" : undefined }}>
          {error ? "Nope." : "Checked on the server. Nothing here can write money without it."}
        </p>
      </Sheet>
    </>
  );
}

export function AddExpenseSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { payload, addExpense } = useTrip();
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<ExpenseStatus>("confirmed");
  const [category, setCategory] = useState("Food");
  /* The groom starts unchecked — that's the convention, and it's still a
     per-expense call from here. */
  const [ids, setIds] = useState<string[]>(() =>
    payload!.people.filter((p) => !p.isGroom).map((p) => p.id),
  );
  /* Minted on mount, not on submit — that makes the write idempotent, so a
     double tap over bar wifi upserts one row instead of creating two. */
  const [expenseId] = useState(() => `e-${Date.now()}`);

  const save = () => {
    addExpense({
      id: expenseId,
      title: title.trim() || "Untitled",
      status,
      amountCents: status === "tbd" ? null : Math.round(Number(amount || 0) * 100),
      category,
      occurredOn: new Date().toISOString().slice(0, 10),
      participantIds: ids,
    });
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add expense"
      footer={
        <Pill
          className="w-full"
          onClick={save}
          disabled={!title.trim() || (status !== "tbd" && !(Number(amount) > 0))}
        >
          Add
        </Pill>
      }
    >
      <div className="pb-3">
        <Segmented options={STATUS} value={status} onChange={setStatus} />
      </div>
      <div className="group">
        <FieldRow label="What">
          <TextField autoFocus placeholder="Saturday dinner" value={title}
            onChange={(e) => setTitle(e.target.value)} />
        </FieldRow>
        {status !== "tbd" ? (
          <FieldRow label={status === "confirmed" ? "Total" : "Estimate"}>
            <TextField type="number" inputMode="decimal" step="0.01" placeholder="0.00"
              value={amount} onChange={(e) => setAmount(e.target.value)} />
          </FieldRow>
        ) : null}
        <FieldRow label="Category">
          <SelectField value={category} onChange={(e) => setCategory(e.target.value)}>
            {["Lodging", "Food", "Activities", "Nightlife", "Transport", "Other"].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </SelectField>
        </FieldRow>
      </div>
      <ParticipantPicker ids={ids} onChange={setIds} />
      <p className="t-caption px-1 pt-2">
        {status === "confirmed"
          ? "Final hits everyone's balance immediately."
          : "Estimates and TBDs show under Coming up and never touch a balance."}
      </p>
    </Sheet>
  );
}

/** Inline on an open expense: status, amount, who's on it, receipt, delete. */
export function ExpenseAdmin({ expense, onDone }: { expense: Expense; onDone: () => void }) {
  const { payload, updateExpense, setExpenseStatus, removeExpense } = useTrip();
  const toast = useToast();
  const derived = expense.participantsFrom === "hotelRsvp";
  /* Keyed on expense.id by the caller, so this seeds once per expense and
     never clobbers what the organizer is mid-way through typing. */
  const [amount, setAmount] = useState(() =>
    expense.amountCents != null ? (expense.amountCents / 100).toFixed(2) : "",
  );

  const commitAmount = () => {
    const cents = Math.round(Number(amount || 0) * 100);
    if (cents !== expense.amountCents) updateExpense(expense.id, { amountCents: cents });
  };

  return (
    <section className="pt-6">
      <h3 className="group-header">Admin</h3>

      <div className="pb-3">
        <Segmented
          options={STATUS}
          value={expense.status}
          onChange={(s) => {
            /* One-way state change: the moment a price is real it drops into
               the ledger and everyone's balance. No reconciliation.
               But never confirm a number nobody typed — that would bill the
               group $0.00 and quietly look like a real line. */
            const cents = Math.round(Number(amount || 0) * 100);
            if (s !== "tbd" && cents <= 0) { toast("Put a price on it first"); return; }
            setExpenseStatus(expense.id, s, s === "tbd" ? null : cents);
            if (s === "confirmed") toast("In the ledger");
          }}
        />
      </div>

      <div className="group">
        <FieldRow label={expense.status === "confirmed" ? "Total" : expense.status === "estimated" ? "Estimate" : "Price"}>
          <TextField type="number" inputMode="decimal" step="0.01" placeholder="0.00" value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onBlur={expense.status === "tbd" ? undefined : commitAmount} />
        </FieldRow>
        {expense.status === "tbd" ? (
          <Row><span className="t-meta">No price yet. Nobody&rsquo;s charged.</span></Row>
        ) : null}
        <ReceiptRow expense={expense} />
      </div>

      {derived ? (
        <p className="t-caption px-1 pt-3">
          Splits among whoever RSVP&rsquo;d in for {firstNight(payload!.trip)} — {participantsOf(expense, payload!.hotelRsvp, payload!.people).length} right
          now. Change it on Stays.
        </p>
      ) : (
        <ParticipantPicker
          ids={expense.participantIds}
          onChange={(ids) => updateExpense(expense.id, { participantIds: ids })}
        />
      )}

      <button
        type="button"
        className="btn btn-secondary btn-sm mt-4 w-full"
        style={{ color: "var(--unpaid)" }}
        onClick={() => { removeExpense(expense.id); onDone(); }}
      >
        Delete expense
      </button>
    </section>
  );
}

function ReceiptRow({ expense }: { expense: Expense }) {
  const { updateExpense } = useTrip();
  const toast = useToast();
  return (
    <label className="row row-tap">
      <span className="t-row">Receipt</span>
      <span className="ml-auto font-wide text-[12px] uppercase tracking-[0.08em] text-accent">
        {expense.receiptUrl ? "Replace" : "Upload"}
      </span>
      <input
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          /* MOCK: an object URL lives as long as the tab. The real path is
             Supabase Storage — this is the same one-field write. */
          updateExpense(expense.id, { receiptUrl: URL.createObjectURL(f) });
          toast("Receipt attached (this session only)");
        }}
      />
    </label>
  );
}

function ParticipantPicker({
  ids, onChange,
}: { ids: string[]; onChange: (ids: string[]) => void }) {
  const { payload } = useTrip();
  const people = payload!.people.slice().sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <section className="pt-4">
      <h3 className="group-header">Who&rsquo;s on it · {ids.length}</h3>
      <div className="group">
        {people.map((p) => {
          const on = ids.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              className="row row-tap"
              onClick={() => onChange(on ? ids.filter((x) => x !== p.id) : [...ids, p.id])}
            >
              <span className="t-row" style={{ color: on ? undefined : "var(--text-2)" }}>
                {p.name}
                {p.isGroom ? <span className="ml-1.5 text-[13px] text-text-2">groom</span> : null}
              </span>
              {on ? <IconCheck className="ml-auto text-accent" size={18} /> : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/**
 * One guy's lines. Everyone can open it read-only — public balances are the
 * collection mechanism, and per-line is just the same truth in more detail.
 * Unlocked, it's where the organizer marks lines paid.
 */
export function LogPaymentSheet({
  personId, onClose, onUnlock,
}: { personId: string | null; onClose: () => void; onUnlock: () => void }) {
  const { isAdmin } = useTrip();
  if (!personId) return null;
  return isAdmin
    ? <LogPaymentBody key={personId} personId={personId} onClose={onClose} />
    : <PersonLinesBody key={personId} personId={personId} onClose={onClose} onUnlock={onUnlock} />;
}

/** Every line with a real number on it, confirmed first. */
function linesOf(ledger: ReturnType<typeof ledgerFor>) {
  return [...ledger.lines, ...ledger.upcoming.filter((l) => l.cents > 0)];
}

function BalanceGroup({ ledger }: { ledger: ReturnType<typeof ledgerFor> }) {
  return (
    <div className="group">
      <Row>
        <span className="t-row">Owes</span>
        <span className="ml-auto t-row tnum">{formatMoney(ledger.owedCents)}</span>
      </Row>
      <Row>
        <span className="t-row">Paid</span>
        <span className="ml-auto t-row tnum">{formatMoney(ledger.paidCents)}</span>
      </Row>
      <Row className="row-total">
        <span className="t-row-strong">Balance</span>
        <span className="ml-auto t-row-strong tnum"
          style={{ color: ledger.balanceCents > 0 ? "var(--unpaid)" : "var(--paid)" }}>
          {formatMoney(ledger.balanceCents)}
        </span>
      </Row>
    </div>
  );
}

function PersonLinesBody({
  personId, onClose, onUnlock,
}: { personId: string; onClose: () => void; onUnlock: () => void }) {
  const { payload } = useTrip();
  const ledger = useMemo(() => ledgerFor(payload!, personId), [payload, personId]);
  const byLine = linesOf(ledger);

  return (
    <Sheet
      open
      onClose={onClose}
      title={ledger.person.name}
      footer={
        <button type="button" onClick={onUnlock} className="btn-tertiary w-full text-text-2">
          {payload!.people.find((p) => p.isPayer)?.name ?? "Organizer"}? Unlock
        </button>
      }
    >
      <BalanceGroup ledger={ledger} />
      {byLine.length > 0 ? (
        <section className="pt-4">
          <h3 className="group-header">By line</h3>
          <div className="group">
            {byLine.map((l) => {
              const owe = l.cents - l.paidCents;
              return (
                <Row key={l.expense.id}>
                  <span className="min-w-0 flex-1">
                    <span className="block t-row leading-snug">{l.expense.title}</span>
                    <span className="block t-meta tnum">
                      {formatMoney(l.cents)}
                      {l.expense.status !== "confirmed" ? " · estimate" : ""}
                    </span>
                  </span>
                  {owe <= 0 ? (
                    <span className="ml-3 flex items-center gap-1 font-wide text-[11px] font-bold uppercase tracking-[0.08em] text-paid">
                      <IconCheck size={14} /> Paid
                    </span>
                  ) : l.expense.status !== "confirmed" ? (
                    /* Nobody owes a guess. It shows here only so an early payment has a home. */
                    <span className="ml-3 font-wide text-[11px] font-bold uppercase tracking-[0.08em] text-text-2">
                      Estimate
                    </span>
                  ) : (
                    <span className="ml-3 font-wide text-[11px] font-bold uppercase tracking-[0.08em] tnum"
                      style={{ color: "var(--unpaid)" }}>
                      Owes {formatMoney(owe)}
                    </span>
                  )}
                </Row>
              );
            })}
          </div>
          {ledger.paidCents > 0 && byLine.every((l) => l.paidCents === 0) ? (
            <p className="t-caption px-1 pt-2">Paid as a lump sum — it counts against the balance above.</p>
          ) : null}
        </section>
      ) : null}
    </Sheet>
  );
}

function LogPaymentBody({
  personId, onClose,
}: { personId: string; onClose: () => void }) {
  const { payload, logPayment, removePayment } = useTrip();
  const ledger = useMemo(() => ledgerFor(payload!, personId), [payload, personId]);
  /* Empty means "what's left" — shown as the placeholder, and it tracks the
     balance live as lines get marked above. */
  const [amount, setAmount] = useState("");
  const left = Math.max(0, ledger.balanceCents);
  const lumpCents = amount ? Math.round(Number(amount) * 100) : left;
  const [method, setMethod] = useState<Payment["method"]>("venmo");
  /* Minted on mount, not on tap. A double tap over bar wifi upserts the same
     payment instead of recording that he paid twice. */
  const [paymentId] = useState(() => `p-${Date.now()}`);

  const theirs = payload!.payments.filter((p) => p.personId === personId);
  const titleOf = (id?: string) => payload!.expenses.find((e) => e.id === id)?.title;
  /* Estimates too — guys pay early for tickets, and a payment is a fact even
     when the price isn't final yet. */
  const byLine = linesOf(ledger);
  /* Un-marking a line drops every payment tagged to it. Lump sums aren't
     tagged, so they never get caught by this. */
  const unmark = (expenseId: string) =>
    theirs.filter((p) => p.expenseId === expenseId).forEach((p) => removePayment(p.id));

  const markPaid = (expenseId: string, cents: number) =>
    logPayment({
      /* One id per line per sheet: a double tap upserts the same row. */
      id: `${paymentId}-${expenseId}`,
      personId,
      expenseId,
      amountCents: cents,
      method,
      paidOn: new Date().toISOString().slice(0, 10),
    });

  return (
    <Sheet
      open
      onClose={onClose}
      title={`${ledger.person.name}`}
      footer={
        <Pill
          className="w-full"
          disabled={!(lumpCents > 0)}
          onClick={() => {
            logPayment({
              id: paymentId,
              personId,
              amountCents: lumpCents,
              method,
              paidOn: new Date().toISOString().slice(0, 10),
            });
            onClose();
          }}
        >
          Log lump sum
        </Pill>
      }
    >
      <BalanceGroup ledger={ledger} />

      <div className="group mt-4">
          <FieldRow label="How">
            <SelectField value={method} onChange={(e) => setMethod(e.target.value as Payment["method"])}>
              {["venmo", "cash", "zelle", "other"].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </SelectField>
          </FieldRow>
      </div>

      {byLine.length > 0 ? (
        <section className="pt-4">
          <h3 className="group-header">By line</h3>
          <div className="group">
            {byLine.map((l) => {
              const owe = l.cents - l.paidCents;
              return (
                <Row key={l.expense.id}>
                  <span className="min-w-0 flex-1">
                    <span className="block t-row leading-snug">{l.expense.title}</span>
                    <span className="block t-meta tnum">
                      {formatMoney(l.cents)}
                      {l.expense.status !== "confirmed" ? " · estimate" : ""}
                      {l.paidCents > 0 && owe > 0 ? ` · ${formatMoney(l.paidCents)} in` : ""}
                    </span>
                  </span>
                  {owe <= 0 ? (
                    <button type="button" onClick={() => unmark(l.expense.id)}
                      aria-label={`Un-mark ${l.expense.title}`}
                      className="-my-2 ml-3 flex items-center gap-1 py-2 font-wide text-[11px] font-bold uppercase tracking-[0.08em] text-paid">
                      <IconCheck size={14} /> Paid
                    </button>
                  ) : (
                    <Pill size="sm" variant="secondary" className="ml-3 shrink-0"
                      onClick={() => markPaid(l.expense.id, owe)}>
                      Mark paid
                    </Pill>
                  )}
                </Row>
              );
            })}
          </div>
          <p className="t-caption px-1 pt-2">
            Marks his share of that line paid. Tap ✓ Paid to undo it.
          </p>
        </section>
      ) : null}

      <section className="pt-4">
        <h3 className="group-header">Lump sum</h3>
        <div className="group">
          <FieldRow label="Amount">
            <TextField type="number" inputMode="decimal" step="0.01" value={amount}
              placeholder={(left / 100).toFixed(2)}
              onChange={(e) => setAmount(e.target.value)} />
          </FieldRow>
        </div>
      </section>

      {theirs.length > 0 ? (
        <section className="pt-4">
          <h3 className="group-header">Already logged</h3>
          <div className="group">
            {theirs.map((p) => (
              <Row key={p.id}>
                <span className="t-row tnum">{formatMoney(p.amountCents)}</span>
                <span className="ml-3 min-w-0 truncate t-meta">
                  {titleOf(p.expenseId) ?? "Lump sum"} · {p.method}
                </span>
                <button type="button" onClick={() => removePayment(p.id)}
                  className="ml-auto text-[15px]" style={{ color: "var(--unpaid)" }}>
                  Remove
                </button>
              </Row>
            ))}
          </div>
        </section>
      ) : null}
    </Sheet>
  );
}
