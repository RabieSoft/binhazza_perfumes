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
