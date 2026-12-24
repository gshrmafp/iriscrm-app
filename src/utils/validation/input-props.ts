import type { TextInputProps } from 'react-native';
import { INPUT_MAX_LENGTH, sanitizeInput, type FieldKind } from './patterns';

type Hints = Pick<
  TextInputProps,
  'keyboardType' | 'maxLength' | 'autoCapitalize' | 'autoComplete' | 'autoCorrect' | 'textContentType'
>;

const HINTS: Record<FieldKind, Hints> = {
  mobile: { keyboardType: 'number-pad', autoComplete: 'tel', textContentType: 'telephoneNumber' },
  pincode: { keyboardType: 'number-pad', autoComplete: 'postal-code', textContentType: 'postalCode' },
  aadhaar: { keyboardType: 'number-pad', autoComplete: 'off' },
  bankAccount: { keyboardType: 'number-pad', autoComplete: 'off' },
  uan: { keyboardType: 'number-pad', autoComplete: 'off' },
  esic: { keyboardType: 'number-pad', autoComplete: 'off' },
  pan: { autoCapitalize: 'characters', autoComplete: 'off' },
  ifsc: { autoCapitalize: 'characters', autoComplete: 'off' },
  gstin: { autoCapitalize: 'characters', autoComplete: 'off' },
  pf: { autoCapitalize: 'characters', autoComplete: 'off' },
  email: { keyboardType: 'email-address', autoCapitalize: 'none', autoComplete: 'email', textContentType: 'emailAddress' },
  amount: { keyboardType: 'decimal-pad', autoComplete: 'off' },
  percent: { keyboardType: 'decimal-pad', autoComplete: 'off' },
  personName: { autoCapitalize: 'words', autoComplete: 'name', textContentType: 'name' },
};

/** Keyboard, length and autofill hints for a TextInput of this kind. */
export function inputPropsFor(kind: FieldKind): Hints {
  return { autoCorrect: false, ...HINTS[kind], maxLength: INPUT_MAX_LENGTH[kind] };
}

export { sanitizeInput };
