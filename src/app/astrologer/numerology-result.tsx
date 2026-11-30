import { NumerologyLanguageScope } from "@/context/LanguageContext";
import { NumerologyAccess } from "@/components/NumerologyAccess";
import { LoginRequired } from "@/components/LoginRequired";
import { NumerologyResultScreen } from "@/components/Numerology/Lushu-grid";

export default function ProtectedNumerology() {
  return <NumerologyLanguageScope><LoginRequired><NumerologyAccess><NumerologyResultScreen /></NumerologyAccess></LoginRequired></NumerologyLanguageScope>;
}
