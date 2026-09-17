import { getThriftcoinSettings } from "@/lib/database-helpers";
import { useEffect, useState } from "react";

type Settings = Awaited<ReturnType<typeof getThriftcoinSettings>>;

// Same fallback getThriftcoinSettings uses when the row can't be read.
const DEFAULTS: Settings = { coinsPerNpr: 100, codRewardPercent: 0, esewaRewardPercent: 0, gatewayFeePercent: 2, reviewReward: 100 };

/**
 * Admin-set coin rates (price per rupee, reward %), loaded once per screen.
 * Until `loaded`, the values are placeholders — don't act on them.
 */
export function useThriftcoinSettings() {
  const [settings, setSettings] = useState<Settings & { loaded: boolean }>({ ...DEFAULTS, loaded: false });

  useEffect(() => {
    let active = true;
    getThriftcoinSettings().then((fetched) => {
      if (active) setSettings({ ...fetched, loaded: true });
    });
    return () => {
      active = false;
    };
  }, []);

  return settings;
}
