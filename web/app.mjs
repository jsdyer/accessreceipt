import {archive, earlier, later, examples, nextStep} from './examples.mjs';
import {parseReceipt, ruleCounts, findings, compareReceipts, receiptSummary, findingsCSV, MAX_IMPORT_BYTES} from './model.mjs?v=rule-counts';
const $ = id => document.getElementById(id);
const store = new Map();
let selectedRule = '', expandedRules = false;
function resetRule() {
  selectedRule = '';
  expandedRules = false;
}
let latestId = "", example = "";
let current = null, baseline = null, view = 'violations', visible = 60, selection = 0, currentId = '', baselineId = '';
const date = value => new Intl.DateTimeFormat('en-CA', {dateStyle:'medium', timeStyle:'short', timeZone:'UTC'}).format(new Date(value)) + ' UTC';
const el = (tag, content = '', className = '') => { const node = document.createElement(tag); node.textContent = content; if (className) node.className = className; return node; };
function status(message, error = false) { $('status').textContent = message; $('status').classList.toggle('error', error); }
function option(value, label) { const node = el('option', label); node.value = value; return node; }
function download(content, filename, type) {
  const url = URL.createObjectURL(new Blob([content], {type}));
  const a = el('a'); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function captureOptions(selected = $('capture').value) {
  const entries = [...store.entries()].sort((a, b) => Date.parse(b[1].capturedAt) - Date.parse(a[1].capturedAt));
  $('capture').replaceChildren(...entries.map(([id, value]) => option(id, `${date(value.capturedAt)}${value.imported ? ' · imported' : ''}`)));
  if (store.has(selected)) $('capture').value = selected;
  baselineOptions();
}
function baselineOptions() {
  const previous = $('baseline').value;
  const chosen = store.get($('capture').value);
  $('baseline').replaceChildren(option('', 'No comparison'), ...[...store.entries()]
    .filter(([id, entry]) => id !== $('capture').value && Date.parse(entry.capturedAt) < Date.parse(chosen?.capturedAt || 0))
    .sort((a,b) => Date.parse(b[1].capturedAt) - Date.parse(a[1].capturedAt))
    .map(([id, entry]) => option(id, `${date(entry.capturedAt)}${entry.imported ? ' · imported' : ''}`)));
  $('compare-previous').disabled = $('baseline').options.length < 2;
  if ([...$('baseline').options].some(item => item.value === previous)) $('baseline').value = previous;
}
async function load(id) {
  if (!id) return null;
  const entry = store.get(id);
  if (!entry) throw new Error('Capture was not found.');
  if (!entry.receipt) {
    const response = await fetch(`./data/${entry.path}`, {cache:'no-store'});
    if (!response.ok) throw new Error('The capture file is unavailable. Your previous view is unchanged.');
    const data = await response.text();
    entry.receipt = parseReceipt(data);
  }
  return entry.receipt;
}
async function selectCapture(nextView, exampleKey = "") {
  const token = ++selection;
  try {
    const next = await load($('capture').value);
    const previous = await load($('baseline').value);
    if (token !== selection) return;
    const changed = next !== current;
    resetRule();
    current = next; baseline = previous; visible = 60;
    currentId = $('capture').value; baselineId = $('baseline').value;
    if (nextView === 'changes' && baseline) view='changes';
    else if (current && (changed || view === 'changes' || nextView === 'default' || nextView === 'latest')) {
      const summary=receiptSummary(current);
      view=summary.violations === 0 && summary.review > 0 ? 'incomplete' : 'violations';
    }
    if (changed || exampleKey || nextView === 'latest') resetFilters();
    example = exampleKey;
    if (example) {
      const item = examples[example];
      view = item.view;
      $('search').value = item.rule;
    }
    render();
    if (current) {
      const source = currentId === latestId ? 'Latest published report' : 'Earlier published report';
      const names = current.pages.slice(0,3).map(page => page.label).join(', ');
      status(store.get(currentId)?.imported ? 'Imported report. Its contents stay in this tab.' :
        source + ' · ' + names + (current.pages.length > 3 ? ' and more' : ''));
    }
  } catch (error) {
    if (token !== selection) return;
    if (currentId) { $('capture').value = currentId; baselineOptions(); $('baseline').value = baselineId; }
    status(error.message, true);
  }
}
function renderScope() {
  const filter = $('page-filter').value;
  $('page-filter').replaceChildren(option('', 'All pages'), ...current.pages.map(page => option(page.requestedURL, page.label)));
  if (current.pages.some(page => page.requestedURL === filter)) $('page-filter').value = filter;
  $('page-list').replaceChildren(...current.pages.map(page => {
    const card = el('div', '', 'page-card'); card.append(el('strong', page.label));
    const link = el('a', new URL(page.requestedURL).host + new URL(page.requestedURL).pathname); link.href = page.requestedURL; link.target = '_blank'; link.rel = 'noopener noreferrer'; card.append(link);
    card.append(el('span', page.status === 'success' ? '✓ Checked' : '— Unassessed', `page-state ${page.status === 'error' ? 'error' : ''}`));
    if (page.status === 'success') card.append(el('p', `${page.violations.length} rules with findings · ${page.incomplete.length} need review${page.passedRules !== null ? ` · ${page.passedRules} passed` : ''}`));
    else card.append(el('p', page.error));
    if (page.network?.blocked || page.network?.failed) card.append(el('p', `${page.network.blocked} blocked requests · ${page.network.failed} failed or HTTP-error responses. Some content may not have loaded.`));
    if (page.coverage.status === 'degraded') card.append(el('p', `Excluded from changes: ${page.coverage.criticalFailures} critical read requests failed, ${page.coverage.pendingCritical} still pending${page.coverage.budgetExhausted ? ', request budget exhausted' : ''}. Findings describe the rendered content only.`, 'coverage-note'));
    else if (page.coverage.status === 'unknown') card.append(el('p', 'Read-resource coverage was not recorded. Findings remain available; this page is excluded from changes.', 'coverage-note'));
    if (page.finalURL && page.finalURL !== page.requestedURL) card.append(el('p', `Final URL: ${page.finalURL}`));
    return card;
  }));
  const profile = current.profile;
  $('profile').textContent = profile ? `${profile.browser} · ${profile.viewport.width} × ${profile.viewport.height}px · rendered document · ${profile.settleMilliseconds}ms settle time · up to ${profile.requestLimit} read requests. Rule tags: ${profile.tags.join(', ')}.` : 'This imported report has no complete capture profile. Findings can be inspected, but introduced/resolved comparisons are unavailable.';
}
function render() {
  $('read-findings').hidden = !current;
  $('records').hidden = !current;
  $('loaded').hidden = !current; $('empty').hidden = Boolean(current);
  $('save-json').disabled = !current; $('save-csv').disabled = !current;
  if (!current) return;
  const total = receiptSummary(current);
  for (const button of document.querySelectorAll('[data-jump]')) {
    button.disabled = !(button.dataset.jump === 'violations' ? total.violations : total.review);
  }
  $('checked').textContent = `${total.checked}/${total.pages}`; $('violations').textContent = total.violations;
  $('review').textContent = total.review; $('rules').textContent = total.rules;
  const affected = current.pages.filter(page => page.status === 'success' && page.violations.length);
  $('summary-explanation').textContent = `${total.violations} flagged element location${total.violations === 1 ? '' : 's'} across ${total.rules} rule ${total.rules === 1 ? 'type' : 'types'}. One repeated component can produce many locations.${affected.length === 1 ? ` All flagged locations are on ${affected[0].label}.` : ''} Items marked “Needs review” require a human check. They are not confirmed failures. These counts cover the whole report.`;
  $('capture-meta').textContent = `Captured ${date(current.capturedAt)} · axe-core ${current.engine.version}`;
  renderScope();
  if (example) $('page-filter').value = examples[example].page;
  renderFindings();
}
function matchingRows() {
  if (!current) return [];
  let rows;
  if (view === 'changes') {
    const comparison = compareReceipts(current, baseline);
    rows = [...comparison.introduced.map(r => ({...r, change:'Introduced'})), ...comparison.resolved.map(r => ({...r, change:'No longer observed'})), ...comparison.review.map(r => ({...r, change:'Now needs review'}))];
  } else rows = findings(current, view);
  const query = $('search').value.trim().toLowerCase(), page = $('page-filter').value, impact = $('impact-filter').value;
  return rows.filter(row => (!page || row.page === page) && (!impact || row.impact === impact) && (!query || [row.help,row.rule,row.description,JSON.stringify(row.target),row.label,...row.tags].join(' ').toLowerCase().includes(query)));
}
function selectedRows(rows) {
  return selectedRule ? rows.filter(row => row.rule === selectedRule) : rows;
}

function renderRules(matches) {
  const entries = ruleCounts(matches);
  const limit = 5;
  // Keep an exact selection visible even if a new text or page filter excludes it.
  if (selectedRule && !entries.some(([rule]) => rule === selectedRule)) entries.push([selectedRule, 0]);
  const activeIndex = entries.findIndex(([rule]) => rule === selectedRule);
  const box = $('rule-bars');
  const peak = entries[0]?.[1] || 1;
  $('rule-breakdown').hidden = !entries.length;
  $('more-rules').hidden = entries.length <= limit;
  $('more-rules').setAttribute('aria-expanded', String(expandedRules));
  $('more-rules').textContent = expandedRules ? 'Show fewer rules' : 'Show all ' + entries.length + ' rules';
  const shown = expandedRules ? entries : entries.slice(0, limit);
  // A less common selected rule should remain actionable in the short list.
  if (!expandedRules && activeIndex >= limit) shown[limit - 1] = entries[activeIndex];
  box.replaceChildren(...shown.map(([rule, count]) => {
    const button = el('button');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(rule === selectedRule));
    const name = el('span', rule);
    const track = el('span', '', 'track');
    const bar = el('span');
    bar.style.width = (100 * count / peak) + '%';
    track.append(bar);
    const amount = el('strong', String(count));
    amount.append(el('span', count === 1 ? ' location' : ' locations', 'visually-hidden'));
    button.append(name, track, amount);
    button.addEventListener('click', () => {
      leaveExample(false);
      selectedRule = selectedRule === rule ? '' : rule;
      visible = 60;
      renderFindings();
      const next = [...box.children].find(item => item.firstChild.textContent === rule);
      (next || $('clear-filters')).focus({preventScroll:true});
    });
    return button;
  }));
}

function rowCard(row) {
  const card = el('article', '', 'finding-card');
  if (row.change) card.append(el('span', row.change, `change-state ${row.change === 'Introduced' ? 'introduced' : ''}`));
  const top = el('div', '', 'finding-top'); top.append(el('h3', row.help || row.rule), el('span', row.impact, `impact ${row.impact}`)); card.append(top);
  card.append(el('p', `${row.label} · ${row.rule}`, 'location'));
  const selector = row.target.length ? row.target.map(part => Array.isArray(part) ? part.join(' → ') : part).join(' → ') : 'No element target supplied in this report.';
  card.append(el('p', 'Location in the page code', 'location'), el('code', selector));
  const pageLink = el('a', 'Open the page as it is today', 'location-link');
  pageLink.href = row.page; pageLink.target = '_blank'; pageLink.rel = 'noopener noreferrer';
  card.append(el('p', nextStep(row), 'action'), pageLink);
  if (row.description) card.append(el('p', row.description, 'description'));
  const foot = el('div', '', 'finding-footer'), tags = el('div', '', 'tags');
  const relevant = row.tags.filter(tag => /^(wcag|best-practice|section508|EN-)/i.test(tag));
  for (const tag of relevant) tags.append(el('span', tag, 'tag'));
  foot.append(tags);
  if (row.helpUrl) { const help = el('a', 'Rule guidance'); help.href = row.helpUrl; help.target = '_blank'; help.rel = 'noopener noreferrer'; foot.append(help); }
  card.append(foot); return card;
}
function renderFindings() {
  if (!current) return;
  for (const button of document.querySelectorAll('[data-view]')) { const active = button.dataset.view === view; button.classList.toggle('selected', active); button.setAttribute('aria-pressed', String(active)); }
  $('results-title').textContent = {violations:'What needs attention', incomplete:'A human should check', changes:'What changed between checks'}[view];
  $('result-date').textContent = view === 'changes' && baseline
    ? date(baseline.capturedAt) + ' → ' + date(current.capturedAt)
    : date(current.capturedAt);
  $('lesson').hidden = !example;
  $('lesson').textContent = example ? examples[example].lesson : '';
  for (const link of document.querySelectorAll('#examples [data-example]')) {
    if (link.dataset.example === example) link.setAttribute('aria-current','true');
    else link.removeAttribute('aria-current');
  }
  $('reading-tip').textContent = view === 'incomplete'
    ? 'The checker could not decide. The impact label describes the potential barrier. A person still needs to inspect it.'
    : view === 'changes'
    ? 'Changes track automated findings at the same location on comparable pages. The totals below cover all comparable pages. The list follows your filters.'
    : 'Each card is one automated finding at one location. The code identifies the element in the saved page version. The live page may have changed.';
  const note = $('comparison-note'); note.hidden = view !== 'changes';
  if (view === 'changes') {
    const comparison = compareReceipts(current, baseline);
    note.textContent = comparison.reason || `${comparison.comparablePages.length} comparable pages · ${comparison.introduced.length} introduced · ${comparison.resolved.length} no longer observed · ${comparison.unchanged.length} still observed · ${comparison.review.length} now need review. ${comparison.unassessed.length ? `${comparison.unassessed.length} changed, missing, failed or incomplete-coverage pages are unassessed. ` : ''}“No longer observed” means the checker did not flag the same rule at the same location again. Other barriers may remain.`;
    if (!baseline) {
      const choose = el('button', 'Choose an earlier report');
      choose.addEventListener('click', () => $('baseline').focus());
      note.append(' ', choose);
    }
  }
  const matches = matchingRows();
  renderRules(matches);
  const rows = selectedRows(matches);
  $('save-csv').disabled = rows.length === 0;
  $('save-csv').textContent = 'Export ' + rows.length + (rows.length === 1 ? ' location' : ' locations') + ' (CSV) ↓';
  $('result-count').textContent = `${rows.length} ${rows.length === 1 ? "location" : "locations"}`;
  $('finding-list').replaceChildren(...rows.slice(0, visible).map(rowCard));
  if (!rows.length) {
    const message = view === 'changes' ? 'No changes to show for this selection. Check the comparison explanation above.' : view === 'incomplete' ? 'No manual-review locations in this selection. Human testing is still needed to find barriers automated checks cannot detect.' : 'No automated findings in this selection. This is not a claim of accessibility conformance.';
    $('finding-list').append(el('p', message, 'none'));
  }
  $('show-more').hidden = rows.length <= visible;
  $('show-more').textContent = `Show more findings (${rows.length - visible} remaining)`;
}
function resetFilters() {
  resetRule();
  for (const id of ['page-filter','impact-filter','search']) $(id).value = '';
}
function leaveExample(clear = true) {
  if (!example) return;
  example = '';
  const url = new URL(location.href);
  url.searchParams.delete('example');
  history.replaceState(null, '', url);
  if (clear) resetFilters();
}
function revealResults() {
  $('results-title').focus({preventScroll:true});
  $('results-title').scrollIntoView();
}
async function openExample(key, focus = true) {
  if (!latestId) return;
  const item = Object.hasOwn(examples,key) ? examples[key] : null;
  if (item) for (const entry of archive) if (!store.has(entry.path)) store.set(entry.path,entry);
  const compare = item?.view === 'changes';
  captureOptions(item ? (compare ? later : earlier) : latestId);
  $('baseline').value = compare ? earlier : '';
  await selectCapture(compare ? 'changes' : 'latest', item ? key : '');
  if (focus && current && example === key) revealResults();
}
for (const link of document.querySelectorAll('[data-example]')) link.addEventListener('click', event => {
  if (!latestId || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.pushState(null,'',link.href);
  openExample(link.dataset.example);
});
window.addEventListener('popstate', () => {
  const key = new URLSearchParams(location.search).get('example') || '';
  if (key !== example) openExample(key, Boolean(key));
});
for (const button of document.querySelectorAll('[data-jump]')) button.addEventListener('click', () => {
  leaveExample(); resetFilters(); view = button.dataset.jump; visible = 60; renderFindings(); revealResults();
});
$('capture').addEventListener('change', () => { leaveExample(); baselineOptions(); selectCapture(); });
$('compare-previous').addEventListener('click', async () => {
  if (!$('baseline').options[1]) return;
  leaveExample();
  resetFilters();
  $('baseline').selectedIndex = 1;
  const requested = $('baseline').value;
  await selectCapture('changes');
  if (view === 'changes' && baselineId === requested) revealResults();
});
$('baseline').addEventListener('change', () => {
  leaveExample();
  selectCapture($('baseline').value ? 'changes' : 'default');
});
for (const id of ['page-filter','impact-filter','search']) $(id).addEventListener(id === 'search' ? 'input' : 'change', () => {
  leaveExample(false);
  visible = 60; renderFindings();
});
for (const button of document.querySelectorAll('[data-view]')) button.addEventListener('click', () => { leaveExample(); resetRule(); view = button.dataset.view; visible = 60; renderFindings(); });
$('more-rules').addEventListener('click', () => {
  expandedRules = !expandedRules;
  renderRules(matchingRows());
});
$('clear-filters').addEventListener('click', () => {
  leaveExample(false);
  resetFilters();
  visible = 60;
  renderFindings();
  $('page-filter').focus();
});
$('show-more').addEventListener('click', () => { visible += 60; renderFindings(); });
$('save-json').addEventListener('click', () => { if (current) download(JSON.stringify(current,null,2), `access-receipt-${current.capturedAt.slice(0,10)}.json`, 'application/json'); });
$('save-csv').addEventListener('click', () => download(findingsCSV(selectedRows(matchingRows())), `access-receipt-${view}.csv`, 'text/csv;charset=utf-8'));
$('import-file').addEventListener('change', async event => {
  const file = event.target.files?.[0]; if (!file) return;
  try {
    if (file.size > MAX_IMPORT_BYTES) throw new Error('Choose a JSON report smaller than 8 MB.');
    const receipt = parseReceipt(await file.text());
    const id = `import-${Date.now()}-${store.size}`;
    store.set(id, {capturedAt:receipt.capturedAt, receipt, imported:true});
    leaveExample(); captureOptions(id); $('baseline').value = ''; await selectCapture(); revealResults();
  } catch (error) { status(`${error.message} Your previous capture is unchanged.`, true); }
  finally { event.target.value = ''; }
});
async function init() {
  try {
    const response = await fetch('./data/index.json', {cache:'no-store'});
    if (!response.ok) throw new Error('Published captures could not be loaded. You can still import your own JSON report.');
    const index = await response.json();
    if (!Array.isArray(index.captures)) throw new Error('The capture index could not be read. Import remains available.');
    for (const item of index.captures.slice(0,500)) if (/^captures\/[a-zA-Z0-9T._-]+\.json$/.test(item.path) && Number.isFinite(Date.parse(item.capturedAt))) store.set(item.path,item);
    if (store.size) {
      captureOptions();
      latestId = $('capture').value;
      const key = new URLSearchParams(location.search).get('example') || '';
      await openExample(key, Boolean(key));
    }
    else { render(); status('No published capture yet. Import a report to start, or run the owner’s check.'); }
  } catch (error) { render(); status(error.message, true); }
}
init();
