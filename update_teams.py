import json
import os
import tempfile
import urllib.error
import urllib.request

BASE_URL = "https://www.thebluealliance.com/api/v3"
OUTPUT_FILE = "teams.json"


def load_api_key():
    api_key = os.environ.get("TBA_API_KEY")
    if api_key:
        return api_key.strip()

    # Optional local-only configuration. Keep config.json out of version control.
    try:
        with open("config.json", encoding="utf-8") as config_file:
            config = json.load(config_file)
    except FileNotFoundError:
        config = {}
    return str(config.get("tba_api_key", "")).strip()


def tba_get(endpoint, api_key):
    request = urllib.request.Request(
        f"{BASE_URL}{endpoint}",
        headers={"X-TBA-Auth-Key": api_key, "User-Agent": "FRC-Stat-Track"},
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except (urllib.error.URLError, json.JSONDecodeError) as error:
        raise RuntimeError(f"Could not fetch {endpoint}: {error}") from error
    if not isinstance(payload, list):
        raise RuntimeError(f"Unexpected response from {endpoint}: expected a list")
    return payload


def is_worlds_event(event):
    # TBA event types 3 and 4 are Championship Finals and Championship Divisions.
    return event.get("event_type") in (3, 4)


def build_teams_data(api_key, start_year=1992, end_year=2026):
    teams_map = {}
    for year in range(start_year, end_year + 1):
        events = tba_get(f"/events/{year}/simple", api_key)
        for event in (item for item in events if is_worlds_event(item)):
            event_key = event.get("key")
            if not event_key:
                continue
            for team in tba_get(f"/event/{event_key}/teams/simple", api_key):
                team_number = team.get("team_number")
                if not isinstance(team_number, int):
                    continue
                entry = teams_map.setdefault(team_number, {
                    "team": team_number,
                    "name": team.get("nickname") or team.get("name") or f"Team {team_number}",
                    "country": team.get("country") or "Unknown",
                    "years_set": set(),
                })
                # A team can appear at more than one Championship event in a season.
                entry["years_set"].add(year)

    result = []
    for team_number in sorted(teams_map):
        entry = teams_map[team_number]
        years = sorted(entry["years_set"])
        result.append({
            "team": entry["team"],
            "name": entry["name"],
            "country": entry["country"],
            "worlds_count": len(years),
            "years": years,
        })
    return result


def write_teams_data(data, path=OUTPUT_FILE):
    if not data:
        raise RuntimeError("The API returned no teams; refusing to replace the existing dataset.")
    directory = os.path.dirname(os.path.abspath(path))
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=directory, delete=False) as file:
            temp_path = file.name
            json.dump(data, file, indent=2, ensure_ascii=False)
            file.write("\n")
        os.replace(temp_path, path)
    finally:
        if temp_path and os.path.exists(temp_path):
            os.unlink(temp_path)


if __name__ == "__main__":
    key = load_api_key()
    if not key:
        raise RuntimeError("Missing TBA_API_KEY environment variable or tba_api_key in config.json.")
    teams_data = build_teams_data(key)
    write_teams_data(teams_data)
    print(f"Wrote {len(teams_data)} teams to {OUTPUT_FILE}")
