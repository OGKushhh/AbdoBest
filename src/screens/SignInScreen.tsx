import React, {useState} from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Image,
  ActivityIndicator, Alert, ScrollView,
} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {Colors} from '../theme/colors';
import {AuthHeader} from '../components/AuthHeader';
import {signInWithGoogle, signInAsGuest, AbdoUser} from '../services/authService';
import {fetchCollections} from '../services/favoritesService';
import {initFCM} from '../services/fcmService';

export function getFriendlyError(e: any, provider: string): string {
  // Returns an i18n KEY (to be passed to t()), or '' to suppress the alert.
  // Callers: const key = getFriendlyError(e, 'Google'); if (key) Alert.alert(t('error'), t(key));
  const code = (e?.code ?? '') as string;
  const msg  = (e?.message ?? '') + code;

  if (msg.includes('cancelled') || msg.includes('canceled') || msg.includes('CANCELED')) return '';
  if (msg.includes('network') || msg.includes('Network')) return 'error_no_internet';
  if (msg.includes('user-not-found') || msg.includes('wrong-password') || msg.includes('invalid-credential'))
    return 'error_invalid_credentials';
  if (msg.includes('email-already-in-use')) return 'error_email_in_use';
  if (msg.includes('weak-password')) return 'error_weak_password';
  if (msg.includes('invalid-email')) return 'error_invalid_email';

  // ── Phone auth — specific Firebase codes ──
  if (msg.includes('invalid-verification-code')) return 'error_invalid_otp';
  if (msg.includes('code-expired') || msg.includes('session-expired')) return 'error_otp_expired';
  if (msg.includes('invalid-phone-number') || msg.includes('missing-phone-number')) return 'error_invalid_phone';
  if (msg.includes('quota-exceeded')) return 'error_otp_quota';
  if (msg.includes('captcha-check-failed') || msg.includes('invalid-app-credential') || msg.includes('missing-app-credential'))
    return 'error_otp_security';
  if (msg.includes('app-not-authorized') || msg.includes('missing-client-identifier'))
    return 'error_phone_unauthorized';
  if (code === 'auth/internal-error') return 'error_otp_internal';

  if (msg.includes('too-many-requests')) return 'error_too_many_requests';
  if (msg.includes('SIGN_IN_FAILED') || msg.includes('ApiException')) return 'error_signin_failed';
  return 'error_signin_generic';
}

/** Shared post-auth wiring, used here and by EmailSignInScreen / PhoneSignInScreen. */
export function useAuthSuccess(onSuccess?: (user: AbdoUser) => void) {
  const navigation = useNavigation<any>();
  return (user: AbdoUser) => {
    fetchCollections().catch(e => console.warn('[SignIn] fetchCollections failed:', e?.message));
    initFCM().catch(e => console.warn('[SignIn] initFCM failed:', e?.message));
    if (onSuccess) onSuccess(user);
    // navigation.goBack() only pops one level — fine from SignInScreen itself,
    // but broken when called from EmailSignInScreen/PhoneSignInScreen (two
    // levels deep: Home → SignIn → EmailSignIn), where it just lands back on
    // SignIn instead of actually finishing. Reset straight to Profile instead,
    // for every sign-in method, so it's always a seamless landing — not just
    // "back to wherever this screen was pushed from".
    navigation.reset({
      index: 1,
      routes: [{name: 'Home'}, {name: 'Profile', params: {user}}],
    });
  };
}

export const SignInScreen: React.FC = () => {
  const {t}         = useTranslation();
  const navigation  = useNavigation<any>();
  const route       = useRoute<any>();
  const onSuccess: ((user: AbdoUser) => void) | undefined = route.params?.onSuccess;

  const [loading, setLoading] = useState<string | null>(null);
  const isAnyLoading = loading !== null;
  const handleSuccess = useAuthSuccess(onSuccess);

  const handleGoogle = async () => {
    setLoading('google');
    try { handleSuccess(await signInWithGoogle()); }
    catch (e: any) { const m = getFriendlyError(e, 'Google'); if (m) Alert.alert(t('error'), t(m)); }
    finally { setLoading(null); }
  };

  const handleGuest = async () => {
    setLoading('guest');
    try { handleSuccess(await signInAsGuest()); }
    catch (e: any) { Alert.alert(t('error'), t('error_guest_failed')); }
    finally { setLoading(null); }
  };

  return (
    <View style={S.container}>
      <AuthHeader
        icon={require('../../assets/icons/heart.png')}
        title={t('sign_in')}
        subtitle={t('sign_in_subtitle')}
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={S.body} keyboardShouldPersistTaps="handled">

        {/* Google */}
        <TouchableOpacity style={[S.btn, S.btnGoogle]} onPress={handleGoogle} disabled={isAnyLoading} activeOpacity={0.8}>
          {loading === 'google' ? <ActivityIndicator color="#1a1a1a" /> : <>
            <Image source={require('../../assets/icons/google.png')} style={[S.btnIcon, {tintColor: undefined}]} />
            <Text style={[S.btnText, {color: '#1a1a1a'}]}>{t('sign_in_google')}</Text>
          </>}
        </TouchableOpacity>

        {/* Email — navigates to its own page */}
        <TouchableOpacity
          style={[S.btn, S.btnEmail]}
          onPress={() => navigation.navigate('EmailSignIn', {onSuccess})}
          disabled={isAnyLoading} activeOpacity={0.8}>
          <Image source={require('../../assets/icons/email.png')} style={[S.btnIcon, {tintColor: '#fff'}]} />
          <Text style={S.btnText}>{t('sign_in_email_btn')}</Text>
        </TouchableOpacity>

        {/* Phone — navigates to its own page */}
        <TouchableOpacity
          style={[S.btn, S.btnPhone]}
          onPress={() => navigation.navigate('PhoneSignIn', {onSuccess})}
          disabled={isAnyLoading} activeOpacity={0.8}>
          <Image source={require('../../assets/icons/phone.png')} style={[S.btnIcon, {tintColor: '#fff'}]} />
          <Text style={S.btnText}>{t('sign_in_phone_btn')}</Text>
        </TouchableOpacity>

        {/* Divider */}
        <View style={S.divider}>
          <View style={S.dividerLine} />
          <Text style={S.dividerText}>{t('or')}</Text>
          <View style={S.dividerLine} />
        </View>

        {/* Guest */}
        <TouchableOpacity style={[S.btn, S.btnGuest]} onPress={handleGuest} disabled={isAnyLoading} activeOpacity={0.8}>
          {loading === 'guest' ? <ActivityIndicator color={Colors.dark.text} /> : (
            <Text style={[S.btnText, {color: Colors.dark.text}]}>{t('continue_as_guest')}</Text>
          )}
        </TouchableOpacity>

        <Text style={S.disclaimer}>{t('sign_in_disclaimer')}</Text>
      </ScrollView>
    </View>
  );
};

const S = StyleSheet.create({
  container:     {flex: 1, backgroundColor: Colors.dark.background},
  body:          {paddingHorizontal: 24, paddingTop: 24, paddingBottom: 40},
  btn:           {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 54, borderRadius: 14, marginBottom: 12},
  btnGoogle:     {backgroundColor: '#fff'},
  btnEmail:      {backgroundColor: Colors.dark.primary},
  btnPhone:      {backgroundColor: '#2E7D32'},
  btnGuest:      {backgroundColor: Colors.dark.surface, borderWidth: 1, borderColor: Colors.dark.border},
  btnIcon:       {width: 22, height: 22, tintColor: '#fff', marginRight: 10},
  btnText:       {fontSize: 16, fontWeight: '600', color: '#fff', fontFamily: 'Rubik'},
  divider:       {flexDirection: 'row', alignItems: 'center', marginVertical: 8},
  dividerLine:   {flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: Colors.dark.border},
  dividerText:   {marginHorizontal: 12, fontSize: 13, color: Colors.dark.textMuted, fontFamily: 'Rubik'},
  disclaimer:    {fontSize: 12, color: Colors.dark.textMuted, textAlign: 'center', lineHeight: 18, marginTop: 16, fontFamily: 'Rubik'},
});
