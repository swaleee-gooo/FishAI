export type ActivationLanguage = "fr" | "en";

export interface ActivationLanguageOption {
  code: ActivationLanguage;
  label: string;
  nativeLabel: string;
  selected: boolean;
}

export interface ActivationIntroSlide {
  key: "welcome" | "timing" | "spots" | "progression";
  eyebrow: string;
  title: string;
  body: string;
  imageLabel: string;
  icon: "sunrise" | "zap" | "map" | "award";
  accent: string;
  cta: string;
}

export const activationIntroSlides: ActivationIntroSlide[] = [
  {
    key: "welcome",
    eyebrow: "Bienvenue",
    title: "Pêche plus intelligemment",
    body: "Fish AI analyse météo, lune et pression pour te dire quand et où mordre.",
    imageLabel: "PHOTO - PÊCHEUR AU LEVER DU JOUR",
    icon: "sunrise",
    accent: "#1689C7",
    cta: "Suivant",
  },
  {
    key: "timing",
    eyebrow: "Timing",
    title: "Le meilleur moment, chaque jour",
    body: "Un score de pêche horaire basé sur les conditions réelles de ton spot.",
    imageLabel: "PHOTO - EAU CALME AU CRÉPUSCULE",
    icon: "zap",
    accent: "#C67B16",
    cta: "Suivant",
  },
  {
    key: "spots",
    eyebrow: "Spots",
    title: "Tes zones de pêche, cartographiées",
    body: "Découvre les spots autour de toi et les espèces qui s’y cachent.",
    imageLabel: "CARTE - SPOTS DE PÊCHE",
    icon: "map",
    accent: "#12A478",
    cta: "Suivant",
  },
  {
    key: "progression",
    eyebrow: "Progression",
    title: "Améliore chaque sortie",
    body: "Scanne tes prises, garde ton journal et progresse avec le coach IA.",
    imageLabel: "PHOTO - BELLE PRISE RELÂCHÉE",
    icon: "award",
    accent: "#6953CE",
    cta: "Créer mon compte",
  },
];

export function getActivationIntroSlides() {
  return activationIntroSlides;
}

export function isSupportedActivationLanguage(value: string): value is ActivationLanguage {
  return value === "fr" || value === "en";
}

export function activationLanguages(selected: ActivationLanguage): ActivationLanguageOption[] {
  return [
    { code: "fr", label: "FR", nativeLabel: "Français", selected: selected === "fr" },
    { code: "en", label: "EN", nativeLabel: "English", selected: selected === "en" },
  ];
}

export function getActivationTexts(language: ActivationLanguage) {
  if (language === "en") {
    return {
      common: {
        back: "Back",
        continue: "Continue",
        loading: "Loading...",
      },
      auth: {
        title: "Join Fish AI",
        subtitle: "Create your angler profile in 1 minute.",
        appleButton: "Apple",
        googleButton: "Google",
        emailButton: "Email",
        alreadyMember: "Already a member?",
        signIn: "Sign in",
        createTitle: "Create your account",
        createSubtitle: "Let’s start with the essentials.",
        loginTitle: "Sign in",
        loginSubtitle: "Access your profile and saved catches.",
        emailLabel: "Email",
        passwordLabel: "Password",
        emailPlaceholder: "name@email.com",
        passwordPlaceholder: "••••••••",
        passwordHint: "6 characters minimum.",
        createCta: "Continue",
        loginCta: "Sign in",
        forgotPassword: "Forgot password?",
      },
      name: {
        title: "What should we call you?",
        subtitle: "To personalize your experience.",
        placeholder: "Your first name",
      },
      language: {
        title: "Choose your language",
        subtitle: "You can change it later.",
      },
      quizIntro: {
        title: "Personalize your fishing profile",
        subtitle: "12 quick questions for tailored recommendations. ~2 min.",
        cta: "Start the questionnaire",
        items: ["Tailored", "Best times", "Your species"],
      },
      errors: {
        invalid_email: "Enter a valid email address.",
        weak_password: "Use at least 6 characters.",
        email_taken: "This email already has an account.",
        invalid_credentials: "The email or password is incorrect.",
        email_confirmation_required: "Check your inbox to confirm your email before signing in.",
        provider_unavailable: "This sign-in method is not configured yet.",
        network: "Unable to contact the authentication server.",
      },
    } as const;
  }

  return {
    common: {
      back: "Retour",
      continue: "Continuer",
      loading: "Chargement...",
    },
    auth: {
      title: "Rejoins Fish AI",
      subtitle: "Crée ton profil pêcheur en 1 minute.",
      appleButton: "Apple",
      googleButton: "Google",
      emailButton: "Email",
      alreadyMember: "Déjà membre ?",
      signIn: "Se connecter",
      createTitle: "Crée ton compte",
      createSubtitle: "On commence par l’essentiel.",
      loginTitle: "Connexion",
      loginSubtitle: "Retrouve ton profil et tes prises.",
      emailLabel: "Email",
      passwordLabel: "Mot de passe",
      emailPlaceholder: "nom@email.com",
      passwordPlaceholder: "••••••••",
      passwordHint: "6 caractères minimum.",
      createCta: "Continuer",
      loginCta: "Se connecter",
      forgotPassword: "Mot de passe oublie ?",
    },
    name: {
      title: "Comment t’appelles-tu ?",
      subtitle: "Pour personnaliser ton expérience.",
      placeholder: "Ton prénom",
    },
    language: {
      title: "Choisis ta langue",
      subtitle: "Tu pourras la changer plus tard.",
    },
    quizIntro: {
      title: "Personnalisons ton profil pêcheur",
      subtitle: "12 questions rapides pour des recommandations sur-mesure. ~2 min.",
      cta: "Commencer le questionnaire",
      items: ["Sur-mesure", "Meilleurs moments", "Tes espèces"],
    },
    errors: {
      invalid_email: "Entre une adresse email valide.",
      weak_password: "Utilise au moins 6 caractères.",
      email_taken: "Un compte existe déjà avec cet email.",
      invalid_credentials: "L’email ou le mot de passe est incorrect.",
      email_confirmation_required: "Confirme ton email depuis ta boîte mail avant de te connecter.",
      provider_unavailable: "Cette connexion n’est pas encore configurée.",
      network: "Impossible de contacter le serveur d’authentification.",
    },
  } as const;
}
