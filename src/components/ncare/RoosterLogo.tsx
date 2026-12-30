import { ASSETS } from '../../data/ncareData';

export function RoosterLogo({ size = 40 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#EAE0C8] bg-white p-0.5 shadow-sm"
      aria-hidden="true"
    >
      <img
        src={ASSETS.logoEmblem}
        alt="KodiMitra"
        className="h-full w-full object-contain"
      />
    </div>
  );
}
