"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Flame,
  Gamepad2,
  Dices,
  Music2,
  Trophy,
  Zap,
  Sun,
  Pause,
  Play,
  Sparkles,
} from "lucide-react";

const slides = [
  {
    id: "trekking",
    tag: "Mountain Trails",
    activity: "Trekking & Hiking",
    category: "Outdoors",
    headline: "Sunrise Mountain Trek",
    description: "Catch breathtaking dawn views on high ridge trails with fellow hikers.",
    src: "/images/activities/sunrise-trek.png",
    icon: Compass,
    color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  },
  {
    id: "camping",
    tag: "Campfire Nights",
    activity: "Camping & Outdoors",
    category: "Night Camps",
    headline: "Lakeside Campfire & Stargazing",
    description: "Unwind around glowing campfires under clear starry skies with great company.",
    src: "/images/activities/lakeside-campfire.png",
    icon: Flame,
    color: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  },
  {
    id: "gaming",
    tag: "Game Night",
    activity: "Console & Arcade Gaming",
    category: "Video Games",
    headline: "Neon Arcade & Console Battles",
    description: "Squad up for intense co-op rounds and friendly weekend game tournaments.",
    src: "/images/activities/neon-game-night.png",
    icon: Gamepad2,
    color: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  },
  {
    id: "board-games",
    tag: "Tabletop Crew",
    activity: "Tabletop & Board Games",
    category: "Strategy & Fun",
    headline: "Board Game Strategy Nights",
    description: "Roll the dice, trade resources, and dive into high-stakes tabletop adventures.",
    src: "/images/activities/board-games.png",
    icon: Dices,
    color: "bg-teal-500/20 text-teal-300 border-teal-500/30",
  },
  {
    id: "nightlife",
    tag: "DJ & Dance",
    activity: "Nightlife & Music",
    category: "Club & Dance",
    headline: "DJ Beats & Dance Floors",
    description: "Feel the rhythm with live DJ sets, pulsing lights, and high-energy nights out.",
    src: "/images/activities/nightclub-dance.png",
    icon: Music2,
    color: "bg-pink-500/20 text-pink-300 border-pink-500/30",
  },
  {
    id: "cricket",
    tag: "Turf Sports",
    activity: "Box Cricket & Turf Sports",
    category: "Turf Sports",
    headline: "Midnight Turf Cricket",
    description: "Fast-paced cricket under floodlights with post-match celebration and banter.",
    src: "/images/activities/turf-cricket.png",
    icon: Trophy,
    color: "bg-lime-500/20 text-lime-300 border-lime-500/30",
  },
  {
    id: "badminton",
    tag: "Court Action",
    activity: "Badminton & Racquets",
    category: "Court Sports",
    headline: "Badminton Doubles Showdown",
    description: "Smash, rally, and stay sharp with fast-paced indoor badminton doubles.",
    src: "/images/activities/badminton-doubles.png",
    icon: Zap,
    color: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
  },
  {
    id: "pool",
    tag: "Pool Socials",
    activity: "Pool & Rooftop Socials",
    category: "Weekend Chill",
    headline: "Rooftop Pool Socials",
    description: "Cool water, beach balls, and sunlit rooftop chillouts with friends old and new.",
    src: "/images/activities/poolside-party.png",
    icon: Sun,
    color: "bg-sky-500/20 text-sky-300 border-sky-500/30",
  },
];

export default function ActivityHeroSlideshow() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const slide = slides[index];
  const Icon = slide.icon;

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (paused || prefersReduced) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % slides.length), 5500);
    return () => window.clearInterval(timer);
  }, [paused]);

  const previous = () => setIndex((value) => (value - 1 + slides.length) % slides.length);
  const next = () => setIndex((value) => (value + 1) % slides.length);

  return (
    <div
      className="relative w-full select-none outline-none"
      tabIndex={0}
      aria-label="Activity showcase slideshow"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") previous();
        if (event.key === "ArrowRight") next();
      }}
      onTouchStart={(event) => {
        touchStartX.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        if (touchStartX.current === null) return;
        const deltaX = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
        if (Math.abs(deltaX) > 45) {
          if (deltaX > 0) previous();
          else next();
        }
        touchStartX.current = null;
      }}
    >
      <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] lg:aspect-[16/10] max-h-[500px] rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border border-white/10 bg-[#211D3D] group">
        {slides.map((item, itemIndex) => (
          <Image
            key={item.id}
            src={item.src}
            alt={item.tag}
            loading={itemIndex === 0 ? "eager" : "lazy"}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
              itemIndex === index ? "opacity-100" : "opacity-0"
            }`}
            width={800}
            height={600}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-[#17152B] via-[#17152B]/40 to-transparent opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#17152B]/60 via-transparent to-[#17152B]/40 opacity-70" />

        <div className="absolute top-2.5 sm:top-4 left-2.5 sm:left-4 right-2.5 sm:right-4 z-20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold border backdrop-blur-md shadow-lg ${slide.color}`}
            >
              <Icon className="h-3.5 w-3.5" />
              {slide.tag}
            </span>
            <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/10 backdrop-blur-md text-white/90 border border-white/10">
              <Sparkles className="h-3 w-3 text-[#C7F464]" />
              Real Members
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] sm:text-[11px] font-bold tracking-wider text-white/90 bg-[#17152B]/70 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/15">
              {String(index + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
            </span>
            <button
              type="button"
              onClick={() => setPaused((value) => !value)}
              className="p-1.5 rounded-full bg-[#17152B]/70 text-white/90 border border-white/15"
              aria-label={paused ? "Resume slideshow" : "Pause slideshow"}
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-3.5 sm:p-5 lg:p-6 z-20 flex flex-col justify-end">
          <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#C7F464] flex items-center gap-1.5 mb-1">
            <span>{slide.activity}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#C7F464]" />
            <span className="text-white/70 font-normal">{slide.category}</span>
          </p>
          <h2 className="text-base sm:text-xl lg:text-2xl font-extrabold text-white tracking-tight leading-snug">
            {slide.headline}
          </h2>
          <p className="text-xs sm:text-sm text-[#F1EDFF]/85 mt-1 line-clamp-2 max-w-lg">
            {slide.description}
          </p>
          <div className="w-full bg-white/15 h-1 rounded-full mt-3 overflow-hidden">
            <div
              key={index}
              className="h-full rounded-full bg-gradient-to-r from-[#C7F464] via-[#35D6ED] to-[#FF5A5F] slide-progress"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={previous}
          aria-label="Previous activity"
          className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[#17152B]/75 text-white border border-white/15 flex items-center justify-center"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={next}
          aria-label="Next activity"
          className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[#17152B]/75 text-white border border-white/15 flex items-center justify-center"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {slides.map((item, itemIndex) => {
          const ItemIcon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setIndex(itemIndex)}
              className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                itemIndex === index
                  ? "bg-[#7C3AED] text-white border-white/20"
                  : "bg-white/5 text-white/70 border-white/5"
              }`}
            >
              <ItemIcon
                className={`h-3.5 w-3.5 ${
                  itemIndex === index ? "text-[#C7F464]" : "text-white/60"
                }`}
              />
              {item.tag}
              {itemIndex === index && <span className="w-1.5 h-1.5 rounded-full bg-[#C7F464]" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
