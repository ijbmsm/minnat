"use client";
/**
 * 생년월일 한 칸 — 숫자 8자리(YYYYMMDD)를 치면 "1995.03.14" 로 보여 준다.
 * 종합·오늘·연애·직업 폼과 궁합·초대 폼이 같이 쓴다.
 *
 * 폼 상태는 year/month/day 문자열 그대로 둔다 (프로필 채우기·저장된 입력·기존 검사가 그대로 돈다).
 * 칸을 떠날 때 검사하고, 틀린 걸 고치면 바로 문구가 사라진다.
 */
import { useEffect, useId, useRef, useState } from "react";
import { HANJI, HANJI_TYPE } from "@/components/saju-hanji";
import { CLARITY_MASK } from "@/lib/clarity";
import {
  birthDigitsError, birthReadable, digitsToParts, formatBirthDigits, normalizeBirthInput, partsToDigits,
  type BirthParts, type CalType,
} from "@/lib/saju/birth-date";

/** 틀렸을 때 — 한지 화면의 다른 오류 문구와 같은 인주색 */
const ERR = HANJI.seal;

export interface BirthDateInputProps extends BirthParts {
  id: string;
  calType?: CalType;
  isLeapMonth?: boolean;
  onChange: (p: BirthParts) => void;
  /** 8자리를 다 치고 맞으면 이 칸으로 넘어간다 (예: 태어난 시) */
  nextId?: string;
  minYear?: number;
  inputStyle: React.CSSProperties;
  /** 바깥 label 이 없을 때 */
  ariaLabel?: string;
  /** 제출할 때 부모가 틀렸다고 알려 주면 바로 문구를 보인다 */
  forceShowError?: boolean;
}

export function BirthDateInput({
  id, year, month, day, calType = "solar", isLeapMonth = false, onChange, nextId, minYear, inputStyle, ariaLabel, forceShowError,
}: BirthDateInputProps) {
  const hintId = useId();
  const [digits, setDigits] = useState(() => partsToDigits({ year, month, day }));
  const [touched, setTouched] = useState(false);
  const emitted = useRef(digits);

  // 부모가 값을 바꿨을 때(프로필·저장된 입력 채우기) 따라간다. 내가 보낸 값이면 그대로 둔다.
  const fromProps = partsToDigits({ year, month, day });
  useEffect(() => {
    if (fromProps !== emitted.current) {
      emitted.current = fromProps;
      setDigits(fromProps);
    }
  }, [fromProps]);

  const error = birthDigitsError(digits, calType, { minYear });
  const showError = (touched || forceShowError) && error !== null && !(digits === "" && !forceShowError);
  const readable = !error ? birthReadable(digits, calType, isLeapMonth) : null;

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    let next = normalizeBirthInput(raw);
    // 점 바로 뒤에서 지우면 숫자가 그대로라 아무 일도 없어 보인다 — 앞 숫자 하나를 지운다
    if (next === digits && raw.length < formatBirthDigits(digits).length) next = digits.slice(0, -1);
    setDigits(next);
    emitted.current = next;
    onChange(digitsToParts(next));
    if (next.length === 8 && digits.length < 8 && nextId && !birthDigitsError(next, calType, { minYear })) {
      const el = document.getElementById(nextId) as HTMLInputElement | null;
      if (el && !el.disabled) el.focus();
    }
  }

  return (
    <div {...CLARITY_MASK}>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="bday"
        enterKeyHint="next"
        placeholder="예) 19950314"
        maxLength={10}
        value={formatBirthDigits(digits)}
        onChange={handleChange}
        onBlur={() => setTouched(true)}
        aria-label={ariaLabel}
        aria-invalid={showError || undefined}
        aria-describedby={hintId}
        style={{
          ...inputStyle,
          letterSpacing: 0.5,
          fontVariantNumeric: "tabular-nums",
          // 테두리를 바꾸지 않고 안쪽 선을 얹는다 — 부르는 쪽 inputStyle 이 border·borderBottom 을 같이 쓰면 React 가 충돌 경고를 낸다
          ...(showError ? { boxShadow: `inset 0 0 0 1px ${ERR}` } : {}),
        }}
      />
      <p
        id={hintId}
        aria-live="polite"
        style={{
          ...HANJI_TYPE.sub, margin: "8px 0 0",
          color: showError ? ERR : (readable ? HANJI.ink2 : HANJI.ink3),
          fontWeight: showError ? 600 : 400,
        }}
      >
        {showError ? error : readable ?? "숫자 8자리로 적어 주세요. 1995년 3월 14일은 19950314예요."}
      </p>
    </div>
  );
}
