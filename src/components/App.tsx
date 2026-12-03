'use client';

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { toDay } from '@/domain/dates';
import { reducer, type Action, type Filter } from '@/domain/inbound';
import { seed } from '@/domain/seed';
import type { Inbound, Lang } from '@/domain/types';
import { I18nProvider } from '@/i18n/I18n';
import { Detail } from './Detail';
import { InboundList } from './InboundList';
import { NewInbound } from './NewInbound';
import { Shell } from './Shell';

type Route = { name: 'list' } | { name: 'new' } | { name: 'detail'; id: string };

function readRoute(hash: string): Route {
  const h = decodeURIComponent(hash.replace(/^#/, ''));
  if (h === 'new') return { name: 'new' };
  if (/^IB-[0-9A-F]{12}$/.test(h)) return { name: 'detail', id: h };
  return { name: 'list' };
}

type Store = { inbounds: Inbound[] } | null;
type StoreAction = Action | { type: 'load'; inbounds: Inbound[] };

function store(state: Store, a: StoreAction): Store {
  if (a.type === 'load') return { inbounds: a.inbounds };
  if (!state) return state;
  return { inbounds: reducer(state.inbounds, a) };
}

const LANG_KEY = 'sirdab-concept-lang';

export function App() {
  // Sample data is dated around the visitor's today, so it loads in the browser, not at build.
  const [state, dispatch] = useReducer(store, null);
  const [today, setToday] = useState('');
  const [lang, setLang] = useState<Lang>('en');
  const [route, setRoute] = useState<Route>({ name: 'list' });
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const now = toDay(new Date());
    setToday(now);
    dispatch({ type: 'load', inbounds: seed(now) });
    const fromUrl = new URLSearchParams(window.location.search).get('lang');
    const saved = fromUrl ?? window.localStorage.getItem(LANG_KEY);
    if (saved === 'ar' || saved === 'en') setLang(saved);
    setRoute(readRoute(window.location.hash));
    const onHash = () => setRoute(readRoute(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const switchLang = useCallback(() => {
    setLang((l) => {
      const next = l === 'en' ? 'ar' : 'en';
      window.localStorage.setItem(LANG_KEY, next);
      return next;
    });
  }, []);

  const go = useCallback((hash: string) => {
    if (window.location.hash === hash || (hash === '' && !window.location.hash)) {
      setRoute(readRoute(hash));
    } else {
      window.location.hash = hash;
    }
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 6000);
  }, []);

  const inbound =
    route.name === 'detail' ? state?.inbounds.find((i) => i.id === route.id) : undefined;

  return (
    <I18nProvider lang={lang}>
      <Shell
        onSwitchLang={switchLang}
        toast={toast}
        routeKey={route.name === 'detail' ? route.id : route.name}
      >
        {!state ? null : route.name === 'new' ? (
          <NewInbound
            today={today}
            inbounds={state.inbounds}
            onCancel={() => go('')}
            onCreate={(inb, msg) => {
              dispatch({ type: 'create', inbound: inb });
              notify(msg);
              go(`#${inb.id}`);
            }}
          />
        ) : route.name === 'detail' && inbound ? (
          <Detail inbound={inbound} dispatch={dispatch} notify={notify} onBack={() => go('')} />
        ) : (
          <InboundList
            inbounds={state.inbounds}
            filter={filter}
            onFilter={setFilter}
            query={query}
            onQuery={setQuery}
            onOpen={(id) => go(`#${id}`)}
            onNew={() => go('#new')}
          />
        )}
      </Shell>
    </I18nProvider>
  );
}
