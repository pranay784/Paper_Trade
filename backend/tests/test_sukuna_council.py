"""Strict-veto tests for the Sukuna Council stub."""

import pytest

from app.services.sukuna_council import (
    Finger,
    SukunaCouncil,
    abstain,
    default_council,
    skip,
    veto,
)


def clean_venue(**overrides):
    venue = {
        "net_usd": 100.0,
        "size_usd": 1000.0,
        "smaller_reserve_usd": 100000.0,
        "recent_swaps": 10,
        "block_age_s": 2.0,
        "route_exists": True,
        "route_direction": 1,
        "gas_usd": 5.0,
    }
    venue.update(overrides)
    return venue


def stock_ctx(**overrides):
    ctx = {
        "ticker": "AAPL",
        "regime": {"trend_strength": "choppy"},
        "indicators": {"z_score": {"value": -2.5}},
        "prices": {"close": 190.0},
        "catalysts": {},
    }
    ctx.update(overrides)
    return ctx


def dex_ctx(**venue_overrides):
    return stock_ctx(
        ticker="WETH",
        venue=clean_venue(**venue_overrides),
    )


def test_curve_veto_on_negative_net():
    d = default_council().decide(dex_ctx(net_usd=-1.0))
    assert d["action"] == "HOLD"
    assert "curve_reader" in d["reason"]


def test_curve_veto_on_oversize():
    d = default_council().decide(
        dex_ctx(size_usd=3000.0, smaller_reserve_usd=100000.0)
    )
    assert d["action"] == "HOLD"
    assert "2%" in d["reason"]


def test_curve_veto_on_stale_block():
    d = default_council().decide(dex_ctx(block_age_s=120.0))
    assert d["action"] == "HOLD"
    assert "Stale" in d["reason"]


def test_curve_veto_on_missing_venue_data():
    d = default_council().decide(stock_ctx(venue={"net_usd": 100.0}))
    assert d["action"] == "HOLD"
    assert "Incomplete venue quote" in d["reason"]


def test_required_finger_abstention_becomes_veto():
    council = default_council(required_fingers=("curve_reader",))
    d = council.decide(stock_ctx())
    assert d["action"] == "HOLD"
    assert "Required finger not applicable" in d["reason"]


def test_finger_exception_fails_closed():
    class BrokenFinger(Finger):
        name = "broken"

        def evaluate(self, ctx):
            raise RuntimeError("boom")

    council = SukunaCouncil(fingers={"broken": BrokenFinger()})
    d = council.decide(stock_ctx())
    assert d["action"] == "HOLD"
    assert d["votes"]["broken"]["veto"] is True


def test_tail_veto_on_drawdown():
    d = default_council().decide(stock_ctx(current_drawdown=0.20))
    assert d["action"] == "HOLD"
    assert "Drawdown" in d["reason"]


def test_negative_kelly_veto():
    d = default_council().decide(stock_ctx(kelly_fraction=-0.1))
    assert d["action"] == "HOLD"
    assert "Negative Kelly" in d["reason"]


def test_consensus_buy_when_fingers_agree():
    council = default_council(tau=0.25)
    d = council.decide(dex_ctx(), regime="choppy")
    # Curve + graph + game + mean reversion all vote BUY.
    assert d["action"] == "BUY"
    assert d["confidence"] > 0
    assert 0 <= d["size_factor"] <= 1


def test_below_threshold_holds():
    class WeakFinger(Finger):
        name = "weak"

        def evaluate(self, ctx):
            return abstain("No signal")

    council = SukunaCouncil(fingers={"weak": WeakFinger()}, tau=0.9)
    d = council.decide({})
    assert d["action"] == "HOLD"
    assert "below" in d["reason"]


def test_skip_does_not_veto():
    class SkippedFinger(Finger):
        name = "skipped"

        def applies(self, ctx):
            return False

        def evaluate(self, ctx):
            return veto("should never run")

    council = SukunaCouncil(fingers={"skipped": SkippedFinger()})
    d = council.decide({})
    assert d["votes"]["skipped"]["veto"] is False
    assert d["votes"]["skipped"]["applicable"] is False


def test_veto_cannot_be_outvoted():
    class MaybeFinger(Finger):
        name = "maybe"

        def evaluate(self, ctx):
            return {
                "direction": 1,
                "confidence": 1.0,
                "veto": False,
                "reason": "loud buy",
                "applicable": True,
            }

    council = SukunaCouncil(
        fingers={"maybe": MaybeFinger(), "guard": _FixedVetoFinger()},
        weights={"choppy": {"maybe": 0.99, "guard": 0.01}},
    )
    d = council.decide({})
    assert d["action"] == "HOLD"


class _FixedVetoFinger(Finger):
    name = "guard"

    def evaluate(self, ctx):
        return veto("hard guard")


def test_action_kwargs_hold_has_zero_quantity():
    from app.services.sukuna_council import council_to_agent_action_kwargs

    kwargs = council_to_agent_action_kwargs(
        {"action": "HOLD", "confidence": 0.0, "reason": "veto", "size_factor": 0.0},
        "AAPL",
        190.0,
        100,
    )
    assert kwargs["action"] == "HOLD"
    assert kwargs["quantity"] == 0
