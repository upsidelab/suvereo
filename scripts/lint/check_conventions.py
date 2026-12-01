"""Fail on violations of the conventions ruff has no rule for (see custom_checks.py) beyond the baseline.

Usage, from the repository root:
    python scripts/lint/check_conventions.py                    # check
    python scripts/lint/check_conventions.py --update-baseline  # record the current counts
"""

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

from custom_checks import run_custom_checks

ROOT = Path(__file__).resolve().parents[2]
BASELINE = ROOT / "scripts" / "lint" / "baseline.json"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--update-baseline", action="store_true")
    args = parser.parse_args()

    violations = run_custom_checks(ROOT)
    counts = Counter(violation.key for violation in violations)

    if args.update_baseline:
        BASELINE.write_text(json.dumps(dict(sorted(counts.items())), indent=2) + "\n")
        print(f"Baseline updated: {sum(counts.values())} existing violations.")
        return 0

    baseline = json.loads(BASELINE.read_text())
    new = [v for v in violations if counts[v.key] > baseline.get(v.key, 0)]
    if new:
        print("New code-convention violations (only the ones beyond the baseline fail):\n")
        print("\n".join(str(violation) for violation in sorted(new, key=str)))
        return 1

    fixed = sum(baseline.values()) - sum(counts.values())
    if fixed > 0:
        print(f"{fixed} baseline violations are fixed; run with --update-baseline to lock that in.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
