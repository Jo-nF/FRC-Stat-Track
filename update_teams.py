import json
import os
import tempfile
import urllib.error
import urllib.request
from datetime import date, datetime, timezone

BASE_URL = "https://www.thebluealliance.com/api/v3"
OUTPUT_FILE = "teams.json"
METADATA_FILE = "dataset_meta.json"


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
    return expect_type(payload, list, endpoint)


def tba_get_object(endpoint, api_key, missing_ok=False):
    request = urllib.request.Request(
        f"{BASE_URL}{endpoint}",
        headers={"X-TBA-Auth-Key": api_key, "User-Agent": "FRC-Stat-Track"},
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        if missing_ok and error.code == 404:
            return {}
        raise RuntimeError(f"Could not fetch {endpoint}: {error}") from error
    except (urllib.error.URLError, json.JSONDecodeError) as error:
        raise RuntimeError(f"Could not fetch {endpoint}: {error}") from error
    return expect_type(payload, dict, endpoint)


def expect_type(payload, expected_type, endpoint):
    if not isinstance(payload, expected_type):
        raise RuntimeError(
            f"Unexpected response from {endpoint}: "
            f"expected {expected_type.__name__}"
        )
    return payload


def normalize_country(value):
    country = str(value or "Unknown").strip()
    if country.casefold() in {"turkey", "türkiye", "turkiye", "turkie"}:
        return "Türkiye"
    return country or "Unknown"


def is_worlds_event(event):
    # TBA event types 3 and 4 are Championship Finals and Championship Divisions.
    return event.get("event_type") in (3, 4)


def build_teams_data(api_key, start_year=1992, end_year=None):
    if end_year is None:
        end_year = date.today().year

    teams_map = {}

    for year in range(start_year, end_year + 1):
        events = tba_get(f"/events/{year}/simple", api_key)

        for event in (item for item in events if is_worlds_event(item)):
            event_key = event.get("key")
            if not event_key:
                continue

            event_teams = tba_get(
                f"/event/{event_key}/teams/simple",
                api_key,
            )
            rankings_data = tba_get_object(
                f"/event/{event_key}/rankings",
                api_key,
                missing_ok=True,
            )
            rankings = rankings_data.get("rankings") or []
            rank_by_key = {
                row.get("team_key"): row
                for row in rankings
                if isinstance(row, dict) and row.get("team_key")
            }

            for team in event_teams:
                team_number = team.get("team_number")
                if not isinstance(team_number, int):
                    continue

                entry = teams_map.setdefault(
                    team_number,
                    {
                        "team": team_number,
                        "name": (
                            team.get("nickname")
                            or team.get("name")
                            or f"Team {team_number}"
                        ),
                        "city": team.get("city") or "",
                        "country": normalize_country(team.get("country")),
                        "state_prov": team.get("state_prov") or "",
                        "years_set": set(),
                        "worlds": [],
                    },
                )

                # Keep the latest non-empty location data from a Worlds roster.
                entry["city"] = team.get("city") or entry["city"]
                entry["state_prov"] = (
                    team.get("state_prov") or entry["state_prov"]
                )
                entry["country"] = normalize_country(team.get("country") or entry["country"])

                # A team can appear at more than one Championship event in a season.
                entry["years_set"].add(year)

                team_key = team.get("key") or f"frc{team_number}"
                ranking = rank_by_key.get(team_key, {})
                record = ranking.get("record") or {}

                entry["worlds"].append(
                    {
                        "year": year,
                        "event_key": event_key,
                        "event_name": (
                            event.get("name")
                            or event.get("short_name")
                            or event_key
                        ),
                        "rank": ranking.get("rank"),
                        "division_size": len(rankings) or len(event_teams),
                        "matches_played": ranking.get("matches_played"),
                        "record": {
                            "wins": record.get("wins"),
                            "losses": record.get("losses"),
                            "ties": record.get("ties"),
                        }
                        if record
                        else None,
                    }
                )

    # Build current-season district membership from district rosters.
    district_by_team = {}
    districts = tba_get(f"/districts/{end_year}", api_key)

    for district in districts:
        district_key = district.get("key")
        if not district_key:
            continue

        district_name = (
            district.get("display_name")
            or district.get("name")
            or district.get("abbreviation")
            or district_key
        )

        team_keys = tba_get(
            f"/district/{district_key}/teams/keys",
            api_key,
        )
        for team_key in team_keys:
            district_by_team[team_key] = district_name

    result = []

    for team_number in sorted(teams_map):
        entry = teams_map[team_number]
        years = sorted(entry["years_set"])
        worlds = sorted(
            entry["worlds"],
            key=lambda item: (item["year"], item["event_name"]),
        )
        team_key = f"frc{team_number}"

        result.append(
            {
                "team": entry["team"],
                "team_key": team_key,
                "name": entry["name"],
                "city": entry["city"],
                "country": entry["country"],
                "state_prov": entry["state_prov"],
                "district": district_by_team.get(team_key, ""),
                "district_year": end_year,
                "worlds_count": len(years),
                "years": years,
                "worlds": worlds,
            }
        )

    return result


def write_teams_data(data, path=OUTPUT_FILE):
    if not data:
        raise RuntimeError(
            "The API returned no teams; refusing to replace the existing dataset."
        )

    directory = os.path.dirname(os.path.abspath(path))
    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(
            "w",
            encoding="utf-8",
            dir=directory,
            delete=False,
        ) as file:
            temp_path = file.name
            json.dump(data, file, indent=2, ensure_ascii=False)
            file.write("\n")

        os.replace(temp_path, path)
    finally:
        if temp_path and os.path.exists(temp_path):
            os.unlink(temp_path)


def write_dataset_metadata(path=METADATA_FILE):
    metadata = {"updated_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    with open(path, "w", encoding="utf-8") as file:
        json.dump(metadata, file, indent=2)
        file.write("\n")


if __name__ == "__main__":
    key = load_api_key()
    if not key:
        raise RuntimeError(
            "Missing TBA_API_KEY environment variable or "
            "tba_api_key in config.json."
        )

    teams_data = build_teams_data(key)
    write_teams_data(teams_data)
    write_dataset_metadata()
    print(f"Wrote {len(teams_data)} teams to {OUTPUT_FILE}")
