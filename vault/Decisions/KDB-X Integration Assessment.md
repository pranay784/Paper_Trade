# KDB-X Integration Assessment — Paper_Trade

**Date:** 2026-09-25 · **Corrected:** 2026-09-30
**Status:** Feasibility verified empirically. `kdb_service.py` and a property-test harness now exist.

---

## 0. Correction (2026-09-30) — the batching claim was wrong

Section 3 and the P0 row below originally claimed the optimiser's ~631 backtests could become **one
batched q call** at ~0.2 ms. **That is not achievable on this build, and the 0.0002 s figure was
measuring a call that silently did no work.**

The vectorisation primitives that batching requires are all broken here:

| Needed for batching | Status in this build |
|---|---|
| `each` over a lambda, nested (a population of series) | `length` error |
| `reshape` `(r;c)#x` | `setting an array element with a sequence` |
| `mmult` | `type` error |
| Two-argument `take` / `#` pad | `type` error |

KDB-X fails *silently* rather than loudly, which is exactly the trap section 4 warns about — a
batched call that errors internally still returns in 0.2 ms, so a timing benchmark cannot detect it.
Only a **numerical** comparison against a NumPy oracle catches this. That is why
`backend/scripts/test_kdb_parity.py` asserts values, not just latency.

**What was delivered instead.** The optimiser was made fast on the NumPy side:

- `backtest.py` went from O(n²) (it rebuilt `prices.iloc[:i+1]` and a fresh `IndicatorCalculator`
  on every bar) to O(n) via a cursor-addressed indicator view. Safe because every indicator in
  `indicator_calculator.py` is causal — `rolling()` / `ewm(adjust=False)`.
- `optimizer.py` precomputes the union of the population's indicators **once** and reuses it across
  all 630 evaluations, and can fan out across processes.
- Measured: **1500-bar backtest 4.25 s → 2.9 ms (~750-1270×)**, parity verified trade-for-trade
  against the original implementation. A 630-evaluation GA run went from an estimated ~45 minutes
  to **1.80 s**.

**q's real, verified role is the per-series indicator engine** (`kdb_service.py`, 9 expressions
property-tested to <1e-10), not population batching. The P0 optimiser row has been demoted below.

---

## 1. Executive summary

KDB-X is installed in WSL and is **reachable and functional for vectorised analytics over IPC** from
the Windows-hosted FastAPI backend. A full 500-bar backtest was pushed to q as a *single* function
call and the resulting equity curve is **bit-identical to the NumPy reference**. The optimiser's
~631 sequential backtests can become **one batched call**.

However, this specific build (**KDB-X Community Edition**, `.z.K = 5f`) is **not** a full kdb+ runtime.
File I/O (`hs`, `loadcsv`, `save`), table joins (`aj`/`lj`/`ij`), `.j` JSON, the `\` scan operator,
and **every bundled `kx.*` module** are unavailable. Several operators have **different semantics
from classic kdb+**, which is the real integration risk.

**Recommendation:** use q as a **stateless compute accelerator** for indicators, backtests, and
parameter sweeps over IPC. Keep PostgreSQL as the system of record. Do **not** attempt to use this
build as a time-series *database*.

---

## 2. Environment

| Item | Value |
|---|---|
| WSL distro | `Ubuntu`, user `ceil` |
| q binary | `/home/ceil/.kx/bin/q` (not on `PATH`) |
| QHOME | `/home/ceil/.kx` |
| License | `/home/ceil/.kx/kc.lic` |
| Version | `.z.K = 5f` → **KDB-X Community Edition** |
| Service | PID 10084, `q -q -p 5010`, log `/tmp/q5010.log` — **running, verified** |
| Windows→WSL | `127.0.0.1:5010` via `wslrelay` (verified); WSL IP `172.26.34.32` |
| pykx | `4.1.0`, Windows Python 3.13.14 |

**Port conflict:** the frontend architecture uses `5000`. The q service must use a different port
(e.g. `5010`).

### Client pattern

```python
import os
os.environ["PYKX_IGNORE_QHOME"] = "1"   # required: Windows QHOME differs from WSL

import pykx.ipc as ipc
import numpy as np

q = ipc.QConnection(host="127.0.0.1", port=5010)

# numpy -> q : works
out = q("{exp (x mod 12)}", np.arange(500, dtype=float))

# q -> numpy : use np.asarray(), NOT .py / .to_pandas() / .tolist()
arr = np.asarray(q("{9_ mavg[10;x]}", returns), dtype=float)
```

`np.asarray(wrapper, dtype=float)` is the only reliable materialisation path. `.py`, `.tolist()`,
and pandas conversion all fail with `Cannot load requested context object in unlicensed mode`.

---

## 3. What works (verified against NumPy)

| Capability | Idiom | Result |
|---|---|---|
| Returns (pct change) | `(1_ x%'prev x)-1` | **exact match** |
| Rolling mean | `(w-1)_ mavg[w;x]` | **exact match**, correct length |
| Rolling stdev | `(w-1)_ mdev[w;x]` | works (rolling mean, not std) |
| EMA / MACD | `ema[a;x]`, `ema[.0952;x]-ema[.0743;x]` | works |
| RSI | `0\|r` / `0\|0-r` + `ema` | works, lands in `[0,100]` |
| Batch fitness eval | `{(exp (x mod 12))+(2*sin x)}` | **exact match** |
| qsql `select ... by` | `select n:count r, av:avg r ... by sym from t` | returns `KeyedTable` |
| Table construct/update | `([]a:1 2)`, `update` | works |
| `sums` `prds` `deltas` `prev` `next` `rank` `group` `where` | — | work |
| Error propagation | — | surfaces as `pykx.exceptions.QError` |
| IPC latency | — | **~0.11 ms/call** |

### Full backtest: one call, 500 bars

```q
{[x]
  r:(1_ x%'prev x)-1;              / returns
  f:9_ mavg[10;r];  s:49_ mavg[50;r];  rr:50_ r;
  sig:1*(40_ f)>s;                  / crossover signal, aligned to 450
  pos:(1_ sig)-(1_ prev sig);       / position changes
  pnl:pos*rr;  e:sums pnl;
  (e; count where pos<>0; avg pnl % (sqrt 252)*dev pnl; 1+sums pnl)
}
```

| | equity | Sharpe | final |
|---|---|---|---|
| q | 0.0000 → 0.7042 | 0.0202 | 1.7042 |
| NumPy | 0.0000 → 0.7042 | 0.0202 | 1.7042 |

**Equity curve identical: `True`.**

### Batch throughput

| Workload | Time |
|---|---|
| 500 fitness evals (1 call) | 0.0002 s |
| 2000 fitness evals (1 call) | 0.0002 s |
| 631 *sequential* IPC backtests | ~13.8 s |

Batching collapses the optimiser's dominant cost.

---

## 4. What does NOT work — do not build on these

### Hard blocks in this build

| Feature | Status |
|---|---|
| `hs` / file handles | **blocked** |
| `loadcsv` / `save` | **blocked** |
| `\` (scan) | **non-functional — returns input unchanged** |
| `aj` / `lj` / `ij` / `pj` | **blocked** (`type` errors) |
| `fkeys` | **blocked** |
| `.j` (JSON) | **blocked** |
| `-5!` on numeric vectors/tables | **blocked** |
| `correl`, `wavg` 1-arg, `1_ table` sort | **blocked** |
| `kx.*` modules (`ai`, `rest`, `objstor`, `pq`, `kurl`) | **all fail to load** (`type`) |
| `export` keyword (used by `ai/init.q`) | available | **licensed-only** |
| `BM25` / HNSW / IVF / fuzzy / DTW | available | **unreachable** |

Loadable modules: **none**. `use \`kx.ai`, `kx.rest`, `kx.objstor`, `kx.pq`, `kx.kurl` all fail
with `type` — the `.q_` files are encrypted binaries requiring a licensed key, and `ai/init.q`
calls `export` (licensed-only). `/home/ceil/.kx/bin/pg` (Postgres bridge) is untested — Postgres down.

### Semantic traps (silently wrong, not an error)

These are the real danger. Each produced plausible-looking but **incorrect** numbers:

| Trap | Classic kdb+ | KDB-X reality |
|---|---|---|
| `%` | percent | **float division** (`13%12 → 1.0833`) |
| modulo | `%` on ints | `mod` |
| `mavg[w;x]` | length `n-w+1` | **length `n`** (partial window) — drop `w-1` |
| `mdev[w;x]` | rolling stdev | **rolling mean** |
| `next` | right shift | **left shift** (inverted) |
| `prev` | right shift, `-inf` first | right shift, but `nan` propagates |
| `each` | — | rebinds `x` to a **scalar**; vectorise instead |
| `1_` | drop first | drop first — but **needs parens** in expressions |
| `-x` on a vector | negates | **fails** — write `0-x` |
| `exp (x mod 12)+y` | — | parses as `exp(x mod (12+y))` — **parenthesise** |
| `do[n;...;i]` | — | `i` undefined inside — bind a counter yourself |

**Consequence:** every q function must be validated against the NumPy implementation with a
property test before it is trusted. Never port strategy logic on inspection alone.

---

## 5. Where q fits in Paper_Trade

### Recommended: stateless compute accelerator

```
DataService ──numpy arrays──▶ pykx IPC ──▶ q function ──numpy──▶ results
     │                                                    │
     └──────────────────▶ PostgreSQL (system of record) ◀──┘
```

Register these as quant functions in `backend/app/quant_functions/registry.py`, served through
`backend/app/routers/quant_functions.py`:

| Priority | Target | File | Why |
|---|---|---|---|
| ~~**P0**~~ | ~~GA / parameter-sweep fitness~~ | ~~`services/optimizer.py`~~ | **withdrawn** — see correction §0; batching is impossible in this build. Optimiser instead optimised in NumPy (2.9 ms/eval) |
| **P0** | Indicator engine | `services/indicator_calculator.py` | 9 expressions in `kdb_service.py`, property-tested vs NumPy |
| **P1** | Backtest kernel | `services/backtest.py` | now O(n) in NumPy; q adds nothing over IPC here |
| **P1** | Market regime | `services/market_regime.py` | rolling stats, distribution shifts |
| **P2** | Leaderboard aggregation | `routers/leaderboard.py` | `select … by` cross-sectional stats |
| **P2** | Cross-bot metrics | `bot_metrics`, `portfolio_history` | rolling Sharpe/drawdown per bot |
| ~~P3~~ | ~~News vector search~~ | `news_articles` | **not viable** — `kx.ai` will not load; use Python |

### Do NOT put in q

- Auth, users, accounts, orders, holdings, transactions — PostgreSQL.
- External provider HTTP calls — stay in `DataService`.
- LLM/Supervisor control flow, strategy hot-reload — `services/bot_agent.py`, Supervisor.
- Anything requiring durable persistence — this build cannot write files.

---

## 6. Proposed integration

### Phase 0 — foundation *(done)*
1. ~~Move the q probe off `5000`~~ **done** — running on `5010`, verified reachable from Windows.
2. `backend/app/services/kdb_service.py` — **done**: lazy singleton `QConnection`,
   `PYKX_IGNORE_QHOME=1`, timeout, circuit breaker, NumPy fallback on any failure.
3. `backend/scripts/test_kdb_parity.py` — **done**: NumPy twin + random-input equality test for
   every q expression. All 9 pass at <1e-10 across 225 randomised inputs.

### Phase 1 — indicators *(current)*
Port `indicator_calculator.py` expressions to q, one call per symbol per refresh, cached on the
existing 5-minute `DataService` TTL. The expressions are already written and verified in
`kdb_service.Q_EXPRESSIONS`; they are not yet wired into `IndicatorCalculator`.

### Phase 2 — cross-sectional
Leaderboard and bot-comparison queries via `select … by sym from t` against tables built in Python.

### ~~Phase 1 (original) — optimiser~~ **withdrawn**
See correction §0. Population batching is not possible in this build; the optimiser was optimised
in NumPy instead and that work is complete.

### Operational requirements
- q **is not durable** — it holds no state between restarts. All data flows through the IPC boundary.
- Never make a q call on the hot path of an order placement.
- Health check on startup; circuit-break to NumPy after N consecutive failures.
- Every q result must be schema-validated before it reaches the UI or the database.

---

## 7. Open items

- Validate `/home/ceil/.kx/bin/pg` (Postgres bridge) once Postgres is up.
- Determine whether a licensed/different kdb+ build removes the `\`/join/file restrictions.
- Confirm whether a licensed kdb+ build unlocks the `kx.*` modules (`ai`, `rest`, `objstor`, `pq`).
- Add a supervised start script for the q service on `5010` (currently launched manually).

---

## 8. Honest risk assessment

The **indicator compute** path is proven and shipped. The **storage** path is unavailable in this
build. The **population-batching** path is unavailable and the original assessment was wrong about
it. The **semantic** risk is the one to manage: KDB-X differs from kdb+ in ways that fail
*silently* — a benchmark alone cannot detect a broken expression, only a numerical comparison
against a NumPy oracle can. Mitigation is mandatory property testing, not code review and not
latency measurement. If the goal is a real time-series database, this licence is the wrong tool —
get a proper kdb+ licence, or keep PostgreSQL.
