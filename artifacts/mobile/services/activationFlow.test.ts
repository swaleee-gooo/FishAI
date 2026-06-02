import {
  activationLanguages,
  getActivationIntroSlides,
  getActivationTexts,
  isSupportedActivationLanguage,
} from "./activationFlow";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const languages = activationLanguages("fr");
assert(languages.length === 2, "activation language picker should only expose French and English");
assert(languages.map((language) => language.code).join(",") === "fr,en", "language order should be fr,en");
assert(languages.every((language) => !["es", "de", "it"].includes(language.code)), "unsupported languages must not be shown");

assert(isSupportedActivationLanguage("fr"), "fr should be supported");
assert(isSupportedActivationLanguage("en"), "en should be supported");
assert(!isSupportedActivationLanguage("es"), "es should not be supported in activation");

const introSlides = getActivationIntroSlides();
assert(introSlides.length === 4, "intro carousel should contain four slides");
assert(introSlides[0]?.title === "Pêche plus intelligemment", "first intro title should match the requested onboarding");
assert(introSlides[3]?.cta === "Créer mon compte", "last intro slide should lead to account creation");

const english = getActivationTexts("en");
assert(english.quizIntro.title === "Personalize your fishing profile", "content after language selection should be localized to English");
assert(english.quizIntro.cta === "Start the questionnaire", "quiz intro CTA should be localized to English");

const french = getActivationTexts("fr");
assert(french.quizIntro.title === "Personnalisons ton profil pêcheur", "French quiz intro should match the requested copy");
assert(french.auth.emailButton === "Email", "auth email CTA should stay explicit");
