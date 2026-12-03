'use client';

import { useEffect, useRef, useState, type Dispatch } from 'react';
import { sku, supplier, warehouse } from '@/domain/catalog';
import {
  canAdvance,
  difference,
  isCounted,
  lineHasIssue,
  pallets,
  STEPS,
  stepIndex,
  summarise,
  type Action,
} from '@/domain/inbound';
import type { Inbound } from '@/domain/types';
import { useI18n } from '@/i18n/I18n';
import { Icon } from './Icon';
import s from './Detail.module.css';

export function Detail({
  inbound: inb,
  dispatch,
  notify,
  onBack,
}: {
  inbound: Inbound;
  dispatch: Dispatch<Action>;
  notify: (msg: string) => void;
  onBack: () => void;
}) {
  const { t, pick, num, time, when } = useI18n();
  const [disputing, setDisputing] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const sum = summarise(inb.lines);
  const counted = inb.lines.some(isCounted);
  const current = stepIndex(inb.status);
  const now = () => new Date().toISOString();

  useEffect(() => {
    if (disputing) reasonRef.current?.focus();
  }, [disputing]);

  // A new status closes any open form from the previous one.
  useEffect(() => {
    setDisputing(false);
    setConfirmCancel(false);
  }, [inb.status]);

  const sendDispute = () => {
    if (!reason.trim()) {
      setReasonError(true);
      reasonRef.current?.focus();
      return;
    }
    dispatch({ type: 'dispute', id: inb.id, at: now(), note: reason });
    setReason('');
    setReasonError(false);
    notify(t.review.disputed);
  };

  return (
    <div className={s.wrap}>
      <button type="button" className={s.back} onClick={onBack}>
        <Icon name="back" size={16} className="flip" />
        {t.detail.back}
      </button>

      <header className={s.head}>
        <div className={s.title}>
          <h1 tabIndex={-1} className="mono">
            {inb.id}
          </h1>
          <span className="badge" data-status={inb.status}>
            {t.status[inb.status]}
          </span>
        </div>
        <p className={s.lead}>
          {pick(supplier(inb.supplierId).name)}
          <span aria-hidden="true"> · </span>
          {pick(warehouse(inb.warehouseId).name)}
          <span aria-hidden="true"> · </span>
          {when(inb.arrival.date, inb.arrival.slot)}
        </p>
      </header>

      {inb.status !== 'cancelled' && (
        <ol className={`card ${s.steps}`} aria-label={t.detail.steps}>
          {STEPS.map((st, i) => {
            const state = i < current ? 'done' : i === current ? 'now' : 'next';
            return (
              <li key={st} data-state={state} aria-current={state === 'now' ? 'step' : undefined}>
                <span className={s.dot} aria-hidden="true">
                  {state === 'done' ? <Icon name="check" size={13} /> : num(i + 1)}
                </span>
                <span className={s.stepLabel}>
                  {state === 'now' ? t.status[inb.status] : t.status[st]}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <div className={s.grid}>
        <div className={s.mainCol}>
          {inb.status === 'needs_review' && (
            <section className={`card ${s.review}`} aria-labelledby="review-title">
              <div className={s.reviewHead}>
                <span className={s.reviewIcon} aria-hidden="true">
                  <Icon name="alert" />
                </span>
                <div>
                  <h2 id="review-title">{t.review.title}</h2>
                  <p className={s.muted}>{t.review.body}</p>
                </div>
              </div>
              <ul className={s.facts}>
                {sum.short > 0 && <li data-tone="red">{t.review.short(num(sum.short))}</li>}
                {sum.damaged > 0 && <li data-tone="red">{t.review.damaged(num(sum.damaged))}</li>}
                {sum.over > 0 && <li data-tone="amber">{t.review.over(num(sum.over))}</li>}
                <li>{t.review.sellable(num(sum.sellable))}</li>
              </ul>

              {!disputing ? (
                <div className={s.actions}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      dispatch({ type: 'accept', id: inb.id, at: now() });
                      notify(t.review.accepted);
                    }}
                  >
                    <Icon name="check" size={16} />
                    {t.review.accept}
                  </button>
                  <button type="button" className="btn" onClick={() => setDisputing(true)}>
                    {t.review.dispute}
                  </button>
                </div>
              ) : (
                <form
                  className={s.dispute}
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendDispute();
                  }}
                  noValidate
                >
                  <label htmlFor="reason">{t.review.reason}</label>
                  <textarea
                    id="reason"
                    ref={reasonRef}
                    rows={3}
                    value={reason}
                    placeholder={t.review.reasonHint}
                    aria-invalid={reasonError || undefined}
                    aria-describedby={reasonError ? 'reason-error' : undefined}
                    onChange={(e) => {
                      setReason(e.target.value);
                      if (e.target.value.trim()) setReasonError(false);
                    }}
                  />
                  {reasonError && (
                    <p id="reason-error" className={s.error}>
                      {t.review.reasonNeeded}
                    </p>
                  )}
                  <div className={s.actions}>
                    <button type="submit" className="btn btn-primary">
                      {t.review.send}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setDisputing(false);
                        setReasonError(false);
                      }}
                    >
                      {t.review.cancel}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {inb.status === 'recount' && (
            <p className={`card ${s.note}`} role="status">
              <Icon name="clock" />
              {t.detail.recountNote}
            </p>
          )}

          {(inb.status === 'received' || inb.status === 'put_away') && (
            <p className={`card ${s.note}`} data-tone="green">
              <Icon name="check" />
              {t.detail.stockLive(num(sum.sellable))}
            </p>
          )}

          <section className="card" aria-labelledby="lines-title">
            <h2 id="lines-title" className={s.cardTitle}>
              {t.detail.lines}
            </h2>
            <div className={s.tableWrap}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th scope="col">{t.detail.sku}</th>
                    <th scope="col">{t.detail.expected}</th>
                    <th scope="col">{t.detail.received}</th>
                    <th scope="col">{t.detail.damaged}</th>
                    <th scope="col">{t.detail.difference}</th>
                  </tr>
                </thead>
                <tbody>
                  {inb.lines.map((l) => {
                    const item = sku(l.skuId);
                    const diff = difference(l);
                    return (
                      <tr key={l.skuId} data-issue={lineHasIssue(l) ? '' : undefined}>
                        <th scope="row">
                          {pick(item.name)}
                          <span className={`${s.code} mono`}>{item.code}</span>
                        </th>
                        <td data-label={t.detail.expected}>{num(l.expected)}</td>
                        <td data-label={t.detail.received}>
                          {isCounted(l) ? num(l.received ?? 0) : '–'}
                        </td>
                        <td
                          data-label={t.detail.damaged}
                          data-tone={(l.damaged ?? 0) > 0 ? 'red' : undefined}
                        >
                          {isCounted(l) ? num(l.damaged ?? 0) : '–'}
                        </td>
                        <td
                          data-label={t.detail.difference}
                          data-tone={diff < 0 ? 'red' : diff > 0 ? 'amber' : undefined}
                        >
                          {isCounted(l) ? (diff > 0 ? '+' : '') + num(diff) : '–'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">{t.detail.total}</th>
                    <td data-label={t.detail.expected}>{num(sum.expected)}</td>
                    <td data-label={t.detail.received}>{counted ? num(sum.received) : '–'}</td>
                    <td data-label={t.detail.damaged}>{counted ? num(sum.damaged) : '–'}</td>
                    <td data-label={t.detail.difference}>
                      {counted
                        ? (sum.over - sum.short > 0 ? '+' : '') + num(sum.over - sum.short)
                        : '–'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {!counted && <p className={s.tableNote}>{t.detail.notCounted}</p>}
          </section>
        </div>

        <aside className={s.side}>
          <section className="card" aria-labelledby="facts-title">
            <h2 id="facts-title" className="sr-only">
              {t.detail.warehouse}
            </h2>
            <dl className={s.dl}>
              <div>
                <dt>{t.detail.warehouse}</dt>
                <dd>{pick(warehouse(inb.warehouseId).name)}</dd>
              </div>
              <div>
                <dt>{t.detail.storage}</dt>
                <dd>
                  {t.temp[inb.temp]} <span className={s.muted}>{t.tempRange[inb.temp]}</span>
                </dd>
              </div>
              <div>
                <dt>{t.detail.arrival}</dt>
                <dd>{when(inb.arrival.date, inb.arrival.slot)}</dd>
              </div>
              <div>
                <dt>{t.detail.load}</dt>
                <dd>{t.list.pallets(num(pallets(inb.lines)))}</dd>
              </div>
              <div>
                <dt>{t.detail.transport}</dt>
                <dd>{t.transport[inb.transport]}</dd>
              </div>
              <div>
                <dt>{t.detail.supplier}</dt>
                <dd>{pick(supplier(inb.supplierId).name)}</dd>
              </div>
              <div>
                <dt>{t.detail.ref}</dt>
                <dd className={inb.ref ? 'mono' : s.muted}>{inb.ref || t.detail.noRef}</dd>
              </div>
            </dl>
            {inb.status === 'scheduled' &&
              (confirmCancel ? (
                <div className={s.cancelBox}>
                  <p>{t.detail.cancelConfirm}</p>
                  <div className={s.actions}>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => {
                        dispatch({ type: 'cancel', id: inb.id, at: now() });
                      }}
                    >
                      {t.detail.cancelYes}
                    </button>
                    <button type="button" className="btn" onClick={() => setConfirmCancel(false)}>
                      {t.detail.cancelKeep}
                    </button>
                  </div>
                </div>
              ) : (
                <div className={s.cancelBox}>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setConfirmCancel(true)}
                  >
                    {t.detail.cancel}
                  </button>
                </div>
              ))}
          </section>

          <section className="card" aria-labelledby="timeline-title">
            <h2 id="timeline-title" className={s.cardTitle}>
              {t.detail.timeline}
            </h2>
            <ol className={s.timeline}>
              {[...inb.events].reverse().map((e, i) => (
                <li key={`${e.at}-${e.kind}-${i}`} data-by={e.by}>
                  <div className={s.evHead}>
                    <span className={s.evTitle}>{t.events[e.kind]}</span>
                    <span className={s.evBy}>
                      {e.by === 'you' ? t.detail.you : t.detail.sirdab}
                    </span>
                  </div>
                  <time dateTime={e.at} className={s.evTime}>
                    {time(e.at)}
                  </time>
                  {e.note && <p className={s.evNote}>{pick(e.note)}</p>}
                </li>
              ))}
            </ol>
          </section>

          {canAdvance(inb.status) && (
            <section className={s.demo} aria-labelledby="demo-title">
              <h2 id="demo-title">{t.demo.label}</h2>
              <p>{t.demo.hint}</p>
              <button
                type="button"
                className="btn"
                onClick={() => dispatch({ type: 'advance', id: inb.id, at: now() })}
              >
                {t.demo.next}
              </button>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
