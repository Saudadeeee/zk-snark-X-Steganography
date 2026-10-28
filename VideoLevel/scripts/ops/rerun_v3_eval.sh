#!/usr/bin/env bash
# Targeted re-run of the evaluation under bdlop-open-128-v3 (registered envelope
# 8 741 B, in-band 16 421 B).  The published tables in benchmark/results/q2 are
# v1 (7 589 B); this run writes to benchmark/results/q2_v3 so the two never mix.
#
# Scope (benchmark/latticezk_q2_cases_v3.json): the CIF rows of tab:e2e and
# tab:steg-classical (magnitude, T1, in-band, QP 18), then the 4CIF main rows.
# Left out: 4CIF density variants, CNN steganalysis, GOP and HD runs, capacity
# scans.  Capacity does not depend on the parameter set, so the v1 scans of the
# same (hash-checked) covers are copied in instead of re-scanned.
#
# Each step logs to tmp/q2_v3/logs/<step>.log; a failing step does not stop the
# run, and the sweep resumes from existing reports if restarted.
#
#   bash scripts/ops/rerun_v3_eval.sh
#   powershell Start-Process bash -ArgumentList '-c "bash scripts/ops/rerun_v3_eval.sh"'
set -u
cd "$(dirname "$0")/../.." || exit 1
# Two analysis workers: eight (the default) peak near 7 GB on 4CIF.
export ZKSTEGO_ANALYSIS_WORKERS="${ZKSTEGO_ANALYSIS_WORKERS:-2}"
PY=${PY:-.venv312/Scripts/python.exe}
[ -x "$PY" ] || PY=python
R1=benchmark/results/q2
R=benchmark/results/q2_v3
W=tmp/q2_v3
LOG=$W/logs
mkdir -p "$R" "$LOG"

say() { echo "$(date '+%F %H:%M:%S') $*" | tee -a "$LOG/progress.txt"; }
step() {
  local name=$1; shift
  say "start $name"
  local t0=$(date +%s)
  "$@" > "$LOG/$name.log" 2>&1
  local code=$?
  say "end   $name exit=$code $(( ($(date +%s) - t0) / 60 )) min"
}

command -v ffmpeg > /dev/null || { say "ffmpeg not on PATH"; exit 1; }

# 1. Sources and covers (downloads city, hall_monitor, deadline and the 4CIF
#    sources from Xiph if missing).  crew_4cif_q22_g1.h264 is listed only so the
#    Crew source is fetched; the sweep encodes Crew QP 18 from it.
step prepare_data $PY -B scripts/repro.py prepare-data --download --only \
  city_cif_q22_g1.h264 hall_monitor_cif_q22_g1.h264 deadline_cif_q22_g1_1000f.h264 \
  coastguard_cif_q22_g1_3000f.h264 container_cif_q18_g1.h264 \
  city_4cif_q22_g1.h264 city_4cif_q18_g1.h264 harbour_4cif_q22_g1.h264 soccer_4cif_q22_g1.h264 \
  crew_4cif_q22_g1.h264

# 2. Reuse the v1 capacity scans of the "auto" chunk cases.
for scan in capacity_city_q22 capacity_container_cif_q22_reg_t1 capacity_coastguard_cif_q22_reg_t1 \
    capacity_city_cif_q22_reg_t1 capacity_hall_monitor_cif_q22_reg_t1 capacity_city4cif_q22_reg \
    capacity_harbour4cif_q22_reg capacity_harbour4cif_q22_inband capacity_city4cif_q18_reg \
    capacity_crew4cif_q18_reg capacity_soccer4cif_q22_reg_s2; do
  [ -e "$R/$scan.json" ] || cp "$R1/$scan.json" "$R/$scan.json"
done

# 3. Sweep, one case at a time (CIF first, then 4CIF).
step sweep $PY -B -m benchmark.latticezk_q2_sweep --cases benchmark/latticezk_q2_cases_v3.json \
  --work "$W" --results "$R" --workers 1

# 4. In-band envelope with linkage on the 3 000-frame Coastguard loop.
[ -e "$R/e2e_coastguard3000f_q22_inband_link.json" ] || step inband_link $PY -B -m benchmark.latticezk_video_e2e \
  --video data/encoded/coastguard_cif_q22_g1_3000f.h264 --output "$W/coastguard3000f_q22_inband_link.h264" \
  --report "$R/e2e_coastguard3000f_q22_inband_link.json"

# 5. Learned steganalysis on the CIF magnitude features that exist (City CIF
#    does not fit the v3 envelope, so it has none).
features=$(ls "$W"/mlfeat_{city,coastguard,container,deadline,hall}_cif_q22_reg.npz 2> /dev/null)
if [ -n "$features" ]; then
  step ml_eval $PY -B -m benchmark.latticezk_ml_steganalysis evaluate $features --output "$R/ml_eval.json"
fi

# 6. Baselines with the v3 envelope and timings.
step baselines $PY -B -m benchmark.latticezk_baselines --output "$R/baselines_v3.json"
say "ALL DONE"
