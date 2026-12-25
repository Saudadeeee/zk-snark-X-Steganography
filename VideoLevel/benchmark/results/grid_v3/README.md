# Balanced evaluation grid (parameter set `bdlop-open-128-v3`)

Written by `benchmark/latticezk_grid.py`. The grid holds the same four clips
(city, crew, harbour, soccer) at QCIF, CIF and 4CIF and at QP 18, 22 and 28,
100 frames each. The smaller pictures are scaled down from the same 4CIF source,
so the content does not change between cells. Every one of the 36 cells gets the
same test cases:

| File | Content |
|---|---|
| `capacity-magnitude_{clip}_{res}_q{qp}.json` | Capacity of the magnitude-LSB carriers |
| `capacity-t1_{clip}_{res}_q{qp}.json` | Capacity of the T1 sign carriers |
| `e2e_{clip}_{res}_q{qp}.json` | Embedding, blind verification, replay test, one-bit tamper test, quality (T1 carriers, registered envelope) |
| `steg_{res}_q{qp}.json` | Learned steganalysis over the four clips of one condition, leave-one-clip-out |
| `order-geo_{clip}_{res}_q22.json` | The end-to-end case at QP 22 again, with the T1 order that reads the picture size from the stream (`--carrier t1-geo`, no attack tests). Only its quality is compared with `e2e_*_q22.json` (`--order`) |

The default T1 order assumes a CIF picture (`src/core/carrier_order.py`), so its
low-drift rows are misplaced at QCIF and 4CIF. The `order-geo_*` runs measure
what this costs.

Several cells run at the same time, so the timings in these files are not
benchmarks. Timings quoted in the report come from `benchmark/results/v3/`.
