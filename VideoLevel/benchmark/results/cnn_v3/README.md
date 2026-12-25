# CNN steganalysis of the v3 clips

CNN detector runs on stego videos made with the default parameter set `bdlop-open-128-v3`
(registered envelope, 8 741 B), December 2026. Made with
`benchmark/latticezk_cnn_steganalysis.py` on an NVIDIA GeForce RTX 3050 Laptop GPU
(torch 2.11.0+cu128). The network, its hyperparameters and the seeds are those of the
earlier run in `../cnn_v1/`.

Covers: CIF, QP 22, all-intra.

| Set | Clips |
|---|---|
| `magnitude_v3` (magnitude-LSB) | container, coastguard, hall, deadline |
| `t1_spread` (T1 sign, spread) | container, coastguard, hall, city |

The v1 magnitude set had a fifth clip, city. The v3 registered envelope does not fit in the
magnitude carriers of the city cover, so magnitude means over all clips are not taken over the
same clips in the two runs. Compare them clip by clip.

| File | Content |
|---|---|
| `cnn_<carrier>_loco.json` | leave-one-clip-out: the test clip is never seen in training |
| `cnn_<carrier>_paired.json` | a random half of the frame pairs of every clip for training, the other half for the test |
| `*_seed2.json` | the same with a second training seed |
| `*_margin_a2.json` | paired split with the embedding change amplified twice (stress test, not the real strength) |
| `e2e_city_cif_q22_reg_t1_spread.json` | end-to-end report of the city T1 clip, which the v3 sweep did not include |

`P_E` = 0.5 means that the detector is guessing, 0 means that it makes no error. The values
hold for this network, these clips and this training size (at most about a thousand frame pairs a fold).
They do not bound what a stronger detector can reach.

To repeat a run, with the stego videos of the v3 sweep in `tmp/v3/` and the end-to-end reports
of the clips above in one folder:

```bash
python -m benchmark.latticezk_cnn_steganalysis --reports-dir REPORTS dataset --set magnitude_v3
python -m benchmark.latticezk_cnn_steganalysis --reports-dir REPORTS train --set magnitude_v3 --protocol paired --output benchmark/results/cnn_v3/cnn_magnitude_paired.json
```
