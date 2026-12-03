import { PhotoSlot } from "@/components/PhotoSlot";

// Home page photo gallery: the gift box from the outside, the inside, and a
// child opening it. Photos live in public/gallery (see README there).
export function GiftGallery() {
  return (
    <div className="grid grid-cols-2 grid-rows-2 gap-3 w-full max-w-xl aspect-[5/4]">
      <figure className="row-span-2 overflow-hidden rounded-3xl border border-ink/10 shadow-card relative">
        <PhotoSlot
          src="/gallery/gift-box-outside.jpg"
          alt="The GrowGift gift box, closed"
          label="Photo: the gift box, outside"
          className="h-full w-full"
        />
        <figcaption className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold">
          The box
        </figcaption>
      </figure>
      <figure className="overflow-hidden rounded-3xl border border-ink/10 shadow-card relative">
        <PhotoSlot
          src="/gallery/gift-box-inside.jpg"
          alt="Inside the GrowGift gift box: share certificate ticket and goodies"
          label="Photo: inside the box"
          className="h-full w-full"
        />
        <figcaption className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold">
          Inside
        </figcaption>
      </figure>
      <figure className="overflow-hidden rounded-3xl border border-ink/10 shadow-card relative">
        <PhotoSlot
          src="/gallery/kid-receiving-gift.jpg"
          alt="A child opening their GrowGift gift"
          label="Photo: a child opening the gift"
          className="h-full w-full"
        />
        <figcaption className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold">
          The moment
        </figcaption>
      </figure>
    </div>
  );
}
