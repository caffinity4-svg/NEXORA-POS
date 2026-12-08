export type Locale = "en" | "bn";

export const translations = {
  en: {
    nav: {
      dashboard: "Dashboard",
      pos: "POS Terminal",
      orders: "Orders",
      products: "Products",
      inventory: "Inventory",
      customers: "Customers",
      employees: "Employees",
      accounting: "Accounting",
      reports: "Reports",
      settings: "Settings",
      team: "Team & Roles",
    },
    topbar: {
      online: "Online",
      offline: "Offline",
      logout: "Sign out",
    },
    settings: {
      title: "Business Settings",
      subtitle: "Manage your business profile, industry mode, and branches",
      businessName: "Business Name",
      industryMode: "Industry Mode",
      currency: "Currency",
      language: "Language",
      timezone: "Timezone",
      saveChanges: "Save Changes",
      branchesTitle: "Branches",
      addBranch: "Add Branch",
    },
  },
  bn: {
    nav: {
      dashboard: "ড্যাশবোর্ড",
      pos: "পিওএস টার্মিনাল",
      orders: "অর্ডারসমূহ",
      products: "পণ্যসমূহ",
      inventory: "ইনভেন্টরি",
      customers: "ক্রেতা",
      employees: "কর্মচারী",
      accounting: "হিসাবরক্ষণ",
      reports: "রিপোর্ট",
      settings: "সেটিংস",
      team: "টিম ও রোল",
    },
    topbar: {
      online: "অনলাইন",
      offline: "অফলাইন",
      logout: "লগআউট",
    },
    settings: {
      title: "ব্যবসার সেটিংস",
      subtitle: "আপনার ব্যবসার প্রোফাইল, ইন্ডাস্ট্রি মোড এবং শাখাসমূহ পরিচালনা করুন",
      businessName: "ব্যবসার নাম",
      industryMode: "ইন্ডাস্ট্রি মোড",
      currency: "কারেন্সি",
      language: "ভাষা",
      timezone: "টাইমজোন",
      saveChanges: "পরিবর্তন সংরক্ষণ করুন",
      branchesTitle: "শাখাসমূহ",
      addBranch: "নতুন শাখা যোগ করুন",
    },
  },
} as const;

export function useTranslations(lang: Locale) {
  return translations[lang] ?? translations.en;
}
