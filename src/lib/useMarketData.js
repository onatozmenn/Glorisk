import { useEffect, useState } from 'react';

import { loadCountryTradeIfAvailable, loadOutlook, loadTradeIndex } from './dataClient.js';

// Report and Compare helpers load context data only when mounted (open).

/** Lazily loads the IMF WEO outlook payload once per session. */
export function useOutlook() {
  const [state, setState] = useState({ status: 'loading', data: null });
  useEffect(() => {
    let cancelled = false;
    loadOutlook()
      .then((data) => { if (!cancelled) setState({ status: 'ready', data }); })
      .catch(() => { if (!cancelled) setState({ status: 'error', data: null }); });
    return () => { cancelled = true; };
  }, []);
  return state;
}

/** Metadata for the UN Comtrade dataset. */
export function useTradeIndex() {
  const [state, setState] = useState({ status: 'loading', data: null });
  useEffect(() => {
    let cancelled = false;
    loadTradeIndex()
      .then((data) => { if (!cancelled) setState({ status: 'ready', data }); })
      .catch(() => { if (!cancelled) setState({ status: 'error', data: null }); });
    return () => { cancelled = true; };
  }, []);
  return state;
}

/** One reporter's UN Comtrade file; returns null data when the reporter has no file. */
export function useCountryTrade(iso3) {
  const [state, setState] = useState({ key: null, status: 'loading', data: null });
  useEffect(() => {
    if (!iso3) return undefined;
    let cancelled = false;
    loadCountryTradeIfAvailable(iso3)
      .then((data) => {
        if (!cancelled) setState(data ? { key: iso3, status: 'ready', data } : { key: iso3, status: 'missing', data: null });
      })
      .catch(() => { if (!cancelled) setState({ key: iso3, status: 'missing', data: null }); });
    return () => { cancelled = true; };
  }, [iso3]);
  if (!iso3) return { status: 'idle', data: null };
  if (state.key === iso3) return state;
  return { status: 'loading', data: null };
}

/** Loads the trade files for a fixed column of countries (compare modal). */
export function useCountryTrades(iso3List) {
  const ids = iso3List.filter(Boolean).slice(0, 4);
  const key = ids.join(',');
  const [state, setState] = useState({ key: null, status: 'loading', data: {} });
  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    const list = key.split(',');
    Promise.allSettled(list.map((id) => loadCountryTradeIfAvailable(id))).then((results) => {
      if (cancelled) return;
      const data = {};
      results.forEach((result, index) => {
        if (result.status === 'fulfilled' && result.value) data[list[index]] = result.value;
      });
      setState({ key, status: 'ready', data });
    });
    return () => { cancelled = true; };
  }, [key]);
  if (!key) return { status: 'idle', data: {} };
  if (state.key === key) return state;
  return { status: 'loading', data: {} };
}

/** Loads both reporters' files for a corridor; either side may be missing. */
export function useBilateralTrade(originId, targetId) {
  const key = originId && targetId && originId !== targetId ? `${originId}>${targetId}` : null;
  const [state, setState] = useState({ key: null, status: 'idle', originTrade: null, targetTrade: null });
  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    Promise.allSettled([loadCountryTradeIfAvailable(originId), loadCountryTradeIfAvailable(targetId)]).then(([originResult, targetResult]) => {
      if (cancelled) return;
      setState({
        key,
        status: 'ready',
        originTrade: originResult.status === 'fulfilled' ? originResult.value : null,
        targetTrade: targetResult.status === 'fulfilled' ? targetResult.value : null,
      });
    });
    return () => { cancelled = true; };
  }, [key, originId, targetId]);
  if (!key) return { status: 'idle', originTrade: null, targetTrade: null };
  if (state.key === key) return state;
  return { status: 'loading', originTrade: null, targetTrade: null };
}
