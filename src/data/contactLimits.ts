/**
 * Shared contact-form constraints. Zod schemas, the form and Firestore Rules
 * (which repeat the numbers) must agree with this contract.
 */
export const CONTACT_LIMITS = {
  nameMin: 1,
  nameMax: 80,
  emailMax: 254,
  subjectMin: 3,
  subjectMax: 120,
  messageMin: 10,
  messageMax: 2000,
} as const
