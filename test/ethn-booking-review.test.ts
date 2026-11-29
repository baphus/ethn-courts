import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/components/booking/ethn-booking.tsx", import.meta.url), "utf8");

test("booking date discard prompt runs before clearing selected times", () => {
  const change = source.slice(source.indexOf("function changeDate"), source.indexOf("const minDate"));
  assert.match(change, /if \(bookingPage && previousRanges.length > 0 && !await confirm\([^\n]+\)\) return;/);
  assert.ok(change.indexOf('!await confirm(') < change.indexOf('setRanges([])'));
});

test("Open Play fields are on Review and listing validation precedes the hold", () => {
  assert.match(source, /Review your selection[\s\S]*Hosting an Open Play\?[\s\S]*Confirm and hold[\s\S]*aria-label="Court availability"/);
  assert.equal(source.split("Hosting an Open Play?").length, 2);
  const checkout = source.slice(source.indexOf("async function beginCheckout"), source.indexOf("async function leaveCheckout"));
  assert.match(checkout, /const listingError = openPlayValidationError\(\);\s*setOpenPlayError\(listingError\);\s*if \(listingError\) return;[\s\S]*post<Checkout>/);
  assert.match(source, /function openPlayValidationError\(\) \{\s*if \(!openPlayEnabled\) return "";/);
});

test("Review shows the email before the invoice and gates both payment controls and the hold", () => {
  const review = source.slice(source.indexOf('<form id="booking-review-form"'), source.indexOf('</form> : <div className={`grid items-start'));
  assert.match(review, /\{emailReview\}\{total \? <BookingInvoice/);
  assert.match(source, /const emailConfirmed = emailChecked === true && Boolean\(email\.trim\(\)\)/);
  assert.match(source, /<Input ref=\{emailInput\}[^>]*required type="email"/);
  assert.equal((review.match(/disabled=\{[^\n}]*!emailConfirmed\}/g) ?? []).length, 2);
  assert.match(source, /async function beginCheckout\(\) \{\s*if \(lock.current \|\| !emailConfirmed\) return;/);
  assert.match(source, /<strong id=\{`\$\{emailReviewId\}-address`\}[^>]*>\{email\.trim\(\)/);
});

test("editing or correcting email clears the check without clearing progress, including during payment", () => {
  assert.match(source, /const next = \{ \.\.\.progress, \.\.\.change \};\s*if \(next\.email !== progress\.email\) next\.emailChecked = false;[\s\S]*?save\(\{ \.\.\.draft, progress: next \}\)/);
  assert.match(source, /updateProgress\(\{ emailChecked: false \}\); emailInput\.current\?\.focus\(\); \}\}>Edit email/);
  assert.match(source, /suggestEmailDomain\(email\.trim\(\)\)/);
  assert.match(source, /updateProgress\(\{ email: emailSuggestion\.correctedEmail \}\)/);
  assert.match(source, /const emptyProgress: Progress = \{[^\n]*emailChecked: false/);
  assert.match(source, /setProgress\(\{ \.\.\.emptyProgress, \.\.\.value\.progress \}\)/);
  assert.match(source, /async function submit\(\) \{\s*if \([^\n]*!emailConfirmed[^\n]*\) return;/);
  assert.match(source, /\{emailReview\}\s*<div[^\n]*disabled=\{[^\n}]*!emailConfirmed[^\n}]*\} onClick=\{\(\) => void submit\(\)\}/);
});
