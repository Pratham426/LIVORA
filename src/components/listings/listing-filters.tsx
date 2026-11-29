"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { X } from "lucide-react";

interface Props {
  currentParams: Record<string, string | undefined>;
}

export function ListingFilters({ currentParams }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [locationInput, setLocationInput] = useState(currentParams.location || "");
  const [minInput, setMinInput] = useState(currentParams.min || "");
  const [maxInput, setMaxInput] = useState(currentParams.max || "");
  const locationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (locationTimerRef.current) clearTimeout(locationTimerRef.current);
    };
  }, []);

  const updateFilter = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      const trimmed = value.trim();
      if (trimmed) {
        params.set(key, trimmed);
      } else {
        params.delete(key);
      }
      const query = params.toString();
      router.push(query ? `${pathname}?${query}` : pathname);
    },
    [router, pathname, searchParams]
  );

  const handleLocationChange = (value: string) => {
    setLocationInput(value);
    if (locationTimerRef.current) clearTimeout(locationTimerRef.current);
    locationTimerRef.current = setTimeout(() => {
      updateFilter("location", value);
    }, 450);
  };

  const clearAll = () => {
    if (locationTimerRef.current) clearTimeout(locationTimerRef.current);
    setLocationInput("");
    setMinInput("");
    setMaxInput("");
    router.push(pathname);
  };

  const hasFilters = Object.values(currentParams).some(Boolean);

  return (
    <div className="bg-white rounded-[14px] border border-[var(--color-border)] p-5 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Filters</h3>
        {hasFilters && (
          <button
            type="button"
            onClick={clearAll}
            className="text-xs text-[var(--color-accent)] flex items-center gap-1 hover:underline"
          >
            <X size={12} /> Clear all
          </button>
        )}
      </div>

      {/* Location */}
      <div className="space-y-1.5">
        <Label htmlFor="filter-location" className="text-xs">Location / Area</Label>
        <Input
          id="filter-location"
          placeholder="Koramangala, Bandra..."
          value={locationInput}
          onChange={(e) => handleLocationChange(e.target.value)}
          className="h-9 text-sm"
        />
      </div>

      {/* Budget */}
      <div className="space-y-1.5">
        <Label className="text-xs">Budget (₹/month)</Label>
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            min={0}
            aria-label="Minimum monthly rent"
            placeholder="Min"
            value={minInput}
            onChange={(e) => setMinInput(e.target.value)}
            onBlur={() => updateFilter("min", minInput)}
            onKeyDown={(e) => {
              if (e.key === "Enter") updateFilter("min", minInput);
            }}
            className="h-9 text-sm"
          />
          <Input
            type="number"
            min={0}
            aria-label="Maximum monthly rent"
            placeholder="Max"
            value={maxInput}
            onChange={(e) => setMaxInput(e.target.value)}
            onBlur={() => updateFilter("max", maxInput)}
            onKeyDown={(e) => {
              if (e.key === "Enter") updateFilter("max", maxInput);
            }}
            className="h-9 text-sm"
          />
        </div>
      </div>

      {/* Room Type */}
      <div className="space-y-1.5">
        <Label className="text-xs">Room Type</Label>
        <div className="space-y-1">
          {[
            { value: "", label: "Any" },
            { value: "private", label: "Private Room" },
            { value: "shared", label: "Shared Room" },
            { value: "entire_flat", label: "Entire Flat" },
          ].map((opt) => (
            <button
              type="button"
              key={opt.value}
              onClick={() => updateFilter("type", opt.value)}
              className={`w-full text-left text-sm px-3 py-2 rounded-[8px] transition-colors ${
                (currentParams.type || "") === opt.value
                  ? "bg-[var(--color-plum-100)] text-[var(--color-accent)] font-medium"
                  : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Furnished */}
      <div className="space-y-1.5">
        <Label className="text-xs">Furnished</Label>
        <div className="space-y-1">
          {[
            { value: "", label: "Any" },
            { value: "furnished", label: "Furnished" },
            { value: "semi_furnished", label: "Semi-furnished" },
            { value: "unfurnished", label: "Unfurnished" },
          ].map((opt) => (
            <button
              type="button"
              key={opt.value}
              onClick={() => updateFilter("furnished", opt.value)}
              className={`w-full text-left text-sm px-3 py-2 rounded-[8px] transition-colors ${
                (currentParams.furnished || "") === opt.value
                  ? "bg-[var(--color-plum-100)] text-[var(--color-accent)] font-medium"
                  : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
