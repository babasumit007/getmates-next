"use client";

import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Search } from "lucide-react";
import { activityCategories } from "@/lib/validation";

const filtersSchema = z.object({
  q: z.string().max(80),
  city: z.string().max(80),
  category: z.string().max(80),
});

type Filters = z.infer<typeof filtersSchema>;

export default function ActivityFilterForm({
  filters,
}: {
  filters: Partial<Filters>;
}) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Filters>({
    resolver: zodResolver(filtersSchema),
    defaultValues: {
      q: filters.q ?? "",
      city: filters.city ?? "",
      category: filters.category ?? "",
    },
  });

  function submit(values: Filters) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
      if (value) params.set(key, value);
    }
    router.push(`/activities${params.size ? `?${params.toString()}` : ""}`);
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
      <label>
        <span className="sr-only">Filter by category</span>
        <select
          {...register("category")}
          className="h-11 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15"
        >
          <option value="">All categories</option>
          {activityCategories.map((category) => <option key={category}>{category}</option>)}
        </select>
      </label>
      <button
        type="submit"
        className="h-11 rounded-xl bg-[#17152b] px-4 text-sm font-bold text-white hover:bg-[#322d50]"
      >
        Search
      </button>
    </form>
  );
}
