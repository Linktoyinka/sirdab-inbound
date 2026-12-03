'use client';

import { supplier, warehouse } from '@/domain/catalog';
import { matches, pallets, units, type Filter } from '@/domain/inbound';
import type { Inbound } from '@/domain/types';
import { useI18n } from '@/i18n/I18n';
import { Icon } from './Icon';
import s from './InboundList.module.css';

const FILTERS: Filter[] = ['all', 'review', 'upcoming', 'warehouse', 'done'];

/** Waiting on the merchant first, then the soonest arrivals. */
function order(a: Inbound, b: Inbound) {
  const rank = (i: Inbound) => (i.status === 'needs_review' ? 0 : 1);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  const ka = `${a.arrival.date} ${a.arrival.slot}`;
  const kb = `${b.arrival.date} ${b.arrival.slot}`;
  return kb.localeCompare(ka);
}

export function InboundList({
  inbounds,
  filter,
  onFilter,
  query,
  onQuery,
  onOpen,
  onNew,
}: {
  inbounds: Inbound[];
  filter: Filter;
  onFilter: (f: Filter) => void;
  query: string;
  onQuery: (q: string) => void;
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  const { t, pick, num, day, digits } = useI18n();
  const q = query.trim().toLowerCase();
  const rows = inbounds
    .filter((i) => matches(i, filter))
    .filter((i) => {
      if (!q) return true;
      const sup = supplier(i.supplierId).name;
      return [i.id, i.ref, sup.en, sup.ar].some((v) => v.toLowerCase().includes(q));
    })
    .sort(order);
  const review = inbounds.filter((i) => i.status === 'needs_review').length;

  return (
    <div className={s.wrap}>
      <div className={s.head}>
        <div>
          <h1 tabIndex={-1}>{t.appTitle}</h1>
          <p className={s.sub}>{t.list.sub}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onNew}>
          <Icon name="plus" size={16} />
          {t.list.newInbound}
        </button>
      </div>

      {review > 0 && filter !== 'review' && (
        <div className={s.banner}>
          <Icon name="alert" />
          <p>{review === 1 ? t.list.reviewBannerOne : t.list.reviewBanner(num(review))}</p>
          <button type="button" className="btn" onClick={() => onFilter('review')}>
            {t.list.reviewCta}
          </button>
        </div>
      )}

      <div className={`card ${s.panel}`}>
        <div className={s.tools}>
          <div className={s.tabs} role="group" aria-label={t.list.cols.status}>
            {FILTERS.map((f) => {
              const n = inbounds.filter((i) => matches(i, f)).length;
              return (
                <button
                  key={f}
                  type="button"
                  className={s.tab}
                  aria-pressed={filter === f}
                  onClick={() => onFilter(f)}
                >
                  {t.list.filters[f]}
                  <span className={s.count} data-alert={f === 'review' && n > 0 ? '' : undefined}>
                    {num(n)}
                  </span>
                </button>
              );
            })}
          </div>
          <label className={s.search}>
            <Icon name="search" size={16} />
            <span className="sr-only">{t.list.search}</span>
            <input
              type="search"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder={t.list.search}
            />
          </label>
        </div>

        {rows.length === 0 ? (
          <p className={s.empty}>{t.list.empty}</p>
        ) : (
          <table className={s.table}>
            <thead>
              <tr>
                <th scope="col">{t.list.cols.id}</th>
                <th scope="col">{t.list.cols.supplier}</th>
                <th scope="col">{t.list.cols.warehouse}</th>
                <th scope="col">{t.list.cols.arrival}</th>
                <th scope="col" className={s.num}>
                  {t.list.cols.units}
                </th>
                <th scope="col">{t.list.cols.status}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} onClick={() => onOpen(i.id)} data-status={i.status}>
                  <td className={s.idCell}>
                    <a
                      href={`#${i.id}`}
                      className={s.idLink}
                      onClick={(e) => {
                        e.stopPropagation();
                      }}
                    >
                      <span className={s.dir} aria-hidden="true">
                        <Icon name="inbound" size={14} className="flip" />
                      </span>
                      <span className="mono">{i.id}</span>
                    </a>
                    {i.ref && <span className={`${s.ref} mono`}>{i.ref}</span>}
                  </td>
                  <td className={s.supplier}>{pick(supplier(i.supplierId).name)}</td>
                  <td className={s.wh}>
                    {pick(warehouse(i.warehouseId).name)}
                    <span className={s.temp}>{t.temp[i.temp]}</span>
                  </td>
                  <td className={s.arrival}>
                    {day(i.arrival.date)}
                    <span className={s.slot}>{digits(i.arrival.slot)}</span>
                  </td>
                  <td className={`${s.num} ${s.units}`}>
                    {num(units(i.lines))}
                    <span className={s.unitsLabel}> {t.list.cols.units}</span>
                    <span className={s.pallets}>{t.list.pallets(num(pallets(i.lines)))}</span>
                  </td>
                  <td className={s.statusCell}>
                    <span className="badge" data-status={i.status}>
                      {t.status[i.status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
