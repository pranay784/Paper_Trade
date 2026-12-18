# Decision: Sukuna Council — Multi-Finger Bot Reasoning

- **Date:** 2026-12-18
- **Status:** Proposed; first-pass stub implemented
- **Scope:** Reasoning architecture only. No mainnet execution, no real funds, no dark-web or illegal-market activity.

## Context

Paper_Trade already has an autonomous `BotAgent` ReAct loop (`services/bot_agent.py`), regime detection, DB memory with self-correction, four hot-reloadable strategy templates, a 26-function quant registry, GA optimizer, ELO ranking, and pgvector decision memory. The gap is that a single strategy evaluates one signal family at a time. A single overconfident indicator can dominate a cycle.

The JJK framing is useful engineering, not mysticism: Sukuna wins because he **reads the fight instantly and applies the right technique**, and his Domain Expansion is a **sure-hit gate**. Translated:

- **Fingers** = specialized expert reasoners, each owning one math discipline.
- **Brain** = regime-conditioned weighted consensus over the fingers.
- **Malevolent Shrine (sure-hit)** = a fail-closed execution gate. A trade only leaves the shrine when every applicable veto guard passes.
- **Cleave / Dismantle** = adaptive sizing vs hard veto.

The "sure hit" means **decision integrity**, not guaranteed profit. The council does not create an edge; it prevents hallucinating one.

## Decision

Introduce `backend/app/services/sukuna_council.py`: a deterministic, self-contained, fail-closed decision layer. Each `Finger` returns `{direction, confidence, veto, reason, applicable}`. The council aggregates weighted votes but **any veto is absolute and cannot be outvoted**.

## The eight fingers

| Finger | Math it owns | Code seam | Power |
|---|---|---|---|
| `curve_reader` | AMM constant-product, `getAmountsOut`, slippage, 0.3% fee, 0.05% Aave premium, live gas | ArbScope logic (`demos/arbscope/index.html`) | **VETO** — net ≤ 0, stale quote, size > 2% of smaller reserve, or < 3 recent swaps |
| `graph_walker` | Bellman–Ford negative cycles, `w = -ln(rate)` | new `quant_functions/graph.py` | **VETO** — no executable route |
| `mean_reverter` | Cointegration / ADF, z-score, Ornstein–Uhlenbeck | `mean_reversion` template | Direction vote |
| `trend_seer` | SMA / MACD / ADX, regime detection | `momentum` + `trend_follow` templates | Direction vote; veto if trending regime has no SMA inputs |
| `catalyst_oracle` | FDA / EDGAR / 13F / patent / StockTwits event scoring | `catalyst` template | Direction vote |
| `size_sage` | Kelly criterion, Markowitz weights, Sharpe | `services/optimizer.py` (q/KDB-X candidate) | Sizing vote; veto on negative Kelly |
| `game_theorist` | Nash equilibrium, MEV priority-gas auctions, competition cost | new `quant_functions/game.py` | **VETO** — gas/MEV cost erases edge |
| `tail_sentinel` | Fat tails (Mandelbrot), drawdown, failure-pattern memory | `bot_memory.py` + `_get_position_multiplier()` | **VETO** — drawdown > 15%, ≥ 5 consecutive losses, tail z > 3 |

## Consensus math

```
score_f       = w_f(regime) · direction_f · confidence_f
conviction    = | Σ score_f | / Σ w_f(regime)
```

Regime weights (the GA in `optimizer.py` can evolve these vectors and `tau`):

| Regime | Curve | Graph | MeanRev | Trend | Catalyst | Size | Game | Tail |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `trending` | 0.15 | 0.10 | 0.10 | **0.30** | 0.10 | 0.10 | 0.05 | 0.10 |
| `choppy` | 0.15 | 0.10 | **0.30** | 0.10 | 0.15 | 0.10 | 0.05 | 0.05 |
| `high_vol` | 0.15 | 0.10 | 0.10 | 0.05 | 0.05 | 0.20 | 0.05 | **0.30** |

Decision rule:

1. Any `veto=True` → `HOLD`, confidence `0`. No debate.
2. Any finger in `required_fingers` that is not applicable → `HOLD` (fail closed for venue-dependent bots).
3. `conviction < tau` (default `0.35`) → `HOLD`.
4. Else `BUY`/`SELL` by sign of `score`, confidence = `conviction`.
5. Final size = `size_sage.size_factor × conviction`, clipped to `[0,1]`, then passed through `RiskManager.calc_position_size()`.

For a DEX-configured bot, construct with:

```python
council = default_council(required_fingers=("curve_reader", "graph_walker", "game_theorist"))
```

That makes a missing or stale venue quote a hard veto instead of a silent abstention.

## Fail-closed semantics

- `skip(...)` — finger does not apply (e.g. `curve_reader` on a stock ticker with no `venue` block). Does not veto.
- `abstain(...)` — finger applies but has no directional signal. Does not veto.
- `veto(...)` — hard stop. Absolute.
- Any exception inside a finger is converted into a veto by `_evaluate_one()`.
- Malformed finger output is a veto.
- No fingers registered → `HOLD`.

## Reference implementation

`backend/app/services/sukuna_council.py` provides:

- `Finger` base class and the eight reference fingers above.
- `SukunaCouncil` with `decide(ctx, regime)`.
- `default_council(tau, required_fingers)` factory.
- `council_to_agent_action_kwargs(decision, ticker, price, proposed_shares)` adapter that returns kwargs compatible with `AgentAction`.

Tests: `backend/tests/test_sukuna_council.py` — proves negative net, oversize, stale block, incomplete quote, missing required finger, finger exception, drawdown, negative Kelly, veto supremacy, threshold hold, and skip semantics.

## Opt-in wiring (not applied automatically)

The council is **not active by default**. To enable it for one bot, add the following to `backend/app/services/bot_agent.py`. This is opt-in via `strategy.use_council` so existing bots are unchanged.

```diff
 from .llm_strategy import LLMStrategy
 from .bot_logger import BotLogger
+from .sukuna_council import default_council, council_to_agent_action_kwargs
@@
     def __init__(self, bot_config: dict, data_service, db_pool):
         ...
+        self._council = (
+            default_council(required_fingers=("curve_reader", "graph_walker", "game_theorist"))
+            if self.strategy.get("use_council", False)
+            else None
+        )
@@
     async def _decide(self, ticker: str, tc) -> Optional[AgentAction]:
         strategy = self.strategy
         if not tc.current_price or tc.current_price <= 0:
             return None
         price = tc.current_price
+        if self._council is not None:
+            ctx = {
+                "ticker": ticker,
+                "regime": self._context.regime if self._context else {},
+                "indicators": tc.indicators or {},
+                "prices": {"close": price},
+                "catalysts": (self._cached_intel or {}).get(ticker, {}),
+                "venue": getattr(tc, "venue", None),
+                "current_drawdown": self._context.performance.current_drawdown if self._context else 0,
+                "consecutive_losses": self._consecutive_losses(ticker) if hasattr(self, "_consecutive_losses") else 0,
+                "kelly_fraction": strategy.get("kelly_fraction"),
+            }
+            decision = self._council.decide(ctx)
+            return AgentAction(**council_to_agent_action_kwargs(
+                decision, ticker, price,
+                proposed_shares=int(strategy.get("proposed_shares", 0)),
+            ))
```

Note: `TickerContext` does not currently carry a `venue` block. Populate it from the DEX quote provider before enabling DEX fingers. Until then, `curve_reader`, `graph_walker`, and `game_theorist` abstain and — because they are declared required — force `HOLD`. That is the intended safe default.

## How a bot runs with the council

```
BotExecutor._run_loop()  (5s cycle)
  └─ BotAgent.run_cycle()
       ├─ ContextBuilder.build()      → prices, positions, regime, memory, catalysts
       ├─ SukunaCouncil.decide()      → 8 fingers vote → consensus + absolute vetoes
       ├─ _apply_self_correction()    → Mahoraga memory shrinks size / flips BUY→HOLD
       ├─ Execute via BotRunner       → slippage model applies real fills
       └─ learn_outcome()             → PnL + embedding to pgvector
```

- `optimizer.py` GA evolves council weight vectors and `tau`.
- `bot_ranking.py` ELO ranks hosts by realized PnL; winning council configs climb.
- `supervisor_protocol.py` / `strategy_generator.py` write new fingers as hot-reload `strategy.py` files.
- `bot_monte_carlo.py` stress-tests a config before it earns ELO.
- `kdb_service.py` can vectorize finger signal computation (prior backtest matched NumPy bit-identically).

## Honesty note

Three of the eight fingers exist only to say "no". Our live arb data still returns `NO EDGE / TRAP` because `curve_reader` vetoes it. A council whose fingers all scream BUY on stale or slippage-blind data is just a louder bad bot. The shrine is valuable because it is strict, not because it is clever.
