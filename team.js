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

function getAttendanceStreaks(years) {
  const attended = [...new Set(years.map(Number).filter(Number.isInteger))].sort((a, b) => a - b);
  let longest = 0;
  let run = 0;
  let previous = null;
  for (const year of attended) {
    run = previous === year - 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = year;
  }

  const currentYear = new Date().getFullYear();
  const attendedSet = new Set(attended);
  let current = 0;
  for (let year = currentYear; attendedSet.has(year); year -= 1) current += 1;
  return { longest, current };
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
  const height = 250;
  const left = 66;
  const right = width - 20;
  const top = 20;
  const bottom = height - 42;
  const plotWidth = right - left;
  const slotWidth = plotWidth / ranked.length;
  const barWidth = Math.max(9, Math.min(25, slotWidth - 6));
  const percentile = result => {
    const rank = Number(result.rank);
    const fieldSize = Number(result.division_size);
    return fieldSize <= 1 ? 100 : ((fieldSize - rank) / (fieldSize - 1)) * 100;
  };
  const yFor = value => bottom - (value / 100) * (bottom - top);
  const grid = [0, 25, 50, 75, 100].map(value => {
    const y = yFor(value);
    return `<line x1="${left}" y1="${y.toFixed(1)}" x2="${right}" y2="${y.toFixed(1)}" class="chart-grid" />
      <text x="${left - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="chart-label">${value}%</text>`;
  }).join('');
  const bars = ranked.map((result, index) => {
    const value = percentile(result);
    const x = left + index * slotWidth + (slotWidth - barWidth) / 2;
    const barHeight = Math.max(2, (value / 100) * (bottom - top));
    const y = bottom - barHeight;
    // All valid bars have enough height for a compact label; keep labels inside.
    const labelY = Math.min(bottom - 6, y + 13);
    const labelClass = 'rank-bar-label inside';
    const label = `${result.year}: place ${result.rank} of ${result.division_size}, ${value.toFixed(1)}% percentile${result.event_name ? ` at ${result.event_name}` : ''}`;
    return `<g><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barHeight.toFixed(1)}" rx="3" class="rank-bar"><title>${escapeHtml(label)}</title></rect><text x="${(x + barWidth / 2).toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" class="${labelClass}">${Math.round(value)}%</text></g>`;
  }).join('');
  const tickIndices = [...new Set([0, Math.floor((ranked.length - 1) / 2), ranked.length - 1])];
  const ticks = tickIndices.map(index => {
    const x = left + index * slotWidth + slotWidth / 2;
    return `<text x="${x.toFixed(1)}" y="${height - 14}" text-anchor="middle" class="chart-label">${escapeHtml(ranked[index].year)}</text>`;
  }).join('');

  chart.classList.add('rank-chart');
  chart.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Bar chart of Worlds division percentile by year. Higher bars indicate a better placement. Each bar is labeled with the percentile.">
    ${grid}
    <line x1="${left}" y1="${top}" x2="${left}" y2="${bottom}" class="chart-axis" />
    ${bars}${ticks}
  </svg>
  <p class="chart-caption">Division percentile is the share of the division ranked below the team. Hover a bar for exact place and event.</p>`;
}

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

function renderResults(worlds) {
  const body = document.getElementById('worldsResults');
  if (!worlds.length) {
    body.innerHTML = '<tr><td colspan="6" class="empty-state">The current dataset includes attendance years but not event rankings yet. Run the data update workflow to add rankings.</td></tr>';
    return;
  }

  body.innerHTML = [...worlds].sort((a, b) => b.year - a.year || String(a.event_name).localeCompare(String(b.event_name)))
    .map(result => {
      const record = result.record;
      const percentile = result.division_size && result.rank != null
        ? (Number(result.division_size) <= 1
          ? 100
          : ((Number(result.division_size) - Number(result.rank)) / (Number(result.division_size) - 1)) * 100)
        : null;
      const recordText = record && record.wins !== null
        ? `${escapeHtml(record.wins ?? 0)}–${escapeHtml(record.losses ?? 0)}–${escapeHtml(record.ties ?? 0)}`
        : '—';
      const eventLabel = escapeHtml(result.event_name || result.event_key || 'Championship');
      const eventCell = result.event_key
        ? `<a href="https://www.thebluealliance.com/event/${encodeURIComponent(result.event_key)}" target="_blank" rel="noopener noreferrer">${eventLabel}</a>`
        : eventLabel;
      return `<tr>
        <td>${escapeHtml(result.year)}</td>
        <td>${eventCell}</td>
        <td>${result.rank == null ? '—' : (result.division_size ? `${escapeHtml(result.rank)} of ${escapeHtml(result.division_size)}` : `${escapeHtml(result.rank)} (division size unavailable)`)}</td>
        <td>${percentile == null ? '—' : `${percentile.toFixed(1)}%`}</td>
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
  const streaks = getAttendanceStreaks(years);
  document.getElementById('attendanceStreaks').innerHTML = `<span><strong>Longest streak:</strong> ${streaks.longest} ${streaks.longest === 1 ? 'year' : 'years'}</span><span><strong>Current streak:</strong> ${streaks.current} ${streaks.current === 1 ? 'year' : 'years'}</span>`;
  document.getElementById('tbaTeamLink').href = `https://www.thebluealliance.com/team/${team.team}`;
  drawAttendanceChart(years);
  drawRankChart(worlds);
  renderResults(worlds);
  loadDatasetRefreshBadge();

  if (!worlds.length || !team.state_prov) {
    const note = document.getElementById('dataNote');
    note.hidden = false;
    note.textContent = 'Some event rankings or location details are missing from this dataset. Run the updated data workflow to refresh the available data.';
  }
}

loadTeam().catch(error => {
  document.getElementById('teamName').textContent = 'Team details unavailable';
  document.getElementById('teamLocation').textContent = error.message;
  document.getElementById('worldsResults').innerHTML = '<tr><td colspan="6" class="empty-state">Could not load team details. Return to the tracker and try again.</td></tr>';
  console.error('Could not load team details:', error);
});
