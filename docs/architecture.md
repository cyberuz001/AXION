# AXION · Arxitektura va UI/UX

## Texnik topshiriq

AXION CS2 va VALORANT turnirlarining vaqti, ro‘yxati va natijalarini bir joyda ko‘rsatadi. Jamoa katalogdan turnirni tanlaydi, tafsilotlarni ochadi va ariza yuboradi. Tashkilotchi turnirni, jamoalarni va uchrashuv natijalarini boshqaradi. Telefon foydalanuvchisi ixcham jadvalni ko‘radi.

Qabul ochiq, joy mavjud va nom noyob bo‘lsa, jamoa qo‘shiladi. Bir turnirda standartlashtirilgan nom takrorlansa, ro‘yxat saqlanadi, sabab ko‘rsatiladi va jamoa nomini tuzatib qayta yuborish mumkin.

## Arxitektura tanlovi

| Mezon | Modulli monolit | Alohida frontend va API xizmati |
| --- | --- | --- |
| Joriy etish | Bitta Next.js build va Vercel relizi | Ikkita build va versiyalarni muvofiqlashtirish |
| Ma’lumot almashinuvi | Umumiy TypeScript modellari va bir domendagi HTTP | Versiyalangan HTTP kontrakti, alohida domen va CORS sozlamasi |

Modulli monolit kichik loyiha uchun qulay. Next.js React interfeysi va Route Handler’larni birlashtiradi. Biznes qoidasi TypeScript modulida bo‘lgani uchun brauzer demosi, API va testlar undan foydalanadi. Vercel Blob kichik JSON yozuvlarini saqlaydi. ETag parallel yozuvda avvalgi holat o‘zgarganini aniqlaydi.

```mermaid
flowchart LR
  UI[React interfeysi] -->|HTTP GET / POST| API[Next.js Route Handler va sessiya]
  API -->|Turnir holati va buyruq| Rules[TypeScript applyCommand]
  Rules -->|Yangi holat yoki rad sababi| API
  API -->|GET va ETag bilan shartli PUT| Blob[(Private Vercel Blob)]
  Blob -->|JSON va ETag| API
  API -->|Natija, jamoalar yoki xato| UI
```

## Interfeys sxemalari

| Ekran | Ko‘rinish | Keyingi amal |
| --- | --- | --- |
| W01 · Katalog | Turnir kartasi, sana, joylar soni | Turnirni ochish → W02 |
| W02 · Ariza | Turnir tafsilotlari, jamoa va sardor nomi | Yuborish → W03 |
| W03 · Natija | Qabul holati va yangilangan ro‘yxat yoki rad sababi | Qabulda ro‘yxatni ko‘rish, radda nomni tuzatish → W02 |
| W04 · Boshqaruv | Jamoalar, to‘r, hisob | To‘rni boshlash va hisobni saqlash |

[Interaktiv AXION prototipi](https://axion-ecru.vercel.app/dik1305/prototip.html)
