import { useAddress } from "@/lib/use-address";
import type { ReactElement } from "react";

import { useState } from "react";

import { displayDate, parseDateInput, parseTimeInput } from "@/lib/date-input";
import { toAr } from "@/lib/format";

interface ArabicInputProps {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  className: string;
  kind: "date" | "time";
}

// Native date and time controls show Latin digits in some browsers. This field stays Arabic on every device.
export function ArabicInput({
  value,
  onChange,
  onBlur,
  disabled = false,
  className,
  kind,
}: ArabicInputProps): ReactElement {
  const t = useAddress();
  const [typed, setTyped] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const display = kind === "date" ? displayDate(value) : toAr(value);
  const parse = kind === "date" ? parseDateInput : parseTimeInput;
  return (
    <input
      type="text"
      dir="ltr"
      inputMode="text"
      value={typed ?? display}
      aria-invalid={invalid}
      pattern={
        kind === "date" ? "[٠-٩0-9]{1,2}/[٠-٩0-9]{1,2}/[٠-٩0-9]{4}" : "[٠-٩0-9]{1,2}:[٠-٩0-9]{2}"
      }
      disabled={disabled}
      title={
        kind === "date" ? t("اكتبي التاريخ بصيغة يوم/شهر/سنة.") : t("اكتبي الوقت بصيغة ساعة:دقيقة.")
      }
      placeholder={kind === "date" ? "يوم/شهر/سنة" : "ساعة:دقيقة"}
      onChange={(event) => {
        const text = toAr(event.target.value);
        setTyped(text);
        const parsed = parse(text);
        setInvalid(parsed === null);
        if (parsed !== null) {
          onChange(parsed);
        }
      }}
      onBlur={() => {
        if (!invalid) {
          setTyped(null);
          onBlur?.();
        }
      }}
      className={`${className} text-right`}
    />
  );
}
