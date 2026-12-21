export function RoosterLogo({ size = 40 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full bg-[#14532D] text-white shadow-sm"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className="h-[68%] w-[68%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Proud white native rooster silhouette */}
        <path
          d="M22 24c0-4 2.5-7 6-7 1-3 3.5-5 6.5-4.5 2-2.5 5.5-2.5 7.5 0 2.5-.5 5 1 5.5 3.5 2.5.8 4 3 3.2 5.5L56 24l-5.2 3.2c.6 1.8.4 3.8-.6 5.2-1.8 2.6-4.5 3.8-7.4 4.2.5 4.2-1.2 9.4-5 12.6-3.4 2.8-8.2 3.8-13.2 3.2-6-.7-11.2-4.2-13.8-9.2-3.4-1.4-6-4.5-6.6-8.4-.4-2.8.5-5.6 2.6-7.6 1.2 1.8 2.8 3 4.8 3.6-1-3.2-.6-6.8 1.4-9.6 1.6-2.2 4.2-3.6 6.8-3.6 1.2 0 1.8 1.2 1.2 2.4-.8 1.6-.6 3.8.6 5.2 1.8 2.2 1.4 3.8.4 3.8z"
          fill="#FFFFFF"
        />
        {/* Tail feather accents */}
        <path
          d="M15 34c-4.5-2-7.5-6.5-6.8-11.5 1.8 2.6 4.4 4.2 7.2 4.8-2-3.2-2.4-7.4-.6-11.2 1.8 3.6 4 6.2 6.8 7.8"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Comb accent in orange */}
        <circle cx="38" cy="14" r="2.2" fill="#FF7A00" />
        <circle cx="43.5" cy="16" r="2" fill="#FF7A00" />
        {/* Eye */}
        <circle cx="44" cy="23" r="1.8" fill="#14532D" />
      </svg>
    </div>
  );
}
