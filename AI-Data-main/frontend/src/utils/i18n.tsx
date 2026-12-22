import { createContext, use, useEffect, useState, type ReactNode } from "react";
import type { Lang } from "../types";

const en = {
  tagline: "Every Voice Matters. Every Answer Counts.",
  welcome: "Welcome to HumanVoice!",
  intro1: "We are conducting a research study to understand how people naturally respond to everyday questions across different languages and contexts.",
  intro2: "Your responses will help us understand human communication, language diversity, and answer quality.",
  intro3: "There are no perfect answers. We are interested in your genuine thoughts and perspectives.",
  start: "Start Participation",
  factQuestions: "{n} questions", factTime: "About {n} minutes", factLanguages: "Bangla and English", factAccount: "No account needed",
  howTitle: "What taking part looks like",
  how1: "Agree to take part", how1d: "Read what we collect and tick one box.",
  how2: "Answer in your own words", how2d: "Half the questions are in Bangla and half in English. One or two sentences is plenty.",
  how3: "Check and send", how3d: "Look over your answers, change anything you like, then submit.",
  privacyTitle: "Private by design",
  privacyShort: "We never ask for your name, phone number or email. Your answers are stored under a random code.",
  privacyLink: "Read the privacy notice",
  continueTitle: "Welcome back! Your answers are saved.", continueText: "You have answered {done} of {total} questions.",
  continue: "Continue", startNew: "Not you? Start as a new person",
  startNewConfirm: "This starts a new session on this device. The unfinished answers can no longer be opened here. Continue?",
  back: "Back", next: "Next", previous: "Previous", home: "Home",
  step: "Step {n} of 2",
  consentTitle: "Before you begin",
  consent: [
    "Taking part is your choice. You can stop at any time by closing the page.",
    "You will answer {n} everyday questions in your own words, in Bangla and in English.",
    "Your answers are saved as you type, so what you have written so far may be used even if you stop early.",
    "We store your answers, how long each one took, and the optional details you give us. We do not ask who you are.",
    "Please do not write names, phone numbers or other private details in your answers.",
    "Please write your own answers, without help from AI tools or websites.",
  ],
  consentBox: "I am 18 or older, I have read this, and I agree to take part.",
  consentNeeded: "Please tick the box to agree before you continue.",
  infoTitle: "A little about you",
  infoText: "Only the first question is needed. Skip the others if you prefer.",
  prefLang: "Which language do you prefer?", age: "Age range", education: "Education level", optional: "optional", preferNot: "Prefer not to say",
  edu: { school: "Primary school", secondary: "Secondary (SSC or similar)", higher_secondary: "Higher secondary (HSC or similar)", bachelor: "Bachelor's degree", master: "Master's degree", doctorate: "Doctorate", other: "Other" },
  codeNote: "You will get a random participant code automatically.",
  begin: "Begin the questions", preparing: "Choosing your questions…",
  questionOf: "Question {n} of {total}", bangla: "বাংলা", english: "English",
  placeholder: "Write your answer here…", words: "{n} words", word: "1 word",
  recommended: "About 10 words or more is ideal.",
  saving: "Saving…", saved: "Saved", offline: "No connection. Kept on this device and will be sent when you are back online.",
  saveFailed: "This answer could not be saved: {m}", tooLong: "You have reached the longest answer we can store.",
  review: "Review answers", shortcut: "Ctrl + Enter goes to the next question",
  milestone: "Great work! You've completed {p}% of the study.",
  progress: "{n} of {total} answered", goTo: "Go to question {n}", answered: "answered", notAnswered: "not answered",
  reviewTitle: "Look over your answers", reviewText: "Change anything you like. After you submit, answers can no longer be edited.",
  edit: "Edit", noAnswer: "No answer yet",
  missing: "{n} questions still need an answer.", missingOne: "1 question still needs an answer.", firstMissing: "Go to it",
  submit: "Submit Responses", submitting: "Submitting…",
  submitFailed: "Your responses were not submitted yet. Your answers are safe, so please try again. {m}",
  loadFailed: "We could not load your questions.", retry: "Try again",
  contributed: "Thank you for contributing to our research!", reference: "Submission reference", copy: "Copy", copied: "Copied",
  giftReady: "A little something is waiting for you.", unwrap: "Unwrap Your Chocolate 🍫", unwrapping: "Unwrapping…",
  yay: "Yay! You did it! 🎉",
  thanks: [
    "A BIG THANK YOU for sharing your thoughts and giving your valuable time to our research.",
    "Your answers genuinely matter and will help us make this research better.",
    "As a little token of appreciation, here's a virtual chocolate, specially for you! 🍫❤️",
    "Stay awesome. Keep smiling!",
  ],
  difference: "You made a difference!", backHome: "Back to Home",
  virtualNote: "This is a virtual chocolate, just for fun. No physical gift is included.",
  nibble: "Tap a square to take a bite", bite: "Eat this square", eaten: "All gone. Hope it was delicious!",
  privacyPageTitle: "Privacy notice",
  privacy: [
    ["What we store", "Your answers, the time spent on each question, when you started and submitted, your preferred language, and your age range and education level if you share them."],
    ["What we do not ask for", "Your name, phone number, email address or location. Your network address is used briefly to block abuse and is not saved with your answers."],
    ["How your answers are labelled", "With a random participant code. It is not linked to your identity."],
    ["Cookies", "One cookie lets you return to unfinished answers on this device for up to 30 days. There is no advertising or tracking."],
    ["Your choices", "You can stop at any time. To ask for your answers to be removed, give the researcher your submission reference or participant code."],
  ] as [string, string][],
  yourCode: "Your participant code: {c}",
  retentionTitle: "How long we keep data", retentionDefault: "Answers are kept for as long as this research needs them. Ask the researcher for details.",
  contactTitle: "Contact", contactDefault: "Please contact the researcher who shared this study with you.",
  notFound: "This page does not exist.", light: "Switch to light mode", dark: "Switch to dark mode",
};
type Dictionary = typeof en;

const bn: Dictionary = {
  tagline: "প্রতিটি কণ্ঠ গুরুত্বপূর্ণ। প্রতিটি উত্তর মূল্যবান।",
  welcome: "HumanVoice\u2011এ স্বাগতম!",
  intro1: "ভিন্ন ভাষা ও পরিস্থিতিতে মানুষ দৈনন্দিন প্রশ্নের উত্তর স্বাভাবিকভাবে কীভাবে দেয়, তা বোঝার জন্য আমরা একটি গবেষণা করছি।",
  intro2: "আপনার উত্তর আমাদের মানুষের যোগাযোগ, ভাষার বৈচিত্র্য এবং উত্তরের মান বুঝতে সাহায্য করবে।",
  intro3: "এখানে কোনো নিখুঁত উত্তর নেই। আমরা আপনার নিজের ভাবনা জানতে চাই।",
  start: "অংশগ্রহণ শুরু করুন",
  factQuestions: "{n}টি প্রশ্ন", factTime: "প্রায় {n} মিনিট", factLanguages: "বাংলা ও ইংরেজি", factAccount: "অ্যাকাউন্ট লাগবে না",
  howTitle: "যেভাবে অংশ নেবেন",
  how1: "সম্মতি দিন", how1d: "আমরা কী সংগ্রহ করি পড়ুন এবং একটি ঘরে টিক দিন।",
  how2: "নিজের ভাষায় উত্তর দিন", how2d: "অর্ধেক প্রশ্ন বাংলায়, অর্ধেক ইংরেজিতে। এক বা দুই বাক্যই যথেষ্ট।",
  how3: "দেখে জমা দিন", how3d: "উত্তরগুলো দেখে নিন, চাইলে বদলান, তারপর জমা দিন।",
  privacyTitle: "আপনার গোপনীয়তা সুরক্ষিত",
  privacyShort: "আমরা কখনো আপনার নাম, ফোন নম্বর বা ইমেইল চাই না। আপনার উত্তর একটি এলোমেলো কোডের অধীনে রাখা হয়।",
  privacyLink: "গোপনীয়তা নীতি পড়ুন",
  continueTitle: "আবার স্বাগতম! আপনার উত্তরগুলো সংরক্ষিত আছে।", continueText: "আপনি {total}টির মধ্যে {done}টি প্রশ্নের উত্তর দিয়েছেন।",
  continue: "চালিয়ে যান", startNew: "আপনি নন? নতুন ব্যক্তি হিসেবে শুরু করুন",
  startNewConfirm: "এই ডিভাইসে নতুন সেশন শুরু হবে। অসমাপ্ত উত্তরগুলো এখানে আর খোলা যাবে না। চালিয়ে যাবেন?",
  back: "ফিরে যান", next: "পরবর্তী", previous: "আগেরটি", home: "হোম",
  step: "ধাপ {n} / ২",
  consentTitle: "শুরু করার আগে",
  consent: [
    "অংশগ্রহণ সম্পূর্ণ আপনার ইচ্ছা। পেজ বন্ধ করে যেকোনো সময় থেমে যেতে পারেন।",
    "আপনি বাংলা ও ইংরেজিতে {n}টি দৈনন্দিন প্রশ্নের উত্তর নিজের ভাষায় দেবেন।",
    "লেখার সঙ্গে সঙ্গে উত্তর সংরক্ষিত হয়। তাই মাঝপথে থামলেও ততটুকু লেখা গবেষণায় ব্যবহৃত হতে পারে।",
    "আমরা আপনার উত্তর, প্রতিটিতে কত সময় লেগেছে এবং আপনার দেওয়া ঐচ্ছিক তথ্য রাখি। আপনি কে, তা জানতে চাই না।",
    "উত্তরে কারও নাম, ফোন নম্বর বা ব্যক্তিগত তথ্য লিখবেন না।",
    "এআই বা ওয়েবসাইটের সাহায্য ছাড়া নিজে উত্তর লিখুন।",
  ],
  consentBox: "আমার বয়স ১৮ বা তার বেশি, আমি এটি পড়েছি এবং অংশ নিতে সম্মত।",
  consentNeeded: "এগিয়ে যেতে ঘরে টিক দিয়ে সম্মতি জানান।",
  infoTitle: "আপনার সম্পর্কে সামান্য",
  infoText: "শুধু প্রথম প্রশ্নটি আবশ্যক। বাকিগুলো চাইলে বাদ দিন।",
  prefLang: "কোন ভাষা আপনার পছন্দ?", age: "বয়সসীমা", education: "শিক্ষাগত যোগ্যতা", optional: "ঐচ্ছিক", preferNot: "বলতে চাই না",
  edu: { school: "প্রাথমিক", secondary: "মাধ্যমিক (এসএসসি বা সমমান)", higher_secondary: "উচ্চমাধ্যমিক (এইচএসসি বা সমমান)", bachelor: "স্নাতক", master: "স্নাতকোত্তর", doctorate: "ডক্টরেট", other: "অন্যান্য" },
  codeNote: "আপনি স্বয়ংক্রিয়ভাবে একটি এলোমেলো অংশগ্রহণকারী কোড পাবেন।",
  begin: "প্রশ্ন শুরু করুন", preparing: "আপনার প্রশ্ন বাছাই হচ্ছে…",
  questionOf: "প্রশ্ন {n} / {total}", bangla: "বাংলা", english: "English",
  placeholder: "এখানে আপনার উত্তর লিখুন…", words: "{n}টি শব্দ", word: "১টি শব্দ",
  recommended: "১০ শব্দ বা তার বেশি হলে ভালো।",
  saving: "সংরক্ষণ হচ্ছে…", saved: "সংরক্ষিত", offline: "সংযোগ নেই। উত্তর এই ডিভাইসে রাখা আছে, সংযোগ ফিরলে পাঠানো হবে।",
  saveFailed: "উত্তরটি সংরক্ষণ করা যায়নি: {m}", tooLong: "এর চেয়ে বড় উত্তর রাখা সম্ভব নয়।",
  review: "উত্তর দেখুন", shortcut: "Ctrl + Enter চাপলে পরের প্রশ্নে যাবে",
  milestone: "দারুণ! আপনি গবেষণার {p}% শেষ করেছেন।",
  progress: "{total}টির মধ্যে {n}টির উত্তর দেওয়া হয়েছে", goTo: "প্রশ্ন {n}-এ যান", answered: "উত্তর দেওয়া হয়েছে", notAnswered: "উত্তর দেওয়া হয়নি",
  reviewTitle: "উত্তরগুলো দেখে নিন", reviewText: "যা খুশি বদলাতে পারেন। জমা দেওয়ার পর আর পরিবর্তন করা যাবে না।",
  edit: "সম্পাদনা", noAnswer: "এখনো উত্তর দেওয়া হয়নি",
  missing: "আরও {n}টি প্রশ্নের উত্তর বাকি।", missingOne: "আরও ১টি প্রশ্নের উত্তর বাকি।", firstMissing: "সেখানে যান",
  submit: "উত্তর জমা দিন", submitting: "জমা হচ্ছে…",
  submitFailed: "উত্তর এখনো জমা হয়নি। আপনার লেখা নিরাপদ আছে, আবার চেষ্টা করুন। {m}",
  loadFailed: "আপনার প্রশ্নগুলো আনা যায়নি।", retry: "আবার চেষ্টা করুন",
  contributed: "আমাদের গবেষণায় অবদান রাখার জন্য ধন্যবাদ!", reference: "জমার রেফারেন্স", copy: "কপি", copied: "কপি হয়েছে",
  giftReady: "আপনার জন্য ছোট্ট একটা উপহার আছে।", unwrap: "আপনার চকলেট খুলুন 🍫", unwrapping: "খোলা হচ্ছে…",
  yay: "ইয়ে! আপনি পেরেছেন! 🎉",
  thanks: [
    "আপনার ভাবনা জানানোর জন্য এবং আমাদের গবেষণায় মূল্যবান সময় দেওয়ার জন্য অনেক অনেক ধন্যবাদ।",
    "আপনার উত্তর সত্যিই গুরুত্বপূর্ণ এবং এই গবেষণাকে আরও ভালো করতে সাহায্য করবে।",
    "কৃতজ্ঞতার ছোট্ট নিদর্শন হিসেবে, শুধু আপনার জন্য একটি ভার্চুয়াল চকলেট! 🍫❤️",
    "দারুণ থাকুন। হাসিখুশি থাকুন!",
  ],
  difference: "আপনি একটি পরিবর্তন এনেছেন!", backHome: "হোমে ফিরে যান",
  virtualNote: "এটি শুধু মজার জন্য একটি ভার্চুয়াল চকলেট। কোনো বাস্তব উপহার দেওয়া হবে না।",
  nibble: "এক কামড় খেতে একটি টুকরায় চাপুন", bite: "এই টুকরাটি খান", eaten: "সব শেষ! আশা করি মজা লেগেছে!",
  privacyPageTitle: "গোপনীয়তা নীতি",
  privacy: [
    ["আমরা যা রাখি", "আপনার উত্তর, প্রতিটি প্রশ্নে ব্যয় করা সময়, শুরু ও জমা দেওয়ার সময়, পছন্দের ভাষা, এবং আপনি জানালে বয়সসীমা ও শিক্ষাগত যোগ্যতা।"],
    ["আমরা যা চাই না", "আপনার নাম, ফোন নম্বর, ইমেইল বা অবস্থান। অপব্যবহার ঠেকাতে নেটওয়ার্ক ঠিকানা অল্প সময়ের জন্য ব্যবহৃত হয়, উত্তরের সঙ্গে রাখা হয় না।"],
    ["উত্তর যেভাবে চিহ্নিত হয়", "একটি এলোমেলো অংশগ্রহণকারী কোড দিয়ে। এটি আপনার পরিচয়ের সঙ্গে যুক্ত নয়।"],
    ["কুকি", "একটি কুকির সাহায্যে এই ডিভাইসে ৩০ দিন পর্যন্ত অসমাপ্ত উত্তরে ফিরতে পারবেন। কোনো বিজ্ঞাপন বা ট্র্যাকিং নেই।"],
    ["আপনার অধিকার", "যেকোনো সময় থামতে পারেন। উত্তর মুছে ফেলার অনুরোধ করতে গবেষককে আপনার জমার রেফারেন্স বা অংশগ্রহণকারী কোড দিন।"],
  ],
  yourCode: "আপনার অংশগ্রহণকারী কোড: {c}",
  retentionTitle: "কতদিন তথ্য রাখা হয়", retentionDefault: "গবেষণার যতদিন প্রয়োজন ততদিন উত্তর রাখা হয়। বিস্তারিত জানতে গবেষককে জিজ্ঞাসা করুন।",
  contactTitle: "যোগাযোগ", contactDefault: "যিনি আপনাকে এই গবেষণার লিংক দিয়েছেন, সেই গবেষকের সঙ্গে যোগাযোগ করুন।",
  notFound: "এই পেজটি নেই।", light: "লাইট মোড চালু করুন", dark: "ডার্ক মোড চালু করুন",
};

const Context = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: Dictionary; n: (v: number) => string } | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem("hv-lang");
    return saved === "bn" || saved === "en" ? saved : navigator.language.startsWith("bn") ? "bn" : "en";
  });
  useEffect(() => {
    localStorage.setItem("hv-lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);
  const n = (v: number) => v.toLocaleString(lang === "bn" ? "bn-BD" : "en-US", { useGrouping: false });
  return <Context value={{ lang, setLang, t: lang === "bn" ? bn : en, n }}>{children}</Context>;
}

export function useLang() {
  const value = use(Context);
  if (!value) throw new Error("useLang needs LanguageProvider");
  return value;
}

/** fill("Question {n}", { n: 4 }) gives "Question 4". */
export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));
