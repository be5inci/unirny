'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'

export async function login(formData: FormData) {
  const supabase = await createClient()

  const data = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }

  const { error } = await supabase.auth.signInWithPassword(data)

  if (error) {
    return redirect('/login?error=Invalid email or password')
  }

  revalidatePath('/', 'layout')
  redirect('/profile')
}

export async function signup(formData: FormData) {
  const supabase = await createClient()

  const acceptedLegal = formData.get('kvkk_terms_accepted') === 'true'
  if (!acceptedLegal) {
    return redirect(
      '/register?error=' +
        encodeURIComponent(
          "Devam etmek için KVKK Aydınlatma Metni ve Kullanım Koşulları'nı kabul etmelisiniz."
        )
    )
  }

  const name = formData.get('name') as string
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const marketingConsent = formData.get('marketing_consent') === 'true'
  const kvkkAcceptedAt = new Date().toISOString()
  const termsAcceptedAt = new Date().toISOString()

  const data = {
    email,
    password,
    options: {
      data: {
        name,
        kvkk_accepted_at: kvkkAcceptedAt,
        terms_accepted_at: termsAcceptedAt,
        marketing_consent: marketingConsent,
      },
    },
  }

  const { data: authData, error } = await supabase.auth.signUp(data)

  if (error) {
    return redirect('/register?error=Could not create user')
  }

  if (authData.user) {
    const consentPayload = {
      kvkk_accepted_at: kvkkAcceptedAt,
      terms_accepted_at: termsAcceptedAt,
      marketing_consent: marketingConsent,
    }

    const { error: upsertError } = await supabase.from('profiles').upsert(
      {
        id: authData.user.id,
        email,
        name,
        ...consentPayload,
      },
      { onConflict: 'id' }
    )

    if (upsertError) {
      await supabase
        .from('profiles')
        .update(consentPayload)
        .eq('id', authData.user.id)
    }
  }

  revalidatePath('/', 'layout')
  redirect('/login?message=Check your email to continue sign in process')
}
