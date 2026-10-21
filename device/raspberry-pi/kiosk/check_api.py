#!/usr/bin/env python3
"""Read-only connection checker for the public PERFUMIA API. Creates no orders."""
from __future__ import annotations

import sys

from api_client import ApiError, api_origin, catalog_snapshot


def main() -> int:
    try:
        origin = api_origin()
        print('PERFUMIA API:', origin)
        data = catalog_snapshot()
        active = data['allPerfumes']
        available = data['perfumes']
        families = sorted({p.get('fragranceFamily', '').strip() for p in active
                           if isinstance(p.get('fragranceFamily'), str) and p['fragranceFamily'].strip()})
        notes = sorted({n.strip() for p in active for n in (p.get('notes') or [])
                        if isinstance(n, str) and n.strip()})
        print('API reachable: YES')
        print('Public records returned:', data['total'])
        print('Active perfumes:', data['active'])
        print('In-stock perfumes (eligible for matching):', len(available))
        print('Active perfumes without available stock:', data['unavailable'])
        print('Fragrance families in active catalog:', len(families))
        print('Fragrance notes in active catalog:', len(notes))
        for perfume in active[:5]:
            print('Example:', repr(str(perfume.get('name', '?'))[:45]),
                  '| inStock=', perfume.get('inStock'),
                  '| availableStock=', perfume.get('availableStock'))
        if not active:
            print('NEXT: Production API has no active perfumes. Check active flags and Railway DB env vs admin DB.')
        elif not available:
            print('NEXT: Records ARE visible, but all physical bin quantities are zero/reserved. Restock in admin bins.')
        elif not families or not notes:
            print('NEXT: Add fragranceFamily/notes to your active perfume records.')
        else:
            print('Catalog is ready for matching; no test order was created.')
        return 0
    except ApiError as exc:
        print('API reachable: NOT CONFIRMED')
        print('Reason:', str(exc))
        print('NEXT: Test Wi-Fi/DNS and Railway deployment from the Raspberry Pi.')
        return 1


if __name__ == '__main__':
    sys.exit(main())
