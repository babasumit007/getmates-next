"use client";

import { Controller, useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Search } from "lucide-react";
import DateInput from "@/components/DateInput";
import { activityCategories } from "@/lib/validation";

const filtersSchema = z.object({
  q: z.string().max(80),
  city: z.string().max(80),
  category: z.string().max(80),
  date: z.string().max(20),
});

type Filters = z.infer<typeof filtersSchema>;

export default function ActivityFilterForm({
  filters,
  categories = [...activityCategories],
}: {
  filters: Partial<Filters>;
  categories?: string[];
}) {
  const router = useRouter();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Filters>({
    resolver: zodResolver(filtersSchema),
    defaultValues: {
      q: filters.q ?? "",
      city: filters.city ?? "",
      category: filters.category ?? "",
      date: filters.date ?? "",
    },
  });

  function pushFilters(values: Partial<Filters>) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
      if (value) params.set(key, value);
    }
    router.push(`/activities${params.size ? `?${params.toString()}` : ""}`);
  }

  return (
    <div className="space-y-3">
      <form onSubmit={handleSubmit(pushFilters)} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <label className="sm:col-span-2 xl:col-span-1">
          <span className="sr-only">Search activities</span>
          <span className="relative block">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#89859a]" />
            <input
              {...register("q")}
              placeholder="Search activities"
              className="h-11 w-full rounded-xl border border-[#e5e2ed] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15"
            />
          </span>
          {errors.q && <span role="alert" className="mt-1 text-xs text-red-600">{errors.q.message}</span>}
        </label>
        <label>
          <span className="sr-only">Filter by city</span>
          <input
            {...register("city")}
            placeholder="City"
            className="h-11 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15"
          />
        </label>
        <div>
          <span className="sr-only">Filter by date</span>
          <Controller
            control={control}
            name="date"
            render={({ field }) => (
              <DateInput value={field.value} onChange={field.onChange} aria-label="Filter by date" />
            )}
          />
        </div>
        <label>
          <span className="sr-only">Filter by category</span>
          <select
            {...register("category")}
            className="h-11 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15"
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="h-11 rounded-xl bg-[#17152b] px-4 text-sm font-bold text-white hover:bg-[#322d50]"
        >
          Search
        </button>
      </form>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {["", ...categories].map((category) => {
          const active = (filters.category ?? "") === category;
          return (
            <button
              key={category || "all"}
              type="button"
              onClick={() => pushFilters({ ...filters, category })}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                active
                  ? "bg-[#7c3aed] text-white"
                  : "bg-[#f7f6fb] text-[#6b6880] hover:bg-[#f1edff] hover:text-[#6d28d9]"
              }`}
            >
              {category || "All"}
            </button>
          );
        })}
      </div>
    </div>
  );
}
