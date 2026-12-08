# بوابة عبقري — مراجعة خاصة (غير منشورة)
هذه البوابة لا تحل محل الخادمين الحاليين. إعدادها الافتراضي GATEWAY_ENABLED=false.
- تنشئ Cloudflare Turnstile تحدياً مرتبطاً بالمضيف gueddich46-lab.github.io وبالإجراء abqari_session. يجب التحقق من الرمز على الخادم عبر Siteverify.
- بعد نجاح التحقق يصدر الخادم تصريح جلسة موقعاً صالحاً لنصف ساعة. يحتفظ المتصفح بتصريح الجلسة المؤقت في الذاكرة فقط؛ لا يتلقى رموز الخادمين.
- الطلبات تمر فقط عبر /brain و/brain-explain و/memory-rag إلى العناوين الثابتة. الرموز محفوظة في أسرار الخادم.
- حدود الطلبات أولية: 3 محاولات جلسة لكل IP في الدقيقة، 15 طلباً لكل IP في الدقيقة، 10 لكل جلسة في الدقيقة. Cloudflare rate limits per location, not hard global spending caps. Existing upstream limits remain. Before public access, set a hard provider budget/quota, review abuse controls and monitor usage.
- لا تُفعّل GATEWAY_ENABLED قبل مراجعة الاختبارات، ربط واجهة خاصة، وضبط حدود الاستهلاك.
## إعداد المالك فقط لاحقاً
أنشئ Turnstile managed widget للمضيف المذكور. أنشئ Worker مستقل باسم abqari-gateway-review، واستعمل wrangler.gateway.toml من هذا الفرع (مسار ملف الإعداد المخصص صريح، ولا تستعمل wrangler.toml الخاص بالمحرك القديم). اضبط TURNSTILE_SITE_KEY كمتغير عام. أضف TURNSTILE_SECRET وSESSION_SECRET (عشوائي قوي 32 بايت أو أكثر) وINTENT_TOKEN وMEMORY_TOKEN كأسرار Cloudflare فقط. لا تضع قيمها في GitHub أو المحادثة. تأكد من وجود bindings الثلاثة. لا تنشر أو تفعل البوابة للمستخدمين قبل الاختبار المتكامل الفعلي.
## الحالة
كود الخادم واختبارات المحاكاة فقط. واجهة Turnstile والتكامل الحقيقي مع الخادمين لم ينفذا بعد. لا يُعتبر تقييد Origin وحده وسيلة مصادقة.
