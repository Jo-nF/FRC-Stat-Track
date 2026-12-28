let teams = [];
let sortKey = 'worlds_count';
let sortAsc = false;
let currentPage = 1;
let pageSize = 100;

const tableBody = document.getElementById('teamTableBody');
const searchInput = document.getElementById('searchInput');
const countryFilter = document.getElementById('countryFilter');
const minWorldsFilter = document.getElementById('minWorldsFilter');
const worldsYearFilter = document.getElementById('worldsYearFilter');
const resetBtn = document.getElementById('resetBtn');
const compareBtn = document.getElementById('compareBtn');
const comparisonPanel = document.getElementById('comparisonPanel');
const comparisonContent = document.getElementById('comparisonContent');
const closeComparisonBtn = document.getElementById('closeComparisonBtn');
const clearComparisonBtn = document.getElementById('clearComparisonBtn');
const selectedTeams = new Set();
let selectedComparisonYear = null;
const resultsCount = document.getElementById('resultsCount');
const pageSizeSelect = document.getElementById('pageSize');
const pageStatus = document.getElementById('pageStatus');
const firstPageBtn = document.getElementById('firstPageBtn');
const prevPageBtn = document.getElementById('prevPageBtn');
const nextPageBtn = document.getElementById('nextPageBtn');
const lastPageBtn = document.getElementById('lastPageBtn');
const sortHeaders = document.querySelectorAll('th[data-sort]');

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function normalizeCountry(value) {
  const country = String(value || 'Unknown').trim();
  return ['turkey', 'türkiye', 'turkiye', 'turkie'].includes(country.toLocaleLowerCase())
    ? 'Türkiye'
    : country || 'Unknown';
}

function populateCountries(data) {
  const countries = [...new Set(data.map(team => normalizeCountry(team.country)))]
    .sort((a, b) => a.localeCompare(b));

  countryFilter.replaceChildren(new Option('All Countries', 'all'));
  countries.forEach(country => countryFilter.add(new Option(country, country)));
}

function populateYears(data) {
  const years = [...new Set(data.flatMap(team => Array.isArray(team.years) ? team.years.map(Number) : []))]
    .filter(Number.isFinite).sort((a, b) => b - a);
  worldsYearFilter.replaceChildren(new Option('All Championship Years', 'all'));
  years.forEach(year => worldsYearFilter.add(new Option(String(year), String(year))));
}

function updateSortIndicators() {
  sortHeaders.forEach(header => {
    const active = header.dataset.sort === sortKey;
    header.querySelector('.sort-indicator').textContent = active ? (sortAsc ? '▲' : '▼') : '↕';
    header.setAttribute('aria-sort', active ? (sortAsc ? 'ascending' : 'descending') : 'none');
  });
}

function compareTeams(a, b) {
  const valueA = a[sortKey] ?? '';
  const valueB = b[sortKey] ?? '';
  let comparison;

  if (typeof valueA === 'number' && typeof valueB === 'number') {
    comparison = valueA - valueB;
  } else {
    comparison = String(valueA).localeCompare(String(valueB), undefined, { numeric: true, sensitivity: 'base' });
  }

  return (sortAsc ? comparison : -comparison) || Number(a.team) - Number(b.team);
}

function renderTable() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const selectedCountry = countryFilter.value;
  const minWorlds = Number(minWorldsFilter.value) || 0;
  const selectedYear = worldsYearFilter.value;

  const filtered = teams.filter(team => {
    const teamNum = String(team.team ?? '');
    const teamName = String(team.name ?? '').toLocaleLowerCase();
    const country = normalizeCountry(team.country);
    return (!query || teamNum.includes(query) || teamName.includes(query))
      && (selectedCountry === 'all' || country === selectedCountry)
      && Number(team.worlds_count || 0) >= minWorlds
      && (selectedYear === 'all' || (Array.isArray(team.years) && team.years.some(year => Number(year) === Number(selectedYear))));
  }).sort(compareTeams);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  currentPage = Math.min(currentPage, pageCount);
  const startIndex = (currentPage - 1) * pageSize;
  const pageTeams = filtered.slice(startIndex, startIndex + pageSize);
  const firstResult = filtered.length ? startIndex + 1 : 0;
  const lastResult = Math.min(startIndex + pageSize, filtered.length);

  resultsCount.textContent = filtered.length
    ? `Showing ${firstResult}–${lastResult} of ${filtered.length} matching teams (${teams.length} total)`
    : `Showing 0 of 0 matching teams (${teams.length} total)`;
  if (pageStatus) pageStatus.textContent = `Page ${currentPage} of ${pageCount}`;
  if (firstPageBtn) firstPageBtn.disabled = currentPage <= 1;
  if (prevPageBtn) prevPageBtn.disabled = currentPage <= 1;
  if (nextPageBtn) nextPageBtn.disabled = currentPage >= pageCount;
  if (lastPageBtn) lastPageBtn.disabled = currentPage >= pageCount;
  if (filtered.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="6" class="empty-state">No matching teams found.</td></tr>';
    return;
  }

  tableBody.innerHTML = pageTeams.map(team => {
    const years = Array.isArray(team.years) ? team.years : [];
    const chips = years.map(year => `<span class="year-chip">${escapeHtml(year)}</span>`).join('');
    const teamNumber = escapeHtml(team.team ?? '');
    const isSelected = selectedTeams.has(String(team.team));
    const selectionDisabled = selectedTeams.size >= 4 && !isSelected;
    return `<tr class="team-row" data-team-number="${teamNumber}" tabindex="0" aria-label="View team ${teamNumber} details">
      <td class="compare-cell"><input class="compare-checkbox" type="checkbox" value="${teamNumber}" aria-label="Add team ${teamNumber} to comparison" ${isSelected ? 'checked' : ''} ${selectionDisabled ? 'disabled' : ''}></td>
      <td><strong>${escapeHtml(team.team ?? '')}</strong></td>
      <td>${escapeHtml(team.name ?? '')}</td>
      <td>${escapeHtml(normalizeCountry(team.country))}</td>
      <td><strong>${escapeHtml(team.worlds_count ?? 0)}</strong></td>
      <td><div class="years-list">${chips}</div></td>
    </tr>`;
  }).join('');
  updateCompareButton();
}

function updateCompareButton() {
  compareBtn.textContent = `Compare teams (${selectedTeams.size})`;
  compareBtn.disabled = selectedTeams.size < 2;
}

function consecutiveStreak(years) {
  let best = 0;
  let currentRun = 0;
  let previous = null;
  for (const year of [...new Set(years.map(Number))].sort((a, b) => a - b)) {
    currentRun = previous === year - 1 ? currentRun + 1 : 1;
    best = Math.max(best, currentRun);
    previous = year;
  }
  return best;
}

function renderComparison() {
  const chosen = teams.filter(team => selectedTeams.has(String(team.team)));
  if (chosen.length < 2) {
    comparisonContent.innerHTML = '<p class="chart-empty">Select at least two teams to compare.</p>';
    return;
  }
  const allYears = chosen.flatMap(team => Array.isArray(team.years) ? team.years.map(Number).filter(Number.isFinite) : []);
  const attendedYears = [...new Set(allYears)].sort((a, b) => a - b);
  const rows = chosen.map(team => {
    const years = Array.isArray(team.years) ? team.years.map(Number) : [];
    return `<tr><th scope="row"><a href="team.html?team=frc${encodeURIComponent(team.team)}">${escapeHtml(team.team)} · ${escapeHtml(team.name || `Team ${team.team}`)}</a></th><td>${escapeHtml(team.worlds_count ?? years.length)}</td><td>${escapeHtml(normalizeCountry(team.country))}</td><td>${years.length ? Math.min(...years) : '—'}</td><td>${years.length ? Math.max(...years) : '—'}</td><td>${consecutiveStreak(years)}</td></tr>`;
  }).join('');
  const attendanceRows = attendedYears.map(year => `<tr class="comparison-year-row${selectedComparisonYear === year ? ' is-selected' : ''}" data-comparison-year="${year}"><th scope="row"><button type="button" class="comparison-year-button" aria-label="Show Worlds results and filter teams by ${year}">${year}</button></th>${chosen.map(team => {
    const attended = Array.isArray(team.years) && team.years.some(value => Number(value) === year);
    return `<td class="attendance-mark${attended ? ' is-attended' : ''}" aria-label="Team ${escapeHtml(team.team)} ${attended ? 'attended' : 'did not attend'} ${year}">${attended ? '✓' : '—'}</td>`;
  }).join('')}</tr>`).join('');
  comparisonContent.innerHTML = `<div class="table-wrap comparison-summary-wrap"><table class="comparison-table"><thead><tr><th>Team</th><th>Worlds appearances</th><th>Country</th><th>First year</th><th>Most recent year</th><th>Longest streak</th></tr></thead><tbody>${rows}</tbody></table></div>
    <h3 class="comparison-subtitle">Attendance by year</h3>
    <div class="table-wrap comparison-years-wrap"><table class="comparison-table comparison-years-table"><thead><tr><th scope="col">Year</th>${chosen.map(team => `<th scope="col">${escapeHtml(team.team)} · ${escapeHtml(team.name || `Team ${team.team}`)}</th>`).join('')}</tr></thead><tbody>${attendanceRows}</tbody></table></div>
    <p class="comparison-legend">✓ attended · — no appearance listed · Longest streak counts consecutive Championship seasons. Select a year for event details.</p>
    <div id="comparisonYearDetails" class="comparison-year-details" aria-live="polite"></div>`;
  if (selectedComparisonYear !== null) renderComparisonYearDetails(selectedComparisonYear);
}

function renderComparisonYearDetails(year) {
  const chosen = teams.filter(team => selectedTeams.has(String(team.team)));
  const details = document.getElementById('comparisonYearDetails');
  if (!details) return;
  const cards = chosen.map(team => {
    const results = (Array.isArray(team.worlds) ? team.worlds : []).filter(result => Number(result.year) === year);
    if (!results.length) {
      const attended = Array.isArray(team.years) && team.years.some(value => Number(value) === year);
      return `<article class="year-result-card"><h4>Team ${escapeHtml(team.team)} · ${escapeHtml(team.name || '')}</h4><p>${attended ? 'Attended this year, but event details are unavailable in the dataset.' : 'Did not attend this year.'}</p></article>`;
    }
    const events = results.map(result => {
      const rank = Number(result.rank);
      const fieldSize = Number(result.division_size);
      const hasPlace = result.rank !== null && result.rank !== undefined && Number.isFinite(rank);
      const hasField = result.division_size !== null && result.division_size !== undefined && Number.isFinite(fieldSize) && fieldSize > 0;
      const place = hasPlace ? (hasField ? `${escapeHtml(result.rank)} of ${escapeHtml(result.division_size)}` : `${escapeHtml(result.rank)} (division size unavailable)`) : 'Unavailable';
      const percentile = hasPlace && hasField
        ? (fieldSize <= 1 ? 100 : ((fieldSize - rank) / (fieldSize - 1)) * 100).toFixed(1) + '%'
        : 'Unavailable';
      const record = result.record && result.record.wins !== null
        ? `${escapeHtml(result.record.wins ?? 0)}–${escapeHtml(result.record.losses ?? 0)}–${escapeHtml(result.record.ties ?? 0)}`
        : 'Unavailable';
      const eventName = escapeHtml(result.event_name || result.event_key || 'Championship');
      const eventLabel = result.event_key
        ? `<a href="https://www.thebluealliance.com/event/${encodeURIComponent(result.event_key)}" target="_blank" rel="noopener noreferrer">${eventName}</a>`
        : eventName;
      return `<div class="year-event-result"><h5>${eventLabel}</h5><dl><div><dt>Place</dt><dd>${place}</dd></div><div><dt>Division percentile</dt><dd>${percentile}</dd></div><div><dt>Record</dt><dd>${record}</dd></div><div><dt>Matches</dt><dd>${result.matches_played == null ? 'Unavailable' : escapeHtml(result.matches_played)}</dd></div></dl></div>`;
    }).join('');
    return `<article class="year-result-card"><h4>Team ${escapeHtml(team.team)} · ${escapeHtml(team.name || '')}</h4>${events}</article>`;
  }).join('');
  details.innerHTML = `<h3>Worlds results for ${year}</h3><div class="year-result-grid">${cards}</div>`;
}

function openTeamPage(teamNumber) {
  window.location.href = `team.html?team=frc${encodeURIComponent(teamNumber)}`;
}

tableBody.addEventListener('change', event => {
  const checkbox = event.target.closest('.compare-checkbox');
  if (!checkbox) return;
  const teamNumber = checkbox.value;
  if (checkbox.checked && selectedTeams.size >= 4) {
    checkbox.checked = false;
    return;
  }
  if (checkbox.checked) selectedTeams.add(teamNumber);
  else selectedTeams.delete(teamNumber);
  updateCompareButton();
  tableBody.querySelectorAll('.compare-checkbox').forEach(box => {
    box.disabled = selectedTeams.size >= 4 && !box.checked;
  });
  if (!comparisonPanel.hidden) renderComparison();
});

tableBody.addEventListener('click', event => {
  if (event.target.closest('a, button, input, select, textarea')) return;
  const row = event.target.closest('tr[data-team-number]');
  if (row) openTeamPage(row.dataset.teamNumber);
});

tableBody.addEventListener('keydown', event => {
  if (event.target.closest('input, button, a, select, textarea')) return;
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const row = event.target.closest('tr[data-team-number]');
  if (!row) return;
  event.preventDefault();
  openTeamPage(row.dataset.teamNumber);
});

comparisonContent.addEventListener('click', event => {
  const yearRow = event.target.closest('tr[data-comparison-year]');
  if (!yearRow) return;
  const year = Number(yearRow.dataset.comparisonYear);
  if (!Number.isInteger(year)) return;
  selectedComparisonYear = year;
  worldsYearFilter.value = String(year);
  currentPage = 1;
  renderTable();
  renderComparisonYearDetails(year);
});

function initColumnResizing() {
  document.querySelectorAll('thead th').forEach(header => {
    if (header.querySelector('.col-resizer')) return;
    const resizer = document.createElement('span');
    resizer.className = 'col-resizer';
    resizer.setAttribute('aria-hidden', 'true');
    header.appendChild(resizer);

    resizer.addEventListener('pointerdown', event => {
      event.stopPropagation();
      event.preventDefault();
      const startX = event.clientX;
      const startWidth = header.getBoundingClientRect().width;
      const table = header.closest('table');
      resizer.classList.add('resizing');
      resizer.setPointerCapture?.(event.pointerId);

      const onMove = moveEvent => {
        header.style.width = `${Math.max(70, startWidth + moveEvent.clientX - startX)}px`;
        table.style.width = 'max(100%, 680px)';
      };
      const onUp = () => {
        resizer.classList.remove('resizing');
        resizer.removeEventListener('pointermove', onMove);
        resizer.removeEventListener('pointerup', onUp);
        resizer.removeEventListener('pointercancel', onUp);
      };
      resizer.addEventListener('pointermove', onMove);
      resizer.addEventListener('pointerup', onUp);
      resizer.addEventListener('pointercancel', onUp);
    });
    resizer.addEventListener('click', event => event.stopPropagation());
  });
}

async function loadTeams() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);
  try {
    const dataUrl = new URL('teams.json', document.baseURI);
    const response = await fetch(dataUrl, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('teams.json must contain an array.');
    teams = data.filter(team => team && typeof team === 'object');
    // If an older index.html is deployed without pagination controls, keep it usable.
    if (!pageSizeSelect) pageSize = Math.max(100, teams.length);
    populateCountries(teams);
    populateYears(teams);
    updateSortIndicators();
    renderTable();
    initColumnResizing();
  } catch (error) {
    const timedOut = error.name === 'AbortError';
    resultsCount.textContent = timedOut ? 'Team data request timed out' : 'Could not load team data';
    tableBody.innerHTML = `<tr><td colspan="6" class="empty-state">${timedOut ? 'Loading teams.json took over 20 seconds. Check your connection, then refresh the page.' : 'Could not load teams.json. Check your connection, then refresh the page.'}</td></tr>`;
    console.error('Failed to load teams.json:', error);
  } finally {
    clearTimeout(timeoutId);
  }
}

let searchTimer;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    currentPage = 1;
    renderTable();
  }, 120);
});
countryFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
minWorldsFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
worldsYearFilter.addEventListener('change', () => {
  currentPage = 1;
  selectedComparisonYear = worldsYearFilter.value === 'all' ? null : Number(worldsYearFilter.value);
  renderTable();
  if (!comparisonPanel.hidden) {
    if (selectedComparisonYear === null) {
      const details = document.getElementById('comparisonYearDetails');
      if (details) details.replaceChildren();
    } else {
      renderComparisonYearDetails(selectedComparisonYear);
    }
  }
});
pageSizeSelect?.addEventListener('change', () => {
  pageSize = Number(pageSizeSelect.value) || 100;
  currentPage = 1;
  renderTable();
});
firstPageBtn?.addEventListener('click', () => { currentPage = 1; renderTable(); });
prevPageBtn?.addEventListener('click', () => { currentPage = Math.max(1, currentPage - 1); renderTable(); });
nextPageBtn?.addEventListener('click', () => { currentPage += 1; renderTable(); });
lastPageBtn?.addEventListener('click', () => { currentPage = Number.MAX_SAFE_INTEGER; renderTable(); });
resetBtn.addEventListener('click', () => {
  searchInput.value = '';
  countryFilter.value = 'all';
  minWorldsFilter.value = '0';
  worldsYearFilter.value = 'all';
  selectedTeams.clear();
  selectedComparisonYear = null;
  tableBody.querySelectorAll('.compare-checkbox').forEach(checkbox => {
    checkbox.checked = false;
    checkbox.disabled = false;
  });
  comparisonPanel.hidden = true;
  updateCompareButton();
  if (pageSizeSelect) pageSize = Number(pageSizeSelect.value) || 100;
  currentPage = 1;
  renderTable();
});

compareBtn.addEventListener('click', () => {
  comparisonPanel.hidden = false;
  renderComparison();
  comparisonPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
closeComparisonBtn.addEventListener('click', () => { comparisonPanel.hidden = true; });
clearComparisonBtn.addEventListener('click', () => {
  selectedTeams.clear();
  updateCompareButton();
  renderTable();
  renderComparison();
});

function sortByHeader(header) {
  const key = header.dataset.sort;
  if (sortKey === key) sortAsc = !sortAsc;
  else {
    sortKey = key;
    sortAsc = key !== 'worlds_count';
  }
  currentPage = 1;
  updateSortIndicators();
  renderTable();
}

sortHeaders.forEach(header => {
  header.addEventListener('click', () => sortByHeader(header));
  header.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      sortByHeader(header);
    }
  });
});

async function loadDatasetRefreshBadge() {
  const badge = document.getElementById('datasetRefreshBadge');
  if (!badge) return;
  try {
    const response = await fetch(new URL('dataset_meta.json', document.baseURI), { cache: 'no-cache' });
    if (!response.ok) throw new Error('metadata unavailable');
    const metadata = await response.json();
    const date = metadata.updated_at ? new Date(metadata.updated_at) : null;
    badge.textContent = date && !Number.isNaN(date.getTime())
      ? `Dataset refreshed ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)}`
      : 'Dataset refresh date unavailable';
    badge.title = date ? `Last dataset refresh: ${date.toLocaleString()}` : 'Run the data update workflow to record the refresh date.';
  } catch {
    badge.textContent = 'Dataset refresh date unavailable';
    badge.title = 'Run the data update workflow to record the refresh date.';
  }
}

loadTeams();
loadDatasetRefreshBadge();
