import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  calcFine,
  calcRenewalDueDate,
  diffDays,
} from '../src/lib/library-rules';
import {
  generateSixDigitOtp,
  hashOtp,
  signRegistrationToken,
  verifyRegistrationToken,
} from '../src/lib/otp';

test('fine calculation: day 15 is Rs 0, day 20 is Rs 5', () => {
  const issuedOn = '2026-12-01';
  const dueOn = addDays(issuedOn, 15); // 2026-12-16
  assert.equal(dueOn, '2026-12-16');

  assert.equal(calcFine(dueOn, '2026-12-16'), 0);
  assert.equal(calcFine(dueOn, '2026-12-20'), 4);
  assert.equal(calcFine(dueOn, '2026-12-21'), 5);
});

test('early renewal on day 10 applies for next 15 days only (day 25, not day 30)', () => {
  const issuedOn = '2026-12-01'; // day 0
  const originalDue = addDays(issuedOn, 15); // day 15 = 2026-12-16
  const renewDay10 = addDays(issuedOn, 10); // day 10 = 2026-12-11

  assert.equal(calcFine(originalDue, renewDay10), 0);
  const newDue = calcRenewalDueDate(renewDay10);
  assert.equal(diffDays(newDue, issuedOn), 25);
  assert.equal(newDue, '2026-12-26');
});

test('overdue renewal on day 18 has Rs 3 fine and sets due date to day 33', () => {
  const issuedOn = '2026-12-01'; // day 0
  const originalDue = addDays(issuedOn, 15); // day 15 = 2026-12-16
  const renewDay18 = addDays(issuedOn, 18); // day 18 = 2026-12-19

  assert.equal(calcFine(originalDue, renewDay18), 3);
  const newDue = calcRenewalDueDate(renewDay18);
  assert.equal(diffDays(newDue, issuedOn), 33);
  assert.equal(newDue, '2027-01-03');
});

test('OTP generation, hashing, and signed registration token verification', () => {
  process.env.OTP_SECRET = 'test-secret-key-at-least-32-characters-long';

  const otp = generateSixDigitOtp();
  assert.match(otp, /^\d{6}$/);

  const h1 = hashOtp('Student@gmail.com', otp);
  const h2 = hashOtp('student@gmail.com ', ` ${otp}`);
  assert.equal(h1, h2);

  const token = signRegistrationToken({
    email: 'student@gmail.com',
    full_name: 'Aarav Sharma',
    usn: '1MS23CS001',
    admission_number: 'ADM-2023-0412',
    branch_code: 'CSE',
    year: 2,
  });

  const decoded = verifyRegistrationToken(token);
  assert.ok(decoded);
  assert.equal(decoded.admission_number, 'ADM-2023-0412');
  assert.equal(decoded.usn, '1MS23CS001');

  // Tampered token must fail
  assert.equal(verifyRegistrationToken(`${token}tampered`), null);
});
