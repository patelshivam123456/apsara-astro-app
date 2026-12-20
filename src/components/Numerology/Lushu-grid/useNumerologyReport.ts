import { useEffect, useMemo, useRef, useState } from "react";

import { type LanguageCode } from "@/context/LanguageContext";
import { getApiErrorMessage } from "@/services/apiClient";
import {
  getLoShuGrid,
  getLoShuRepetitionEffects,
  getNumberRelationships,
  getPersonalYear,
  getPersonalYearMatrix,
  getSectorWiseEffects,
  LoShuGridResponse,
  LoShuRepetitionEffectItem,
  NumberRelationshipItem,
  PersonalYearMatrixItem,
  PersonalYearResponse,
  SectorWiseEffectsResponse
} from "@/services/numerology.service";

import { buildLoShuCountsPayload } from "./utils";

export function useNumerologyReport({
  dob,
  fullName,
  gender,
  language
}: {
  dob: string;
  fullName: string;
  gender: string;
  language: LanguageCode;
}) {
  const currentYear = new Date().getFullYear();
  const [loShu, setLoShu] = useState<LoShuGridResponse | null>(null);
  const [personalYear, setPersonalYear] = useState<PersonalYearResponse | null>(null);
  const [matrix, setMatrix] = useState<PersonalYearMatrixItem[]>([]);
  const [relationships, setRelationships] = useState<NumberRelationshipItem[]>([]);
  const [currentSectorEffects, setSectorEffects] = useState<SectorWiseEffectsResponse | null>(null);
  const [repetitionEffects, setRepetitionEffects] = useState<LoShuRepetitionEffectItem[]>([]);
  const [fromYear, setFromYear] = useState(String(currentYear));
  const [toYear, setToYear] = useState(String(currentYear + 10));
  const [loading, setLoading] = useState(true);
  const [matrixLoading, setMatrixLoading] = useState(false);
  const matrixRequestId = useRef(0);
  const [error, setError] = useState<string | null>(null);

  const payload = useMemo(() => ({ dob, fullName, gender }), [dob, fullName, gender]);

  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    let mounted = true;
    async function loadReport() {
      try {
        setLoading(true);
        setError(null);
        setLoShu(null);
        setPersonalYear(null);
        setMatrix([]);
        setMatrixLoading(false);
        setRelationships([]);
        setSectorEffects(null);
        setRepetitionEffects([]);
        const grid = await getLoShuGrid(payload, language);
        if (!mounted) return;
        setLoShu(grid);
        const personalityNo = Number(grid.driverNumber);
        const destinyNo = Number(grid.destinyNumber);
        const repetitionPayload = buildLoShuCountsPayload(grid.counts);
        const [year, yearMatrix, relationshipRows, effects, repetitionRows] = await Promise.all([
          getPersonalYear(payload, language),
          getPersonalYearMatrix(dob, currentYear, currentYear + 10, language),
          Number.isFinite(personalityNo) && Number.isFinite(destinyNo)
            ? getNumberRelationships(personalityNo, destinyNo, language)
            : Promise.resolve([]),
          Number.isFinite(personalityNo) && Number.isFinite(destinyNo)
            ? getSectorWiseEffects(personalityNo, destinyNo, language)
            : Promise.resolve(null),
          repetitionPayload ? getLoShuRepetitionEffects(repetitionPayload, language) : Promise.resolve([])
        ]);
        if (!mounted) return;
        setPersonalYear(year);
        setMatrix(yearMatrix);
        setRelationships(relationshipRows);
        setSectorEffects(effects);
        setRepetitionEffects(repetitionRows);
      } catch (err) {
        if (mounted) setError(getApiErrorMessage(err, "Unable to load numerology report"));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadReport();
    return () => {
      mounted = false;
      matrixRequestId.current += 1;
    };
  }, [refreshVersion, currentYear, dob, language, payload]);

  const refreshMatrix = async () => {
    const from = Number(fromYear);
    const to = Number(toYear);
    if (!Number.isInteger(from) || !Number.isInteger(to) || to < from || to - from > 10) {
      setError("From Year and To Year must be valid, with a maximum 10 year gap.");
      return;
    }
    const requestId = ++matrixRequestId.current;
    try {
      setMatrixLoading(true);
      setError(null);
      const response = await getPersonalYearMatrix(dob, from, to, language);
      if (requestId === matrixRequestId.current) setMatrix(response);
    } catch (err) {
      if (requestId === matrixRequestId.current) setError(getApiErrorMessage(err, "Unable to load personal year matrix"));
    } finally {
      if (requestId === matrixRequestId.current) setMatrixLoading(false);
    }
  };

  return {
    currentSectorEffects,
    error,
    fromYear,
    reload: () => setRefreshVersion(value => value + 1),
    loading,
    loShu,
    matrix,
    matrixLoading,
    personalYear,
    refreshMatrix,
    relationships,
    repetitionEffects,
    setFromYear,
    setToYear,
    toYear
  };
}
