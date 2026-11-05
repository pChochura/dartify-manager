export type FeatureFlagKey = 'chromecast_button' | (string & {});

export interface FeatureFlag {
  id: FeatureFlagKey;
  name: string;
  description: string | null;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}
