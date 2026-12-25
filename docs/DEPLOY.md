# النشر

كل push إلى `main` ينشر الموقع عبر `.github/workflows/pages.yml`: ‏`npm ci` ثم `npm test` ثم `npm run build` ثم رفع `dist/` إلى GitHub Pages. إذا فشل اختبار فلا يُنشر شيء ويبقى الإصدار السابق.

أسماء ملفات JS وCSS تحمل بصمة المحتوى، فلا يختلط إصدار جديد بملفات مخزّنة قديمة. قد يبقى `index.html` نفسه مخزّنًا حتى عشر دقائق.
