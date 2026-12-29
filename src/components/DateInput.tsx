"use client";

import { useRef, useState } from "react";
import { Calendar } from "lucide-react";
import { daysInMonth, formatIsoDateToDisplay } from "@/lib/dates";

type Props = {
  id?: string;
  value: string; // YYYY-MM-DD or ""
  onChange: (isoDate: string) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
};

function splitDisplayDate(value: string): [string, string, string] {
  const display = formatIsoDateToDisplay(value);
  if (!display) return ["", "", ""];
  const [d, m, y] = display.split("-");
  return [d, m, y];
}

export default function DateInput({
  id,
  value,
  onChange,
  disabled,
  className = "",
  "aria-label": ariaLabel,
}: Props) {
  const [initialDay, initialMonth, initialYear] = splitDisplayDate(value);
  const [prevValue, setPrevValue] = useState(value);
  const [day, setDay] = useState(initialDay);
  const [month, setMonth] = useState(initialMonth);
  const [year, setYear] = useState(initialYear);
  const monthRef = useRef<HTMLInputElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);

  if (value !== prevValue) {
    setPrevValue(value);
    if (value) {
      const [d, m, y] = splitDisplayDate(value);
      setDay(d);
      setMonth(m);
      setYear(y);
    }
  }

  function emit(nextDay: string, nextMonth: string, nextYear: string) {
    if (!nextDay && !nextMonth && !nextYear) {
      onChange("");
      return;
    }
    if (nextDay.length === 2 && nextMonth.length === 2 && nextYear.length === 4) {
      const d = Number(nextDay);
      const m = Number(nextMonth);
      const y = Number(nextYear);
      if (y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m)) {
        onChange(`${nextYear}-${nextMonth}-${nextDay}`);
        return;
      }
    }
    onChange("");
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").trim();
    const dmy = pasted.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
    if (dmy) {
      event.preventDefault();
      setDay(dmy[1]);
      setMonth(dmy[2]);
      setYear(dmy[3]);
      emit(dmy[1], dmy[2], dmy[3]);
      return;
    }
    const iso = pasted.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) {
      event.preventDefault();
      setDay(iso[3]);
      setMonth(iso[2]);
      setYear(iso[1]);
      emit(iso[3], iso[2], iso[1]);
    }
  }

  const segmentClass =
    "bg-transparent text-center text-sm outline-none placeholder:text-[#a09cb0] disabled:cursor-not-allowed disabled:opacity-70";

  return (
    <div
      className={`flex h-11 items-center gap-1 rounded-xl border border-[#e5e2ed] px-3 ${
        disabled
          ? "cursor-not-allowed bg-[#f7f6fb] text-[#6b6880]"
          : "bg-white focus-within:border-[#a78bfa] focus-within:ring-2 focus-within:ring-[#7c3aed]/15"
      } ${className}`}
      aria-label={ariaLabel}
    >
      <input
        id={id}
        type="text"
        inputMode="numeric"
        maxLength={2}
        placeholder="DD"
        value={day}
        disabled={disabled}
        onPaste={handlePaste}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, "").slice(0, 2);
          setDay(digits);
          emit(digits, month, year);
          if (digits.length === 2) monthRef.current?.focus();
        }}
        aria-label="Day"
        className={`w-8 ${segmentClass}`}
      />
      <span className="text-[#a09cb0]">-</span>
      <input
        ref={monthRef}
        type="text"
        inputMode="numeric"
        maxLength={2}
        placeholder="MM"
        value={month}
        disabled={disabled}
        onPaste={handlePaste}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, "").slice(0, 2);
          setMonth(digits);
          emit(day, digits, year);
          if (digits.length === 2) yearRef.current?.focus();
        }}
        aria-label="Month"
        className={`w-8 ${segmentClass}`}
      />
      <span className="text-[#a09cb0]">-</span>
      <input
        ref={yearRef}
        type="text"
        inputMode="numeric"
        maxLength={4}
        placeholder="YYYY"
        value={year}
        disabled={disabled}
        onPaste={handlePaste}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, "").slice(0, 4);
          setYear(digits);
          emit(day, month, digits);
        }}
        aria-label="Year"
        className={`w-12 ${segmentClass}`}
      />
      <label
        className={`relative ml-auto flex items-center text-[#7c3aed] ${
          disabled ? "pointer-events-none opacity-40" : "cursor-pointer"
        }`}
        title={disabled ? undefined : "Open calendar"}
      >
        <Calendar aria-hidden="true" className="size-4" />
        <input
          type="date"
          tabIndex={-1}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
          aria-label="Pick date from calendar"
        />
      </label>
    </div>
  );
}
