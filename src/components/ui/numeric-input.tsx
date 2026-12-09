import * as React from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface NumericInputProps
  extends Omit<React.ComponentProps<'input'>, 'type' | 'value' | 'onChange'> {
  value: number | undefined | null;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  /** 値が 0 のときに初期表示を空にするか（例: 年収などプレースホルダーを見せたい場合） */
  emptyWhenZero?: boolean;
  /** 空のままフォーカスが外れたときに戻す値（デフォルト 0） */
  emptyValue?: number;
}

const toHalfWidthDigits = (str: string) =>
  str.replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));

/**
 * モバイル・タブレットでも「0が消せない」「カーソルが飛ぶ」問題が起きない数値入力コンポーネント。
 * 編集中の文字列を内部で保持し、全消し（空欄）を許容したまま入力できる。
 */
export const NumericInput = React.forwardRef<HTMLInputElement, NumericInputProps>(
  (
    {
      value,
      onValueChange,
      min,
      max,
      emptyWhenZero = false,
      emptyValue = 0,
      className,
      onFocus,
      onBlur,
      ...props
    },
    ref
  ) => {
    const formatExternal = React.useCallback(
      (val: number | undefined | null) => {
        if (val === undefined || val === null || Number.isNaN(val)) return '';
        if (emptyWhenZero && val === 0) return '';
        return String(val);
      },
      [emptyWhenZero]
    );

    const [text, setText] = React.useState<string>(() => formatExternal(value));
    const [isFocused, setIsFocused] = React.useState(false);

    React.useEffect(() => {
      if (!isFocused) {
        setText(formatExternal(value));
      }
    }, [value, isFocused, formatExternal]);

    const clamp = (num: number) => {
      let next = num;
      if (min !== undefined) next = Math.max(min, next);
      if (max !== undefined) next = Math.min(max, next);
      return next;
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const normalized = toHalfWidthDigits(e.target.value).replace(/[^0-9]/g, '');
      // 先頭の余分な 0 を除去（例: "05" -> "5"、ただし単独の "0" は許可）
      const cleaned =
        normalized.length > 1 ? normalized.replace(/^0+(?=\d)/, '') : normalized;
      setText(cleaned);

      if (cleaned === '') {
        onValueChange(emptyValue);
        return;
      }
      const parsed = parseInt(cleaned, 10);
      if (!Number.isNaN(parsed)) {
        onValueChange(clamp(parsed));
      }
    };

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      setIsFocused(true);
      onFocus?.(e);
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      setIsFocused(false);
      if (text === '') {
        const fallback = clamp(emptyValue);
        onValueChange(fallback);
        setText(formatExternal(fallback));
      } else {
        const parsed = parseInt(text, 10);
        const clamped = Number.isNaN(parsed) ? clamp(emptyValue) : clamp(parsed);
        onValueChange(clamped);
        setText(formatExternal(clamped));
      }
      onBlur?.(e);
    };

    return (
      <Input
        ref={ref}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={text}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        className={cn('text-base md:text-sm', className)}
        {...props}
      />
    );
  }
);
NumericInput.displayName = 'NumericInput';
