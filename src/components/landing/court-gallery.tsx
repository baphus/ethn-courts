"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export const courtPhotos = [
  { file: "IMG-9026.jpg", caption: "Welcome to ETHN Courts", alt: "ETHN Courts banner beside an outdoor pickleball court" },
  { file: "IMG-9027.jpg", caption: "Sunset over the courts", alt: "Pickleball courts and net beneath a colorful sunset sky" },
  { file: "IMG-9028.jpg", caption: "Ready to play", alt: "Pickleball paddle and ball resting on the painted court lines" },
  { file: "c9Uh1G3i.jpg", caption: "Two courts, one view", alt: "Wide view of both outdoor pickleball courts under a cloudy sky" },
  { file: "Bb0_EPB6.jpg", caption: "Courtside with a view", alt: "Pickleball net and painted court lines with hills in the background" },
  { file: "GB8lSjyf.jpg", caption: "From the baseline", alt: "Blue and orange pickleball court viewed from behind the baseline" },
  { file: "pt1QP2Ca.jpg", caption: "Up close at the net", alt: "Close-up of a pickleball net running diagonally across the court" },
  { file: "7Jx3G6MX.jpg", caption: "A look at the lines", alt: "White lines across the blue and orange playing surface" },
  { file: "meLLCsZY.jpg", caption: "Another look around the courts", alt: "Another view of the outdoor pickleball courts at ETHN" },
];

export default function CourtGallery() {
  const [selected, setSelected] = useState<number | null>(null);
  const photo = selected === null ? null : courtPhotos[selected];
  const selectRelative = (offset: number) => setSelected(current => current === null ? null : (current + offset + courtPhotos.length) % courtPhotos.length);

  return (
    <section id="court-gallery" aria-labelledby="court-gallery-title" className="landing-type bg-background px-0 py-8 text-foreground sm:py-12">
      <div className="mx-auto max-w-3xl">
        <header className="px-4 pb-5 sm:px-6">
          <div className="flex items-center gap-5">
            <div aria-hidden="true" className="size-[76px] shrink-0 rounded-full bg-gradient-to-tr from-[#ffad4c] via-[#ed5b63] to-[#8b55c8] p-[3px] sm:size-20">
              <div className="grid size-full place-items-center rounded-full bg-white p-1"><img src="/ethn_courts_logo-3.svg" alt="" className="size-full rounded-full object-cover" /></div>
            </div>
            <div className="min-w-0 flex-1">
              <h2 id="court-gallery-title" className="text-lg font-semibold leading-tight">ethn.courts</h2>
              <p className="mt-1 text-sm">ETHN Courts</p>
              <p className="mt-1 text-xs text-muted-foreground">Cebu · Pickleball courts</p>
            </div>
          </div>
          <p className="mt-4 text-sm">Your next game starts here. Book a court and play.</p>
          <a href="/book" className="public-cta-primary mt-3 flex min-h-10 w-full items-center justify-center rounded-md px-5 text-sm font-bold transition-colors">Book a court <span aria-hidden="true" className="ml-2">→</span></a>
        </header>
        <div aria-hidden="true" className="mb-1 border-b border-border"><div className="mx-auto h-0.5 w-16 bg-[#17252e]" /></div>
        <div aria-label="Court photos" className="grid grid-cols-3 gap-[2px]">
          {courtPhotos.map((item, index) => (
            <button key={item.file} type="button" aria-label={`View ${item.caption}`} onClick={() => setSelected(index)} className="group relative aspect-[4/5] overflow-hidden bg-muted focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring">
              <img src={`/court-gallery/${item.file}`} alt={item.alt} loading="lazy" className="size-full object-cover transition duration-200 group-hover:brightness-90 group-active:scale-[.98] motion-reduce:transition-none" />
            </button>
          ))}
        </div>
      </div>

      <Dialog open={selected !== null} onOpenChange={open => { if (!open) setSelected(null); }}>
        <DialogContent className="grid h-[calc(100dvh-1rem)] max-h-none w-[calc(100%-1rem)] max-w-none grid-rows-[auto_minmax(0,1fr)_auto] gap-3 overflow-hidden bg-black p-3 text-white ring-0 [&_[data-slot=dialog-close]]:top-3 [&_[data-slot=dialog-close]]:right-3 [&_[data-slot=dialog-close]]:z-10 [&_[data-slot=dialog-close]]:size-11 [&_[data-slot=dialog-close]]:bg-white/15 [&_[data-slot=dialog-close]]:text-white [&_[data-slot=dialog-close]]:hover:bg-white/25 sm:h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)] sm:p-4" overlayClassName="bg-black/90" aria-describedby="court-photo-caption">
          <DialogTitle className="pr-12 text-base text-white">{photo?.caption}</DialogTitle>
          <DialogDescription id="court-photo-caption" className="sr-only">Photo {selected === null ? 0 : selected + 1} of {courtPhotos.length}. Use previous and next buttons to browse.</DialogDescription>
          {photo && <div className="relative flex min-h-0 items-center justify-center overflow-hidden" onClick={event => { if (event.target === event.currentTarget) setSelected(null); }}>
            <img src={`/court-gallery/${photo.file}`} alt={photo.alt} className="max-h-full max-w-full object-contain" />
            <Button type="button" variant="secondary" size="icon" aria-label="Previous photo" onClick={event => { event.stopPropagation(); selectRelative(-1); }} className="absolute left-2 top-1/2 min-h-11 min-w-11 -translate-y-1/2 rounded-full bg-black/65 text-white hover:bg-black/85"><ChevronLeft aria-hidden="true" /></Button>
            <Button type="button" variant="secondary" size="icon" aria-label="Next photo" onClick={event => { event.stopPropagation(); selectRelative(1); }} className="absolute right-2 top-1/2 min-h-11 min-w-11 -translate-y-1/2 rounded-full bg-black/65 text-white hover:bg-black/85"><ChevronRight aria-hidden="true" /></Button>
          </div>}
          <p className="text-center text-sm text-white/80">{selected === null ? 0 : selected + 1} / {courtPhotos.length}</p>
        </DialogContent>
      </Dialog>
    </section>
  );
}
