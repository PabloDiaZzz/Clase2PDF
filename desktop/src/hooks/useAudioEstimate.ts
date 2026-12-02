import { useEffect, useRef, useState } from "react";
import { probeAudioEstimate } from "@/services/engine.api";
import type { AudioEstimate } from "@/types/pipeline.types";

export function useAudioEstimate(paths: string[], chunkMinutes: number, keyCount: number) {
  const [estimate, setEstimate] = useState<AudioEstimate | null>(null);
  const [estimating, setEstimating] = useState(false);

  const pathsRef = useRef(paths);
  pathsRef.current = paths;
  const pathsKey = paths.join("|");

  useEffect(() => {
    const currentPaths = pathsRef.current;
    if (currentPaths.length === 0) {
      setEstimate(null);
      setEstimating(false);
      return;
    }

    let cancelled = false;
    setEstimating(true);
    const timer = window.setTimeout(() => {
      void probeAudioEstimate(currentPaths, chunkMinutes, keyCount)
        .then((res) => {
          if (!cancelled) setEstimate(res);
        })
        .catch(() => {
          if (!cancelled) setEstimate(null);
        })
        .finally(() => {
          if (!cancelled) setEstimating(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pathsKey, chunkMinutes, keyCount]);

  return { estimate, estimating };
}
