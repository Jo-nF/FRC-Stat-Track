let teams = [];
let sortKey = 'worlds_count';
let sortAsc = false;

const tableBody = document.getElementById('teamTableBody');
const searchInput = document.getElementById('searchInput');
const countryFilter = document.getElementById('countryFilter');
const minWorldsFilter = document.getElementById('minWorldsFilter');
const resetBtn = document.getElementById('resetBtn');
const resultsCount = document.getElementById('resultsCount');

function initColumnResizing() {
  const headers = document.querySelectorAll('thead th');

  headers.forEach(th => {
    if (th.querySelector('.col-resizer')) return;

    const resizer = document.createElement('div');
    resizer.className = 'col-resizer';
    th.appendChild(resizer);

    resizer.addEventListener('click', e => {
      e.stopPropagation();
    });

    resizer.addEventListener('pointerdown', e => {
      e.stopPropagation();
      e.preventDefault();

      const startX = e.clientX;
      const startWidth = th.getBoundingClientRect().width;
      resizer.classList.add('resizing');

      const onPointerMove = moveEvent => {
        const delta = moveEvent.clientX - startX;
        const newWidth = Math.max(70, startWidth + delta);
        th.style.width = `${newWidth}px`;
      };

      const onPointerUp = () => {
        resizer.classList.remove('resizing');
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
      };

      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', onPointerUp);
    });
  });
}


fetch('teams.json')
    .then(data => {
        teams = Array.isArray(data) ? data : [];
        populateCountries(teams);
        updateSortIndicators();
        initColumnResizing();
        renderTable();
  })

  .then(data => {
    teams = Array.isArray(data) ? data : [];
    populateCountries(teams);
    updateSortIndicators();
    renderTable();
  })
  .catch(err => {
    tableBody.innerHTML = '<tr><td colspan="5" class="empty-state">Could not load teams.json.</td></tr>';
    console.error(err);
  });

function populateCountries(data) {
  const countries = [...new Set(data.map(t => t.country || 'Unknown'))].sort();
  countryFilter.innerHTML = '<option value="all">All Countries</option>';
  countries.forEach(country => {
    const opt = document.createElement('option');
    opt.value = country;
    opt.textContent = country;
    countryFilter.appendChild(opt);
  });
}

function updateSortIndicators() {
  document.querySelectorAll('th[data-sort]').forEach(th => {
    const indicator = th.querySelector('.sort-indicator');
    if (!indicator) return;
    if (th.dataset.sort === sortKey) {
      indicator.textContent = sortAsc ? '▲' : '▼';
    } else {
      indicator.textContent = '↕';
    }
  });
}

function renderTable() {
  const query = searchInput.value.trim().toLowerCase();
  const selectedCountry = countryFilter.value;
  const minWorlds = Number(minWorldsFilter.value) || 0;

  const filtered = teams
    .filter(t => {
      const teamNum = String(t.team ?? '');
      const teamName = String(t.name ?? '').toLowerCase();
      const country = String(t.country ?? 'Unknown');
      const count = Number(t.worlds_count ?? 0);

      const matchesSearch = !query || teamNum.includes(query) || teamName.includes(query);
      const matchesCountry = selectedCountry === 'all' || country === selectedCountry;
      const matchesMin = count >= minWorlds;

      return matchesSearch && matchesCountry && matchesMin;
    })
    .sort((a, b) => {
      let valA = a[sortKey] ?? '';
      let valB = b[sortKey] ?? '';

      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();

      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return (a.team ?? 0) - (b.team ?? 0);
    });

  resultsCount.textContent = `Showing ${filtered.length} of ${teams.length} teams`;

  if (filtered.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="5" class="empty-state">No matching teams found.</td></tr>';
    return;
  }

  tableBody.innerHTML = filtered.map(t => {
    const years = Array.isArray(t.years) ? t.years : [];
    const chips = years.map(y => `<span class="year-chip">${y}</span>`).join('');

    return `
      <tr>
        <td><strong>${t.team ?? ''}</strong></td>
        <td>${t.name ?? ''}</td>
        <td>${t.country ?? 'Unknown'}</td>
        <td><strong>${t.worlds_count ?? 0}</strong></td>
        <td><div class="years-list">${chips}</div></td>
      </tr>
    `;
  }).join('');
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

document.querySelectorAll('th[data-sort]').forEach(th => {
  th.addEventListener('click', () => {
    const key = th.dataset.sort;
    if (sortKey === key) {
      sortAsc = !sortAsc;
    } else {
      sortKey = key;
      sortAsc = key === 'team' || key === 'name' || key === 'country';
    }
    updateSortIndicators();
    renderTable();
  });

function initColumnResizing() {
  const headers = document.querySelectorAll('thead th');

  headers.forEach(th => {
    // Avoid adding duplicate handles if called again
    if (th.querySelector('.col-resizer')) return;

    const resizer = document.createElement('div');
    resizer.className = 'col-resizer';
    th.appendChild(resizer);

    resizer.addEventListener('click', e => {
      // Prevent triggering a column sort when clicking the drag handle
      e.stopPropagation();
    });

    resizer.addEventListener('pointerdown', e => {
      e.stopPropagation();
      e.preventDefault();

      const startX = e.clientX;
      const startWidth = th.getBoundingClientRect().width;
      resizer.classList.add('resizing');

      const onPointerMove = moveEvent => {
        const delta = moveEvent.clientX - startX;
        const newWidth = Math.max(70, startWidth + delta);
        th.style.width = `${newWidth}px`;
      };

      const onPointerUp = () => {
        resizer.classList.remove('resizing');
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
      };

      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', onPointerUp);
    });
  });
}

});
