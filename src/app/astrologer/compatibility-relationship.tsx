import { NumerologyLanguageScope } from "@/context/LanguageContext";
import { CompatibilityRelationshipScreen } from "@/components/Numerology/Compatibility";
import { LoginRequired } from "@/components/LoginRequired";

export default function CompatibilityRelationship() {
  return <NumerologyLanguageScope><LoginRequired><CompatibilityRelationshipScreen /></LoginRequired></NumerologyLanguageScope>;
}
