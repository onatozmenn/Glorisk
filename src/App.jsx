import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calculator, Info, Layers, Lightbulb, List, Loader2, Search, TriangleAlert } from 'lucide-react';

import CountryPanel from './components/CountryPanel.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import FindingsModal from './components/FindingsModal.jsx';
import InvestmentReport from './components/InvestmentReport.jsx';
import Legend from './components/Legend.jsx';
import Logo from './components/Logo.jsx';
import MapView from './components/MapView.jsx';
import MethodologyModal from './components/MethodologyModal.jsx';
import RankingPanel from './components/RankingPanel.jsx';
import SearchPalette from './components/SearchPalette.jsx';
import SimulatorModal from './components/SimulatorModal.jsx';
import WeightControl from './components/WeightControl.jsx';
import { Button } from './components/ui/button.jsx';
import { useRiskData } from './lib/useRiskData.js';
import { useUrlState } from './lib/useUrlState.js';
import { useMediaQuery } from './lib/useMediaQuery.js';
import { formatDate } from './lib/format.js';
import { useI18n } from './i18n.jsx';

function LoadingScreen() {
  const { copy } = useI18n();
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-background text-muted-foreground">
      <Loader2 className="animate-spin text-sky-400" size={28} />
      <p className="text-sm">{copy.app.loading}</p>
    </div>
  );
}

function ErrorScreen({ error }) {
  const { copy } = useI18n();
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-background p-6 text-center">
      <TriangleAlert className="text-rose-400" size={28} />
      <p className="text-sm text-foreground">{copy.app.loadError}</p>
      <p className="max-w-md font-mono text-xs text-muted-foreground">{error?.message}</p>
      <Button variant="outline" className="mt-2" onClick={() => window.location.reload()}>
        {copy.app.reload}
      </Button>
    </div>
  );
}

export default function App() {
  const { copy, locale, countryName } = useI18n();
  const [urlState, setUrlState] = useUrlState();
  const [searchOpen, setSearchOpen] = useState(false);
  const [rankingOpen, setRankingOpen] = useState(false);
  const [basemap, setBasemap] = useState('dark');
  const isDesktop = useMediaQuery('(min-width: 1024px)');

  const methodologyOpen = urlState.view === 'method';
  const findingsOpen = urlState.view === 'findings';
  const simulatorOpen = urlState.view === 'simulator';
  const reportOpen = urlState.view === 'report';
  // Addressable so a view can be linked, but replaced rather than pushed: Back
  // should leave the site, not reopen a dialog.
  const openView = useCallback((view) => setUrlState({ view }, { replace: true }), [setUrlState]);
  const closeView = useCallback(() => setUrlState({ view: null }, { replace: true }), [setUrlState]);

  const weights = useMemo(
    () => ({ economic: urlState.economicWeight / 100, governance: 1 - urlState.economicWeight / 100 }),
    [urlState.economicWeight],
  );

  const { status, countries, byId, geometry, meta, generatedAt, error, scoredCount, thresholds } = useRiskData(weights);
  const selected = urlState.countryId ? byId.get(urlState.countryId) : null;

  const selectCountry = useCallback(
    (id) => {
      setUrlState({ countryId: id, view: null });
      setRankingOpen(false);
    },
    [setUrlState],
  );

  const clearSelection = useCallback(() => setUrlState({ countryId: null }), [setUrlState]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName);
      if ((event.key === 'k' && (event.metaKey || event.ctrlKey)) || (event.key === '/' && !typing)) {
        event.preventDefault();
        setSearchOpen(true);
      } else if (event.key === 'Escape' && !searchOpen && !methodologyOpen && !findingsOpen && !simulatorOpen && !reportOpen) {
        if (rankingOpen) setRankingOpen(false);
        else if (urlState.countryId) clearSelection();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, methodologyOpen, findingsOpen, simulatorOpen, reportOpen, rankingOpen, urlState.countryId, clearSelection]);

  if (status === 'loading') return <LoadingScreen />;
  if (status === 'error') return <ErrorScreen error={error} />;

  const ranking = (
    <RankingPanel
      countries={countries}
      selectedId={urlState.countryId}
      bandFilter={urlState.band}
      onSelect={selectCountry}
      onOpenSearch={() => setSearchOpen(true)}
      onOpenFindings={() => openView('findings')}
      pillarCorrelation={meta?.diagnostics?.betweenPillars}
    />
  );

  const detail = selected && (
    <ErrorBoundary>
      <CountryPanel
        key={selected.id}
        country={selected}
        countries={countries}
        onSelect={selectCountry}
        onClose={clearSelection}
      />
    </ErrorBoundary>
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <header className="z-[1500] flex h-12 shrink-0 items-center gap-3 border-b border-border bg-background px-3 sm:px-4">
        <div className="flex items-center gap-2.5">
          <Logo size={22} className="text-foreground" />
          <span className="text-base font-semibold tracking-tight text-foreground">Glorisk</span>
          <span className="hidden text-xs text-muted-foreground lg:block">{copy.app.tagline}</span>
        </div>

        <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
          <div className="mr-2 hidden w-48 lg:block">
            <WeightControl
              value={urlState.economicWeight}
              onChange={(value) => setUrlState({ economicWeight: value }, { replace: true })}
            />
          </div>

          <Button variant="ghost" size="sm" className="px-2 sm:px-2.5" onClick={() => openView('findings')} aria-label={copy.app.findings} title={copy.app.findings}>
            <Lightbulb className="size-3.5" />
            <span className="hidden sm:inline">{copy.app.findings}</span>
          </Button>
          <Button variant="ghost" size="sm" className="px-2 sm:px-2.5" onClick={() => openView('simulator')} aria-label={copy.simulator.short} title={copy.simulator.short}>
            <Calculator className="size-3.5" />
            <span className="hidden sm:inline">{copy.simulator.short}</span>
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setSearchOpen(true)} aria-label={copy.app.searchCountries} title={copy.app.searchCountries}>
            <Search />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setBasemap((current) => (current === 'dark' ? 'satellite' : 'dark'))}
            aria-label={copy.app.switchBasemap(basemap === 'dark' ? copy.app.satellite : copy.app.dark)}
            title={copy.app.basemap(basemap === 'dark' ? copy.app.dark : copy.app.satellite)}
          >
            <Layers />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setRankingOpen(true)} aria-label={copy.app.openRanking} title={copy.app.openRanking} className="lg:hidden">
            <List />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => openView('method')} aria-label={copy.app.methodology} title={copy.app.methodology}>
            <Info />
          </Button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        {isDesktop && (
          <aside className="w-80 shrink-0 border-r border-border bg-background">
            <ErrorBoundary>{ranking}</ErrorBoundary>
          </aside>
        )}

        <main className="relative min-w-0 flex-1">
          <MapView
            geometry={geometry}
            byId={byId}
            selectedId={urlState.countryId}
            bandFilter={urlState.band}
            basemap={basemap}
            onSelect={selectCountry}
          />
          <div className="pointer-events-none absolute bottom-4 left-3 z-[900] sm:left-4">
            <Legend
              activeBand={urlState.band}
              thresholds={thresholds}
              onSelect={(band) => setUrlState({ band }, { replace: true })}
              scoredCount={scoredCount}
              totalCount={countries.length}
            />
          </div>
        </main>

        {isDesktop && detail && <div className="w-[26rem] shrink-0 border-l border-border">{detail}</div>}
      </div>

      {!isDesktop && detail && (
        <div className="fixed inset-x-0 bottom-0 z-[2000] h-[68dvh] overflow-hidden rounded-t-xl border-t border-border bg-background shadow-2xl">
          {detail}
        </div>
      )}

      {rankingOpen && !isDesktop && (
        <div className="fixed inset-0 z-[2500] flex" onMouseDown={() => setRankingOpen(false)}>
          <div className="absolute inset-0 bg-black/55" />
          <div
            className="relative flex h-full w-80 max-w-[85vw] flex-col border-r border-border bg-background"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="border-b border-border p-4">
              <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{copy.weight.blend}</p>
              <WeightControl
                value={urlState.economicWeight}
                onChange={(value) => setUrlState({ economicWeight: value }, { replace: true })}
              />
            </div>
            <div className="min-h-0 flex-1 overflow-hidden">
              <ErrorBoundary>{ranking}</ErrorBoundary>
            </div>
          </div>
        </div>
      )}

      {searchOpen && (
        <SearchPalette countries={countries} onSelect={selectCountry} onClose={() => setSearchOpen(false)} />
      )}
      <MethodologyModal
        open={methodologyOpen}
        meta={meta}
        generatedAt={generatedAt}
        thresholds={thresholds}
        onClose={closeView}
      />
      <FindingsModal
        open={findingsOpen}
        countries={countries}
        meta={meta}
        selectedId={urlState.countryId}
        onSelect={selectCountry}
        onClose={closeView}
      />
      <SimulatorModal
        key={urlState.countryId ?? 'none'}
        open={simulatorOpen}
        countries={countries}
        defaultTargetId={urlState.countryId}
        onOpenReport={() => openView('report')}
        onClose={closeView}
      />
      <InvestmentReport
        open={reportOpen}
        countries={countries}
        selectedId={urlState.countryId}
        generatedAt={generatedAt}
        onClose={closeView}
      />

      <p className="sr-only" aria-live="polite">
        {selected && selected.score !== null
          ? copy.app.selectedRisk(countryName(selected), Math.round(selected.score))
          : copy.app.noCountry}
      </p>
        <span className="sr-only">{copy.app.generated} {formatDate(generatedAt, locale)}</span>
    </div>
  );
}
