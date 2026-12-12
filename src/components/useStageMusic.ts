import { useEffect, useRef } from 'react';
import type { EventPhaseId } from '../game/eventPhases';
import type { SoundEngine } from '../game/sound';
import { musicCue } from '../game/stageScores';
import { MusicPlayer } from './musicPlayer';

/**
 * Plays the stage music while a game is on: the tune of the evening stage now, its hurry in a hall
 * stage's last seconds, quiet while paused, silent on the title / game-over screens and when muted.
 */
export function useStageMusic(opts: {
  sound: SoundEngine;
  playing: boolean;
  paused: boolean;
  muted: boolean;
  phase: EventPhaseId | undefined;
  timeLeftSec: number | undefined;
}) {
  const { sound, playing, paused, muted, phase, timeLeftSec } = opts;
  const playerRef = useRef<MusicPlayer | null>(null);
  if (!playerRef.current) playerRef.current = new MusicPlayer(() => sound.audioContext());

  const cue = playing && !muted && phase ? musicCue(phase, timeLeftSec ?? 0) : null;
  const tune = cue?.tune ?? null;
  const hurry = cue?.hurry ?? false;
  useEffect(() => {
    playerRef.current!.update(tune, hurry);
  }, [tune, hurry]);
  useEffect(() => {
    playerRef.current!.setPaused(paused);
  }, [paused]);
  useEffect(() => () => playerRef.current?.stop(), []);
}
