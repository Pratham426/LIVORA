"use client";

import React, { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Sparkles, Check, ShieldCheck, Heart } from "lucide-react";
import { Badge } from "@/components/ui/badge";

// ─── Fade In Animation Wrapper ────────────────────────────────────────────────
interface FadeInProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  direction?: "up" | "down" | "left" | "right" | "none";
  className?: string;
}

export function FadeIn({
  children,
  delay = 0,
  duration = 0.55,
  direction = "up",
  className = "",
}: FadeInProps) {
  const shouldReduceMotion = useReducedMotion();

  const getInitialPosition = () => {
    if (shouldReduceMotion || direction === "none") return { x: 0, y: 0 };
    switch (direction) {
      case "up":
        return { x: 0, y: 24 };
      case "down":
        return { x: 0, y: -24 };
      case "left":
        return { x: 24, y: 0 };
      case "right":
        return { x: -24, y: 0 };
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, ...getInitialPosition() }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, margin: "-30px" }}
      transition={{
        duration: shouldReduceMotion ? 0.2 : duration,
        delay: shouldReduceMotion ? 0 : delay,
        ease: [0.22, 1, 0.36, 1], // Custom cubic-bezier for snappy, editorial feel
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ─── Stagger Containers ────────────────────────────────────────────────────────
export function StaggerContainer({
  children,
  staggerDelay = 0.1,
  className = "",
}: {
  children: React.ReactNode;
  staggerDelay?: number;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-40px" }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: shouldReduceMotion ? 0 : staggerDelay,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 20 },
        visible: {
          opacity: 1,
          y: 0,
          transition: {
            duration: 0.5,
            ease: [0.22, 1, 0.36, 1],
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ─── Hover Lift Card ──────────────────────────────────────────────────────────
export function HoverLiftCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      whileHover={
        shouldReduceMotion
          ? {}
          : {
              y: -4,
              transition: { duration: 0.2, ease: "easeOut" },
            }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ─── Interactive Compatibility Preview Card ──────────────────────────────────
export function MatchHarmonyPreview() {
  const [activeTab, setActiveTab] = useState<"factors" | "profile">("factors");

  return (
    <div className="relative mx-auto w-full max-w-lg rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-xl shadow-stone-200/50">
      {/* Top subtle badge */}
      <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
        <div className="flex items-center gap-2">
          <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
            Mutual Match Preview
          </span>
        </div>
        <Badge variant="plum" className="gap-1 font-semibold">
          <Sparkles size={12} />
          94% Harmony
        </Badge>
      </div>

      {/* Profiles matched */}
      <div className="my-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-plum-100)] text-sm font-bold text-[var(--color-plum-700)] ring-2 ring-[var(--color-plum-300)]">
            AK
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h4 className="font-semibold text-[var(--color-text-primary)]">Aarav K.</h4>
              <ShieldCheck size={14} className="text-[var(--color-accent)]" />
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">Software Engineer • Koramangala</p>
          </div>
        </div>

        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-plum-50)] text-[var(--color-accent)]">
          <Heart size={16} className="fill-[var(--color-accent)]" />
        </div>

        <div className="flex items-center gap-3 text-right">
          <div>
            <div className="flex items-center justify-end gap-1.5">
              <h4 className="font-semibold text-[var(--color-text-primary)]">Rohan M.</h4>
              <ShieldCheck size={14} className="text-[var(--color-accent)]" />
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">Product Designer • Indiranagar</p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-800 ring-2 ring-amber-300">
            RM
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-4 flex rounded-lg bg-[var(--color-surface-secondary)] p-1 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("factors")}
          className={`flex-1 rounded-md py-1.5 font-medium transition-all ${
            activeTab === "factors"
              ? "bg-white text-[var(--color-text-primary)] shadow-xs"
              : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          }`}
        >
          Factor Breakdown
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          className={`flex-1 rounded-md py-1.5 font-medium transition-all ${
            activeTab === "profile"
              ? "bg-white text-[var(--color-text-primary)] shadow-xs"
              : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          }`}
        >
          Shared Lifestyle
        </button>
      </div>

      {/* Factor Breakdown Content */}
      {activeTab === "factors" ? (
        <div className="space-y-2.5">
          {[
            { name: "Budget Alignment (₹25k–₹32k)", score: 98, weight: "25% weight" },
            { name: "Location Preference (East/Central)", score: 95, weight: "20% weight" },
            { name: "Food Habits (Vegetarian friendly)", score: 92, weight: "15% weight" },
            { name: "Sleep Schedule (11 PM – 7 AM)", score: 90, weight: "10% weight" },
            { name: "Cleanliness & Organization", score: 95, weight: "10% weight" },
            { name: "Social & Hosting Preferences", score: 88, weight: "10% weight" },
          ].map((item) => (
            <div key={item.name} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--color-text-primary)]">{item.name}</span>
                <span className="text-[var(--color-text-muted)] font-mono">{item.score}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-secondary)]">
                <motion.div
                  initial={{ width: 0 }}
                  whileInView={{ width: `${item.score}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className="h-full rounded-full bg-[var(--color-accent)]"
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3 py-1">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3 text-xs leading-relaxed text-[var(--color-text-secondary)]">
            &ldquo;Looking for a clean, peaceful 2BHK flatmate near tech hubs. Non-smoker, early riser, loves quiet evenings and weekend cooking.&rdquo;
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              "Quiet Hours: 11 PM",
              "Vegetarian Friendly",
              "No Smoking Inside",
              "Weekend Cookouts",
              "Hybrid Working",
              "Organized & Tidy",
            ].map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--color-plum-50)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-plum-700)] border border-[var(--color-plum-200)]"
              >
                <Check size={11} className="text-[var(--color-accent)]" />
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Footer hint */}
      <div className="mt-5 flex items-center justify-between border-t border-[var(--color-border)] pt-3 text-[11px] text-[var(--color-text-muted)]">
        <span>Weighted across all 6 verified parameters</span>
        <span className="font-medium text-[var(--color-accent)]">Verified Criteria ✓</span>
      </div>
    </div>
  );
}
