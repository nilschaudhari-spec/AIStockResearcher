"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fetchInstruments } from "@/services/market_service";
import { Instrument } from "@/types/market";

const FALLBACK_INSTRUMENTS: Instrument[] = [
  { id: "fb-1", canonical_symbol: "NSE:RELIANCE", symbol: "RELIANCE", name: "Reliance Industries Ltd", exchange: "NSE", segment: "CASH", instrument_type: "EQ", sector: "Energy", lot_size: 1 },
  { id: "fb-2", canonical_symbol: "NSE:TCS", symbol: "TCS", name: "Tata Consultancy Services Ltd", exchange: "NSE", segment: "CASH", instrument_type: "EQ", sector: "IT", lot_size: 1 },
  { id: "fb-3", canonical_symbol: "NSE:HDFCBANK", symbol: "HDFCBANK", name: "HDFC Bank Ltd", exchange: "NSE", segment: "CASH", instrument_type: "EQ", sector: "Banking", lot_size: 1 },
  { id: "fb-4", canonical_symbol: "NSE:INFY", symbol: "INFY", name: "Infosys Ltd", exchange: "NSE", segment: "CASH", instrument_type: "EQ", sector: "IT", lot_size: 1 },
  { id: "fb-5", canonical_symbol: "NSE:ICICIBANK", symbol: "ICICIBANK", name: "ICICI Bank Ltd", exchange: "NSE", segment: "CASH", instrument_type: "EQ", sector: "Banking", lot_size: 1 },
  { id: "fb-6", canonical_symbol: "NSE:SBIN", symbol: "SBIN", name: "State Bank of India", exchange: "NSE", segment: "CASH", instrument_type: "EQ", sector: "Banking", lot_size: 1 },
  { id: "fb-7", canonical_symbol: "NSE:ITC", symbol: "ITC", name: "ITC Ltd", exchange: "NSE", segment: "CASH", instrument_type: "EQ", sector: "FMCG", lot_size: 1 },
  { id: "fb-8", canonical_symbol: "NSE:NIFTY50", symbol: "NIFTY50", name: "Nifty 50 Index", exchange: "NSE", segment: "INDEX", instrument_type: "INDEX", sector: "Index", lot_size: 25 },
  { id: "fb-9", canonical_symbol: "NSE:BANKNIFTY", symbol: "BANKNIFTY", name: "Nifty Bank Index", exchange: "NSE", segment: "INDEX", instrument_type: "INDEX", sector: "Index", lot_size: 15 },
  { id: "fb-10", canonical_symbol: "BSE:SENSEX", symbol: "SENSEX", name: "S&P BSE Sensex", exchange: "BSE", segment: "INDEX", instrument_type: "INDEX", sector: "Index", lot_size: 10 },
  { id: "fb-11", canonical_symbol: "BSE:500325", symbol: "500325", name: "Reliance Industries Ltd (BSE)", exchange: "BSE", segment: "CASH", instrument_type: "EQ", sector: "Energy", lot_size: 1 },
  { id: "fb-12", canonical_symbol: "BSE:532540", symbol: "532540", name: "Tata Consultancy Services Ltd (BSE)", exchange: "BSE", segment: "CASH", instrument_type: "EQ", sector: "IT", lot_size: 1 },
  { id: "fb-13", canonical_symbol: "MCX:GOLD", symbol: "GOLD", name: "MCX Gold Futures", exchange: "MCX", segment: "COMMODITY", instrument_type: "COMM_FUT", sector: "Commodities", lot_size: 1 },
  { id: "fb-14", canonical_symbol: "MCX:SILVER", symbol: "SILVER", name: "MCX Silver Futures", exchange: "MCX", segment: "COMMODITY", instrument_type: "COMM_FUT", sector: "Commodities", lot_size: 1 },
  { id: "fb-15", canonical_symbol: "MCX:CRUDEOIL", symbol: "CRUDEOIL", name: "MCX Crude Oil Futures", exchange: "MCX", segment: "COMMODITY", instrument_type: "COMM_FUT", sector: "Commodities", lot_size: 1 },
];

// Simple shared session cache across screens for instant keystroke filtering
const queryCache = new Map<string, Instrument[]>();

export interface InstrumentAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelect?: (instrument: Instrument) => void;
  exchange?: string;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  clearOnSelect?: boolean;
  limit?: number;
  ariaLabel?: string;
}

function filterFallback(query: string, exchange?: string): Instrument[] {
  const q = query.trim().toLowerCase();
  const ex = exchange?.trim().toUpperCase();
  return FALLBACK_INSTRUMENTS.filter((inst) => {
    if (ex && inst.exchange !== ex) return false;
    if (!q) return true;
    return (
      inst.canonical_symbol.toLowerCase().includes(q) ||
      inst.symbol.toLowerCase().includes(q) ||
      inst.name.toLowerCase().includes(q)
    );
  });
}

export function InstrumentAutocomplete({
  value,
  onChange,
  onSelect,
  exchange,
  placeholder = "Search symbol or name (e.g., NSE:RELIANCE)",
  className = "",
  inputClassName = "",
  clearOnSelect = false,
  limit = 15,
  ariaLabel = "Instrument symbol search",
}: InstrumentAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Instrument[]>(() => filterFallback(value, exchange));
  const [activeIdx, setActiveIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const normalizedQuery = value.trim();
  const cacheKey = useMemo(
    () => `${exchange?.toUpperCase() || "ALL"}::${normalizedQuery.toUpperCase()}::${limit}`,
    [exchange, normalizedQuery, limit]
  );

  // Close dropdown on click outside
  useEffect(() => {
    function handleOutside(evt: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(evt.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Fetch matching instruments on each letter typed (debounced slightly with instant cache/fallback)
  useEffect(() => {
    if (!open) return;

    const cached = queryCache.get(cacheKey);
    if (cached) {
      setItems(cached);
      setActiveIdx(0);
      return;
    }

    // Immediate local filter so every keystroke updates instantly before network returns
    setItems(filterFallback(normalizedQuery, exchange));
    setActiveIdx(0);

    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      fetchInstruments(exchange || undefined, normalizedQuery, 0, limit)
        .then((res) => {
          if (cancelled) return;
          if (Array.isArray(res) && res.length > 0) {
            queryCache.set(cacheKey, res);
            setItems(res);
          } else {
            const fb = filterFallback(normalizedQuery, exchange);
            setItems(res.length === 0 && normalizedQuery ? [] : fb);
          }
          setActiveIdx(0);
        })
        .catch(() => {
          if (!cancelled) {
            setItems(filterFallback(normalizedQuery, exchange));
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 100);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, cacheKey, normalizedQuery, exchange, limit]);

  function selectItem(inst: Instrument) {
    if (onSelect) {
      onSelect(inst);
    }
    onChange(clearOnSelect ? "" : inst.canonical_symbol);
    setOpen(false);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (!open) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && items[activeIdx]) {
      e.preventDefault();
      selectItem(items[activeIdx]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      <input
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-label={ariaLabel}
        value={value}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value.toUpperCase());
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        className={
          inputClassName ||
          "w-full rounded border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
        }
      />

      {open && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-1 max-h-64 min-w-[260px] overflow-y-auto rounded-lg border border-slate-700 bg-slate-950 py-1 text-xs shadow-2xl"
        >
          {loading && items.length === 0 && (
            <li className="px-3 py-2 text-slate-400">Searching instruments...</li>
          )}
          {!loading && items.length === 0 && (
            <li className="px-3 py-2 text-slate-400">No matching instruments found.</li>
          )}
          {items.map((inst, idx) => {
            const isActive = idx === activeIdx;
            return (
              <li
                key={inst.id || inst.canonical_symbol}
                role="option"
                aria-selected={isActive}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectItem(inst);
                }}
                className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 ${
                  isActive ? "bg-indigo-600/30 text-white" : "text-slate-200 hover:bg-slate-900"
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-white">{inst.canonical_symbol}</div>
                  <div className="truncate text-[11px] text-slate-400">{inst.name}</div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-indigo-300">
                    {inst.exchange}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
