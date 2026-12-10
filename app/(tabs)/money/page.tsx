"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTrip } from "@/lib/store";
import {
  formatMoney, formatMoneyShort, ledgerFor, paidToward, participantsOf, sharesFor, tripTotals, venmoLink,
} from "@/lib/money";
import { LargeTitle } from "@/components/LargeTitle";
import { Pill, PillLink } from "@/components/Button";
import { Row, ValueRow } from "@/components/Group";
import { Sheet } from "@/components/Sheet";
import { Photo } from "@/components/Photo";
import { EmptyState } from "@/components/Mascot";
import { Chevron, IconCheck, IconPlus, IconReceipt } from "@/components/Icons";
import { Marquee } from "@/components/Marquee";
import { firstNight } from "@/lib/trip-time";
import { AdminBar, AdminUnlock, AddExpenseSheet, ExpenseAdmin, LogPaymentSheet, UnlockSheet } from "@/components/MoneyAdmin";

export default function MoneyPage() {
  const { payload, meId, isAdmin } = useTrip();
  const totals = useMemo(() => tripTotals(payload!), [payload]);
  const me = payload!.people.find((p) => p.id === meId) ?? null;
  const payer = payload!.people.find((p) => p.isPayer) ?? null;
  const ledger = meId ? ledgerFor(payload!, meId) : null;

  /* Hold the id, not the object — the sheet has to re-read after an admin
     edit or it shows a stale price. */
  const [detailId, setDetailId] = useState<string | null>(null);
  const [payFor, setPayFor] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  /* Where the unlock was headed: the add sheet, or a guy's lines. One sheet
     at a time, so his closes for the passcode and reopens after. */
  const [afterUnlock, setAfterUnlock] = useState<{ add: true } | { personId: string }>({ add: true });

  /* Everyone sees the real ledger. The organizer also sees what isn't priced yet,
     because this is the only place he can go and price it. */
  const listed = payload!.expenses.filter(
    (e) => e.status === "confirmed" || isAdmin,
  );
  /* Everyone sees every unpriced expense, in it or not, so opting back in
     is always one tap away. */
  const upcoming = payload!.expenses.filter((e) => e.status !== "confirmed");

  return (
    <>
      <LargeTitle title="Money" />

      <div className="gutter pt-1">
        {/* ── the number: the whole tab, then your piece of it ── */}
        <section className="text-center">
          <p className="t-eyebrow">Trip total</p>
          <p className="pt-2"><Marquee size={52}>{formatMoney(totals.frontedCents)}</Marquee></p>
          {me?.isPayer ? (
            <>
              <p className="t-meta pt-3">
                You&rsquo;re fronting it.{" "}
                <span className="tnum text-text">{formatMoney(totals.outstandingCents)}</span> still out there.
              </p>
              {/* The organizer's phone: the button is right here. Unlocks, then opens
                  the add sheet in one motion. Once unlocked, AdminBar has it. */}
              {!isAdmin ? (
                <div className="pt-4">
                  <Pill className="w-full" onClick={() => { setAfterUnlock({ add: true }); setUnlockOpen(true); }}>
                    <IconPlus size={16} /> Add expense
                  </Pill>
                </div>
              ) : null}
            </>
          ) : ledger ? (
            <>
              <p className="pt-3 font-wide text-[15px]">
                Your share{" "}
                <span className="tnum font-bold text-accent">{formatMoney(ledger.owedCents)}</span>
              </p>
              {ledger.balanceCents > 0 ? (
                <div className="pt-4">
                  <PillLink
                    className="w-full"
                    href={venmoLink(
                      payload!.trip.venmoHandle,
                      ledger.balanceCents,
                      `${payload!.trip.name} — ${me?.name ?? ""}`.trim(),
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Pay {payer?.name ?? "up"} on Venmo
                  </PillLink>
                  {ledger.paidCents > 0 ? (
                    <p className="t-caption pt-2">
                      {formatMoney(ledger.paidCents)} in · {formatMoney(ledger.balanceCents)} left.
                    </p>
                  ) : null}
                </div>
              ) : ledger.owedCents > 0 ? (
                <p className="t-meta pt-2 flex items-center justify-center gap-1.5">
                  <IconCheck size={16} className="text-paid" /> Paid up. Thanks.
                </p>
              ) : null}
            </>
          ) : null}
        </section>

        {isAdmin ? <AdminBar onAdd={() => setAddOpen(true)} /> : null}

        {/* ── your share ─────────────────────────────────────── */}
        {ledger ? (
          <section className="pt-8">
            <h2 className="group-header">Your share</h2>
            <div className="group">
              {ledger.lines.length === 0 ? (
                <Row><span className="t-row text-text-2">Nothing on you yet.</span></Row>
              ) : (
                <>
                  {ledger.lines.map((l) => (
                    <ValueRow
                      key={l.expense.id}
                      label={l.expense.title}
                      value={
                        <span className="inline-flex items-center gap-2">
                          {l.paidCents >= l.cents ? <PaidTag /> : null}
                          {formatMoney(l.cents)}
                        </span>
                      }
                    />
                  ))}
                  <Row className="row-total">
                    <span className="t-row-strong">Total</span>
                    <span className="ml-auto t-row-strong tnum">{formatMoney(ledger.owedCents)}</span>
                  </Row>
                </>
              )}
            </div>
          </section>
        ) : null}

        {/* ── coming up: every unpriced group expense, yours or not.
               Tap one to opt out or back in. ─────────────────────── */}
        {upcoming.length > 0 ? (
          <section className="pt-8">
            <h2 className="group-header">Coming up</h2>
            <p className="t-caption px-1 pb-2">
              {payer?.name ?? "The organizer"} will cover the big group expenses so we can
              settle up at the end. You can opt out too.
            </p>
            <div className="group">
              {upcoming.map((e) => {
                const ids = participantsOf(e, payload!.hotelRsvp, payload!.people);
                const inIt = !!meId && ids.includes(meId);
                const share = inIt && meId && e.status === "estimated"
                  ? sharesFor(e, payload!.people, payload!.hotelRsvp).get(meId) ?? 0
                  : null;
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setDetailId(e.id)}
                    className="row row-tap"
                  >
                    <span className="t-row" style={{ color: inIt ? undefined : "var(--text-2)" }}>
                      {e.title}
                    </span>
                    <span className="ml-auto flex items-center gap-3">
                      {!inIt ? (
                        <span className="font-wide text-[10px] font-bold uppercase tracking-[0.08em] text-text-2">
                          Out
                        </span>
                      ) : null}
                      {share != null && meId && share > 0
                        && paidToward(payload!.payments, meId, e.id) >= share ? <PaidTag /> : null}
                      <span className="t-row tnum text-text-2">
                        {e.status === "tbd" ? "TBD" : share != null ? `~${formatMoneyShort(share)}` : "—"}
                      </span>
                    </span>
                    <Chevron className="chevron ml-1" />
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* ── everyone ───────────────────────────────────────── */}
        <section className="pt-8">
          <h2 className="group-header">Everyone</h2>
          <div className="group">
            {totals.ledgers
              .filter((l) => !l.person.isPayer)
              /* Unpaid sorted to the top is the design. Public balances are
                 the collection mechanism. */
              .sort((a, b) => b.balanceCents - a.balanceCents)
              .map((l) => (
                <button
                  key={l.person.id}
                  type="button"
                  onClick={() => setPayFor(l.person.id)}
                  className="row row-tap"
                >
                  <span className="t-row">{l.person.name}</span>
                  <span className="ml-auto flex items-center gap-3">
                    {/* What's left, not the share — a guy who paid $150 of
                        $190.36 should read $40.36. His sheet has the full split. */}
                    <span className="t-row tnum text-text-2">{formatMoney(Math.max(0, l.balanceCents))}</span>
                    <span
                      className="w-[70px] text-right font-wide text-[10px] font-bold uppercase tracking-[0.08em]"
                      style={{
                        color:
                          l.status === "paid" ? "var(--paid)"
                          : l.status === "partial" ? "var(--accent)"
                          : "var(--unpaid)",
                      }}
                    >
                      {l.status === "paid" ? "Paid" : l.status === "partial" ? "Partial" : "Unpaid"}
                    </span>
                  </span>
                  <Chevron className="chevron ml-1" />
                </button>
              ))}

            <Row className="row-total">
              <span className="t-row">Fronted</span>
              <span className="ml-auto t-row tnum">{formatMoney(totals.frontedCents)}</span>
            </Row>
            <ValueRow label="Collected" value={formatMoney(totals.collectedCents)} />
            <Row>
              <span className="flex-1">
                <span className="block h-[6px] w-full overflow-hidden rounded-full bg-[rgba(245,233,208,0.12)]">
                  <span
                    className="block h-full rounded-full bg-accent transition-[width] duration-500"
                    style={{ width: `${Math.round(totals.progress * 100)}%` }}
                  />
                </span>
              </span>
              <span className="ml-3 w-10 text-right text-[15px] tnum text-text-2">
                {Math.round(totals.progress * 100)}%
              </span>
            </Row>
          </div>
        </section>

        {/* ── all expenses ───────────────────────────────────── */}
        <section className="pt-8">
          <h2 className="group-header">All expenses</h2>
          {listed.length === 0 ? (
            <EmptyState>No expenses yet. Enjoy it while it lasts.</EmptyState>
          ) : (
            <div className="group">
              {listed.map((e) => {
                const heads = participantsOf(e, payload!.hotelRsvp, payload!.people).length;
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setDetailId(e.id)}
                    className="row row-tap items-start"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-wide text-[15px] leading-snug">
                        {e.title}
                        {e.status !== "confirmed" ? (
                          <span className="ml-2 text-[10px] font-bold uppercase tracking-[0.1em] text-text-2">
                            {e.status === "tbd" ? "TBD" : "Estimate"}
                          </span>
                        ) : null}
                      </span>
                      <span className="block t-meta tnum">
                        {e.amountCents == null ? "No price yet" : formatMoney(e.amountCents)}
                        {" · "}
                        {heads} of {payload!.people.length}
                      </span>
                    </span>
                    {e.receiptUrl ? <IconReceipt className="mt-1 text-text-3" size={16} /> : null}
                    <Chevron className="chevron mt-1.5" />
                  </button>
                );
              })}
            </div>
          )}
        </section>
        {!isAdmin ? <AdminUnlock /> : null}
      </div>

      <UnlockSheet
        open={unlockOpen}
        onClose={() => setUnlockOpen(false)}
        onUnlocked={() => ("add" in afterUnlock ? setAddOpen(true) : setPayFor(afterUnlock.personId))}
      />

      <ExpenseSheet expenseId={detailId} onClose={() => setDetailId(null)} />
      <LogPaymentSheet
        personId={payFor}
        onClose={() => setPayFor(null)}
        onUnlock={() => {
          if (payFor) setAfterUnlock({ personId: payFor });
          setPayFor(null);
          setUnlockOpen(true);
        }}
      />
      <AddExpenseSheet key={addOpen ? "add-open" : "add-closed"} open={addOpen} onClose={() => setAddOpen(false)} />
    </>
  );
}

/** Tap an expense: who's on it, each person's share, and the receipt. */
function ExpenseSheet({ expenseId, onClose }: { expenseId: string | null; onClose: () => void }) {
  const { payload, isAdmin, meId, setExpenseMember } = useTrip();
  const [lightbox, setLightbox] = useState(false);
  const expense = payload!.expenses.find((e) => e.id === expenseId);
  if (!expense) return null;

  const me = payload!.people.find((p) => p.id === meId) ?? null;
  const derived = expense.participantsFrom === "hotelRsvp";

  const shares = sharesFor(expense, payload!.people, payload!.hotelRsvp);
  const ids = participantsOf(expense, payload!.hotelRsvp, payload!.people);
  const members = payload!.people
    .filter((p) => ids.includes(p.id))
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const place = expense.placeId ? payload!.places.find((p) => p.id === expense.placeId) : undefined;

  return (
    <>
      <Sheet open={!!expenseId} onClose={onClose} title={expense.title}>
        <p className="t-balance tnum pb-1" style={{ fontSize: 34 }}>
          {expense.amountCents == null ? "TBD" : formatMoney(expense.amountCents)}
        </p>
        <p className="t-meta pb-4">
          {expense.category} · {new Date(expense.occurredOn + "T12:00").toLocaleDateString("en-US", {
            month: "short", day: "numeric",
          })}
          {expense.participantsFrom === "hotelRsvp" ? " · splits by RSVP" : ""}
        </p>

        {expense.notes ? <p className="t-meta pb-4">{expense.notes}</p> : null}

        {expense.receiptUrl ? (
          <button type="button" onClick={() => setLightbox(true)} className="press-card block w-full pb-4">
            <Photo src={expense.receiptUrl} alt={`Receipt for ${expense.title}`} kind="hero" />
            <p className="t-caption pt-1.5">Tap the receipt to enlarge</p>
          </button>
        ) : null}

        <section>
          <h3 className="group-header">
            Split {members.length} {members.length === 1 ? "way" : "ways"}
          </h3>
          <div className="group">
            {members.map((p) => {
              const share = shares.get(p.id) ?? 0;
              const paid = !p.isPayer && expense.amountCents != null
                && paidToward(payload!.payments, p.id, expense.id) >= share;
              return (
                <ValueRow
                  key={p.id}
                  label={p.name}
                  value={
                    expense.amountCents == null ? "TBD" : (
                      <span className="inline-flex items-center gap-2">
                        {paid ? <PaidTag /> : null}
                        {formatMoney(share)}
                      </span>
                    )
                  }
                  valueClass={expense.amountCents == null ? "text-text-2" : ""}
                />
              );
            })}
          </div>
          {/* The groom is never "out" of anything — he's covered. */}
          {payload!.people.some((p) => !ids.includes(p.id) && !p.isGroom) ? (
            <p className="t-caption px-1 pt-2">
              Out:{" "}
              {payload!.people
                .filter((p) => !ids.includes(p.id) && !p.isGroom)
                .map((p) => p.name)
                .join(", ")}
            </p>
          ) : null}
          {payload!.people.filter((p) => p.isGroom).map((p) => (
            <p key={p.id} className="t-caption px-1 pt-2">{p.name}&rsquo;s covered.</p>
          ))}
        </section>

        {/* Self-serve. The organizer fronts it; you decide if you're in. */}
        {me && !me.isPayer ? (
          derived ? (
            <p className="t-caption px-1 pt-4">In or out follows your {firstNight(payload!.trip)} RSVP on Stays.</p>
          ) : ids.includes(me.id) ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm mt-4 w-full"
              style={{ color: "var(--unpaid)", boxShadow: "inset 0 0 0 1.5px var(--unpaid)" }}
              onClick={() => setExpenseMember(expense.id, me.id, false)}
            >
              Opt out of this one
            </button>
          ) : (
            <div className="pt-4">
              <p className="t-caption px-1 pb-2 text-center">You&rsquo;re out of this one.</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm w-full"
                onClick={() => setExpenseMember(expense.id, me.id, true)}
              >
                Count me in
              </button>
            </div>
          )
        ) : null}

        {place ? (
          <p className="t-meta pt-4">{place.name} · {place.address}</p>
        ) : null}

        {isAdmin ? <ExpenseAdmin key={expense.id} expense={expense} onDone={onClose} /> : null}
      </Sheet>

      {lightbox && expense.receiptUrl ? createPortal(
        <button
          type="button"
          onClick={() => setLightbox(false)}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4 anim-scrim"
          aria-label="Close receipt"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={expense.receiptUrl} alt={`Receipt for ${expense.title}`}
            className="max-h-full max-w-full rounded-[12px] object-contain" />
        </button>,
        document.body,
      ) : null}
    </>
  );
}

/** Concho turquoise, same face as the Everyone column. */
function PaidTag() {
  return (
    <span className="font-wide text-[10px] font-bold uppercase tracking-[0.08em] text-paid">Paid</span>
  );
}
