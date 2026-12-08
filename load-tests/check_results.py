#!/usr/bin/env python3
"""Lit le fichier .jtl de JMeter (CSV), affiche un tableau par requête et échoue si un seuil est dépassé.

Seuils (variables d'environnement) : MAX_ERROR_PCT (défaut 1), MAX_P95_MS (défaut 3000)."""
import csv
import math
import os
import sys
from collections import defaultdict


def percentile(values: list[int], pct: float) -> int:
    ordered = sorted(values)
    return ordered[max(0, math.ceil(pct / 100 * len(ordered)) - 1)]


def main(path: str) -> int:
    max_error = float(os.environ.get("MAX_ERROR_PCT", "1"))
    max_p95 = float(os.environ.get("MAX_P95_MS", "3000"))
    elapsed, failures = defaultdict(list), defaultdict(int)
    with open(path, newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            elapsed[row["label"]].append(int(row["elapsed"]))
            if row["success"] != "true":
                failures[row["label"]] += 1
    if not elapsed:
        print("Aucun échantillon dans", path, file=sys.stderr)
        return 1

    print(f"{'Requête':<28}{'n':>7}{'erreurs':>10}{'p50 ms':>9}{'p95 ms':>9}{'max ms':>9}")
    bad = []
    for label, values in elapsed.items():
        error_pct = 100 * failures[label] / len(values)
        p95 = percentile(values, 95)
        print(f"{label:<28}{len(values):>7}{error_pct:>9.1f}%{percentile(values, 50):>9}{p95:>9}{max(values):>9}")
        if error_pct > max_error:
            bad.append(f"{label} : {error_pct:.1f} % d'erreurs (seuil {max_error} %)")
        if p95 > max_p95:
            bad.append(f"{label} : p95 {p95} ms (seuil {max_p95:.0f} ms)")
    for line in bad:
        print("SEUIL DÉPASSÉ -", line, file=sys.stderr)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
