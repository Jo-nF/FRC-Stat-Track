let teams = [];
let sortKey = 'worlds_count';
let sortAsc = false;

const tableBody = document.getElementById('teamTableBody');
const searchInput = document.getElementById('searchInput');
const countryFilter = document.getElementById('countryFilter');

// Load the JSON data
fetch('teams.json')
  .then(res => res.json())
  .then(data => {
    teams = data;
    populateCountries(teams);
    renderTable();
  })
  .catch(err => {
    tableBody.innerHTML = '<tr><td colspan="5">Error loading teams.json</td></tr>';
    console.error(err);
  });

function populateCountries(data) {
  const countries = [...new Set(data.map(t => t.country))].sort();
  countries.forEach(country => {
    const opt = document.createElement('option');
    opt.value = country;
    opt.textContent = country;
    countryFilter.appendChild(opt);
  });
}

function renderTable() {
  const query = searchInput.value.trim().toLowerCase();
  const selectedCountry = countryFilter.value;

  const filtered = teams
    .filter(t => {
      const matchesSearch =
        t.team.toString().includes(query) ||
        t.name.toLowerCase().includes(query);
      const matchesCountry =
        selectedCountry === 'all' || t.country === selectedCountry;
      return matchesSearch && matchesCountry;
    })
    .sort((a, b) => {
      let valA = a[sortKey];
      let valB = b[sortKey];
      if (typeof valA === 'string') {
        valA = valA.toLowerCase();
        valB = valB.toLowerCase();
      }
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });

  tableBody.innerHTML = filtered.map(t => `
    <tr>
      <td><strong>${t.team}</strong></td>
      <td>${t.name}</td>
      <td>${t.country}</td>
      <td>${t.worlds_count}</td>
      <td>${t.years.join(', ')}</td>
    </tr>
  `).join('');
}

searchInput.addEventListener('input', renderTable);
countryFilter.addEventListener('change', renderTable);

document.querySelectorAll('th[data-sort]').forEach(th => {
  th.addEventListener('click', () => {
    const key = th.dataset.sort;
    if (sortKey === key) {
      sortAsc = !sortAsc;
    } else {
      sortKey = key;
      sortAsc = key === 'team' || key === 'name' || key === 'country';
    }
    renderTable();
  });
});
