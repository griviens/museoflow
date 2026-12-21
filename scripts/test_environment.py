"""Shared configuration for smoke tests against the local Compose gateway."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import os
import sys


def load_env():
    path = Path(__file__).resolve().parents[1] / '.env'
    values = {}
    if path.exists():
        for line in path.read_text().splitlines():
            if '=' in line and not line.lstrip().startswith('#'):
                name, value = line.split('=', 1)
                values[name.strip()] = value.strip().strip('"\'')
    return {**values, **os.environ}


def base_url():
    env = load_env()
    return (sys.argv[1] if len(sys.argv) > 1
            else env.get('BASE_URL') or f"https://localhost:{env.get('APP_PORT') or 3000}").rstrip('/')


def fixture_period():
    now = datetime.now(timezone.utc)
    return {
        'availableFrom': (now - timedelta(days=1)).isoformat(),
        'availableUntil': (now + timedelta(days=30)).isoformat(),
    }
