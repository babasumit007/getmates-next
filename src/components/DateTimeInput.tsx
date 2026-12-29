"use client";

import { useState } from "react";
import DateInput from "@/components/DateInput";
import { combineDateAndTime, to24HourTime } from "@/lib/dates";

type Props = {
  id?: string;
  value: string; // YYYY-MM-DDTHH:mm or ""
  onChange: (value: string) => void;
  disabled?: boolean;
};

function splitValue(value: string): {
  date: string;
  hour12: string;
  minute: string;
  meridiem: "AM" | "PM";
} {
  const match = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);
  if (!match) return { date: "", hour12: "09", minute: "00", meridiem: "AM" };
  const hour24 = Number(match[2]);
  const meridiem: "AM" | "PM" = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return {
    date: match[1],
    hour12: String(hour12).padStart(2, "0"),
    minute: match[3],
    meridiem,
  };
}

export default function DateTimeInput({ id, value, onChange, disabled }: Props) {
  const initial = splitValue(value);
  const [prevValue, setPrevValue] = useState(value);
  const [date, setDate] = useState(initial.date);
  const [hour12, setHour12] = useState(initial.hour12);
  const [minute, setMinute] = useState(initial.minute);
  const [meridiem, setMeridiem] = useState<"AM" | "PM">(initial.meridiem);

  if (value !== prevValue) {
    setPrevValue(value);
    if (value) {
      const parts = splitValue(value);
      setDate(parts.date);
      setHour12(parts.hour12);
      setMinute(parts.minute);
      setMeridiem(parts.meridiem);
    }
  }

  function emit(nextDate: string, nextHour: string, nextMinute: string, nextMeridiem: "AM" | "PM") {
    if (!nextDate) {
      onChange("");
      return;
    }
    const time24 = to24HourTime(Number(nextHour), Number(nextMinute), nextMeridiem);
    onChange(time24 ? combineDateAndTime(nextDate, time24) : "");
  }

  const selectClass =
    "h-11 rounded-xl border border-[#e5e2ed] bg-white px-2.5 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15 disabled:opacity-50";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-[180px] flex-1">
        <DateInput
          id={id}
          value={date}
          disabled={disabled}
          onChange={(nextDate) => {
            setDate(nextDate);
            emit(nextDate, hour12, minute, meridiem);
          }}
        />
      </div>
      <div className="flex items-center gap-1.5">
        <select
          aria-label="Hour"
          value={hour12}
          disabled={disabled}
          onChange={(event) => {
            const next = event.target.value;
            setHour12(next);
            emit(date, next, minute, meridiem);
          }}
          className={selectClass}
        >
          {Array.from({ length: 12 }, (_, idx) => {
            const h = String(idx + 1).padStart(2, "0");
            return <option key={h} value={h}>{h}</option>;
          })}
        </select>
        <span className="font-bold text-[#89859a]">:</span>
        <select
          aria-label="Minute"
          value={minute}
          disabled={disabled}
          onChange={(event) => {
            const next = event.target.value;
            setMinute(next);
            emit(date, hour12, next, meridiem);
          }}
          className={selectClass}
        >
          {["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"].map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <select
          aria-label="AM or PM"
          value={meridiem}
          disabled={disabled}
          onChange={(event) => {
            const next = event.target.value as "AM" | "PM";
            setMeridiem(next);
            emit(date, hour12, minute, next);
          }}
          className={selectClass}
        >
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
      </div>
    </div>
  );
}
