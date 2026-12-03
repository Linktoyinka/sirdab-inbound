'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { MERCHANT } from '@/domain/catalog';
import { useI18n } from '@/i18n/I18n';
import { Icon, type IconName } from './Icon';
import s from './Shell.module.css';

const NAV: { key: keyof ReturnType<typeof useI18n>['t']['nav']; icon: IconName }[] = [
  { key: 'overview', icon: 'overview' },
  { key: 'warehouses', icon: 'warehouse' },
  { key: 'inbounds', icon: 'inbound' },
  { key: 'outbounds', icon: 'outbound' },
  { key: 'transport', icon: 'truck' },
  { key: 'skus', icon: 'box' },
  { key: 'reports', icon: 'chart' },
];

export function Shell({
  children,
  onSwitchLang,
  toast,
  routeKey,
}: {
  children: ReactNode;
  onSwitchLang: () => void;
  toast: string;
  routeKey: string;
}) {
  const { t, pick, lang } = useI18n();
  const mainRef = useRef<HTMLElement>(null);
  const first = useRef(true);

  // Each new screen opens at its top, and keyboard and screen reader users land on its heading.
  useEffect(() => {
    window.scrollTo(0, 0);
    if (first.current) {
      first.current = false;
      return;
    }
    mainRef.current?.querySelector<HTMLElement>('h1')?.focus();
  }, [routeKey]);

  return (
    <div className={s.app}>
      <a href="#main" className={s.skip}>
        {t.skip}
      </a>
      <aside className={s.side}>
        <div className={s.brand}>
          <span className={s.mark} aria-hidden="true">
            <Icon name="warehouse" size={18} />
          </span>
          <span className={s.brandText}>
            <span>{lang === 'ar' ? 'سرداب' : 'Sirdab'}</span>
            <span className={s.brandSub}>{lang === 'ar' ? 'Sirdab' : 'سرداب'}</span>
          </span>
        </div>
        <nav aria-label={t.menu}>
          <ul className={s.nav}>
            {NAV.map((n) =>
              n.key === 'inbounds' ? (
                <li key={n.key}>
                  <a href="#" className={s.navItem} aria-current="page">
                    <Icon name={n.icon} />
                    {t.nav[n.key]}
                  </a>
                </li>
              ) : (
                <li key={n.key}>
                  <span className={s.navItem} data-off title={t.navNote}>
                    <Icon name={n.icon} />
                    {t.nav[n.key]}
                  </span>
                </li>
              ),
            )}
          </ul>
        </nav>
        <p className={s.navNote}>{t.navNote}</p>
      </aside>

      <div className={s.body}>
        <header className={s.top}>
          <div className={s.topBrand}>
            <span className={s.mark} aria-hidden="true">
              <Icon name="warehouse" size={16} />
            </span>
            {lang === 'ar' ? 'سرداب' : 'Sirdab'}
          </div>
          <div className={s.topEnd}>
            <button
              type="button"
              className={s.lang}
              onClick={onSwitchLang}
              aria-label={t.langSwitchLabel}
              lang={lang === 'ar' ? 'en' : 'ar'}
            >
              <Icon name="globe" size={16} />
              {t.langSwitch}
            </button>
            <span className={s.merchant}>
              <span className={s.avatar} aria-hidden="true">
                {lang === 'ar' ? 'ب' : 'BT'}
              </span>
              <span className={s.merchantName}>{pick(MERCHANT)}</span>
            </span>
          </div>
        </header>

        <main id="main" ref={mainRef} className={s.main}>
          {children}
        </main>

        <footer className={s.footer}>{t.footer}</footer>
      </div>

      <div className={s.toast} role="status" aria-live="polite" data-show={toast ? '' : undefined}>
        {toast && (
          <>
            <Icon name="check" size={16} />
            {toast}
          </>
        )}
      </div>
    </div>
  );
}
