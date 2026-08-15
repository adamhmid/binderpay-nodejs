import { ValidationError } from './errors';

/** Result of validating payload fields. */
export interface FieldRules {
  /** Field is required, must be non-empty string/object with keys. */
  required?: boolean;
  /** Min length for strings (default 1). */
  min?: number;
  /** Max length for strings. */
  max?: number;
  /** Regex pattern the value must match for strings. */
  pattern?: RegExp;
  /** Value must be one of these. */
  allowed?: readonly string[];
  /** For required objects: nested field must exist (checked when required). */
  object?: boolean;
  /** Custom predicate; receives the value, must return true to pass. */
  check?: (value: unknown) => boolean;
}

/**
 * Validate a plain object against a field spec.
 * Throws {@link ValidationError} listing every failing field.
 */
export function validateFields(
  payload: Record<string, unknown>,
  rules: Record<string, FieldRules>,
  typeName: string,
): void {
  const errors: string[] = [];

  for (const [field, rule] of Object.entries(rules)) {
    const value = payload[field];

    if (value === undefined || value === null || value === '') {
      if (rule.required) errors.push(`${field} is required`);
      continue;
    }

    if (typeof value === 'string') {
      const min = rule.min ?? 1;
      if (value.length < min) errors.push(`${field} must be at least ${min} characters`);
      if (rule.max !== undefined && value.length > rule.max) {
        errors.push(`${field} must be at most ${rule.max} characters`);
      }
      if (rule.pattern && !rule.pattern.test(value)) {
        errors.push(`${field} has invalid format`);
      }
    }

    if (rule.allowed && !rule.allowed.includes(value as string)) {
      errors.push(`${field} must be one of: ${rule.allowed.join(', ')}`);
    }

    if (rule.object && typeof value === 'object') {
      const keys = Object.keys(value as Record<string, unknown>);
      if (keys.length === 0) errors.push(`${field} must not be empty`);
    }

    if (rule.check && !rule.check(value)) {
      errors.push(`${field} has invalid value`);
    }
  }

  if (errors.length > 0) {
    throw new ValidationError(`${typeName} validation failed: ${errors.join('; ')}`);
  }
}

/** Minify a JSON string (strip whitespace, keep unescaped slashes). */
export function minifyJson(json: string): string {
  return JSON.stringify(JSON.parse(json));
}
