import json
import os
import urllib.error
import urllib.request

BASE_URL = "https://www.thebluealliance.com/api/v3"


def tba_get(endpoint: str, api_key: str):
  url = f"{BASE_URL}{endpoint}"
  req = urllib.request.Request(
      url,
      headers={
          "X-TBA-Auth-Key": api_key,
          "User-Agent": "FRC-Stat-Track",
      },
  )
  try:
    with urllib.request.urlopen(req, timeout=25) as resp:
      return json.loads(resp.read().decode("utf-8"))
  except urllib.error.HTTPError as e:
    print(f"HTTP {e.code} for {endpoint}")
    return None


def is_worlds_event(event: dict) -> bool:
  # TBA uses event_type 3 for Championship Finals and 4 for Championship Divisions.
  # Check actual TBA event payloads for your target seasons and adjust if needed.
  return event.get("event_type") in (3, 4)


def build_teams_data(api_key: str, start_year: int = 1992, end_year: int = 2026):
  teams_map = {}

  for year in range(start_year, end_year + 1):
    events = tba_get(f"/events/{year}/simple", api_key) or []
    worlds_events = [ev for ev in events if is_worlds_event(ev)]

    for ev in worlds_events:
      ev_key = ev.get("key")
      if not ev_key:
        continue
      ev_teams = tba_get(f"/event/{ev_key}/teams/simple", api_key) or []

      for t in ev_teams:
        team_num = t.get("team_number")
        if team_num is None:
          continue

        if team_num not in teams_map:
          teams_map[team_num] = {
              "team": team_num,
              "name": t.get("nickname") or t.get("name") or f"Team {team_num}",
              "country": t.get("country") or "Unknown",
              "years_set": set(),
          }
        teams_map[team_num]["years_set"].add(year)

  result = []
  for team_num in sorted(teams_map.keys()):
    entry = teams_map[team_num]
    years_sorted = sorted(entry["years_set"])
    result.append({
        "team": entry["team"],
        "name": entry["name"],
        "country": entry["country"],
        "worlds_count": len(years_sorted),
        "years": years_sorted,
    })

  return result


if __name__ == "__main__":
  api_key = os.environ.get("TBA_API_KEY")
  if not api_key:
    raise RuntimeError("Missing TBA_API_KEY environment variable.")

  teams_data = build_teams_data(api_key)
  with open("teams.json", "w", encoding="utf-8") as f:
    json.dump(teams_data, f, indent=2)

  print(f"Wrote {len(teams_data)} teams to teams.json")
