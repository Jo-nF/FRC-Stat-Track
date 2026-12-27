let teams = [];
let sortKey = 'worlds_count';
let sortAsc = false;

const tableBody = document.getElementById('teamTableBody');
const searchInput = document.getElementById('searchInput');
const countryFilter = document.getElementById('countryFilter');
const minWorldsFilter = document.getElementById('minWorldsFilter');
const resetBtn = document.getElementById('resetBtn');
const resultsCount = document.getElementById('resultsCount');
const sortHeaders = document.querySelectorAll('th[data-sort]');

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function populateCountries(data) {
  const countries = [...new Set(data.map(team => String(team.country || 'Unknown')))]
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
    const country = String(team.country || 'Unknown');
    return (!query || teamNum.includes(query) || teamName.includes(query))
      && (selectedCountry === 'all' || country === selectedCountry)
      && Number(team.worlds_count || 0) >= minWorlds;
  }).sort(compareTeams);

  resultsCount.textContent = `Showing ${filtered.length} of ${teams.length} teams`;
  if (filtered.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="5" class="empty-state">No matching teams found.</td></tr>';
    return;
  }

  tableBody.innerHTML = filtered.map(team => {
    const years = Array.isArray(team.years) ? team.years : [];
    const chips = years.map(year => `<span class="year-chip">${escapeHtml(year)}</span>`).join('');
    return `<tr>
      <td><strong>${escapeHtml(team.team ?? '')}</strong></td>
      <td>${escapeHtml(team.name ?? '')}</td>
      <td>${escapeHtml(team.country || 'Unknown')}</td>
      <td><strong>${escapeHtml(team.worlds_count ?? 0)}</strong></td>
      <td><div class="years-list">${chips}</div></td>
    </tr>`;
  }).join('');
}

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
  try {
    const response = await fetch('teams.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('teams.json must contain an array.');
    teams = data.filter(team => team && typeof team === 'object');
    populateCountries(teams);
    updateSortIndicators();
    renderTable();
    initColumnResizing();
  } catch (error) {
    resultsCount.textContent = 'Could not load team data';
    tableBody.innerHTML = '<tr><td colspan="5" class="empty-state">Could not load teams.json. Please refresh the page and try again.</td></tr>';
    console.error('Failed to load teams.json:', error);
  }
}

searchInput.addEventListener('input', renderTable);
countryFilter.addEventListener('change', renderTable);
minWorldsFilter.addEventListener('change', renderTable);
resetBtn.addEventListener('click', () => {
  searchInput.value = '';
  countryFilter.value = 'all';
  minWorldsFilter.value = '0';
  renderTable();
});

function sortByHeader(header) {
  const key = header.dataset.sort;
  if (sortKey === key) sortAsc = !sortAsc;
  else {
    sortKey = key;
    sortAsc = key !== 'worlds_count';
  }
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

loadTeams();
