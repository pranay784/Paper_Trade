"""Multi-finger reasoning council for Paper_Trade bots.

"Sukuna Council" is a deterministic, fail-closed decision layer. Each Finger
is a small expert that returns a direction, a confidence, and optionally a
veto. The council aggregates weighted votes, but any veto is absolute: no
trade leaves the shrine unless every applicable veto guard passes.

The module is intentionally self-contained: no DB, network, or order side
effects. It is a first-pass stub. The reference fingers implement the strict
guards; production signals can be supplied by deployed ``BotStrategy``
objects that call ``app.quant_functions.registry``.

Honesty rule: the council does not create an edge. It prevents the illusion of
one. A veto is never overridden by a majority vote.
"""

import logging
from typing import Dict, List, Optional

logger = logging.getLogger(__name__)

DEFAULT_TAU = 0.35
DEFAULT_REGIME = "choppy"
STALE_BLOCK_SECONDS = 60.0
MAX_SIZE_FRACTION = 0.02
MIN_RECENT_SWAPS = 3


def skip(reason: str = "Not applicable") -> dict:
    return {
        "direction": 0,
        "confidence": 0.0,
        "veto": False,
        "reason": reason,
        "applicable": False,
    }


def abstain(reason: str = "No directional signal") -> dict:
    return {
        "direction": 0,
        "confidence": 0.0,
        "veto": False,
        "reason": reason,
        "applicable": True,
    }


def veto(reason: str) -> dict:
    return {
        "direction": 0,
        "confidence": 0.0,
        "veto": True,
        "reason": reason,
        "applicable": True,
    }


class Finger:
    """Base class for one council expert."""

    name = "finger"

    def applies(self, ctx: dict) -> bool:
        return True

    def evaluate(self, ctx: dict) -> dict:
        raise NotImplementedError


class CurveReaderFinger(Finger):
    """AMM execution math. VETO on stale data, oversize, or non-positive net."""

    name = "curve_reader"

    def applies(self, ctx: dict) -> bool:
        return isinstance(ctx.get("venue"), dict)

    def evaluate(self, ctx: dict) -> dict:
        v = ctx["venue"]
        net = v.get("net_usd")
        size = v.get("size_usd")
        reserve = v.get("smaller_reserve_usd")
        swaps = v.get("recent_swaps")
        age = v.get("block_age_s")
        route = v.get("route_exists", False)

        if any(x is None for x in (net, size, reserve, swaps, age)):
            return veto("Incomplete venue quote")
        if float(age) > STALE_BLOCK_SECONDS:
            return veto(f"Stale quote ({float(age):.0f}s old)")
        if not route:
            return veto("No executable route")
        if float(size) <= 0:
            return veto("Invalid trade size")
        if float(size) > MAX_SIZE_FRACTION * float(reserve):
            return veto("Size exceeds 2% of smaller reserve")
        if int(swaps) < MIN_RECENT_SWAPS:
            return veto("Insufficient recent swap activity")
        if float(net) <= 0:
            return veto("Net edge <= 0 after fees, premium, and gas")

        confidence = min(1.0, (float(net) / float(size)) / 0.01)
        return {
            "direction": 1,
            "confidence": confidence,
            "veto": False,
            "reason": "Executable positive net edge",
            "applicable": True,
        }


class GraphWalkerFinger(Finger):
    """Bellman-Ford negative-cycle route validation."""

    name = "graph_walker"

    def applies(self, ctx: dict) -> bool:
        return isinstance(ctx.get("venue"), dict)

    def evaluate(self, ctx: dict) -> dict:
        v = ctx["venue"]
        if not v.get("route_exists", False):
            return veto("No negative-cycle route")
        try:
            direction = int(v.get("route_direction", 0))
        except (TypeError, ValueError):
            return veto("Invalid route direction")
        if direction not in (-1, 0, 1):
            return veto("Invalid route direction")
        if direction == 0:
            return abstain("Route exists but no direction")
        return {
            "direction": direction,
            "confidence": 0.6,
            "veto": False,
            "reason": "Route validated",
            "applicable": True,
        }


class GameTheoristFinger(Finger):
    """Execution-cost / MEV competition guard."""

    name = "game_theorist"

    def applies(self, ctx: dict) -> bool:
        return isinstance(ctx.get("venue"), dict)

    def evaluate(self, ctx: dict) -> dict:
        v = ctx["venue"]
        net = v.get("net_usd")
        gas = v.get("gas_usd")
        if net is None or gas is None:
            return veto("Missing net or gas estimate")
        after = float(net) - float(gas)
        if after <= 0:
            return veto("Gas / MEV cost erases the edge")
        confidence = min(1.0, after / max(float(net), 1e-9))
        return {
            "direction": 1,
            "confidence": confidence,
            "veto": False,
            "reason": "Edge survives execution cost",
            "applicable": True,
        }


class TailSentinelFinger(Finger):
    """Fat-tail / drawdown veto. Mahoraga-style adaptation is layered on top."""

    name = "tail_sentinel"

    def applies(self, ctx: dict) -> bool:
        return True

    def evaluate(self, ctx: dict) -> dict:
        try:
            dd = float(ctx.get("current_drawdown", 0) or 0)
            losses = int(ctx.get("consecutive_losses", 0) or 0)
            tail_z = float(ctx.get("tail_vol_z", 0) or 0)
        except (TypeError, ValueError):
            return veto("Invalid risk inputs")
        if dd > 0.15:
            return veto(f"Drawdown {dd:.1%} above 15% limit")
        if losses >= 5:
            return veto(f"{losses} consecutive losses")
        if tail_z > 3:
            return veto(f"Tail vol z-score {tail_z:.1f} above 3")
        pressure = max(dd / 0.15, losses / 5, tail_z / 3)
        return {
            "direction": 0,
            "confidence": round(1.0 - pressure, 4),
            "veto": False,
            "reason": "Risk within bounds",
            "applicable": True,
        }


class MeanReverterFinger(Finger):
    """Cointegration / z-score mean reversion signal."""

    name = "mean_reverter"

    def applies(self, ctx: dict) -> bool:
        return isinstance(ctx.get("indicators"), dict)

    def evaluate(self, ctx: dict) -> dict:
        raw = ctx["indicators"].get("z_score", {}).get("value")
        if raw is None:
            return abstain("No z-score")
        try:
            z = float(raw)
        except (TypeError, ValueError):
            return veto("Invalid z-score")
        if z < -2:
            return {
                "direction": 1,
                "confidence": min(1.0, 0.5 + (abs(z) - 2) / 2),
                "veto": False,
                "reason": f"Z-score {z:.1f} oversold",
                "applicable": True,
            }
        if z > 2:
            return {
                "direction": -1,
                "confidence": min(1.0, 0.5 + (z - 2) / 2),
                "veto": False,
                "reason": f"Z-score {z:.1f} overbought",
                "applicable": True,
            }
        return abstain("Z-score inside bands")


class TrendSeerFinger(Finger):
    """Trend-following signal; fails closed if a trending regime lacks SMAs."""

    name = "trend_seer"

    def applies(self, ctx: dict) -> bool:
        return isinstance(ctx.get("regime"), dict)

    def evaluate(self, ctx: dict) -> dict:
        regime = ctx["regime"]
        if regime.get("trend_strength") != "trending":
            return abstain("Non-trending regime")
        inds = ctx.get("indicators") or {}
        fast = inds.get("sma_20", {}).get("value")
        slow = inds.get("sma_50", {}).get("value")
        if fast is None or slow is None:
            return veto("Trending regime but SMA inputs missing")
        direction = 1 if float(fast) > float(slow) else -1
        return {
            "direction": direction,
            "confidence": 0.7,
            "veto": False,
            "reason": "Bullish" if direction > 0 else "Bearish",
            "applicable": True,
        }


class CatalystOracleFinger(Finger):
    """Event scoring from FDA / insider / patent catalysts."""

    name = "catalyst_oracle"

    def applies(self, ctx: dict) -> bool:
        return isinstance(ctx.get("catalysts"), dict)

    def evaluate(self, ctx: dict) -> dict:
        c = ctx["catalysts"]
        score = 0.0
        reasons: List[str] = []
        for d in c.get("fda", []) or []:
            if d.get("overall_status") in ("APPROVED", "APPROVED_FOR_MARKETING"):
                score += 3.0
                reasons.append("FDA approval")
        for d in c.get("insider", []) or []:
            if d.get("transaction_type") in ("P", "Purchase"):
                score += 1.0
                reasons.append("Insider buying")
        for d in (c.get("patents", []) or [])[:3]:
            if d.get("grant_date"):
                score += 1.5
                reasons.append("New patent")
                break
        if score >= 3:
            return {
                "direction": 1,
                "confidence": min(0.9, 0.5 + score * 0.1),
                "veto": False,
                "reason": "; ".join(reasons),
                "applicable": True,
            }
        return abstain("No catalyst detected")


class SizeSageFinger(Finger):
    """Kelly sizing vote. Negative Kelly is treated as a veto."""

    name = "size_sage"

    def applies(self, ctx: dict) -> bool:
        return True

    def evaluate(self, ctx: dict) -> dict:
        kelly = ctx.get("kelly_fraction")
        if kelly is None:
            win = ctx.get("win_rate")
            payoff = ctx.get("payoff_ratio")
            if win is None or payoff is None:
                return {
                    "direction": 0,
                    "confidence": 0.0,
                    "veto": False,
                    "reason": "No sizing input; use default",
                    "size_factor": 1.0,
                    "applicable": True,
                }
            try:
                w = float(win)
                kelly = w - (1.0 - w) / float(payoff)
            except (TypeError, ValueError, ZeroDivisionError):
                return veto("Invalid sizing inputs")
        try:
            k = float(kelly)
        except (TypeError, ValueError):
            return veto("Invalid Kelly fraction")
        if k < 0:
            return veto("Negative Kelly fraction — no edge")
        factor = min(max(k, 0.0), 1.0)
        return {
            "direction": 0,
            "confidence": factor,
            "veto": False,
            "reason": "Kelly sizing",
            "size_factor": factor,
            "applicable": True,
        }


DEFAULT_WEIGHTS: Dict[str, Dict[str, float]] = {
    "trending": {
        "curve_reader": 0.15,
        "graph_walker": 0.10,
        "mean_reverter": 0.10,
        "trend_seer": 0.30,
        "catalyst_oracle": 0.10,
        "size_sage": 0.10,
        "game_theorist": 0.05,
        "tail_sentinel": 0.10,
    },
    "choppy": {
        "curve_reader": 0.15,
        "graph_walker": 0.10,
        "mean_reverter": 0.30,
        "trend_seer": 0.10,
        "catalyst_oracle": 0.15,
        "size_sage": 0.10,
        "game_theorist": 0.05,
        "tail_sentinel": 0.05,
    },
    "high_vol": {
        "curve_reader": 0.15,
        "graph_walker": 0.10,
        "mean_reverter": 0.10,
        "trend_seer": 0.05,
        "catalyst_oracle": 0.05,
        "size_sage": 0.20,
        "game_theorist": 0.05,
        "tail_sentinel": 0.30,
    },
}


class SukunaCouncil:
    """Aggregate finger votes with an absolute veto gate."""

    def __init__(
        self,
        fingers: Dict[str, Finger],
        weights: Optional[Dict[str, Dict[str, float]]] = None,
        tau: float = DEFAULT_TAU,
        required_fingers: Optional[tuple] = None,
    ):
        self.fingers = fingers
        self.weights = weights or DEFAULT_WEIGHTS
        self.tau = tau
        self.required_fingers = tuple(required_fingers or ())

    def _evaluate_one(self, name: str, finger: Finger, ctx: dict) -> dict:
        try:
            if not finger.applies(ctx):
                return skip("Not applicable")
            vote = finger.evaluate(ctx)
            if not isinstance(vote, dict):
                return veto("Malformed finger output")
            vote.setdefault("direction", 0)
            vote.setdefault("confidence", 0.0)
            vote.setdefault("veto", False)
            vote.setdefault("reason", "")
            vote.setdefault("applicable", True)
            return vote
        except Exception as exc:
            logger.warning("Council finger %s failed: %s", name, exc)
            return veto(f"Finger error: {exc}")

    def decide(self, ctx: dict, regime: Optional[str] = None) -> dict:
        regime = regime or (ctx.get("regime") or {}).get("trend_strength") or DEFAULT_REGIME
        votes = {
            name: self._evaluate_one(name, finger, ctx)
            for name, finger in self.fingers.items()
        }

        vetoes = {name: v["reason"] for name, v in votes.items() if v["veto"]}
        for name in self.required_fingers:
            v = votes.get(name)
            if v is None or not v.get("applicable", True):
                vetoes[name] = "Required finger not applicable"

        result = {
            "regime": regime,
            "votes": votes,
            "action": "HOLD",
            "confidence": 0.0,
            "size_factor": 0.0,
        }
        if vetoes:
            result["reason"] = "Malevolent Shrine veto: " + "; ".join(
                f"{n}: {r}" for n, r in vetoes.items()
            )
            return result

        w = self.weights.get(regime, self.weights[DEFAULT_REGIME])
        total = sum(w.get(name, 0.0) for name in self.fingers)
        score = sum(
            w.get(name, 0.0) * v["direction"] * v["confidence"]
            for name, v in votes.items()
        )
        conviction = abs(score) / max(total, 1e-9)

        if conviction < self.tau:
            result["reason"] = f"Conviction {conviction:.2f} below {self.tau:.2f}"
            result["confidence"] = round(conviction, 4)
            return result

        size_factor = float(
            votes.get("size_sage", {}).get("size_factor", 1.0)
        ) * conviction
        result.update({
            "action": "BUY" if score > 0 else "SELL",
            "confidence": round(conviction, 4),
            "size_factor": round(min(max(size_factor, 0.0), 1.0), 4),
            "reason": "Council consensus",
        })
        return result


def default_council(
    tau: float = DEFAULT_TAU,
    required_fingers: Optional[tuple] = None,
) -> SukunaCouncil:
    """Build the eight-finger reference council."""
    fingers: Dict[str, Finger] = {
        "curve_reader": CurveReaderFinger(),
        "graph_walker": GraphWalkerFinger(),
        "mean_reverter": MeanReverterFinger(),
        "trend_seer": TrendSeerFinger(),
        "catalyst_oracle": CatalystOracleFinger(),
        "size_sage": SizeSageFinger(),
        "game_theorist": GameTheoristFinger(),
        "tail_sentinel": TailSentinelFinger(),
    }
    return SukunaCouncil(
        fingers=fingers,
        weights=DEFAULT_WEIGHTS,
        tau=tau,
        required_fingers=required_fingers,
    )


def council_to_agent_action_kwargs(
    decision: dict,
    ticker: str,
    price: float,
    proposed_shares: int = 0,
) -> dict:
    """Translate a council decision into ``AgentAction`` constructor kwargs."""
    if decision["action"] == "HOLD":
        quantity = 0
    else:
        quantity = max(0, int(proposed_shares * decision["size_factor"]))
    action = decision["action"] if quantity > 0 else "HOLD"
    return {
        "ticker": ticker,
        "action": action,
        "quantity": quantity,
        "price": price,
        "confidence": decision["confidence"],
        "signal_type": "council_consensus",
        "reason": decision["reason"],
    }
