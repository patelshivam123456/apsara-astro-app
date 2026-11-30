import { useEffect, useState } from "react";

import { type LanguageCode } from "@/context/LanguageContext";
import { getApiErrorMessage } from "@/services/apiClient";
import {
  getPersonalityDestinyDetails,
  PersonalityDestinyDetailsResponse,
  PersonalityDestinyType
} from "@/services/numerology.service";

export function usePersonalityDestinyReport({
  activeNumber,
  activeTab,
  language
}: {
  activeNumber: number;
  activeTab: PersonalityDestinyType;
  language: LanguageCode;
}) {
  const [details, setDetails] = useState<{
    language: LanguageCode;
    number: number;
    type: PersonalityDestinyType;
    response: PersonalityDestinyDetailsResponse;
  }>();
  const [retryCount, setRetryCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function loadDetails() {
      if (!Number.isFinite(activeNumber) || activeNumber <= 0) {
        setLoading(false);
        setError(`Unable to find ${activeTab.toLowerCase()} number from Lo Shu Grid.`);
        return;
      }
      try {
        setLoading(true);
        setError(null);
        const response = await getPersonalityDestinyDetails(activeTab, activeNumber, language);
        if (mounted) setDetails({ language, number: activeNumber, type: activeTab, response });
      } catch (err) {
        if (mounted) setError(getApiErrorMessage(err, `Unable to load ${activeTab.toLowerCase()} details`));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadDetails();
    return () => {
      mounted = false;
    };
  }, [activeNumber, activeTab, language, retryCount]);

  return {
    currentDetails: details?.language === language && details.number === activeNumber && details.type === activeTab
      ? details.response
      : undefined,
    detailsLoading: loading,
    error,
    retry: () => setRetryCount((count) => count + 1)
  };
}
