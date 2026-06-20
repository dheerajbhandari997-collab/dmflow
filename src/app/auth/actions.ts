"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export async function signIn(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
  });
  if (error) redirect("/login?error=" + encodeURIComponent(error.message));
  redirect("/dashboard");
}

export async function signUp(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get("email")).trim();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: String(formData.get("password")),
  });
  if (error) redirect("/signup?error=" + encodeURIComponent(error.message));
  if (data.session) redirect("/onboarding"); // confirmations off → straight in
  redirect("/verify?email=" + encodeURIComponent(email)); // OTP code sent
}

// Verify the 6-digit signup code.
export async function verifyEmailOtp(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get("email")).trim();
  const token = String(formData.get("token")).replace(/\s/g, "");
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "signup" });
  if (error) redirect(`/verify?email=${encodeURIComponent(email)}&error=` + encodeURIComponent(error.message));
  redirect("/onboarding");
}

export async function resendSignupOtp(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get("email")).trim();
  await supabase.auth.resend({ type: "signup", email });
  redirect(`/verify?email=${encodeURIComponent(email)}&sent=1`);
}

// Forgot password → email a recovery code.
export async function requestPasswordReset(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get("email")).trim();
  await supabase.auth.resetPasswordForEmail(email);
  redirect("/reset?email=" + encodeURIComponent(email));
}

// Verify recovery code + set the new password.
export async function resetPasswordWithOtp(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get("email")).trim();
  const token = String(formData.get("token")).replace(/\s/g, "");
  const password = String(formData.get("password"));
  const back = (msg: string) => redirect(`/reset?email=${encodeURIComponent(email)}&error=` + encodeURIComponent(msg));

  const { error } = await supabase.auth.verifyOtp({ email, token, type: "recovery" });
  if (error) back(error.message);
  const { error: upErr } = await supabase.auth.updateUser({ password });
  if (upErr) back(upErr.message);
  redirect("/dashboard");
}

// Settings: change password (active session required).
export async function updatePassword(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: String(formData.get("password")) });
  redirect("/dashboard/settings?" + (error ? "error=" + encodeURIComponent(error.message) : "pw=1"));
}

// Settings: change email (sends a confirmation to the new address).
export async function updateEmail(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ email: String(formData.get("email")).trim() });
  redirect("/dashboard/settings?" + (error ? "error=" + encodeURIComponent(error.message) : "emailsent=1"));
}

export async function signInWithGoogle() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${APP_URL}/auth/callback` },
  });
  if (error) redirect("/login?error=" + encodeURIComponent(error.message));
  if (data.url) redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
