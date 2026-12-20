"""Corporate action normalization and deterministic backtest adjustments.

Supports Indian equity corporate actions:
- stock split (`split`)
- reverse split / consolidation (`reverse_split` / `consolidation`)
- bonus issue (`bonus`)
- rights issue (`rights_issue`) with TERP & subscribe / sell-rights handling
- cash & special dividends (`dividend` / `special_dividend`)
- demerger / spin-off (`demerger` / `spin_off`)
- merger share swap (`merger`)
"""

from __future__ import annotations

from dataclasses import dataclass, field
from math import floor
from typing import Any, Literal, Sequence

from app.backtesting.position_manager import OpenBacktestPosition
from app.market_data.base import CandleBar

CorporateActionType = Literal[
    "split",
    "reverse_split",
    "consolidation",
    "bonus",
    "rights_issue",
    "dividend",
    "special_dividend",
    "demerger",
    "spin_off",
    "merger",
]

_TYPE_ALIASES: dict[str, str] = {
    "stock_split": "split",
    "split": "split",
    "reverse_split": "reverse_split",
    "consolidation": "reverse_split",
    "bonus": "bonus",
    "bonus_issue": "bonus",
    "rights": "rights_issue",
    "rights_issue": "rights_issue",
    "dividend": "dividend",
    "cash_dividend": "dividend",
    "special_dividend": "special_dividend",
    "demerger": "demerger",
    "spin_off": "demerger",
    "spinoff": "demerger",
    "merger": "merger",
}


@dataclass
class NormalizedCorporateAction:
    ex_date: str  # YYYY-MM-DD
    action_type: str
    ratio: float = 1.0  # total post-action shares per 1 pre-action share
    bonus_shares: float = 0.0
    rights_shares: float = 0.0
    existing_shares: float = 1.0
    issue_price: float = 0.0
    subscribe: bool = True
    dividend: float = 0.0
    adjust_price: bool = True
    price_factor: float | None = None
    entitled_value_per_share: float = 0.0
    description: str = ""
    raw: dict[str, Any] = field(default_factory=dict)


def _positive_float(val: Any, default: float = 0.0) -> float:
    try:
        parsed = float(val)
        return parsed if parsed >= 0 else default
    except (TypeError, ValueError):
        return default


def parse_corporate_actions(raw_actions: Any) -> list[NormalizedCorporateAction]:
    """Parse either list-of-dicts or legacy date-keyed dict format into sorted normalized actions.

    Legacy format supported:
        {"2026-08-15": {"split_ratio": 2.0, "dividend": 5.0}}

    Structured list format supported:
        [
            {"ex_date": "2026-08-15", "type": "bonus", "bonus_shares": 1, "existing_shares": 1},
            {"ex_date": "2026-08-20", "type": "split", "new_shares": 5, "old_shares": 1},
            {"ex_date": "2026-09-01", "type": "rights_issue", "rights_shares": 1, "existing_shares": 4, "issue_price": 100, "subscribe": True},
        ]
    """
    if not raw_actions:
        return []

    parsed: list[NormalizedCorporateAction] = []

    if isinstance(raw_actions, dict):
        for ex_date, payload in raw_actions.items():
            if not isinstance(payload, dict):
                continue
            date_str = str(ex_date).strip()[:10]
            if "type" in payload or "action_type" in payload:
                parsed.extend(parse_corporate_actions([{**payload, "ex_date": date_str}]))
                continue

            split_ratio = _positive_float(payload.get("split_ratio"), 1.0)
            bonus_ratio = _positive_float(payload.get("bonus_ratio"), 0.0)
            dividend = _positive_float(payload.get("dividend"), 0.0)
            rights_shares = _positive_float(payload.get("rights_shares"), 0.0)

            if split_ratio > 0 and split_ratio != 1.0:
                parsed.append(
                    NormalizedCorporateAction(
                        ex_date=date_str,
                        action_type="split" if split_ratio > 1.0 else "reverse_split",
                        ratio=split_ratio,
                        description=f"Split ratio {split_ratio:g}x",
                        raw=dict(payload),
                    )
                )
            if bonus_ratio > 0:
                parsed.append(
                    NormalizedCorporateAction(
                        ex_date=date_str,
                        action_type="bonus",
                        ratio=1.0 + bonus_ratio,
                        bonus_shares=bonus_ratio,
                        existing_shares=1.0,
                        description=f"Bonus {bonus_ratio:g}:1",
                        raw=dict(payload),
                    )
                )
            if rights_shares > 0:
                existing = max(1e-9, _positive_float(payload.get("existing_shares"), 1.0))
                parsed.append(
                    NormalizedCorporateAction(
                        ex_date=date_str,
                        action_type="rights_issue",
                        rights_shares=rights_shares,
                        existing_shares=existing,
                        issue_price=_positive_float(payload.get("issue_price"), 0.0),
                        subscribe=bool(payload.get("subscribe", True)),
                        description=f"Rights {rights_shares:g}:{existing:g} @ ₹{_positive_float(payload.get('issue_price'), 0.0):g}",
                        raw=dict(payload),
                    )
                )
            if dividend > 0:
                parsed.append(
                    NormalizedCorporateAction(
                        ex_date=date_str,
                        action_type="dividend",
                        dividend=dividend,
                        adjust_price=bool(payload.get("adjust_price", False)),
                        description=f"Dividend ₹{dividend:g}/share",
                        raw=dict(payload),
                    )
                )
        return sorted(parsed, key=lambda a: a.ex_date)

    if isinstance(raw_actions, list):
        for item in raw_actions:
            if not isinstance(item, dict):
                continue
            date_str = str(item.get("ex_date") or item.get("date") or "").strip()[:10]
            if not date_str:
                continue
            raw_type = str(item.get("type") or item.get("action_type") or "split").strip().lower()
            action_type = _TYPE_ALIASES.get(raw_type)
            if action_type is None:
                continue

            desc = str(item.get("description") or "").strip()
            if action_type in ("split", "reverse_split"):
                new_s = item.get("new_shares")
                old_s = item.get("old_shares")
                if new_s is not None and old_s is not None and float(old_s) > 0:
                    ratio = float(new_s) / float(old_s)
                    if not desc:
                        desc = f"{'Split' if ratio >= 1 else 'Reverse Split'} {float(new_s):g}:{float(old_s):g}"
                else:
                    ratio = _positive_float(item.get("ratio", item.get("split_ratio")), 1.0)
                    if not desc:
                        desc = f"{'Split' if ratio >= 1 else 'Reverse Split'} {ratio:g}x"
                if ratio <= 0 or ratio == 1.0:
                    continue
                parsed.append(
                    NormalizedCorporateAction(
                        ex_date=date_str,
                        action_type="split" if ratio > 1.0 else "reverse_split",
                        ratio=ratio,
                        description=desc,
                        raw=dict(item),
                    )
                )
            elif action_type == "bonus":
                if item.get("bonus_shares") is not None:
                    b = _positive_float(item.get("bonus_shares"), 0.0)
                    e = max(1e-9, _positive_float(item.get("existing_shares"), 1.0))
                    ratio = 1.0 + (b / e)
                    if not desc:
                        desc = f"Bonus {b:g}:{e:g}"
                else:
                    ratio = _positive_float(item.get("ratio"), 1.0)
                    b = max(0.0, ratio - 1.0)
                    e = 1.0
                    if not desc:
                        desc = f"Bonus {b:g}:1"
                if ratio <= 1.0:
                    continue
                parsed.append(
                    NormalizedCorporateAction(
                        ex_date=date_str,
                        action_type="bonus",
                        ratio=ratio,
                        bonus_shares=b,
                        existing_shares=e,
                        description=desc,
                        raw=dict(item),
                    )
                )
            elif action_type == "rights_issue":
                r_shares = _positive_float(item.get("rights_shares", item.get("new_shares")), 0.0)
                e_shares = max(1e-9, _positive_float(item.get("existing_shares", item.get("old_shares")), 1.0))
                issue_px = _positive_float(item.get("issue_price"), 0.0)
                if r_shares <= 0:
                    continue
                if not desc:
                    desc = f"Rights {r_shares:g}:{e_shares:g} @ ₹{issue_px:g}"
                parsed.append(
                    NormalizedCorporateAction(
                        ex_date=date_str,
                        action_type="rights_issue",
                        rights_shares=r_shares,
                        existing_shares=e_shares,
                        issue_price=issue_px,
                        subscribe=bool(item.get("subscribe", True)),
                        description=desc,
                        raw=dict(item),
                    )
                )
            elif action_type in ("dividend", "special_dividend"):
                div = _positive_float(item.get("dividend", item.get("amount")), 0.0)
                if div <= 0:
                    continue
                adj_default = action_type == "special_dividend"
                adjust_px = bool(item.get("adjust_price", adj_default))
                if not desc:
                    label = "Special Dividend" if action_type == "special_dividend" else "Dividend"
                    desc = f"{label} ₹{div:g}/share"
                parsed.append(
                    NormalizedCorporateAction(
                        ex_date=date_str,
                        action_type=action_type,
                        dividend=div,
                        adjust_price=adjust_px,
                        description=desc,
                        raw=dict(item),
                    )
                )
            elif action_type == "demerger":
                pf = item.get("price_factor")
                ev = _positive_float(item.get("entitled_value_per_share"), 0.0)
                if pf is not None:
                    pf_val = float(pf)
                    if not (0.0 < pf_val < 1.0):
                        continue
                else:
                    pf_val = None
                    if ev <= 0:
                        continue
                if not desc:
                    desc = (
                        f"Demerger (factor {pf_val:.4f})"
                        if pf_val is not None
                        else f"Demerger (₹{ev:g}/share value)"
                    )
                parsed.append(
                    NormalizedCorporateAction(
                        ex_date=date_str,
                        action_type="demerger",
                        price_factor=pf_val,
                        entitled_value_per_share=ev,
                        description=desc,
                        raw=dict(item),
                    )
                )
            elif action_type == "merger":
                ratio = _positive_float(item.get("swap_ratio", item.get("ratio")), 1.0)
                if ratio <= 0 or ratio == 1.0:
                    continue
                if not desc:
                    desc = f"Merger swap {ratio:g}:1"
                parsed.append(
                    NormalizedCorporateAction(
                        ex_date=date_str,
                        action_type="merger",
                        ratio=ratio,
                        description=desc,
                        raw=dict(item),
                    )
                )

    return sorted(parsed, key=lambda a: a.ex_date)


def compute_terp(cum_price: float, rights_shares: float, existing_shares: float, issue_price: float) -> float:
    """Compute Theoretical Ex-Rights Price (TERP)."""
    total_shares = existing_shares + rights_shares
    if total_shares <= 0:
        return cum_price
    return (existing_shares * cum_price + rights_shares * issue_price) / total_shares


def compute_price_factor(action: NormalizedCorporateAction, cum_close: float) -> float:
    """Return multiplicative adjustment factor applied to pre-ex-date OHLC prices."""
    if cum_close <= 0:
        return 1.0

    if action.action_type in ("split", "reverse_split", "bonus", "merger"):
        return 1.0 / action.ratio if action.ratio > 0 else 1.0

    if action.action_type == "rights_issue":
        terp = compute_terp(cum_close, action.rights_shares, action.existing_shares, action.issue_price)
        return max(0.01, min(1.0, terp / cum_close))

    if action.action_type in ("dividend", "special_dividend"):
        if not action.adjust_price:
            return 1.0
        return max(0.01, min(1.0, (cum_close - action.dividend) / cum_close))

    if action.action_type == "demerger":
        if action.price_factor is not None:
            return max(0.01, min(1.0, action.price_factor))
        return max(0.01, min(1.0, (cum_close - action.entitled_value_per_share) / cum_close))

    return 1.0


def adjust_candles_for_corporate_actions(
    bars: Sequence[CandleBar],
    raw_actions: Any,
) -> tuple[list[CandleBar], list[dict[str, Any]]]:
    """Return backward-adjusted OHLCV bars and factor log so all bars share the latest share basis.

    Volume is scaled inversely (divided by price_factor) for share-count actions so dollar/INR turnover
    stays preserved across splits, bonuses, reverse splits, and mergers.
    """
    actions = parse_corporate_actions(raw_actions)
    if not bars or not actions:
        return list(bars), []

    adjusted = [b.model_copy() for b in bars]
    log: list[dict[str, Any]] = []

    for action in actions:
        ex_idx = next((i for i, b in enumerate(adjusted) if b.timestamp.date().isoformat() >= action.ex_date), None)
        if ex_idx is None or ex_idx == 0:
            continue

        cum_close = adjusted[ex_idx - 1].close
        factor = compute_price_factor(action, cum_close)
        if abs(factor - 1.0) < 1e-9:
            log.append(
                {
                    "ex_date": action.ex_date,
                    "type": action.action_type,
                    "description": action.description,
                    "cum_close": round(cum_close, 4),
                    "price_factor": 1.0,
                    "bars_adjusted": 0,
                    "terp": None,
                }
            )
            continue

        vol_scales_inversely = action.action_type in ("split", "reverse_split", "bonus", "merger")
        for j in range(ex_idx):
            b = adjusted[j]
            b.open = round(b.open * factor, 4)
            b.high = round(b.high * factor, 4)
            b.low = round(b.low * factor, 4)
            b.close = round(b.close * factor, 4)
            if vol_scales_inversely:
                b.volume = round(b.volume / factor, 2)

        terp_val = None
        if action.action_type == "rights_issue":
            terp_val = round(
                compute_terp(cum_close, action.rights_shares, action.existing_shares, action.issue_price),
                4,
            )

        log.append(
            {
                "ex_date": action.ex_date,
                "type": action.action_type,
                "description": action.description,
                "cum_close": round(cum_close, 4),
                "price_factor": round(factor, 6),
                "bars_adjusted": ex_idx,
                "terp": terp_val,
            }
        )

    return adjusted, log


def apply_corporate_action_to_position(
    action: NormalizedCorporateAction,
    pos: OpenBacktestPosition,
    cash: float,
    cum_close: float,
    ex_open: float,
) -> tuple[OpenBacktestPosition | None, float, dict[str, Any]]:
    """Apply a single corporate action on ex-date to an open position and available cash.

    Returns (updated_position_or_none, updated_cash, ledger_event_dict).
    """
    qty_before = pos.quantity
    entry_before = pos.entry_price
    pos_value_before = round(qty_before * cum_close, 2)
    cash_delta = 0.0
    fractional_cash = 0.0
    subscribed = False
    terp_val: float | None = None
    factor = compute_price_factor(action, cum_close)

    if action.action_type in ("split", "reverse_split", "bonus", "merger"):
        raw_qty = qty_before * action.ratio
        new_qty = int(floor(raw_qty + 1e-9))
        frac = max(0.0, raw_qty - new_qty)
        # Preserve exact unadjusted cost basis across whole + fractional shares
        adj_entry = entry_before / action.ratio
        if frac > 1e-6:
            # Credit fractional share cash-in-lieu at ex-date opening price
            fractional_cash = round(frac * ex_open, 2)
            cash_delta += fractional_cash

        if new_qty <= 0:
            # Reverse split reduced holding below 1 full share; liquidate remaining into cash
            total_cash_out = round(raw_qty * ex_open, 2)
            event = {
                "ex_date": action.ex_date,
                "type": action.action_type,
                "description": action.description,
                "price_factor": round(factor, 6),
                "share_multiplier": round(action.ratio, 6),
                "qty_before": qty_before,
                "qty_after": 0,
                "entry_price_before": round(entry_before, 4),
                "entry_price_after": 0.0,
                "cash_delta": total_cash_out,
                "fractional_cash": total_cash_out,
                "terp": None,
                "subscribed": False,
                "applied_to_position": True,
                "position_value_before": pos_value_before,
                "position_value_after": 0.0,
            }
            return None, cash + total_cash_out, event

        pos.quantity = new_qty
        pos.entry_price = round(adj_entry, 4)
        pos.stop_loss = round(pos.stop_loss / action.ratio, 4)
        pos.target_price = round(pos.target_price / action.ratio, 4)
        pos.highest_seen = round(pos.highest_seen / action.ratio, 4) if pos.highest_seen > 0 else 0.0

    elif action.action_type == "rights_issue":
        terp_val = round(
            compute_terp(cum_close, action.rights_shares, action.existing_shares, action.issue_price),
            4,
        )
        raw_entitled = qty_before * (action.rights_shares / action.existing_shares)
        entitled_qty = int(floor(raw_entitled + 1e-9))
        frac_rights = max(0.0, raw_entitled - entitled_qty)
        rights_unit_value = max(0.0, terp_val - action.issue_price)
        sub_cost = round(entitled_qty * action.issue_price, 2)

        if action.subscribe and entitled_qty > 0 and cash >= sub_cost:
            subscribed = True
            cash_delta -= sub_cost
            if frac_rights > 1e-6 and rights_unit_value > 0:
                fractional_cash = round(frac_rights * rights_unit_value, 2)
                cash_delta += fractional_cash
            new_qty = qty_before + entitled_qty
            new_cost_basis = (qty_before * entry_before) + sub_cost
            pos.quantity = new_qty
            pos.entry_price = round(new_cost_basis / new_qty, 4)
            pos.stop_loss = round(pos.stop_loss * factor, 4)
            pos.target_price = round(pos.target_price * factor, 4)
            pos.highest_seen = round(pos.highest_seen * factor, 4) if pos.highest_seen > 0 else 0.0
        else:
            # Lapse prevention: monetize rights entitlement at theoretical value (TERP - issue_price)
            renunciation_proceeds = round(raw_entitled * rights_unit_value, 2)
            cash_delta += renunciation_proceeds
            pos.entry_price = round(entry_before * factor, 4)
            pos.stop_loss = round(pos.stop_loss * factor, 4)
            pos.target_price = round(pos.target_price * factor, 4)
            pos.highest_seen = round(pos.highest_seen * factor, 4) if pos.highest_seen > 0 else 0.0

    elif action.action_type in ("dividend", "special_dividend"):
        div_cash = round(action.dividend * qty_before, 2)
        cash_delta += div_cash
        if action.adjust_price:
            pos.stop_loss = round(pos.stop_loss * factor, 4)
            pos.target_price = round(pos.target_price * factor, 4)
            pos.highest_seen = round(pos.highest_seen * factor, 4) if pos.highest_seen > 0 else 0.0

    elif action.action_type == "demerger":
        spun_off_cash = round(qty_before * cum_close * (1.0 - factor), 2)
        cash_delta += spun_off_cash
        pos.entry_price = round(entry_before * factor, 4)
        pos.stop_loss = round(pos.stop_loss * factor, 4)
        pos.target_price = round(pos.target_price * factor, 4)
        pos.highest_seen = round(pos.highest_seen * factor, 4) if pos.highest_seen > 0 else 0.0

    new_cash = round(cash + cash_delta, 2)
    event = {
        "ex_date": action.ex_date,
        "type": action.action_type,
        "description": action.description,
        "price_factor": round(factor, 6),
        "share_multiplier": round(pos.quantity / qty_before, 6) if qty_before else 1.0,
        "qty_before": qty_before,
        "qty_after": pos.quantity,
        "entry_price_before": round(entry_before, 4),
        "entry_price_after": round(pos.entry_price, 4),
        "cash_delta": round(cash_delta, 2),
        "fractional_cash": round(fractional_cash, 2),
        "terp": terp_val,
        "subscribed": subscribed,
        "applied_to_position": True,
        "position_value_before": pos_value_before,
        "position_value_after": round(pos.quantity * (terp_val if terp_val is not None else ex_open), 2),
    }
    return pos, new_cash, event
