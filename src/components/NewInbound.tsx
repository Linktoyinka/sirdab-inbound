'use client';

import { useRef, useState } from 'react';
import { SKUS, SUPPLIERS, WAREHOUSES, sku, warehouse } from '@/domain/catalog';
import { isClosed } from '@/domain/dates';
import {
  draftTemp,
  earliestDate,
  emptyDraft,
  fromDraft,
  newId,
  pallets,
  slotsFor,
  validate,
  type Draft,
  type Problem,
} from '@/domain/inbound';
import type { Inbound, Transport } from '@/domain/types';
import { useI18n } from '@/i18n/I18n';
import { Icon } from './Icon';
import s from './NewInbound.module.css';

export function NewInbound({
  today,
  inbounds,
  onCancel,
  onCreate,
}: {
  today: string;
  inbounds: Inbound[];
  onCancel: () => void;
  onCreate: (inb: Inbound, message: string) => void;
}) {
  const { t, pick, num, day, digits, lang } = useI18n();
  const [d, setD] = useState<Draft>(emptyDraft);
  const [tried, setTried] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const problems = validate(d, today, inbounds);
  // Conflicts between choices show at once; missing fields wait for the first submit.
  const LIVE = ['mixedTemps', 'warehouseTemp', 'duplicate', 'slotFull'];
  const shown = tried ? problems : problems.filter((p) => LIVE.includes(p.code));
  const errorsFor = (field: Problem['field']) => shown.filter((p) => p.field === field);
  const invalid = (field: Problem['field']) => errorsFor(field).length > 0 || undefined;

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const setLine = (i: number, patch: Partial<Draft['lines'][number]>) =>
    setD((x) => ({ ...x, lines: x.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));

  const temp = draftTemp(d);
  const filled = d.lines.filter((l) => l.skuId && /^\d+$/.test(l.qty) && Number(l.qty) > 0);
  const totalUnits = filled.reduce((n, l) => n + Number(l.qty), 0);
  const totalPallets = pallets(filled.map((l) => ({ skuId: l.skuId, expected: Number(l.qty) })));
  const slots = d.warehouseId && d.date ? slotsFor(inbounds, d.warehouseId, d.date) : null;

  const submit = () => {
    setTried(true);
    if (problems.length > 0) {
      // Move focus to the first field that needs fixing.
      requestAnimationFrame(() => {
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      });
      return;
    }
    const inb = fromDraft(d, newId(), new Date().toISOString());
    onCreate(inb, t.form.booked(inb.id, `${day(inb.arrival.date)}, ${digits(inb.arrival.slot)}`));
  };

  const ErrorText = ({ field }: { field: Problem['field'] }) => {
    const errs = errorsFor(field);
    if (errs.length === 0) return null;
    return (
      <span id={`${field}-error`} className={s.error}>
        {errs.map((e) => t.errors[e.code]).join(' ')}
      </span>
    );
  };
  const describedBy = (field: Problem['field']) => (invalid(field) ? `${field}-error` : undefined);

  return (
    <div className={s.wrap}>
      <button type="button" className={s.back} onClick={onCancel}>
        <Icon name="back" size={16} className="flip" />
        {t.detail.back}
      </button>
      <header>
        <h1 tabIndex={-1}>{t.form.title}</h1>
        <p className={s.sub}>{t.form.sub}</p>
      </header>

      <form
        ref={formRef}
        className={s.grid}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className={s.sections}>
          {tried && problems.length > 0 && (
            <p className={s.summaryError} role="alert">
              <Icon name="alert" size={16} />
              {t.form.fix}
            </p>
          )}

          <fieldset className={`card ${s.section}`}>
            <legend>{t.form.where}</legend>
            <div className={s.row}>
              <label className={s.field}>
                <span>{t.form.warehouse}</span>
                <select
                  value={d.warehouseId}
                  onChange={(e) => set('warehouseId', e.target.value)}
                  aria-invalid={invalid('warehouse')}
                  aria-describedby={describedBy('warehouse')}
                >
                  <option value="">{t.form.choose}</option>
                  {WAREHOUSES.map((w) => (
                    <option key={w.id} value={w.id}>
                      {pick(w.name)}
                    </option>
                  ))}
                </select>
                {d.warehouseId && (
                  <span className={s.hint}>
                    {t.form.stores}:{' '}
                    {warehouse(d.warehouseId)
                      .temps.map((x) => t.temp[x])
                      .join(lang === 'ar' ? '، ' : ', ')}
                  </span>
                )}
                <ErrorText field="warehouse" />
              </label>
              <label className={s.field}>
                <span>{t.form.supplier}</span>
                <select
                  value={d.supplierId}
                  onChange={(e) => set('supplierId', e.target.value)}
                  aria-invalid={invalid('supplier')}
                  aria-describedby={describedBy('supplier')}
                >
                  <option value="">{t.form.choose}</option>
                  {SUPPLIERS.map((x) => (
                    <option key={x.id} value={x.id}>
                      {pick(x.name)}
                    </option>
                  ))}
                </select>
                <ErrorText field="supplier" />
              </label>
            </div>
            <label className={s.field}>
              <span>{t.form.ref}</span>
              <input
                value={d.ref}
                onChange={(e) => set('ref', e.target.value)}
                placeholder={t.form.refHint}
                maxLength={40}
                dir="ltr"
              />
            </label>
          </fieldset>

          <fieldset className={`card ${s.section}`}>
            <legend>{t.form.what}</legend>
            <ul className={s.lines}>
              {d.lines.map((l, i) => {
                const field = `line-${i}` as const;
                return (
                  <li key={i} className={s.line}>
                    <label className={s.field}>
                      <span className={i > 0 ? 'sr-only' : undefined}>{t.form.sku}</span>
                      <select
                        value={l.skuId}
                        onChange={(e) => setLine(i, { skuId: e.target.value })}
                        aria-invalid={errorsFor(field).some((p) => p.code !== 'qty') || undefined}
                        aria-describedby={describedBy(field)}
                      >
                        <option value="">{t.form.choose}</option>
                        {SKUS.map((x) => (
                          <option key={x.id} value={x.id}>
                            {pick(x.name)} ({t.temp[x.temp]})
                          </option>
                        ))}
                      </select>
                      {l.skuId && (
                        <span className={s.hint}>
                          <span className="mono">{sku(l.skuId).code}</span> ·{' '}
                          {t.form.perPallet(num(sku(l.skuId).unitsPerPallet))}
                        </span>
                      )}
                    </label>
                    <label className={`${s.field} ${s.qty}`}>
                      <span className={i > 0 ? 'sr-only' : undefined}>{t.form.qty}</span>
                      <input
                        inputMode="numeric"
                        value={l.qty}
                        onChange={(e) => setLine(i, { qty: e.target.value })}
                        aria-invalid={errorsFor(field).some((p) => p.code === 'qty') || undefined}
                        aria-describedby={describedBy(field)}
                        dir="ltr"
                      />
                    </label>
                    <button
                      type="button"
                      className={s.remove}
                      aria-label={t.form.removeLine(i + 1)}
                      disabled={d.lines.length === 1}
                      onClick={() =>
                        setD((x) => ({ ...x, lines: x.lines.filter((_, j) => j !== i) }))
                      }
                    >
                      <Icon name="trash" size={16} />
                    </button>
                    <div className={s.lineError}>
                      <ErrorText field={field} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              className={`btn ${s.add}`}
              onClick={() => setD((x) => ({ ...x, lines: [...x.lines, { skuId: '', qty: '' }] }))}
            >
              <Icon name="plus" size={16} />
              {t.form.addLine}
            </button>
            <ErrorText field="lines" />
          </fieldset>

          <fieldset className={`card ${s.section}`}>
            <legend>{t.form.when}</legend>
            <div className={s.row}>
              <label className={s.field}>
                <span>{t.form.date}</span>
                <input
                  type="date"
                  value={d.date}
                  min={earliestDate(today)}
                  onChange={(e) => setD((x) => ({ ...x, date: e.target.value, slot: '' }))}
                  aria-invalid={invalid('date')}
                  aria-describedby={describedBy('date')}
                />
                <ErrorText field="date" />
              </label>
              <fieldset className={s.radioRow}>
                <legend>{t.form.transport}</legend>
                {(['sirdab', 'own'] as Transport[]).map((x) => (
                  <label key={x} className={s.radio}>
                    <input
                      type="radio"
                      name="transport"
                      checked={d.transport === x}
                      onChange={() => set('transport', x)}
                    />
                    {t.transport[x]}
                  </label>
                ))}
              </fieldset>
            </div>

            <fieldset
              className={s.slots}
              aria-describedby={describedBy('slot')}
              data-invalid={invalid('slot') ? '' : undefined}
            >
              <legend>{t.form.slot}</legend>
              {!slots ? (
                <p className={s.hint}>{t.form.pickDate}</p>
              ) : isClosed(d.date) ? (
                <p className={s.hint}>{t.form.closed}</p>
              ) : (
                <div className={s.slotGrid}>
                  {slots.map(({ slot, left }) => (
                    <label key={slot} className={s.slot} data-full={left <= 0 ? '' : undefined}>
                      <input
                        type="radio"
                        name="slot"
                        value={slot}
                        checked={d.slot === slot}
                        disabled={left <= 0}
                        onChange={() => set('slot', slot)}
                      />
                      <span className={s.slotTime}>{digits(slot)}</span>
                      <span className={s.slotLeft}>
                        {left <= 0 ? t.form.slotFull : t.form.slotLeft(num(left))}
                      </span>
                    </label>
                  ))}
                </div>
              )}
              <ErrorText field="slot" />
            </fieldset>
          </fieldset>
        </div>

        <aside className={`card ${s.summary}`} aria-labelledby="summary-title">
          <h2 id="summary-title">{t.form.summary}</h2>
          <dl>
            <div>
              <dt>{t.form.warehouse}</dt>
              <dd>{d.warehouseId ? pick(warehouse(d.warehouseId).name) : '–'}</dd>
            </div>
            <div>
              <dt>{t.form.storage}</dt>
              <dd>
                {temp && temp !== 'mixed' ? (
                  <>
                    <Icon name="thermo" size={14} /> {t.temp[temp]}{' '}
                    <span className={s.muted}>{t.tempRange[temp]}</span>
                  </>
                ) : (
                  '–'
                )}
              </dd>
            </div>
            <div>
              <dt>{t.form.skus}</dt>
              <dd>{num(filled.length)}</dd>
            </div>
            <div>
              <dt>{t.form.units}</dt>
              <dd>{num(totalUnits)}</dd>
            </div>
            <div>
              <dt>{t.form.pallets}</dt>
              <dd>{num(totalPallets)}</dd>
            </div>
            <div>
              <dt>{t.detail.arrival}</dt>
              <dd>{d.date && d.slot ? `${day(d.date)}, ${digits(d.slot)}` : '–'}</dd>
            </div>
          </dl>
          <div className={s.submit}>
            <button type="submit" className="btn btn-primary">
              {t.form.submit}
            </button>
            <button type="button" className="btn" onClick={onCancel}>
              {t.form.cancel}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
