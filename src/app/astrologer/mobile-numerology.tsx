import { NumerologyLanguageScope } from "@/context/LanguageContext";
import { NumerologyAccess } from "@/components/NumerologyAccess";
import { LoginRequired } from "@/components/LoginRequired";
import { MobileNumerologyScreen } from "@/components/Numerology/MobileNumerology";

export default function ProtectedNumerology() {
  return <NumerologyLanguageScope><LoginRequired><NumerologyAccess><MobileNumerologyScreen /></NumerologyAccess></LoginRequired></NumerologyLanguageScope>;
}
