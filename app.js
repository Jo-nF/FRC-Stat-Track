let teams = [];
let sortKey = 'worlds_count';
let sortAsc = false;
let currentPage = 1;
let pageSize = 100;

const tableBody = document.getElementById('teamTableBody');
const searchInput = document.getElementById('searchInput');
const countryFilter = document.getElementById('countryFilter');
const minWorldsFilter = document.getElementById('minWorldsFilter');
const resetBtn = document.getElementById('resetBtn');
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

  const filtered = teams.filter(team => {
    const teamNum = String(team.team ?? '');
    const teamName = String(team.name ?? '').toLocaleLowerCase();
    const country = normalizeCountry(team.country);
    return (!query || teamNum.includes(query) || teamName.includes(query))
      && (selectedCountry === 'all' || country === selectedCountry)
      && Number(team.worlds_count || 0) >= minWorlds;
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
    tableBody.innerHTML = '<tr><td colspan="5" class="empty-state">No matching teams found.</td></tr>';
    return;
  }

  tableBody.innerHTML = pageTeams.map(team => {
    const years = Array.isArray(team.years) ? team.years : [];
    const chips = years.map(year => `<span class="year-chip">${escapeHtml(year)}</span>`).join('');
    const teamNumber = escapeHtml(team.team ?? '');
    return `<tr class="team-row" data-team-number="${teamNumber}" tabindex="0" aria-label="View team ${teamNumber} details">
      <td><strong>${escapeHtml(team.team ?? '')}</strong></td>
      <td>${escapeHtml(team.name ?? '')}</td>
      <td>${escapeHtml(normalizeCountry(team.country))}</td>
      <td><strong>${escapeHtml(team.worlds_count ?? 0)}</strong></td>
      <td><div class="years-list">${chips}</div></td>
    </tr>`;
  }).join('');
}

function openTeamPage(teamNumber) {
  window.location.href = `team.html?team=frc${encodeURIComponent(teamNumber)}`;
}

tableBody.addEventListener('click', event => {
  if (event.target.closest('a, button, input, select, textarea')) return;
  const row = event.target.closest('tr[data-team-number]');
  if (row) openTeamPage(row.dataset.teamNumber);
});

tableBody.addEventListener('keydown', event => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const row = event.target.closest('tr[data-team-number]');
  if (!row) return;
  event.preventDefault();
  openTeamPage(row.dataset.teamNumber);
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
    updateSortIndicators();
    renderTable();
    initColumnResizing();
  } catch (error) {
    const timedOut = error.name === 'AbortError';
    resultsCount.textContent = timedOut ? 'Team data request timed out' : 'Could not load team data';
    tableBody.innerHTML = `<tr><td colspan="5" class="empty-state">${timedOut ? 'Loading teams.json took over 20 seconds. Check your connection, then refresh the page.' : 'Could not load teams.json. Check your connection, then refresh the page.'}</td></tr>`;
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
  if (pageSizeSelect) pageSize = Number(pageSizeSelect.value) || 100;
  currentPage = 1;
  renderTable();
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
