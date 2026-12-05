'use client';

import { useEffect, useRef } from 'react';

type HeroVideoProps = {
  src: string;
  poster?: string;
  className?: string;
};

/**
 * Background hero video locked to its original (1x) playback speed.
 */
export function HeroVideo({ src, poster, className }: HeroVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;

    const lockSpeed = () => {
      if (video.defaultPlaybackRate !== 1) video.defaultPlaybackRate = 1;
      if (video.playbackRate !== 1) video.playbackRate = 1;
    };

    lockSpeed();
    video.addEventListener('loadedmetadata', lockSpeed);
    video.addEventListener('play', lockSpeed);
    video.addEventListener('ratechange', lockSpeed);

    return () => {
      video.removeEventListener('loadedmetadata', lockSpeed);
      video.removeEventListener('play', lockSpeed);
      video.removeEventListener('ratechange', lockSpeed);
    };
  }, []);

  return (
    <video
      ref={ref}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      poster={poster}
      aria-hidden="true"
      className={className}
    >
      <source src={src} type="video/mp4" />
    </video>
  );
}
