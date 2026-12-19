/** Toggles the UI language (?lang=tr) and reloads so i18n re-initialises. */
export function switchLanguage() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('lang') === 'tr') params.delete('lang');
  else params.set('lang', 'tr');
  const query = params.toString();
  window.location.href = `${window.location.pathname}${query ? `?${query}` : ''}`;
}
