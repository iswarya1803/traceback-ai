export type SupportedLanguage = 'en' | 'te' | 'hi';

export const REPORT_TRANSLATIONS: Record<
  SupportedLanguage,
  {
    languageName: string;
    lostHeading: string;
    foundHeading: string;
    itemName: string;
    category: string;
    brand: string;
    color: string;
    description: string;
    locationLabel: string;
    privateEvidenceLabel: string;
    submitLost: string;
    submitFound: string;
  }
> = {
  en: {
    languageName: 'English',
    lostHeading: 'Report a Lost Item',
    foundHeading: 'Report a Found Item',
    itemName: 'Item Name',
    category: 'Category',
    brand: 'Brand',
    color: 'Primary Color',
    description: 'Detailed Description',
    locationLabel: 'Location Name',
    privateEvidenceLabel: 'Private Identifying Details (Hidden from Claimants)',
    submitLost: 'Launch AI Investigation',
    submitFound: 'Submit Found Evidence'
  },
  te: {
    languageName: 'తెలుగు (Telugu)',
    lostHeading: 'కోల్పోయిన వస్తువును నివేదించండి',
    foundHeading: 'దొరికిన వస్తువును నివేదించండి',
    itemName: 'వస్తువు పేరు',
    category: 'వర్గం',
    brand: 'బ్రాండ్',
    color: 'రంగు',
    description: 'వివరణాత్మక సమాచారం',
    locationLabel: 'స్థలం పేరు',
    privateEvidenceLabel: 'రహస్య గుర్తింపు వివరాలు (క్లెయిమ్ చేసేవారికి చూపబడవు)',
    submitLost: 'AI దర్యాప్తు ప్రారంభించండి',
    submitFound: 'దొరికిన ఆధారాలు సమర్పించండి'
  },
  hi: {
    languageName: 'हिन्दी (Hindi)',
    lostHeading: 'खोई हुई वस्तु की रिपोर्ट करें',
    foundHeading: 'मिली हुई वस्तु की रिपोर्ट करें',
    itemName: 'वस्तु का नाम',
    category: 'श्रेणी',
    brand: 'ब्रांड',
    color: 'मुख्य रंग',
    description: 'विस्तृत विवरण',
    locationLabel: 'स्थान का नाम',
    privateEvidenceLabel: 'गोपनीय पहचान विवरण (दावेदारों को नहीं दिखाया जाएगा)',
    submitLost: 'AI जांच शुरू करें',
    submitFound: 'मिले हुए साक्ष्य जमा करें'
  }
};
