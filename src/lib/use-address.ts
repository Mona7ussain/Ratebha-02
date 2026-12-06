import { addressText } from "./address";
import { usePlanner } from "./use-planner";

export function useAddress(): (text: string) => string {
  const { profile } = usePlanner();
  return (text: string): string => addressText(text, profile.address_tone);
}
