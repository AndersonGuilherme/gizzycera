import type { ProjectProfile } from '../project/ProjectProfile.ts';
import type { Series } from './Series.ts';

/** The profile with the series' audience, pacing and music where the project declares none; the project's own always win. */
export function seriesDefaults(profile: ProjectProfile, series: Series | undefined): ProjectProfile {
  if (!series) return profile;
  const { audience, pacing, music } = series.toJson();
  return {
    ...profile,
    audience: profile.audience ?? audience,
    pacing: profile.pacing ?? pacing,
    music: profile.music ?? music,
  };
}
