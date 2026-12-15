import { useEffect, useState, useRef } from 'react';
import { Music, Pause, Play } from 'lucide-react';
import GlassCard from './GlassCard';

interface PlayingTrack {
  name: string;
  artist: string;
  url: string;
  image: string;
  nowPlaying: boolean;
}

export function NowPlaying() {
  const [track, setTrack] = useState<PlayingTrack | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playTitle, setPlayTitle] = useState<string>("I'm Now Playing");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackKey = track ? `${track.name}-${track.artist}` : '';

  useEffect(() => {
    let cancelled = false;
    let retryTimer: number | undefined;

    async function fetchNowPlaying() {
      try {
        const lastFmRes = await fetch(
          'https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&user=rafaeluzzi&api_key=87ae9cc359d8665cc952f292f602f0ff&format=json&limit=1'
        );
        if (lastFmRes.status === 429) {
          retryTimer = window.setTimeout(fetchNowPlaying, 1000);
          return;
        }
        const lastFmData = await lastFmRes.json();
        const recentTrack = lastFmData.recenttracks?.track?.[0];
        const nowPlaying = recentTrack?.['@attr']?.nowplaying === 'true';

        if (cancelled) return;

        setPlayTitle(nowPlaying ? "I'm Now Playing" : 'Last Played Track');

        if (!recentTrack?.name || !recentTrack.artist?.['#text']) {
          setTrack(null);
          setIsLoading(false);
          return;
        }

        const images = Array.isArray(recentTrack.image) ? recentTrack.image : [];
        const image =
          images.find((img: { size?: string; '#text'?: string }) => img.size === 'extralarge')?.['#text'] ||
          images.at(-1)?.['#text'] ||
          '';

        const nextTrack: PlayingTrack = {
          name: recentTrack.name,
          artist: recentTrack.artist['#text'],
          url: recentTrack.url,
          image,
          nowPlaying,
        };

        setTrack((current) => {
          if (
            current &&
            current.name === nextTrack.name &&
            current.artist === nextTrack.artist &&
            current.nowPlaying === nextTrack.nowPlaying &&
            current.image === nextTrack.image
          ) {
            return current;
          }
          return nextTrack;
        });
        setIsLoading(false);
      } catch (error) {
        console.error('Error fetching now playing:', error);
        if (!cancelled) setIsLoading(false);
      }
    }

    fetchNowPlaying();
    const interval = window.setInterval(fetchNowPlaying, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, []);

  useEffect(() => {
    if (!trackKey || !track) {
      setPreviewUrl('');
      return;
    }

    const query = `${track.name} ${track.artist}`;
    let cancelled = false;

    async function fetchPreview() {
      try {
        const response = await fetch(
          `/.netlify/functions/spotify?q=${encodeURIComponent(query)}`
        );
        const contentType = response.headers.get('content-type') ?? '';
        if (!response.ok || !contentType.includes('application/json')) return;
        const data = await response.json();
        if (!cancelled) setPreviewUrl(data.previewUrl || '');
      } catch (error) {
        console.error('Error fetching track preview:', error);
      }
    }

    setPreviewUrl('');
    setIsPlaying(false);
    fetchPreview();

    return () => {
      cancelled = true;
    };
  }, [trackKey, track]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setIsPlaying(false);
  }, [previewUrl]);

  async function togglePlay() {
    const audio = audioRef.current;
    if (!audio || !previewUrl) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    try {
      await audio.play();
      setIsPlaying(true);
    } catch (error) {
      console.error('Error playing preview:', error);
    }
  }

  return (
    <GlassCard
      icon={Music}
      className="col-span-8 row-span-2"
      label={playTitle}
    >
      <div className="h-[152px]">
        {isLoading && !track ? (
          <div className="flex h-full items-center justify-center text-sm text-light-300">
            Loading track...
          </div>
        ) : track ? (
          <div className="flex h-full items-center gap-3">
            {track.image ? (
              <img
                src={track.image}
                alt=""
                className="h-[104px] w-[104px] shrink-0 rounded-xl object-cover"
              />
            ) : (
              <div className="flex h-[104px] w-[104px] shrink-0 items-center justify-center rounded-xl bg-dark-100">
                <Music className="text-light-300" size={28} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <a
                href={track.url}
                target="_blank"
                rel="noreferrer"
                className="block truncate text-sm font-medium text-light-100 hover:text-primary-400"
              >
                {track.name}
              </a>
              <p className="truncate text-xs text-light-300">{track.artist}</p>
              <button
                type="button"
                onClick={togglePlay}
                disabled={!previewUrl}
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs text-light-100 disabled:cursor-default disabled:opacity-60"
              >
                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                {previewUrl ? (isPlaying ? 'Pause preview' : 'Play preview') : 'Finding preview...'}
              </button>
              <audio
                ref={audioRef}
                src={previewUrl || undefined}
                preload="none"
                onEnded={() => setIsPlaying(false)}
              />
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-center text-light-300">
            No track playing
          </div>
        )}
      </div>
    </GlassCard>
  );
}
