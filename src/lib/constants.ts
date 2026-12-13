export interface DefaultSubjectSeed {
  name: string;
  slug: string;
  description: string;
  color: string;
  icon: string;
  sort_order: number;
}

export const DEFAULT_SUBJECTS: DefaultSubjectSeed[] = [
  {
    name: "বাংলা ভাষা ও সাহিত্য",
    slug: "bangla-language-and-literature",
    description: "বাংলা ব্যাকরণ, সাহিত্য, কবি-সাহিত্যিক ও রচনাবলি",
    color: "#059669",
    icon: "BookOpen",
    sort_order: 1,
  },
  {
    name: "English Language and Literature",
    slug: "english-language-and-literature",
    description: "Grammar, vocabulary, comprehension, and literary works",
    color: "#2563eb",
    icon: "Languages",
    sort_order: 2,
  },
  {
    name: "বাংলাদেশ বিষয়াবলি",
    slug: "bangladesh-affairs",
    description: "বাংলাদেশের ইতিহাস, সংবিধান, অর্থনীতি, সংস্কৃতি ও অর্জন",
    color: "#16a34a",
    icon: "Flag",
    sort_order: 3,
  },
  {
    name: "আন্তর্জাতিক বিষয়াবলি",
    slug: "international-affairs",
    description: "বিশ্ব রাজনীতি, সংস্থা, চুক্তি ও সাম্প্রতিক ঘটনাবলি",
    color: "#0284c7",
    icon: "Globe",
    sort_order: 4,
  },
  {
    name: "ভূগোল (বাংলাদেশ ও বিশ্ব), পরিবেশ ও দুর্যোগ ব্যবস্থাপনা",
    slug: "geography-environment-disaster-management",
    description: "প্রাকৃতিক ও মানব ভূগোল, জলবায়ু পরিবর্তন ও দুর্যোগ ব্যবস্থাপনা",
    color: "#0d9488",
    icon: "MapPin",
    sort_order: 5,
  },
  {
    name: "সাধারণ বিজ্ঞান",
    slug: "general-science",
    description: "ভৌত বিজ্ঞান, জীববিজ্ঞান ও আধুনিক বিজ্ঞান",
    color: "#7c3aed",
    icon: "Atom",
    sort_order: 6,
  },
  {
    name: "কম্পিউটার ও তথ্য প্রযুক্তি",
    slug: "computer-and-it",
    description: "হার্ডওয়্যার, সফটওয়্যার, নেটওয়ার্কিং, ডেটাবেস ও সাইবার নিরাপত্তা",
    color: "#4f46e5",
    icon: "Cpu",
    sort_order: 7,
  },
  {
    name: "গাণিতিক যুক্তি",
    slug: "mathematical-reasoning",
    description: "পাটিগণিত, বীজগণিত, জ্যামিতি, পরিসংখ্যান ও সম্ভাব্যতা",
    color: "#d97706",
    icon: "Calculator",
    sort_order: 8,
  },
  {
    name: "মানসিক দক্ষতা",
    slug: "mental-ability",
    description: "যৌক্তিক বিশ্লেষণ, সংখ্যা ও চিত্রভিত্তিক ধাঁধা",
    color: "#db2777",
    icon: "Brain",
    sort_order: 9,
  },
  {
    name: "নৈতিকতা, মূল্যবোধ ও সুশাসন",
    slug: "ethics-values-and-good-governance",
    description: "প্রশাসনিক নৈতিকতা, সুশাসন ও সামাজিক মূল্যবোধ",
    color: "#dc2626",
    icon: "Scale",
    sort_order: 10,
  },
];

export const SUBJECT_COLORS = [
  { label: "Emerald", value: "#059669" },
  { label: "Royal Blue", value: "#2563eb" },
  { label: "Forest", value: "#16a34a" },
  { label: "Sky", value: "#0284c7" },
  { label: "Teal", value: "#0d9488" },
  { label: "Violet", value: "#7c3aed" },
  { label: "Indigo", value: "#4f46e5" },
  { label: "Amber", value: "#d97706" },
  { label: "Rose", value: "#db2777" },
  { label: "Crimson", value: "#dc2626" },
] as const;

export const SUBJECT_ICONS = [
  "BookOpen",
  "Languages",
  "Flag",
  "Globe",
  "MapPin",
  "Atom",
  "Cpu",
  "Calculator",
  "Brain",
  "Scale",
  "GraduationCap",
  "FileText",
] as const;

export const DIFFICULTY_META = {
  easy: {
    label: "Easy",
    bnLabel: "সহজ",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60",
  },
  medium: {
    label: "Medium",
    bnLabel: "মধ্যম",
    badgeClass:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60",
  },
  hard: {
    label: "Hard",
    bnLabel: "কঠিন",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60",
  },
} as const;
