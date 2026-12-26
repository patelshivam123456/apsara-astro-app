import { ENDPOINTS, NUMEROLOGY_PDF_BASE_URL } from "@/constants/api";
import type { LanguageCode } from "@/context/LanguageContext";
import { astroApi } from "@/services/apiClient";
import { ApiResponse } from "@/types/api";

export type NumerologyPayload = {
  dob: string;
  fullName: string;
  gender: string;
};

export async function getNumerologyPdf(payload: NumerologyPayload, language: LanguageCode) {
  return astroApi.post<ArrayBuffer, ArrayBuffer, NumerologyPayload>(`${NUMEROLOGY_PDF_BASE_URL}${ENDPOINTS.numerologyPdf}`, payload, {
    headers: { "x-language": language, Accept: "application/pdf", "Content-Type": "application/json" },
    responseType: "arraybuffer"
  });
}

export type LoShuGridResponse = {
  dob?: string;
  driverNumber?: number;
  destinyNumber?: number;
  runningAge?: number;
  kuaNumber?: number;
  nameNumber?: number;
  soulNumber?: number;
  zodiacNumber?: number;
  zodiacSign?: string;
  missingNumbers?: number[];
  repeatedNumbers?: number[];
  counts?: Record<string, number>;
  grid?: {
    topRow?: string[];
    middleRow?: string[];
    bottomRow?: string[];
  };
  loShuArrowPredictions?: NumerologyPredictionItem[] | Record<string, unknown>;
};

export type CompatibilityGridPayload = {
  personA: NumerologyPayload;
  personB: NumerologyPayload;
};

export type CompatibilityGridResponse = {
  personA?: LoShuGridResponse;
  personB?: LoShuGridResponse;
  mixedGrid?: LoShuGridResponse["grid"];
  mixedCounts?: Record<string, number>;
  mixedMissingNumbers?: number[];
  mixedRepeatedNumbers?: number[];
  compatibility?: {
    personalityStatus?: string;
    destinyStatus?: string;
    zodiacStatus?: string;
  };
};

export type MobileNumerologyPayload = {
  fullName: string;
  dateOfBirth: string;
  mobileNumber: string;
};

export type MobileNumerologyPair = {
  position?: number;
  originalPair?: string;
  calculatedPair?: string;
  pairNumber?: number;
  reducedPairNumber?: number;
  vibration?: string;
  coreTraits?: string;
  vibrationFound?: boolean;
};

export type MobileNumerologyResponse = {
  fullName?: string;
  normalizedName?: string;
  dateOfBirth?: string;
  mobileNumber?: string;
  mobileCompoundTotal?: number;
  mobileTotal?: number;
  personalityNumber?: number;
  destinyNumber?: number;
  compoundNameNumber?: number;
  nameNumber?: number;
  zodiacNumber?: number;
  mobilePairs?: MobileNumerologyPair[];
  mobileLastPairDigitsDto?: {
    lastDigitFromPairList?: number;
    secondLastDigitFromPairList?: number;
    thirdLastDigitFromPairList?: number;
    fourthLastDigitFromPairList?: number;
  };
  mobileRetaionship?: {
    personalitytoMT?: string;
    destinytoMT?: string;
    nameNoToMT?: string;
    zodiacToMT?: string;
  };
};

export type VedicGridResponse = LoShuGridResponse & {
  driverAddedToGrid?: boolean;
  destinyAddedToGrid?: boolean;
  yogPresentInCurrentVedicGrid?: NumerologyPredictionItem[] | Record<string, unknown>;
  yogPresentInCurrentGrid?: NumerologyPredictionItem[] | Record<string, unknown>;
  yogPredictions?: NumerologyPredictionItem[] | Record<string, unknown>;
};

export type CurrentVedicGridResponse = {
  currentDashaAndAntardashaNumber?: {
    mahadashaNumber?: number;
    antardashaNumber?: number;
  };
  currentVedicGrid?: LoShuGridResponse["grid"];
  currentVedicGridYogaList?: {
    id?: number;
    numberAbsent?: string;
    numberPresent?: string;
    prediction?: string;
    yogaType?: string;
  }[];
  currentPratyantarDashaNumber?: number;
};

export type NumerologyPredictionItem = {
  name?: string;
  title?: string;
  type?: string;
  predictionType?: string;
  label?: string;
  number?: string | number;
  numberValue?: string | number;
  numberPresent?: string | number;
  value?: string | number;
  yog?: string | number;
  yoga?: string | number;
  probableImpact?: string;
  impact?: string;
  prediction?: string;
  properties?: string;
  description?: string;
  meaning?: string;
  text?: string;
  [key: string]: unknown;
};

export type PythagoreanGridResponse = LoShuGridResponse & {
  driverAddedToGrid?: boolean;
  destinyAddedToGrid?: boolean;
  expressionNumber?: string | number;
  expressionNo?: string | number;
  nameNo?: string | number;
  expressionNumberPredictions?: NumerologyPredictionItem[] | Record<string, unknown>;
  expressionNoPredictions?: NumerologyPredictionItem[] | Record<string, unknown>;
  expressionPredictions?: NumerologyPredictionItem[] | Record<string, unknown>;
  nameNumberPredictions?: NumerologyPredictionItem[] | Record<string, unknown>;
  nameNoPredictions?: NumerologyPredictionItem[] | Record<string, unknown>;
  challengePinnacleSoulNameNoPredictions?: NumerologyPredictionItem[] | Record<string, unknown>;
  challengeNumber?: {
    challengeOne?: string | number;
    challengeTwo?: string | number;
    challengeThree?: string | number;
    challengeFour?: string | number;
    firstChallengeNumber?: string | number;
    secondChallengeNumber?: string | number;
    thirdChallengeNumber?: string | number;
    fourthChallengeNumber?: string | number;
    firstChallengeTimePeriod?: string;
    secondChallengeTimePeriod?: string;
    thirdChallengeTimePeriod?: string;
    fourthChallengeTimePeriod?: string;
  };
  pinnacleNumber?: {
    firstPinnacleNumber?: string | number;
    secondPinnacleNumber?: string | number;
    thirdPinnacleNumber?: string | number;
    fourthPinnacleNumber?: string | number;
    firstChallengeTimePeriod?: string;
    secondChallengeTimePeriod?: string;
    thirdChallengeTimePeriod?: string;
    fourthChallengeTimePeriod?: string;
    firstPinnacleTimePeriod?: string;
    secondPinnacleTimePeriod?: string;
    thirdPinnacleTimePeriod?: string;
    fourthPinnacleTimePeriod?: string;
  };
};

export type PythagoreanNameTable = {
  namePart?: string;
  name?: string;
  letters?: string[];
  values?: number[];
  tableRows?: number[][];
};

export type PythagoreanNameTableResponse = {
  fullName?: string;
  firstName?: string;
  lastName?: string;
  targetAge?: number;
  firstNameTable?: PythagoreanNameTable;
  lastNameTable?: PythagoreanNameTable;
  runningYearSequence?: {
    sequence?: string[];
    twoSeries?: number[];
    threeSeries?: number[];
  };
};

export type PythagoreanRunningAgeAlphabetItem = {
  age?: number;
  letter?: string;
  periodInYear?: number;
  fromYear?: number;
  toYear?: number;
  source?: string;
};

export type ChaldeanNamePairEvent = {
  lifeYear?: number;
  letterPair?: string;
  firstLetter?: string;
  secondLetter?: string;
  firstLetterNumber?: number;
  secondLetterNumber?: number;
  eventOne?: number;
  eventTwo?: number;
  vibration?: string;
  vibrationFound?: boolean;
};

export type ChaldeanNamePairEventsResponse = {
  fullName?: string;
  normalizedName?: string;
  totalLifeYears?: number;
  events?: ChaldeanNamePairEvent[];
};

export type ChaldeanNumberFrequencyItem = {
  number?: number;
  count?: number;
};

export type ChaldeanNameLetterItem = {
  namePart?: string;
  nameLetter?: string;
  chaldeanNumber?: number;
  positionInFullName?: number;
  positionInNamePart?: number;
};

export type ChaldeanNameLetterAnalysisChartResponse = {
  fullName?: string;
  normalizedName?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  totalLetters?: number;
  compoundNameNumber?: number;
  totalNameNumber?: number;
  numberFrequency?: ChaldeanNumberFrequencyItem[];
  nameLetters?: ChaldeanNameLetterItem[];
  numberFrequencyCount?: Record<string, number>;
  predictions?: NumerologyPredictionItem[] | Record<string, unknown>;
  nameNoPredictions?: NumerologyPredictionItem[] | Record<string, unknown>;
  nameNumberPredictions?: NumerologyPredictionItem[] | Record<string, unknown>;
  chaldeanNameNoPredictions?: NumerologyPredictionItem[] | Record<string, unknown>;
  nameLetterAnalysisPredictions?: NumerologyPredictionItem[] | Record<string, unknown>;
};

export type NameFrequencyNameChartResponse = {
  firstNameLetterWithNameNumber?: string;
  secondNameLetterWithNameNumber?: string;
  firstNameNumber?: string;
  nameNumberWithDestiny?: string;
  firstAndSecondNameLetterNumber?: string;
  nameNumberWithPersonality?: string;
  firstAndSecondNameLetterRelation?: string;
  secondNameLetterWithNameNumberRelation?: string;
  firstLetterWithZodiacRelation?: string;
  runningAge?: string;
  nameNumberDestinyRelation?: string;
  firstNameLetterWithNameNumberRelation?: string;
  nameAge?: string;
  firstNameLetterWithZodicNumber?: string;
  nameNumberPersonalityRelation?: string;
  nameNumber?: string;
};

export type PersonalYearResponse = {
  prediction?: string;
  personalMonth?: string;
  personalDay?: string;
  personalYear?: string;
};

export type PersonalYearMatrixItem = {
  year: number;
  personalYear?: string;
  months?: {
    month?: string;
    personalYear?: string | number;
    personalMonth?: string | number;
  }[];
  personalMonths?: Record<string, string | number>;
  month?: Record<string, string | number>;
  personalMonth?: Record<string, string | number> | string | number;
  Jan?: string | number;
  Feb?: string | number;
  Mar?: string | number;
  Apr?: string | number;
  May?: string | number;
  Jun?: string | number;
  Jul?: string | number;
  Aug?: string | number;
  Sep?: string | number;
  Oct?: string | number;
  Nov?: string | number;
  Dec?: string | number;
  [key: string]:
    | string
    | number
    | Record<string, string | number>
    | { month?: string; personalYear?: string | number; personalMonth?: string | number }[]
    | undefined;
};

export type PersonalityDestinyType = "PERSONALITY" | "DESTINY";

export type PersonalityDestinyItem = {
  type?: PersonalityDestinyType;
  numberValue?: number;
  lord?: string;
  colour?: string;
  value?: string | null;
};

export type PersonalityDestinyDetailsResponse = {
  coreCharacteristics?: PersonalityDestinyItem[];
  commonPitfalls?: PersonalityDestinyItem[];
  primaryHealthVulnerabilities?: PersonalityDestinyItem[];
  [key: string]: PersonalityDestinyItem[] | undefined;
};

export type NumberRelationshipItem = {
  id?: number;
  planetNumber?: number;
  friendNumbers?: string;
  enemyNumbers?: string;
  neutralNumbers?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type SectorWiseEffectsResponse = {
  id?: number;
  combinationKey?: string;
  personalityNumber?: number;
  destinyNumber?: number;
  careerEffect?: string;
  healthEffect?: string;
  financeEffect?: string;
  relationshipEffect?: string;
  rawText?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type LoShuRepetitionCountsPayload = Record<"1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9", number>;

export type LoShuRepetitionEffectItem = {
  id?: number;
  loShuNumber?: number;
  gridRow?: number;
  gridColumn?: number;
  repetitionStatus?: string;
  repetitionCount?: number;
  title?: string;
  meaning?: string;
  generalNote?: string;
};

export type DashaAntardashaItem = {
  mahadashaNumber?: number;
  antardashaNumber?: number;
  durationDays?: number;
  startDate?: string;
  endDate?: string;
};

export type DashaMahadashaItem = {
  mahadashaNumber?: number;
  startDate?: string;
  endDate?: string;
  durationYears?: number;
  durationDays?: number;
  antardashas?: DashaAntardashaItem[];
};

export type DashaCalculationResponse = {
  dateOfBirth?: string;
  fromDate?: string;
  toDate?: string;
  personalityNumber?: number;
  mahadashas?: DashaMahadashaItem[];
};

export type PratyantarDashaItem = {
  calculationYear?: number;
  pratyantarDashaNumber?: number;
  birthdayDate?: string;
  effectiveStartDate?: string;
  effectiveEndDate?: string;
  birthDay?: number;
  birthMonth?: number;
  yearWithoutCentury?: number;
  dayLordNumber?: number;
  dayLordName?: string;
};

export async function getLoShuGrid(payload: NumerologyPayload, language: LanguageCode) {
  const response = await astroApi.post<ApiResponse<LoShuGridResponse>>(ENDPOINTS.loShuGrid, payload, { headers: { "x-language": language } });
  return ((response as unknown as ApiResponse<LoShuGridResponse>).data || response) as LoShuGridResponse;
}

export async function getVedicGrid(payload: NumerologyPayload, language: LanguageCode) {
  const response = await astroApi.post<ApiResponse<VedicGridResponse>>(ENDPOINTS.vedicGrid, payload, { headers: { "x-language": language } });
  return ((response as unknown as ApiResponse<VedicGridResponse>).data || response) as VedicGridResponse;
}

export async function getCurrentVedicGrid(payload: NumerologyPayload, language: LanguageCode) {
  const response = await astroApi.post<ApiResponse<CurrentVedicGridResponse>>(ENDPOINTS.currentVedicGrid, payload, { headers: { "x-language": language } });
  return ((response as unknown as ApiResponse<CurrentVedicGridResponse>).data || response) as CurrentVedicGridResponse;
}

export async function getPythagoreanGrid(payload: NumerologyPayload, language: LanguageCode) {
  const response = await astroApi.post<ApiResponse<PythagoreanGridResponse>>(ENDPOINTS.pythagoreanGrid, payload, { headers: { "x-language": language } });
  return ((response as unknown as ApiResponse<PythagoreanGridResponse>).data || response) as PythagoreanGridResponse;
}

export async function getPythagoreanNameTable(name: string, maxAge = 90, language: LanguageCode) {
  const query = new URLSearchParams({
    name,
    maxAge: String(maxAge)
  });

  const response = await astroApi.get<ApiResponse<PythagoreanNameTableResponse>>(
    `${ENDPOINTS.pythagoreanNameTable}?${query.toString()}`,
    { headers: { "x-language": language } }
  );

  return ((response as unknown as ApiResponse<PythagoreanNameTableResponse>).data || response) as PythagoreanNameTableResponse;
}

export async function getPythagoreanRunningAgeAlphabet(payload: NumerologyPayload, language: LanguageCode) {
  const response = await astroApi.post<ApiResponse<PythagoreanRunningAgeAlphabetItem[]>>(
    ENDPOINTS.pythagoreanRunningAgeAlphabet,
    payload,
    {
      headers: {
        "x-language": language,
        Accept: "*/*"
      }
    }
  );

  return ((response as unknown as ApiResponse<PythagoreanRunningAgeAlphabetItem[]>).data || []) as PythagoreanRunningAgeAlphabetItem[];
}

export async function getChaldeanNamePairEvents(name: string, language: LanguageCode) {
  const query = new URLSearchParams({ name });

  const response = await astroApi.get<ApiResponse<ChaldeanNamePairEventsResponse>>(
    `${ENDPOINTS.chaldeanNamePairEvents}?${query.toString()}`,
    {
      headers: {
        "x-language": language,
        Accept: "*/*"
      }
    }
  );

  return ((response as unknown as ApiResponse<ChaldeanNamePairEventsResponse>).data || response) as ChaldeanNamePairEventsResponse;
}

export async function getChaldeanNameLetterAnalysisChart(fullName: string, language: LanguageCode) {
  const query = new URLSearchParams({ fullName });

  const response = await astroApi.get<ApiResponse<ChaldeanNameLetterAnalysisChartResponse>>(
    `${ENDPOINTS.chaldeanNameLetterAnalysisChart}?${query.toString()}`,
    {
      headers: {
        "x-language": language,
        Accept: "*/*"
      }
    }
  );

  return ((response as unknown as ApiResponse<ChaldeanNameLetterAnalysisChartResponse>).data || response) as ChaldeanNameLetterAnalysisChartResponse;
}

export async function getNameFrequencyNameChart(payload: NumerologyPayload, language: LanguageCode) {
  const response = await astroApi.post<ApiResponse<NameFrequencyNameChartResponse>>(
    ENDPOINTS.nameFrequencyNameChart,
    payload,
    {
      headers: {
        "x-language": language,
        Accept: "*/*"
      }
    }
  );

  return ((response as unknown as ApiResponse<NameFrequencyNameChartResponse>).data || response) as NameFrequencyNameChartResponse;
}

export async function getCompatibilityGrid(payload: CompatibilityGridPayload, language: LanguageCode) {
  const response = await astroApi.post<ApiResponse<CompatibilityGridResponse>>(
    ENDPOINTS.compatibilityGrid,
    payload,
    {
      headers: {
        "x-language": language,
        Accept: "*/*",
        "Content-Type": "application/json"
      }
    }
  );

  return ((response as unknown as ApiResponse<CompatibilityGridResponse>).data || response) as CompatibilityGridResponse;
}

export async function getMobileNumerology(payload: MobileNumerologyPayload, language: LanguageCode) {
  const response = await astroApi.post<ApiResponse<MobileNumerologyResponse>>(
    ENDPOINTS.mobileNumerology,
    payload,
    {
      headers: {
        "x-language": language,
        Accept: "*/*",
        "Content-Type": "application/json"
      }
    }
  );

  return ((response as unknown as ApiResponse<MobileNumerologyResponse>).data || response) as MobileNumerologyResponse;
}

export async function getDashaCalculation(dateOfBirth: string, fromDate: string, toDate: string, language: LanguageCode) {
  const query = new URLSearchParams({
    dateOfBirth,
    fromDate,
    toDate
  });

  const response = await astroApi.get<ApiResponse<DashaCalculationResponse>>(
    `${ENDPOINTS.dashaCalculation}?${query.toString()}`,
    {
      headers: {
        "x-language": language,
        Accept: "application/json"
      }
    }
  );

  return ((response as unknown as ApiResponse<DashaCalculationResponse>).data || response) as DashaCalculationResponse;
}

export async function getPratyantarDasha(dateOfBirth: string, fromDate: string, years: number, language: LanguageCode) {
  const query = new URLSearchParams({
    dateOfBirth,
    fromDate,
    years: String(years)
  });

  const response = await astroApi.get<ApiResponse<PratyantarDashaItem[]>>(
    `${ENDPOINTS.pratyantarDasha}?${query.toString()}`,
    {
      headers: {
        "x-language": language,
        Accept: "application/json"
      }
    }
  );

  return ((response as unknown as ApiResponse<PratyantarDashaItem[]>).data || []) as PratyantarDashaItem[];
}

export async function getPersonalityDestinyDetails(type: PersonalityDestinyType, number: number, language: LanguageCode) {
  const query = new URLSearchParams({
    type,
    number: String(number)
  });

  const response = await astroApi.get<ApiResponse<PersonalityDestinyDetailsResponse>>(
    `${ENDPOINTS.personalityDestinyDetails}?${query.toString()}`,
    {
      headers: {
        "x-language": language,
        Accept: "application/json"
      }
    }
  );

  return ((response as unknown as ApiResponse<PersonalityDestinyDetailsResponse>).data || response) as PersonalityDestinyDetailsResponse;
}

export async function getNumberRelationships(personalityNo: number, destinyNo: number, language: LanguageCode) {
  const query = new URLSearchParams({
    personalityNo: String(personalityNo),
    destinyNo: String(destinyNo)
  });

  const response = await astroApi.get<ApiResponse<NumberRelationshipItem[]>>(
    `${ENDPOINTS.numberRelationships}?${query.toString()}`,
    {
      headers: {
        "x-language": language,
        Accept: "application/json"
      }
    }
  );

  return ((response as unknown as ApiResponse<NumberRelationshipItem[]>).data || []) as NumberRelationshipItem[];
}

export async function getSectorWiseEffects(personalityNo: number, destinyNo: number, language: LanguageCode) {
  const query = new URLSearchParams({
    personalityNo: String(personalityNo),
    destinyNo: String(destinyNo)
  });

  const response = await astroApi.get<ApiResponse<SectorWiseEffectsResponse>>(
    `${ENDPOINTS.sectorWiseEffects}?${query.toString()}`,
    {
      headers: {
        "x-language": language,
        Accept: "application/json"
      }
    }
  );

  return ((response as unknown as ApiResponse<SectorWiseEffectsResponse>).data || response) as SectorWiseEffectsResponse;
}

export async function getLoShuRepetitionEffects(payload: LoShuRepetitionCountsPayload, language: LanguageCode) {
  const response = await astroApi.post<ApiResponse<LoShuRepetitionEffectItem[]>>(ENDPOINTS.loShuRepetitionEffects, payload, { headers: { "x-language": language } });
  return ((response as unknown as ApiResponse<LoShuRepetitionEffectItem[]>).data || []) as LoShuRepetitionEffectItem[];
}

export async function getPersonalYear(payload: NumerologyPayload, language: LanguageCode) {
  const response = await astroApi.post<ApiResponse<PersonalYearResponse>>(ENDPOINTS.personalYear, payload, { headers: { "x-language": language } });
  return ((response as unknown as ApiResponse<PersonalYearResponse>).data || response) as PersonalYearResponse;
}

export async function getPersonalYearMatrix(dob: string, fromYear: number, toYear: number, language: LanguageCode) {
  const matrixQuery = new URLSearchParams({
    dob,
    fromYear: String(fromYear),
    toYear: String(toYear)
  });

  const response = await astroApi.get<ApiResponse<PersonalYearMatrixItem[]> | PersonalYearMatrixItem[]>(
    `${ENDPOINTS.personalYearMatrix}?${matrixQuery.toString()}`,
    {
      headers: {
        "x-language": language,
        Accept: "application/json"
      }
    }
  );

  return (Array.isArray(response) ? response : response.data || []) as PersonalYearMatrixItem[];
}
