import { categories } from "@/i18n/words";

export interface DemoFoodTemplate {
  id: string;
  nameTh: string;
  nameEn: string;
  category: keyof typeof categories;
  daysOffset: number;
  storageTh: string;
  storageEn: string;
}

export const DEMO_FOOD_TEMPLATES: readonly DemoFoodTemplate[] = [
  {
    id: "milk",
    nameTh: "นมสดพาสเจอร์ไรส์",
    nameEn: "Pasteurized Milk",
    category: "Dairy",
    daysOffset: 1,
    storageTh: "แช่ช่องเย็น 2-4°C",
    storageEn: "Keep refrigerated at 2-4°C",
  },
  {
    id: "chicken",
    nameTh: "อกไก่สด",
    nameEn: "Chicken Breast",
    category: "Meat",
    daysOffset: 2,
    storageTh: "เก็บในกล่องปิดสนิทช่องแช่เย็น",
    storageEn: "Keep sealed on cold shelf",
  },
  {
    id: "salad",
    nameTh: "สลัดผักออร์แกนิก",
    nameEn: "Organic Salad Greens",
    category: "Produce",
    daysOffset: 5,
    storageTh: "เก็บในลิ้นชักผัก",
    storageEn: "Store in crisper drawer",
  },
  {
    id: "cake",
    nameTh: "เค้กครีมสด (หมดอายุ)",
    nameEn: "Fresh Cream Cake (Expired)",
    category: "Bakery",
    daysOffset: -1,
    storageTh: "ตรวจสอบกลิ่นก่อนบริโภค",
    storageEn: "Discard if past expiry",
  },
];

export const DEMO_SETUP_FOODS: readonly DemoFoodTemplate[] = [
  DEMO_FOOD_TEMPLATES[0]!,
  DEMO_FOOD_TEMPLATES[1]!,
  DEMO_FOOD_TEMPLATES[2]!,
];

export function telemetryPresets(th: boolean) {
  return [
    {
      label: th ? "ปกติ (4.0°C)" : "Normal (4.0°C)",
      t: "4.0",
      v: "80",
      l: "20",
    },
    {
      label: th ? "ร้อนเกิน (10.5°C)" : "Warm (10.5°C)",
      t: "10.5",
      v: "95",
      l: "20",
    },
    {
      label: th ? "VOC สูง (320)" : "High VOC (320)",
      t: "4.5",
      v: "320",
      l: "20",
    },
    {
      label: th ? "ร้อน + VOC" : "Warm + VOC",
      t: "11.2",
      v: "350",
      l: "85",
    },
    {
      label: th ? "เปิดประตู (LDR 850)" : "Door Open (850)",
      t: "5.2",
      v: "90",
      l: "850",
    },
    {
      label: th ? "เซนเซอร์หลุด (null)" : "Sensor Fault (null)",
      t: "",
      v: "",
      l: "",
    },
  ];
}
