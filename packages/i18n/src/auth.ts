import type { SupportedLocale } from './index';

const fr = {
  field: {
    email: 'E-mail',
    password: 'Mot de passe',
    newPassword: 'Nouveau mot de passe',
    currentPassword: 'Mot de passe actuel',
    name: 'Nom complet',
    phone: 'Téléphone',
    country: 'Pays',
    code: 'Code à 6 chiffres',
    show: 'Afficher',
    hide: 'Masquer'
  },
  rules: { length: '10 caractères', upper: 'Majuscule', lower: 'Minuscule', digit: 'Chiffre' },
  panel: {
    title: 'Les bons contacts à Guangzhou et Foshan.',
    points: ['Partenaires vérifiés', 'Devis rapides', 'Données protégées']
  },
  signIn: {
    title: 'Connexion',
    subtitle: 'Content de vous revoir.',
    submit: 'Se connecter',
    forgot: 'Mot de passe oublié ?',
    noAccount: 'Pas encore de compte ?',
    create: 'Créer un compte',
    demo: 'Accès démo'
  },
  mfa: {
    title: 'Vérification',
    subtitle: 'Entrez le code de votre application d’authentification.',
    submit: 'Vérifier',
    back: 'Changer de compte'
  },
  signUp: {
    title: 'Créer un compte',
    subtitle: 'Gratuit, en moins d’une minute.',
    submit: 'Créer mon compte',
    have: 'Déjà inscrit ?',
    signIn: 'Se connecter',
    acceptPrefix: 'J’accepte les',
    terms: 'conditions',
    and: 'et la',
    privacy: 'politique de confidentialité',
    phoneHint: 'Chine ou pays africain'
  },
  checkEmail: {
    title: 'Vérifiez vos e-mails',
    body: 'Un lien de confirmation a été envoyé à',
    resend: 'Renvoyer le lien',
    resendIn: 'Renvoyer dans',
    sent: 'Lien renvoyé'
  },
  forgot: {
    title: 'Mot de passe oublié',
    subtitle: 'Nous vous envoyons un lien pour le réinitialiser.',
    submit: 'Envoyer le lien',
    sentTitle: 'E-mail envoyé',
    sentBody: 'Si un compte existe pour cette adresse, le lien arrive dans quelques instants.',
    back: 'Retour à la connexion'
  },
  confirm: {
    checking: 'Vérification du lien…',
    confirmed: 'Adresse confirmée',
    failed: 'Lien invalide ou expiré',
    retry: 'Demander un nouveau lien',
    newTitle: 'Nouveau mot de passe',
    save: 'Enregistrer',
    saved: 'Mot de passe mis à jour',
    continue: 'Continuer'
  },
  security: {
    title: 'Sécurité',
    phone: 'Téléphone',
    phoneSave: 'Enregistrer',
    password: 'Mot de passe',
    passwordSave: 'Changer le mot de passe',
    mfaTitle: 'Vérification en deux étapes',
    mfaOn: 'Activée',
    mfaOff: 'Désactivée',
    enable: 'Activer',
    disable: 'Désactiver',
    scan: 'Scannez avec Google Authenticator, Microsoft Authenticator ou Authy.',
    manual: 'Clé manuelle',
    copy: 'Copier',
    copied: 'Copié',
    openApp: 'Ouvrir l’application',
    activate: 'Confirmer',
    cancel: 'Annuler',
    signOutAll: 'Déconnecter tous les appareils',
    saved: 'Enregistré'
  },
  errors: {
    INVALID_CREDENTIALS: 'E-mail ou mot de passe incorrect.',
    EMAIL_NOT_CONFIRMED: 'Confirmez d’abord votre adresse e-mail.',
    EMAIL_TAKEN: 'Un compte existe déjà avec cet e-mail.',
    PASSWORD_WEAK: 'Mot de passe trop faible.',
    PASSWORD_TOO_SHORT: 'Mot de passe trop court.',
    SAME_PASSWORD: 'Choisissez un mot de passe différent.',
    INVALID_MFA_CODE: 'Code incorrect.',
    MFA_CODE_FORMAT: 'Entrez les 6 chiffres.',
    MFA_REQUIRED: 'Entrez votre code d’authentification.',
    MFA_MANDATORY: 'Obligatoire pour les comptes de l’équipe.',
    LINK_EXPIRED: 'Lien invalide ou expiré.',
    RECOVERY_EXPIRED: 'Rouvrez le lien reçu par e-mail.',
    SESSION_EXPIRED: 'Session expirée. Reconnectez-vous.',
    RATE_LIMITED: 'Trop de tentatives. Patientez un instant.',
    ACCOUNT_BLOCKED: 'Ce compte est suspendu.',
    FORBIDDEN: 'Accès refusé.',
    PHONE_INVALID: 'Numéro invalide pour ce pays.',
    PHONE_NOT_ALLOWED: 'Chine ou pays africain uniquement.',
    VALIDATION_ERROR: 'Vérifiez les champs en rouge.',
    AUTH_NOT_CONFIGURED: 'Service indisponible. Réessayez plus tard.',
    AUTH_SERVICE_UNREACHABLE: 'Service d’authentification inaccessible (vérifiez internet ou VPN).',
    NETWORK: 'Connexion impossible. Réessayez.',
    DEFAULT: 'Une erreur est survenue.'
  }
};

export type AuthDictionary = typeof fr;

const en: AuthDictionary = {
  field: {
    email: 'Email',
    password: 'Password',
    newPassword: 'New password',
    currentPassword: 'Current password',
    name: 'Full name',
    phone: 'Phone',
    country: 'Country',
    code: '6-digit code',
    show: 'Show',
    hide: 'Hide'
  },
  rules: { length: '10 characters', upper: 'Uppercase', lower: 'Lowercase', digit: 'Number' },
  panel: {
    title: 'The right contacts in Guangzhou and Foshan.',
    points: ['Verified partners', 'Fast quotes', 'Protected data']
  },
  signIn: {
    title: 'Sign in',
    subtitle: 'Welcome back.',
    submit: 'Sign in',
    forgot: 'Forgot password?',
    noAccount: 'New to AfroLink?',
    create: 'Create an account',
    demo: 'Demo access'
  },
  mfa: {
    title: 'Verification',
    subtitle: 'Enter the code from your authenticator app.',
    submit: 'Verify',
    back: 'Use another account'
  },
  signUp: {
    title: 'Create an account',
    subtitle: 'Free, in under a minute.',
    submit: 'Create my account',
    have: 'Already registered?',
    signIn: 'Sign in',
    acceptPrefix: 'I accept the',
    terms: 'terms',
    and: 'and the',
    privacy: 'privacy policy',
    phoneHint: 'China or an African country'
  },
  checkEmail: {
    title: 'Check your inbox',
    body: 'We sent a confirmation link to',
    resend: 'Resend the link',
    resendIn: 'Resend in',
    sent: 'Link sent again'
  },
  forgot: {
    title: 'Forgot password',
    subtitle: 'We’ll email you a reset link.',
    submit: 'Send the link',
    sentTitle: 'Email sent',
    sentBody: 'If an account exists for this address, the link will arrive shortly.',
    back: 'Back to sign in'
  },
  confirm: {
    checking: 'Checking the link…',
    confirmed: 'Email confirmed',
    failed: 'Invalid or expired link',
    retry: 'Request a new link',
    newTitle: 'New password',
    save: 'Save',
    saved: 'Password updated',
    continue: 'Continue'
  },
  security: {
    title: 'Security',
    phone: 'Phone',
    phoneSave: 'Save',
    password: 'Password',
    passwordSave: 'Change password',
    mfaTitle: 'Two-step verification',
    mfaOn: 'On',
    mfaOff: 'Off',
    enable: 'Turn on',
    disable: 'Turn off',
    scan: 'Scan with Google Authenticator, Microsoft Authenticator or Authy.',
    manual: 'Manual key',
    copy: 'Copy',
    copied: 'Copied',
    openApp: 'Open authenticator',
    activate: 'Confirm',
    cancel: 'Cancel',
    signOutAll: 'Sign out of all devices',
    saved: 'Saved'
  },
  errors: {
    INVALID_CREDENTIALS: 'Incorrect email or password.',
    EMAIL_NOT_CONFIRMED: 'Please confirm your email first.',
    EMAIL_TAKEN: 'An account already uses this email.',
    PASSWORD_WEAK: 'Password too weak.',
    PASSWORD_TOO_SHORT: 'Password too short.',
    SAME_PASSWORD: 'Choose a different password.',
    INVALID_MFA_CODE: 'Incorrect code.',
    MFA_CODE_FORMAT: 'Enter the 6 digits.',
    MFA_REQUIRED: 'Enter your authenticator code.',
    MFA_MANDATORY: 'Required for team accounts.',
    LINK_EXPIRED: 'Invalid or expired link.',
    RECOVERY_EXPIRED: 'Open the emailed link again.',
    SESSION_EXPIRED: 'Session expired. Please sign in again.',
    RATE_LIMITED: 'Too many attempts. Please wait a moment.',
    ACCOUNT_BLOCKED: 'This account is suspended.',
    FORBIDDEN: 'Access denied.',
    PHONE_INVALID: 'Invalid number for this country.',
    PHONE_NOT_ALLOWED: 'China or African countries only.',
    VALIDATION_ERROR: 'Check the fields in red.',
    AUTH_NOT_CONFIGURED: 'Service unavailable. Try again later.',
    AUTH_SERVICE_UNREACHABLE: 'Authentication service unreachable (check internet or VPN).',
    NETWORK: 'Can’t connect. Please try again.',
    DEFAULT: 'Something went wrong.'
  }
};

export function getAuthDictionary(locale: SupportedLocale): AuthDictionary {
  return locale === 'en' ? en : fr;
}

/** Message for an API error code (falls back to a generic message). */
export function authErrorMessage(dict: AuthDictionary, code: string | undefined | null): string {
  if (!code) return dict.errors.DEFAULT;
  return (dict.errors as Record<string, string>)[code] ?? dict.errors.DEFAULT;
}
