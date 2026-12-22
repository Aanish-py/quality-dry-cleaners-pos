export interface DefaultServiceDef {
  code: string;
  iconKey: string;
  colorHex: string;
  nameEn: string;
  nameMr: string;
  nameHi: string;
  isLabelDefault: boolean;
}

export interface DefaultCategoryDef {
  slug: string;
  nameEn: string;
  nameMr: string;
  nameHi: string;
}

export interface DefaultGarmentDef {
  slug: string;
  categorySlug: string;
  iconKey: string;
  nameEn: string;
  nameMr: string;
  nameHi: string;
  pricesRupees: [number, number, number, number, number, number];
}

export const DEFAULT_SERVICES: DefaultServiceDef[] = [
  {
    code: 'DC',
    iconKey: 'hanger',
    colorHex: '#6D28D9',
    nameEn: 'Dry cleaning',
    nameMr: 'ड्राय क्लीनिंग',
    nameHi: 'ड्राई क्लीनिंग',
    isLabelDefault: true
  },
  {
    code: 'RF',
    iconKey: 'needle',
    colorHex: '#D97706',
    nameEn: 'Rafoo',
    nameMr: 'रफू',
    nameHi: 'रफ़ू',
    isLabelDefault: false
  },
  {
    code: 'RP',
    iconKey: 'roll',
    colorHex: '#0A7B83',
    nameEn: 'Roll press',
    nameMr: 'रोल प्रेस',
    nameHi: 'रोल प्रेस',
    isLabelDefault: true
  },
  {
    code: 'SP',
    iconKey: 'steam',
    colorHex: '#2563EB',
    nameEn: 'Steam press',
    nameMr: 'स्टीम प्रेस',
    nameHi: 'स्टीम प्रेस',
    isLabelDefault: false
  },
  {
    code: 'SR',
    iconKey: 'spark',
    colorHex: '#DB2777',
    nameEn: 'Stain removal',
    nameMr: 'डाग काढणे',
    nameHi: 'दाग़ हटाना',
    isLabelDefault: false
  },
  {
    code: 'WF',
    iconKey: 'wash',
    colorHex: '#16A34A',
    nameEn: 'Wash & fold',
    nameMr: 'वॉश & फोल्ड',
    nameHi: 'वॉश & फ़ोल्ड',
    isLabelDefault: false
  }
];

export const DEFAULT_CATEGORIES: DefaultCategoryDef[] = [
  { slug: 'men', nameEn: 'Men', nameMr: 'पुरुष', nameHi: 'पुरुष' },
  { slug: 'women', nameEn: 'Women', nameMr: 'महिला', nameHi: 'महिला' },
  { slug: 'kids', nameEn: 'Kids', nameMr: 'मुले', nameHi: 'बच्चे' },
  { slug: 'home', nameEn: 'Home', nameMr: 'घर', nameHi: 'घर' },
  { slug: 'other', nameEn: 'Other', nameMr: 'इतर', nameHi: 'अन्य' }
];

export const DEFAULT_GARMENTS: DefaultGarmentDef[] = [
  // Men (9)
  {
    slug: 'shirt',
    categorySlug: 'men',
    iconKey: 'shirt',
    nameEn: 'Shirt',
    nameMr: 'शर्ट',
    nameHi: 'शर्ट',
    pricesRupees: [90, 60, 40, 25, 50, 35]
  },
  {
    slug: 't-shirt',
    categorySlug: 'men',
    iconKey: 'shirt',
    nameEn: 'T-shirt',
    nameMr: 'टी-शर्ट',
    nameHi: 'टी-शर्ट',
    pricesRupees: [70, 50, 30, 20, 40, 30]
  },
  {
    slug: 'trousers',
    categorySlug: 'men',
    iconKey: 'pant',
    nameEn: 'Trousers',
    nameMr: 'पँट',
    nameHi: 'पैंट',
    pricesRupees: [90, 60, 40, 25, 50, 35]
  },
  {
    slug: 'jeans',
    categorySlug: 'men',
    iconKey: 'pant',
    nameEn: 'Jeans',
    nameMr: 'जीन्स',
    nameHi: 'जींस',
    pricesRupees: [100, 70, 40, 25, 55, 40]
  },
  {
    slug: 'kurta',
    categorySlug: 'men',
    iconKey: 'shirt',
    nameEn: 'Kurta',
    nameMr: 'कुर्ता',
    nameHi: 'कुर्ता',
    pricesRupees: [100, 60, 45, 30, 50, 40]
  },
  {
    slug: 'pyjama',
    categorySlug: 'men',
    iconKey: 'pant',
    nameEn: 'Pyjama',
    nameMr: 'पायजामा',
    nameHi: 'पायजामा',
    pricesRupees: [60, 40, 25, 20, 35, 25]
  },
  {
    slug: 'blazer',
    categorySlug: 'men',
    iconKey: 'coat',
    nameEn: 'Blazer',
    nameMr: 'ब्लेझर',
    nameHi: 'ब्लेज़र',
    pricesRupees: [250, 120, 100, 70, 120, 150]
  },
  {
    slug: 'suit-2pc',
    categorySlug: 'men',
    iconKey: 'coat',
    nameEn: 'Suit (2pc)',
    nameMr: 'सूट (2pc)',
    nameHi: 'सूट (2pc)',
    pricesRupees: [450, 150, 150, 100, 180, 250]
  },
  {
    slug: 'sherwani',
    categorySlug: 'men',
    iconKey: 'coat',
    nameEn: 'Sherwani',
    nameMr: 'शेरवानी',
    nameHi: 'शेरवानी',
    pricesRupees: [600, 200, 200, 150, 200, 300]
  },
  // Women (7)
  {
    slug: 'saree',
    categorySlug: 'women',
    iconKey: 'saree',
    nameEn: 'Saree',
    nameMr: 'साडी',
    nameHi: 'साड़ी',
    pricesRupees: [250, 120, 100, 60, 120, 120]
  },
  {
    slug: 'blouse',
    categorySlug: 'women',
    iconKey: 'shirt',
    nameEn: 'Blouse',
    nameMr: 'ब्लाउज',
    nameHi: 'ब्लाउज',
    pricesRupees: [80, 50, 30, 20, 40, 30]
  },
  {
    slug: 'salwar-suit',
    categorySlug: 'women',
    iconKey: 'shirt',
    nameEn: 'Salwar suit',
    nameMr: 'सलवार सूट',
    nameHi: 'सलवार सूट',
    pricesRupees: [200, 100, 80, 50, 100, 90]
  },
  {
    slug: 'kurti',
    categorySlug: 'women',
    iconKey: 'shirt',
    nameEn: 'Kurti',
    nameMr: 'कुर्ती',
    nameHi: 'कुर्ती',
    pricesRupees: [90, 60, 40, 25, 50, 40]
  },
  {
    slug: 'dupatta',
    categorySlug: 'women',
    iconKey: 'blanket',
    nameEn: 'Dupatta',
    nameMr: 'दुपट्टा',
    nameHi: 'दुपट्टा',
    pricesRupees: [70, 50, 35, 20, 40, 30]
  },
  {
    slug: 'lehenga',
    categorySlug: 'women',
    iconKey: 'dress',
    nameEn: 'Lehenga',
    nameMr: 'लेहेंगा',
    nameHi: 'लहंगा',
    pricesRupees: [500, 200, 180, 120, 200, 250]
  },
  {
    slug: 'dress',
    categorySlug: 'women',
    iconKey: 'dress',
    nameEn: 'Dress',
    nameMr: 'ड्रेस',
    nameHi: 'ड्रेस',
    pricesRupees: [200, 100, 80, 50, 90, 80]
  },
  // Kids (4)
  {
    slug: 'kids-shirt',
    categorySlug: 'kids',
    iconKey: 'shirt',
    nameEn: 'Kids shirt',
    nameMr: 'मुलांचा शर्ट',
    nameHi: 'बच्चों की शर्ट',
    pricesRupees: [50, 40, 25, 15, 30, 25]
  },
  {
    slug: 'kids-pant',
    categorySlug: 'kids',
    iconKey: 'pant',
    nameEn: 'Kids pant',
    nameMr: 'मुलांची पँट',
    nameHi: 'बच्चों की पैंट',
    pricesRupees: [60, 40, 25, 15, 35, 25]
  },
  {
    slug: 'frock',
    categorySlug: 'kids',
    iconKey: 'dress',
    nameEn: 'Frock',
    nameMr: 'फ्रॉक',
    nameHi: 'फ़्रॉक',
    pricesRupees: [80, 50, 35, 20, 40, 35]
  },
  {
    slug: 'school-uniform',
    categorySlug: 'kids',
    iconKey: 'shirt',
    nameEn: 'School uniform',
    nameMr: 'गणवेश',
    nameHi: 'यूनिफ़ॉर्म',
    pricesRupees: [120, 70, 50, 35, 60, 50]
  },
  // Home (4)
  {
    slug: 'blanket',
    categorySlug: 'home',
    iconKey: 'blanket',
    nameEn: 'Blanket',
    nameMr: 'ब्लँकेट',
    nameHi: 'कंबल',
    pricesRupees: [250, 120, 90, 60, 120, 150]
  },
  {
    slug: 'bedsheet',
    categorySlug: 'home',
    iconKey: 'blanket',
    nameEn: 'Bedsheet',
    nameMr: 'बेडशीट',
    nameHi: 'बेडशीट',
    pricesRupees: [180, 90, 70, 45, 90, 100]
  },
  {
    slug: 'curtain',
    categorySlug: 'home',
    iconKey: 'blanket',
    nameEn: 'Curtain',
    nameMr: 'पडदा',
    nameHi: 'पर्दा',
    pricesRupees: [220, 100, 80, 50, 110, 120]
  },
  {
    slug: 'carpet',
    categorySlug: 'home',
    iconKey: 'blanket',
    nameEn: 'Carpet',
    nameMr: 'कालीन',
    nameHi: 'कालीन',
    pricesRupees: [350, 150, 120, 80, 150, 200]
  },
  // Other (2)
  {
    slug: 'bag',
    categorySlug: 'other',
    iconKey: 'bag',
    nameEn: 'Bag',
    nameMr: 'बॅग',
    nameHi: 'बैग',
    pricesRupees: [180, 90, 50, 40, 100, 70]
  },
  {
    slug: 'shoes',
    categorySlug: 'other',
    iconKey: 'shoe',
    nameEn: 'Shoes',
    nameMr: 'शूज',
    nameHi: 'जूते',
    pricesRupees: [220, 100, 60, 50, 110, 90]
  }
];

export const DEFAULT_SHOP_SETTINGS = {
  lang: 'en',
  footer: 'Please collect within 30 days. Not responsible for items left beyond that.',
  waTpl: 'Hello {name}, your {shop} order {token} (₹{amt}) is ready for pickup. Thank you!',
  defaultDueDays: 2,
  expressPct: 50,
  gstOn: false,
  gstRatePct: 5,
  maxStaffDiscountPct: 10,
  maxStaffDiscountPaise: 10000,
  unclaimedReminderDays: 7
};
