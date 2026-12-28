const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const normalizeCountry = value => {
  const country = String(value || 'Unknown').trim();
  return ['turkey', 'türkiye', 'turkiye', 'turkie'].includes(country.toLocaleLowerCase())
    ? 'Türkiye'
    : country || 'Unknown';
};

function drawAttendanceChart(years) {
  const startYear = 1992;
  const lastYear = Math.max(new Date().getFullYear(), ...years, startYear);
  const totalYears = lastYear - startYear + 1;
  const width = 820;
  const height = 136;
  const left = 24;
  const right = width - 20;
  const plotWidth = right - left;
  const slotWidth = plotWidth / totalYears;
  const barWidth = Math.max(4, Math.min(16, slotWidth - 4));
  const attended = new Set(years.map(Number));
  const bars = Array.from({ length: totalYears }, (_, index) => {
    const year = startYear + index;
    const yes = attended.has(year);
    const x = left + index * slotWidth + (slotWidth - barWidth) / 2;
    const barHeight = yes ? 62 : 7;
    const y = 88 - barHeight;
    return `<rect x="${x.toFixed(1)}" y="${y}" width="${barWidth.toFixed(1)}" height="${barHeight}" rx="3" class="attendance-bar${yes ? ' attended' : ''}"><title>${year}: ${yes ? 'attended' : 'no appearance'}</title></rect>`;
  }).join('');
  const tickYears = [...new Set([startYear, 2000, 2010, 2020, lastYear])].filter(year => year <= lastYear);
  const ticks = tickYears.map(year => {
    const x = left + ((year - startYear) + .5) * slotWidth;
    return `<text x="${x.toFixed(1)}" y="112" text-anchor="middle" class="chart-label">${year}</text>`;
  }).join('');

  document.getElementById('attendanceChart').innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Championship attendance from ${startYear} through ${lastYear}; highlighted bars indicate attended seasons">
    <line x1="${left}" y1="89" x2="${right}" y2="89" class="chart-axis" />
    ${bars}${ticks}
  </svg>`;
}

function drawRankChart(worlds) {
  const ranked = worlds.filter(result => Number.isFinite(Number(result.rank))
      && Number.isFinite(Number(result.division_size))
      && result.rank !== null
      && Number(result.division_size) > 0)
    .sort((a, b) => a.year - b.year);
  const chart = document.getElementById('rankChart');
  if (!ranked.length) {
    chart.innerHTML = '<p class="chart-empty">Place out of division will appear after the dataset is refreshed with division sizes.</p>';
    return;
  }

  const width = 820;
  const height = 220;
  const left = 54;
  const right = width - 24;
  const top = 24;
  const bottom = height - 38;
  const firstYear = Math.min(...ranked.map(result => result.year));
  const lastYear = Math.max(...ranked.map(result => result.year));
  const xFor = year => firstYear === lastYear ? (left + right) / 2 : left + ((year - firstYear) / (lastYear - firstYear)) * (right - left);
  // Normalize each placement against its own division size; 0% is first and 100% is last.
  const placement = result => (Number(result.rank) - 1) / Math.max(1, Number(result.division_size) - 1);
  const yFor = result => top + placement(result) * (bottom - top);
  const points = ranked.map(result => `${xFor(result.year).toFixed(1)},${yFor(result).toFixed(1)}`);
  const line = points.length > 1 ? `<polyline points="${points.join(' ')}" class="rank-line" />` : '';
  const marks = ranked.map(result => {
    const x = xFor(result.year);
    const y = yFor(result);
    const label = `${result.year}: ${result.rank} of ${result.division_size}${result.event_name ? ` at ${result.event_name}` : ''}`;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" class="rank-point"><title>${escapeHtml(label)}</title></circle>`;
  }).join('');
  const ticks = [...new Set([firstYear, Math.round((firstYear + lastYear) / 2), lastYear])].map(year => {
    const x = xFor(year);
    return `<text x="${x.toFixed(1)}" y="${height - 12}" text-anchor="middle" class="chart-label">${year}</text>`;
  }).join('');

  chart.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Worlds division place per year, shown as rank out of the number of ranked teams.">
    <line x1="${left}" y1="${top}" x2="${left}" y2="${bottom}" class="chart-axis" />
    <line x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}" class="chart-axis" />
    <text x="${left - 10}" y="${top + 4}" text-anchor="end" class="chart-label">1st</text>
    <text x="${left - 10}" y="${((top + bottom) / 2) + 4}" text-anchor="end" class="chart-label">middle</text>
    <text x="${left - 10}" y="${bottom + 4}" text-anchor="end" class="chart-label">last</text>
    ${line}${marks}${ticks}
  </svg>
  <p class="chart-caption">Each point is shown relative to its division size. Exact place appears in the tooltip and table.</p>`;
}

function renderResults(worlds) {
  const body = document.getElementById('worldsResults');
  if (!worlds.length) {
    body.innerHTML = '<tr><td colspan="5" class="empty-state">The current dataset includes attendance years but not event rankings yet. Run the data update workflow to add rankings.</td></tr>';
    return;
  }

  body.innerHTML = [...worlds].sort((a, b) => b.year - a.year || String(a.event_name).localeCompare(String(b.event_name)))
    .map(result => {
      const record = result.record;
      const recordText = record && record.wins !== null
        ? `${record.wins ?? 0}–${record.losses ?? 0}–${record.ties ?? 0}`
        : '—';
      const eventLabel = escapeHtml(result.event_name || result.event_key || 'Championship');
      const eventCell = result.event_key
        ? `<a href="https://www.thebluealliance.com/event/${encodeURIComponent(result.event_key)}" target="_blank" rel="noopener noreferrer">${eventLabel}</a>`
        : eventLabel;
      return `<tr>
        <td>${escapeHtml(result.year)}</td>
        <td>${eventCell}</td>
        <td>${result.rank == null ? '—' : (result.division_size ? `${escapeHtml(result.rank)} of ${escapeHtml(result.division_size)}` : `${escapeHtml(result.rank)} (division size unavailable)`)}</td>
        <td>${recordText}</td>
        <td>${result.matches_played == null ? '—' : escapeHtml(result.matches_played)}</td>
      </tr>`;
    }).join('');
}

async function loadTeam() {
  const teamKey = new URLSearchParams(window.location.search).get('team') || '';
  const teamNumber = teamKey.replace(/^frc/i, '');
  const response = await fetch(new URL('teams.json', document.baseURI));
  if (!response.ok) throw new Error(`Could not load teams.json (HTTP ${response.status})`);
  const teams = await response.json();
  const team = teams.find(item => String(item.team) === teamNumber);
  if (!team) throw new Error(`Team ${teamNumber || '(missing number)'} was not found.`);

  const years = Array.isArray(team.years) ? team.years : [];
  const worlds = Array.isArray(team.worlds) ? team.worlds : [];
  document.title = `FRC ${team.team} ${team.name} | Worlds Appearance Tracker`;
  document.getElementById('teamNumber').textContent = `FRC TEAM ${team.team}`;
  document.getElementById('teamName').textContent = team.name || `Team ${team.team}`;
  document.getElementById('teamLocation').textContent = [team.city, team.state_prov, normalizeCountry(team.country)].filter(Boolean).join(', ');
  document.getElementById('teamState').textContent = team.state_prov || 'Not listed';
  document.getElementById('teamDistrict').textContent = team.district
    ? `${team.district} (${team.district_year || 'current season'})`
    : 'No current district membership';
  document.getElementById('teamWorldsCount').textContent = String(team.worlds_count ?? years.length);
  document.getElementById('attendanceYears').textContent = years.length
    ? `Attended: ${years.join(', ')}`
    : 'No Championship appearances are listed.';
  document.getElementById('tbaTeamLink').href = `https://www.thebluealliance.com/team/${team.team}`;
  drawAttendanceChart(years);
  drawRankChart(worlds);
  renderResults(worlds);

  if (!worlds.length || !team.state_prov) {
    const note = document.getElementById('dataNote');
    note.hidden = false;
    note.textContent = 'Some event rankings or location details are missing from this dataset. Run the updated data workflow to refresh the available data.';
  }
}

loadTeam().catch(error => {
  document.getElementById('teamName').textContent = 'Team details unavailable';
  document.getElementById('teamLocation').textContent = error.message;
  document.getElementById('worldsResults').innerHTML = '<tr><td colspan="5" class="empty-state">Could not load team details. Return to the tracker and try again.</td></tr>';
  console.error('Could not load team details:', error);
});
