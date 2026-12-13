// إعدادات المحل — عدّل القيم هنا فقط
window.SHOP = {
  name: "بن هزاع للعطور",
  tagline: "عطور فرنسية أصلية — جملة وتجزئة",
  address: "لحج - الشارع العام - بجانب محلات الهلي لملابس",
  // رقم الواتساب بالصيغة الدولية بدون + (اليمن 967). عدّله إن لزم
  whatsapp: "967730191981",
  phones: ["503825", "7834664174", "771767", "730191981"],
  mapsQuery: "لحج بن هزاع للعطور",
  currency: "ر.ي",
  deliveryFee: 2000,        // رسوم التوصيل
  freeDeliveryOver: 100000, // توصيل مجاني فوق هذا المبلغ
  giftWrapFee: 1000,        // تغليف هدية
  // أكواد الخصم: نسبة مئوية
  coupons: { JUMAA: 10, BINHAZZA: 5 },
  // مستودع الكتالوج (يجب أن يكون Public). يُستبدل تلقائيًا إن بُني عبر الـ workflow المرفق
  remote: { repo: "RabieSoft/binhazza_perfumes", branch: "main", file: "catalog.json" },
  announce: "",
  rate: 0,                   // 1 ريال سعودي = كم ريال يمني (0 = يُحسب تلقائيًا من المنتجات)
  version: "1.2",
  // حسابات الدفع: cur = YER (يمني) | SAR (سعودي) | فارغ (غير محدد). أضف holder لاسم صاحب الحساب
  payments: [
    { bank: "الكريمي", cur: "YER", number: "3007533461", holder: "محمد هزاع عبدة - محلات بن هزاع" },
    { bank: "الكريمي", cur: "SAR", number: "3024710148", holder: "محمد هزاع عبدة - محلات بن هزاع" },
    { bank: "بنك القطيبي", cur: "", number: "434284137", holder: "محمد هزاع عبدة - محلات بن هزاع" }
  ],
  dev: { name: "شركة الربيع سوفت", whatsapp: "967733610521", display: "733610521" },
  adminPinHash: "7c937668e2dffa03ed8ce96c4306edf13271c8f47136107ab76fc30834590e93", // رمز دخول لوحة الإدارة (مشفّر)
  categories: [
    { id: "men", name: "عطور رجالية" },
    { id: "women", name: "عطور نسائية" },
    { id: "oud", name: "عود وبخور" },
    { id: "gifts", name: "أطقم هدايا" },
    { id: "acc", name: "إكسسوارات" },
    { id: "bags", name: "شنط" },
    { id: "dryers", name: "استشوارات" },
    { id: "wedding", name: "مستلزمات الأعراس" }
  ]
};
